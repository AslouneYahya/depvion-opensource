"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Download,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Star,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import type { ProjectRecord } from "@/lib/server/projects";
import { useToast } from "@/components/ToastProvider";
import { useSession } from "@/lib/auth";
import { exportProjectSbom } from "@/lib/sbom";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Sparkline } from "@/components/dashboard/Sparkline";
import { DependencyTable } from "@/components/dashboard/DependencyTable";
import { relativeTime } from "@/lib/utils";

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { user, isLoading: sessionLoading } = useSession();

  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"rescan" | "delete" | "star" | null>(null);

  useEffect(() => {
    if (sessionLoading) return;
    if (!user) {
      router.push(`/signin?next=/dashboard/projects/${id}`);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/projects/${id}`, { cache: "no-store" });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error ?? `HTTP ${res.status}`);
        }
        const data = (await res.json()) as { project: ProjectRecord };
        if (!cancelled) setProject(data.project);
      } catch (err) {
        if (!cancelled) setError((err as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, user, sessionLoading, router]);

  if (sessionLoading || loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-ink-subtle" />
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="max-w-xl mx-auto py-20 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-ink-subtle mx-auto" />
        <h1 className="text-xl font-medium">Project not found</h1>
        <p className="text-sm text-ink-muted">{error ?? "It may have been deleted."}</p>
        <Link
          href="/dashboard/projects"
          className="text-accent-glow hover:underline text-sm"
        >
          Back to projects →
        </Link>
      </div>
    );
  }

  const totalVulns =
    project.counts.critical +
    project.counts.high +
    project.counts.medium +
    project.counts.low;

  const handleRescan = async () => {
    setBusy("rescan");
    try {
      const res = await fetch(`/api/projects/${project.id}/rescan`, {
        method: "POST",
      });
      const data = (await res.json()) as { project?: ProjectRecord; error?: string };
      if (!res.ok || !data.project) throw new Error(data.error ?? "Rescan failed.");
      setProject(data.project);
      toast.success("Rescan complete", project.name);
    } catch (err) {
      toast.error("Rescan failed", (err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const handleStar = async () => {
    setBusy("star");
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ starred: !project.starred }),
      });
      const data = (await res.json()) as { project?: ProjectRecord };
      if (data.project) setProject(data.project);
    } finally {
      setBusy(null);
    }
  };

  const handleDelete = async () => {
    if (
      !window.confirm(
        `Delete ${project.name}? This will remove its scan history.`
      )
    )
      return;
    setBusy("delete");
    try {
      await fetch(`/api/projects/${project.id}`, { method: "DELETE" });
      toast.info("Project deleted");
      router.push("/dashboard/projects");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto">
      <Link
        href="/dashboard/projects"
        className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        All projects
      </Link>

      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={handleStar}
            disabled={busy !== null}
            className="p-1 disabled:opacity-50"
            aria-label="Star project"
          >
            <Star
              className={
                project.starred
                  ? "w-5 h-5 fill-amber-300 text-amber-300"
                  : "w-5 h-5 text-ink-subtle hover:text-amber-300 transition-colors"
              }
            />
          </button>
          <div className="min-w-0">
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight truncate">
              {project.name}
            </h1>
            <p className="text-sm text-ink-muted font-mono mt-1">
              {project.ecosystem} · {project.filename} · last scan{" "}
              {relativeTime(project.lastScannedAt)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRescan}
            disabled={busy !== null}
          >
            {busy === "rescan" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            Rescan
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              exportProjectSbom({
                ...project,
                source: "imported",
              } as never);
              toast.success("SBOM exported", `${project.name}.cdx.json`);
            }}
          >
            <Download className="w-3.5 h-3.5" />
            Export SBOM
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleDelete}
            disabled={busy !== null}
            className="text-severity-critical hover:bg-severity-critical/10"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="p-5">
          <p className="text-xs uppercase tracking-wider text-ink-subtle">Health score</p>
          <p className="text-3xl font-semibold mt-2">{project.score}/100</p>
          <div className="mt-3">
            <Sparkline values={project.trend} stroke="#7c5cff" />
          </div>
        </Card>
        <Card className="p-5">
          <p className="text-xs uppercase tracking-wider text-ink-subtle">Dependencies</p>
          <p className="text-3xl font-semibold mt-2">{project.totalDeps}</p>
          <p className="text-xs text-ink-muted mt-1">total tracked</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs uppercase tracking-wider text-ink-subtle">Vulnerabilities</p>
          <p className="text-3xl font-semibold mt-2">{totalVulns}</p>
          <div className="flex flex-wrap gap-1 mt-2">
            {project.counts.critical > 0 && (
              <Badge tone="critical">{project.counts.critical} critical</Badge>
            )}
            {project.counts.high > 0 && (
              <Badge tone="high">{project.counts.high} high</Badge>
            )}
            {project.counts.medium > 0 && (
              <Badge tone="medium">{project.counts.medium} medium</Badge>
            )}
            {project.counts.low > 0 && (
              <Badge tone="low">{project.counts.low} low</Badge>
            )}
            {totalVulns === 0 && <Badge tone="success">Clean</Badge>}
          </div>
        </Card>
        <Card className="p-5">
          <p className="text-xs uppercase tracking-wider text-ink-subtle">Scan time</p>
          <p className="text-3xl font-semibold mt-2">
            {(project.latestScan.durationMs / 1000).toFixed(1)}s
          </p>
          <p className="text-xs text-ink-muted mt-1">
            against OSV.dev
          </p>
        </Card>
      </div>

      <DependencyTable scan={project.latestScan} />

      <Card className="p-6">
        <h2 className="font-medium mb-1">Trend (14 days)</h2>
        <p className="text-xs text-ink-muted mb-4">
          Daily score, recomputed at every rescan.
        </p>
        <Sparkline
          values={project.trend}
          stroke="#7c5cff"
          width={800}
          height={120}
        />
      </Card>
    </div>
  );
}
