"use client";

import { Bell, CheckCheck, X } from "lucide-react";
import Link from "next/link";
import { useNotifications } from "@/lib/auth";
import { useMounted } from "@/lib/hooks";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { relativeTime } from "@/lib/utils";

export default function AlertsPage() {
  const { list, unreadCount, markAllRead, markRead, dismiss } = useNotifications();
  const mounted = useMounted();

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wider text-ink-subtle">Alerts</p>
          <h1 className="text-2xl md:text-3xl font-semibold mt-1 tracking-tight">
            Alerts
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            {mounted && unreadCount > 0
              ? `${unreadCount} unread`
              : "You're all caught up."}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={markAllRead}
          disabled={!mounted || unreadCount === 0}
        >
          <CheckCheck className="w-3.5 h-3.5" />
          Mark all read
        </Button>
      </div>

      {!mounted ? null : list.length === 0 ? (
        <Card className="p-10 text-center">
          <Bell className="w-10 h-10 text-ink-subtle mx-auto mb-3" />
          <h3 className="text-lg font-medium">Nothing here yet.</h3>
          <p className="text-sm text-ink-muted mt-1">
            New CVE detections, scheduled rescans, and fix outcomes will show up here.
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden divide-y divide-border">
          {list.map((n) => (
            <div
              key={n.id}
              className={`px-5 py-4 flex gap-3 ${!n.read ? "bg-accent-soft/30" : ""}`}
            >
              <span
                className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${
                  n.tone === "critical"
                    ? "bg-severity-critical"
                    : n.tone === "warn"
                      ? "bg-severity-high"
                      : "bg-accent"
                }`}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-medium text-ink">{n.title}</p>
                  {!n.read && <Badge tone="accent">New</Badge>}
                </div>
                <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">{n.body}</p>
                <div className="mt-2 flex items-center gap-3 text-xs">
                  <span className="text-ink-subtle">{relativeTime(n.createdAt)}</span>
                  {n.href && (
                    <Link
                      href={n.href}
                      onClick={() => markRead(n.id)}
                      className="text-accent-glow hover:underline"
                    >
                      View
                    </Link>
                  )}
                  {!n.read && (
                    <button
                      onClick={() => markRead(n.id)}
                      className="text-ink-muted hover:text-ink"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </div>
              <button
                onClick={() => dismiss(n.id)}
                className="text-ink-subtle hover:text-ink p-1 rounded transition-colors"
                aria-label="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
