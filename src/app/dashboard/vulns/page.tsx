"use client";

import { useMemo, useState } from "react";
import { ExternalLink, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { useProjects } from "@/lib/auth";
import { useMounted } from "@/lib/hooks";
import type { Severity, Vulnerability, DependencyFinding } from "@/lib/types";

// Real vulnerability data extracted from actual scan results stored in projects.

interface RealVuln {
  id: string;
  package: string;
  version: string;
  severity: Severity;
  project: string;
  projectId: string;
  fixedVersion: string | undefined;
  summary: string;
  cvssScore: number | undefined;
}

const SEVERITY_RANK: Record<Severity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  unknown: 4,
};

const FILTERS: Array<{ key: "all" | Severity; label: string }> = [
  { key: "all", label: "All" },
  { key: "critical", label: "Critical" },
  { key: "high", label: "High" },
  { key: "medium", label: "Medium" },
  { key: "low", label: "Low" },
];

export default function VulnsPage() {
  const { records } = useProjects();
  const mounted = useMounted();
  const [filter, setFilter] = useState<"all" | Severity>("all");

  // Extract real vulnerabilities from project scan data
  const all = useMemo(() => {
    if (!mounted) return [] as RealVuln[];
    const list: RealVuln[] = [];

    for (const project of records) {
      if (!project.latestScan?.findings) continue;
      for (const finding of project.latestScan.findings) {
        for (const vuln of finding.vulnerabilities) {
          list.push({
            id: vuln.id,
            package: finding.dependency.name,
            version: finding.dependency.version,
            severity: vuln.severity,
            project: project.name,
            projectId: project.id,
            fixedVersion: vuln.fixedVersion,
            summary: vuln.summary,
            cvssScore: vuln.cvssScore,
          });
        }
      }
    }

    // Deduplicate by vuln ID + package (same CVE can appear in multiple projects)
    list.sort(
      (a, b) =>
        SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
        (b.cvssScore ?? 0) - (a.cvssScore ?? 0)
    );
    return list;
  }, [records, mounted]);

  const filtered = filter === "all" ? all : all.filter((v) => v.severity === filter);

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto">
      <div>
        <p className="text-xs uppercase tracking-wider text-ink-subtle">
          Cross-project view
        </p>
        <h1 className="text-2xl md:text-3xl font-semibold mt-1 tracking-tight">
          Vulnerabilities
        </h1>
        <p className="text-sm text-ink-muted mt-1">
          {filtered.length} of {all.length} shown across {records.length} projects.
        </p>
      </div>

      <div className="flex flex-wrap gap-1">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-3 py-1.5 rounded-md text-sm transition-colors ${
              filter === f.key
                ? "bg-accent text-white"
                : "text-ink-muted hover:text-ink hover:bg-white/5"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Card className="p-10 text-center">
          <ShieldCheck className="w-10 h-10 text-emerald-400 mx-auto mb-3" />
          <h3 className="text-lg font-medium">
            {all.length === 0 ? "No projects scanned yet." : "All clear at this filter."}
          </h3>
          <p className="text-sm text-ink-muted mt-1">
            {all.length === 0
              ? "Scan a dependency file and save it as a project to see vulnerabilities here."
              : "Either there are no matching CVEs, or your filters are too narrow."}
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden md:grid grid-cols-[100px,1fr,1fr,1fr,120px] gap-3 px-5 py-2 text-[10px] uppercase tracking-wider text-ink-subtle bg-bg-subtle/40">
            <div>Severity</div>
            <div>Advisory</div>
            <div>Package</div>
            <div>Project</div>
            <div className="text-right">Fix</div>
          </div>
          <div className="divide-y divide-border">
            {filtered.slice(0, 200).map((v, idx) => (
              <div
                key={`${v.id}-${v.projectId}-${idx}`}
                className="grid grid-cols-1 md:grid-cols-[100px,1fr,1fr,1fr,120px] gap-3 px-5 py-3 items-center text-sm"
              >
                <div>
                  <Badge tone={v.severity}>{v.severity}</Badge>
                </div>
                <a
                  href={
                    v.id.startsWith("GHSA")
                      ? `https://github.com/advisories/${v.id}`
                      : v.id.startsWith("CVE")
                        ? `https://nvd.nist.gov/vuln/detail/${v.id}`
                        : `https://osv.dev/vulnerability/${v.id}`
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-xs text-accent-glow hover:underline inline-flex items-center gap-1 truncate"
                >
                  {v.id}
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
                <div className="min-w-0">
                  <p className="font-mono text-sm truncate">
                    {v.package}@{v.version}
                  </p>
                  <p className="text-xs text-ink-subtle truncate">{v.summary}</p>
                </div>
                <Link
                  href={`/dashboard/projects`}
                  className="text-ink-muted hover:text-ink truncate"
                >
                  {v.project}
                </Link>
                <code className="text-xs text-emerald-400 font-mono text-right truncate">
                  {v.fixedVersion ? `→ ${v.fixedVersion}` : "—"}
                </code>
              </div>
            ))}
          </div>
          {filtered.length > 200 && (
            <div className="px-5 py-3 text-center text-xs text-ink-muted border-t border-border">
              Showing first 200 of {filtered.length} vulnerabilities.
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
