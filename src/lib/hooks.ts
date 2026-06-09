"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { readKey, subscribeKey, writeKey } from "./store";

/**
 * useLocalStorage — SSR-safe, cross-tab-synced state hook.
 * Behaves like useState but persists to localStorage.
 */
export function useLocalStorage<T>(key: string, fallback: T) {
  const subscribe = useCallback(
    (listener: () => void) => subscribeKey(key, listener),
    [key]
  );
  const getSnapshot = useCallback(
    () => JSON.stringify(readKey<T>(key, fallback)),
    [key, fallback]
  );
  const getServerSnapshot = useCallback(
    () => JSON.stringify(fallback),
    [fallback]
  );

  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const value = JSON.parse(raw) as T;

  const set = useCallback(
    (updater: T | ((prev: T) => T)) => {
      const prev = readKey<T>(key, fallback);
      const next =
        typeof updater === "function"
          ? (updater as (p: T) => T)(prev)
          : updater;
      writeKey(key, next);
    },
    [key, fallback]
  );

  return [value, set] as const;
}

/**
 * useCopyToClipboard — copies any string and reports success for ~2s.
 * Falls back to execCommand on browsers without async clipboard.
 */
export function useCopyToClipboard(resetMs = 2000) {
  const [copied, setCopied] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const copy = useCallback(
    async (text: string, label?: string) => {
      try {
        if (navigator?.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
        } else {
          const ta = document.createElement("textarea");
          ta.value = text;
          ta.style.position = "fixed";
          ta.style.left = "-9999px";
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          document.body.removeChild(ta);
        }
        setCopied(label ?? text);
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => setCopied(null), resetMs);
        return true;
      } catch {
        return false;
      }
    },
    [resetMs]
  );

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  return { copied, copy };
}

/** Run a callback only after first client mount — avoids hydration warnings. */
export function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}
