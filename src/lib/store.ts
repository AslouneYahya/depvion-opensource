"use client";

import type { Dependency, ScanResult } from "./types";

// ─── Tiny localStorage-backed reactive store ─────────────────────────
// V1 has no real backend yet, but every visible button needs to do
// something real. This layer fakes it convincingly: saved projects,
// recent scans, settings, and a mock session all persist across reloads
// and broadcast changes to subscribed React components.

type Listener = () => void;
const listeners = new Map<string, Set<Listener>>();
const ssrFallback: Record<string, string> = {};

function isClient() {
  return typeof window !== "undefined";
}

export function readKey<T>(key: string, fallback: T): T {
  try {
    const raw = isClient() ? window.localStorage.getItem(key) : ssrFallback[key];
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeKey<T>(key: string, value: T) {
  const raw = JSON.stringify(value);
  if (isClient()) {
    window.localStorage.setItem(key, raw);
    // Cross-tab sync: storage event fires automatically. Notify same-tab too.
    listeners.get(key)?.forEach((l) => l());
  } else {
    ssrFallback[key] = raw;
  }
}

export function subscribeKey(key: string, listener: Listener): () => void {
  let set = listeners.get(key);
  if (!set) {
    set = new Set();
    listeners.set(key, set);
  }
  set.add(listener);

  const onStorage = (e: StorageEvent) => {
    if (e.key === key) listener();
  };
  if (isClient()) window.addEventListener("storage", onStorage);

  return () => {
    set?.delete(listener);
    if (isClient()) window.removeEventListener("storage", onStorage);
  };
}

// ─── Domain shapes ───────────────────────────────────────────────────

export interface SavedProject {
  id: string;
  name: string;
  ecosystem: string;
  filename: string;
  score: number;
  totalDeps: number;
  counts: ScanResult["counts"];
  trend: number[];
  dependencies?: Dependency[];
  lastScannedAt: string;
  starred?: boolean;
  source: "demo" | "seed" | "imported";
}

export interface Session {
  email: string;
  name: string;
  avatarInitials: string;
  signedInAt: string;
  plan: "free" | "pro" | "team" | "enterprise";
}

export interface Settings {
  emailDigest: "daily" | "weekly" | "off";
  slackWebhook: string;
  notifyOnCritical: boolean;
  notifyOnHigh: boolean;
  reachabilityEnabled: boolean;
  cooldownDays: number;
}

export const DEFAULT_SETTINGS: Settings = {
  emailDigest: "weekly",
  slackWebhook: "",
  notifyOnCritical: true,
  notifyOnHigh: true,
  reachabilityEnabled: true,
  cooldownDays: 3,
};

// ─── Storage keys (versioned to allow future migrations) ─────────────

export const KEYS = {
  session: "depvion.v1.session",
  projects: "depvion.v1.projects",
  recentScans: "depvion.v1.recentScans",
  settings: "depvion.v1.settings",
  apiKeys: "depvion.v1.apiKeys",
  notifications: "depvion.v1.notifications",
} as const;
