"use client";

import {
  AlertOctagon,
  Box,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingDown,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { StatTile } from "./StatTile";
import { ProjectsTable } from "./ProjectsTable";
import { ActivityFeed } from "./ActivityFeed";
import { Badge } from "../ui/Badge";
import { Card } from "../ui/Card";
import { Button } from "../ui/Button";
import { useToast } from "../ToastProvider";
import { exportSbom } from "@/lib/sbom";
import type { ProjectRecord } from "@/lib/server/projects";
import type { PublicUser } from "@/lib/server/auth";
import type { SavedProject } from "@/lib/store";

function toSaved(p: ProjectRecord): SavedProject {
  return {
    id: p.id,
    name: p.name,
    ecosystem: p.ecosystem,
    filename: p.filename,
    score: p.score,
    totalDeps: p.totalDeps,
    counts: p.counts,
    trend: p.trend,
    dependencies: p.dependencies,
    lastScannedAt: p.lastScannedAt,
    starred: p.starred,
    source: "imported",
  };
}

export function DashboardOverview({
  user,
  projects,
}: {
  user: PublicUser;
  projects: ProjectRecord[];
}) {
  const router = useRouter();
  const toast = useToast();
  const totals = projects.reduce(
    (acc, p) => {
      acc.crit += p.counts.critical;
      acc.high += p.counts.high;
      acc.med += p.counts.medium;
      acc.low += p.counts.low;
      acc.deps += p.totalDeps;
      acc.score += p.score;
      return acc;
    },
    { crit: 0, high: 0, med: 0, low: 0, deps: 0, score: 0 }
  );
  const avgScore =
    projects.length === 0 ? 0 : Math.round(totals.score / projects.length);
  const totalVulns = totals.crit + totals.high + totals.med + totals.low;
  const savedList = projects.map(toSaved);

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wider text-ink-subtle">
            Workspace
          </p>
          <h1 className="text-2xl md:text-3xl font-semibold mt-1 tracking-tight">
            Welcome back, {user.name}.
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            {projects.length} projects tracked
            {projects.length > 0 ? " · last rescan ran recently." : "."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (savedList.length === 0) {
                toast.error("No projects yet", "Save a scan first.");
                return;
              }
              exportSbom(savedList);
              toast.success(
                "SBOM exported",
                `CycloneDX bundle for ${savedList.length} projects downloaded.`
              );
            }}
          >
            Export SBOM
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => router.push("/dashboard/scan")}
          >
            <Sparkles className="w-3.5 h-3.5" />
            New scan
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatTile
          label="Avg health score"
          value={`${avgScore} / 100`}
          icon={ShieldCheck}
          accent="#22c55e"
          delta={projects.length > 0 ? "across all projects" : "no data yet"}
          trend="flat"
        />
        <StatTile
          label="Total vulnerabilities"
          value={totalVulns}
          icon={ShieldAlert}
          accent="#ff8a3d"
          delta={projects.length > 0 ? "live from OSV.dev" : "no data yet"}
          trend="flat"
        />
        <StatTile
          label="Critical CVEs"
          value={totals.crit}
          icon={AlertOctagon}
          accent="#ff4d6d"
          delta={totals.crit > 0 ? "needs review" : "clear"}
          trend={totals.crit > 0 ? "down" : "flat"}
        />
        <StatTile
          label="Dependencies"
          value={totals.deps}
          icon={Box}
          accent="#7c5cff"
          delta={`across ${projects.length} projects`}
          trend="flat"
        />
      </div>

      <Card className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-3 border-accent/30 bg-accent-soft/30">
        <div className="flex items-start gap-3">
          <div className="grid place-items-center w-9 h-9 rounded-lg bg-accent text-white shrink-0">
            <TrendingDown className="w-4 h-4" />
          </div>
          <div>
            <p className="text-sm font-medium">
              Reachability analysis is not active in this build.
            </p>
            <p className="text-xs text-ink-muted mt-0.5">
              Current scans match manifest dependencies against OSV.dev and do not inspect source imports.
            </p>
          </div>
        </div>
        <Badge tone="neutral">Planned</Badge>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr,380px] gap-6">
        <ProjectsTable projects={savedList} />
        <ActivityFeed limit={6} />
      </div>
    </div>
  );
}
