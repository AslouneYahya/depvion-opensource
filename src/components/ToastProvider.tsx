"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { CheckCircle2, Info, X, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "success" | "info" | "error";
interface Toast {
  id: number;
  tone: Tone;
  title: string;
  body?: string;
}

interface ToastContextValue {
  push: (t: Omit<Toast, "id">) => void;
  success: (title: string, body?: string) => void;
  info: (title: string, body?: string) => void;
  error: (title: string, body?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const push = useCallback((t: Omit<Toast, "id">) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { ...t, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((x) => x.id !== id));
    }, 4500);
  }, []);

  const value: ToastContextValue = {
    push,
    success: (title, body) => push({ tone: "success", title, body }),
    info: (title, body) => push({ tone: "info", title, body }),
    error: (title, body) => push({ tone: "error", title, body }),
  };

  const dismiss = (id: number) =>
    setToasts((prev) => prev.filter((x) => x.id !== id));

  // Esc dismisses the latest toast.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setToasts((prev) => prev.slice(0, -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-[min(360px,calc(100vw-2rem))]">
        {toasts.map((t) => {
          const Icon =
            t.tone === "success"
              ? CheckCircle2
              : t.tone === "error"
                ? AlertTriangle
                : Info;
          const tone =
            t.tone === "success"
              ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/30"
              : t.tone === "error"
                ? "text-severity-critical bg-severity-critical/10 border-severity-critical/30"
                : "text-accent-glow bg-accent-soft border-accent/30";
          return (
            <div
              key={t.id}
              className={cn(
                "flex gap-3 items-start p-3 pr-2 rounded-xl border bg-bg-elevated shadow-glow animate-fade-in",
                tone
              )}
            >
              <Icon className="w-4 h-4 mt-0.5 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-ink">{t.title}</p>
                {t.body && (
                  <p className="text-xs text-ink-muted mt-0.5">{t.body}</p>
                )}
              </div>
              <button
                onClick={() => dismiss(t.id)}
                className="text-ink-subtle hover:text-ink p-1 rounded transition-colors"
                aria-label="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
