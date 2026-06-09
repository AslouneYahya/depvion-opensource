"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, X } from "lucide-react";
import Link from "next/link";
import { useNotifications } from "@/lib/auth";
import { useMounted } from "@/lib/hooks";
import { Badge } from "../ui/Badge";
import { cn, relativeTime } from "@/lib/utils";

export function NotificationsPopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { list, unreadCount, markAllRead, markRead, dismiss } = useNotifications();
  const mounted = useMounted();

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    if (open) document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative w-9 h-9 grid place-items-center rounded-lg text-ink-muted hover:text-ink hover:bg-white/5 transition-colors"
        aria-label="Notifications"
        suppressHydrationWarning
      >
        <Bell className="w-4 h-4" />
        {mounted && unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-severity-critical text-[10px] font-semibold text-white grid place-items-center">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-11 w-[360px] max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-bg-elevated shadow-glow overflow-hidden z-50 animate-fade-in">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <p className="text-sm font-medium">Notifications</p>
            <button
              onClick={markAllRead}
              disabled={unreadCount === 0}
              className="inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <CheckCheck className="w-3 h-3" />
              Mark all read
            </button>
          </div>

          <div className="max-h-[400px] overflow-y-auto">
            {list.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-ink-subtle">
                You're all caught up.
              </p>
            ) : (
              list.map((n) => (
                <div
                  key={n.id}
                  className={cn(
                    "group px-4 py-3 border-b border-border last:border-0 flex items-start gap-3",
                    !n.read && "bg-accent-soft/30"
                  )}
                >
                  <span
                    className={cn(
                      "mt-1.5 w-1.5 h-1.5 rounded-full shrink-0",
                      n.tone === "critical" && "bg-severity-critical",
                      n.tone === "warn" && "bg-severity-high",
                      n.tone === "info" && "bg-accent"
                    )}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-ink leading-snug">{n.title}</p>
                    <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">{n.body}</p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <span className="text-[11px] text-ink-subtle">
                        {relativeTime(n.createdAt)}
                      </span>
                      {n.href && (
                        <Link
                          href={n.href}
                          onClick={() => {
                            markRead(n.id);
                            setOpen(false);
                          }}
                          className="text-[11px] text-accent-glow hover:underline"
                        >
                          View
                        </Link>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => dismiss(n.id)}
                    className="opacity-0 group-hover:opacity-100 text-ink-subtle hover:text-ink p-1 rounded transition-all"
                    aria-label="Dismiss"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="border-t border-border px-4 py-2 bg-bg-panel/50">
            <Link
              href="/dashboard/alerts"
              onClick={() => setOpen(false)}
              className="text-xs text-ink-muted hover:text-ink transition-colors"
            >
              See all alerts →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
