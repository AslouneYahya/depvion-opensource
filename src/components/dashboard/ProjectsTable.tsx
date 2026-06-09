"use client";

import { useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  FileCode2,
  MoreHorizontal,
  RefreshCw,
  Star,
  Trash2,
} from "lucide-react";
import type { SavedProject as Project } from "@/lib/store";
import { Badge } from "../ui/Badge";
import { Card } from "../ui/Card";
import { Sparkline } from "./Sparkline";
import { cn, relativeTime } from "@/lib/utils";
import { useProjects } from "@/lib/auth";
import { useToast } from "../ToastProvider";
import { useMounted } from "@/lib/hooks";

function severityColor(score: number): string {
  if (score >= 80) return "#22c55e";
  if (score >= 50) return "#f5b400";
  if (score >= 25) return "#ff8a3d";
  return "#ff4d6d";
}

export function ProjectsTable({ projects }: { projects?: Project[] }) {
  const { projects: live, star, rescan, remove } = useProjects();
  const mounted = useMounted();
  const data = projects ?? (mounted ? live : []);
  const router = useRouter();
  const toast = useToast();

  return (
    <Card className="overflow-hidden">
      <div className="px-5 py-4 border-b border-border flex items-center justify-between">
        <div>
          <h3 className="font-medium text-ink">Projects</h3>
          <p className="text-xs text-ink-muted mt-0.5">
            {data.length} tracked · auto-rescanned daily
          </p>
        </div>
        <button
          onClick={() => router.push("/dashboard/projects")}
          className="text-xs text-accent-glow hover:underline"
        >
          View all →
        </button>
      </div>

      <div className="divide-y divide-border">
        <div className="hidden md:grid grid-cols-[1fr,100px,140px,180px,80px,40px] gap-4 px-5 py-2 text-[10px] uppercase tracking-wider text-ink-subtle bg-bg-subtle/40">
          <div>Project</div>
          <div className="text-right">Score</div>
          <div className="text-right">Vulns</div>
          <div>14-day trend</div>
          <div className="text-right">Updated</div>
          <div />
        </div>

        {data.length === 0 ? (
          <div className="px-5 py-12 text-center text-sm text-ink-subtle">
            No projects yet. Drop a file on the home page demo to add one.
          </div>
        ) : (
          data.map((p) => {
            const totalVulns =
              p.counts.critical + p.counts.high + p.counts.medium + p.counts.low;
            const tone = severityColor(p.score);

            return (
              <div
                key={p.id}
                onClick={() => router.push(`/dashboard/projects/${p.id}`)}
                className="grid grid-cols-1 md:grid-cols-[1fr,100px,140px,180px,80px,40px] gap-4 px-5 py-4 items-center hover:bg-white/3 transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      star(p.id);
                      toast.info(p.starred ? "Unstarred" : "Starred", p.name);
                    }}
                    className="p-0.5 -ml-0.5 shrink-0"
                    aria-label="Star project"
                  >
                    <Star
                      className={cn(
                        "w-3.5 h-3.5 transition-colors",
                        p.starred
                          ? "fill-amber-300 text-amber-300"
                          : "text-ink-subtle hover:text-amber-300"
                      )}
                    />
                  </button>
                  <div className="grid place-items-center w-8 h-8 rounded-lg bg-white/5 text-ink-muted shrink-0">
                    <FileCode2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{p.name}</p>
                    <p className="text-xs text-ink-subtle truncate font-mono">
                      {p.ecosystem} · {p.filename}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span
                    className="inline-flex items-center justify-center w-12 h-7 rounded-md font-medium text-sm tabular-nums"
                    style={{ background: `${tone}22`, color: tone }}
                  >
                    {p.score}
                  </span>
                </div>

                <div className="flex items-center justify-end gap-1 flex-wrap">
                  {p.counts.critical > 0 && (
                    <Badge tone="critical">{p.counts.critical}C</Badge>
                  )}
                  {p.counts.high > 0 && <Badge tone="high">{p.counts.high}H</Badge>}
                  {p.counts.medium > 0 && (
                    <Badge tone="medium">{p.counts.medium}M</Badge>
                  )}
                  {totalVulns === 0 && <Badge tone="success">Clean</Badge>}
                </div>

                <div>
                  <Sparkline values={p.trend} stroke={tone} />
                </div>

                <div className="flex items-center justify-end gap-2 text-xs text-ink-subtle">
                  <span>{relativeTime(p.lastScannedAt)}</span>
                </div>

                <RowMenu
                  onRescan={() => {
                    rescan(p.id);
                    toast.success("Rescan queued", p.name);
                  }}
                  onDelete={() => {
                    remove(p.id);
                    toast.info("Project deleted", p.name);
                  }}
                />
              </div>
            );
          })
        )}
      </div>
    </Card>
  );
}

function RowMenu({
  onRescan,
  onDelete,
}: {
  onRescan: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    if (open) document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  return (
    <div ref={ref} className="relative justify-self-end">
      <button
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="opacity-0 group-hover:opacity-100 data-[open=true]:opacity-100 p-1.5 rounded text-ink-subtle hover:text-ink hover:bg-white/5 transition-all"
        data-open={open}
        aria-label="Project actions"
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>
      {open && (
        <div
          className="absolute right-0 top-9 w-44 rounded-xl border border-border bg-bg-elevated shadow-glow overflow-hidden z-20 animate-fade-in"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              onRescan();
              setOpen(false);
            }}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-ink-muted hover:text-ink hover:bg-white/3 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Rescan now
          </button>
          <button
            onClick={() => {
              onDelete();
              setOpen(false);
            }}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-severity-critical hover:bg-severity-critical/10 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete project
          </button>
        </div>
      )}
    </div>
  );
}
