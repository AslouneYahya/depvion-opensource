"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  PlusCircle,
  RotateCw,
  Star,
  Trash2,
} from "lucide-react";
import { Card } from "../ui/Card";
import type { ActivityRecord } from "@/lib/server/activities";

const KIND_META: Record<
  ActivityRecord["kind"],
  { icon: typeof Activity; tone: string }
> = {
  scan_created: {
    icon: PlusCircle,
    tone: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
  },
  scan_rescanned: {
    icon: RotateCw,
    tone: "text-accent-glow bg-accent-soft border-accent/30",
  },
  project_starred: {
    icon: Star,
    tone: "text-amber-400 bg-amber-500/10 border-amber-500/30",
  },
  project_deleted: {
    icon: Trash2,
    tone: "text-severity-critical bg-severity-critical/10 border-severity-critical/30",
  },
};

export function ActivityFeed({ limit }: { limit?: number } = {}) {
  const [items, setItems] = useState<ActivityRecord[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/activities", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { activities: [] }))
      .then((data: { activities: ActivityRecord[] }) => {
        if (!cancelled) setItems(data.activities ?? []);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const visible = limit && items ? items.slice(0, limit) : items;

  return (
    <Card>
      <div className="px-5 py-4 border-b border-border">
        <h3 className="font-medium text-ink">Recent activity</h3>
        <p className="text-xs text-ink-muted mt-0.5">
          Scans, fixes, and alerts will appear here.
        </p>
      </div>

      {visible === null ? (
        <div className="px-5 py-12 text-center">
          <Activity className="w-8 h-8 text-ink-subtle mx-auto mb-3 animate-pulse" />
          <p className="text-sm text-ink-muted">Loading activity…</p>
        </div>
      ) : visible.length === 0 ? (
        <div className="px-5 py-12 text-center">
          <Activity className="w-8 h-8 text-ink-subtle mx-auto mb-3" />
          <p className="text-sm text-ink-muted">No activity yet.</p>
          <p className="text-xs text-ink-subtle mt-1">
            Upload a dependency file to get started.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {visible.map((a) => {
            const meta = KIND_META[a.kind];
            const Icon = meta?.icon ?? Activity;
            return (
              <li key={a.id} className="px-5 py-3 flex items-start gap-3">
                <span
                  className={`grid place-items-center w-8 h-8 rounded-lg border shrink-0 ${
                    meta?.tone ?? "text-ink-subtle bg-white/5 border-border"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  {a.projectId ? (
                    <Link
                      href={`/dashboard/projects/${a.projectId}`}
                      className="text-sm font-medium text-ink hover:text-accent-glow transition-colors"
                    >
                      {a.title}
                    </Link>
                  ) : (
                    <p className="text-sm font-medium text-ink">{a.title}</p>
                  )}
                  {a.detail && (
                    <p className="text-xs text-ink-muted mt-0.5 truncate">
                      {a.detail}
                    </p>
                  )}
                </div>
                <time
                  dateTime={a.createdAt}
                  className="text-xs text-ink-subtle shrink-0"
                  title={new Date(a.createdAt).toLocaleString()}
                >
                  {timeAgo(a.createdAt)}
                </time>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function timeAgo(iso: string): string {
  const t = new Date(iso).getTime();
  const diff = Date.now() - t;
  const min = Math.round(diff / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const d = Math.round(hr / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}
