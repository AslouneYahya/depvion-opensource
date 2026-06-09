"use client";

import { useMemo, useState } from "react";
import {
  ChevronRight,
  ExternalLink,
  Filter,
  Search,
  ShieldCheck,
} from "lucide-react";
import type {
  DependencyFinding,
  ScanResult,
  Severity,
  Vulnerability,
} from "@/lib/types";
import { Badge } from "../ui/Badge";
import { Card } from "../ui/Card";
import { CopyButton } from "../ui/CopyButton";
import { cn } from "@/lib/utils";

type Filter = "all" | "vulnerable" | "clean";
type SeverityFilter = "all" | Severity;

interface ResolvedRow {
  name: string;
  version: string;
  scope: string;
  worstSeverity: Severity | "ok";
  vulnerabilities: Vulnerability[];
}

const SEVERITY_RANK: Record<Severity | "ok", number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  unknown: 4,
  ok: 5,
};

const SEVERITY_LABEL: Record<Severity, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
  unknown: "Unknown",
};

function buildRows(scan: ScanResult): ResolvedRow[] {
  const findingByDep = new Map(
    scan.findings.map((f) => [`${f.dependency.name}@${f.dependency.version}`, f])
  );
  const deps = scan.dependencies?.length
    ? scan.dependencies
    : scan.findings.map((f) => f.dependency);

  const rows: ResolvedRow[] = deps.map((dep) => {
    const finding = findingByDep.get(`${dep.name}@${dep.version}`);
    return {
      name: dep.name,
      version: dep.version,
      scope: dep.scope ?? "—",
      worstSeverity:
        finding?.vulnerabilities[0]?.severity ?? "ok",
      vulnerabilities: finding?.vulnerabilities ?? [],
    };
  });

  rows.sort(
    (a, b) =>
      SEVERITY_RANK[a.worstSeverity] - SEVERITY_RANK[b.worstSeverity] ||
      a.name.localeCompare(b.name)
  );
  return rows;
}

export function DependencyTable({ scan }: { scan: ScanResult }) {
  const [filter, setFilter] = useState<Filter>("vulnerable");
  const [sevFilter, setSevFilter] = useState<SeverityFilter>("all");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  const rows = useMemo(() => buildRows(scan), [scan]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (filter === "vulnerable" && r.vulnerabilities.length === 0) return false;
      if (filter === "clean" && r.vulnerabilities.length > 0) return false;
      if (sevFilter !== "all" && r.worstSeverity !== sevFilter) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        if (
          !r.name.toLowerCase().includes(q) &&
          !r.version.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [rows, filter, sevFilter, query]);

  const cleanCount = rows.filter((r) => r.vulnerabilities.length === 0).length;

  return (
    <Card className="overflow-hidden">
      <div className="px-5 py-4 border-b border-border flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h3 className="font-medium text-ink">Dependencies</h3>
          <p className="text-xs text-ink-muted mt-0.5">
            {scan.dependencyCount} total · {rows.length} with vulnerabilities ·{" "}
            {cleanCount > 0 ? `${cleanCount} clean` : "all flagged"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink-subtle" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter packages..."
              className="pl-8 pr-3 h-8 w-48 rounded-md bg-bg-elevated border border-border focus:border-border-strong outline-none text-xs"
            />
          </div>
        </div>
      </div>

      <div className="px-5 py-2 border-b border-border bg-bg-subtle/40 flex flex-wrap items-center gap-1">
        <Filter className="w-3 h-3 text-ink-subtle ml-1 mr-1" />
        {(["vulnerable", "all", "clean"] as Filter[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              "px-2.5 py-1 rounded-md text-[11px] uppercase tracking-wider transition-colors",
              filter === f
                ? "bg-accent text-white"
                : "text-ink-muted hover:text-ink hover:bg-white/5"
            )}
          >
            {f}
          </button>
        ))}
        <span className="w-px h-4 bg-border mx-1" />
        {(["all", "critical", "high", "medium", "low"] as SeverityFilter[]).map(
          (s) => (
            <button
              key={s}
              onClick={() => setSevFilter(s)}
              className={cn(
                "px-2.5 py-1 rounded-md text-[11px] uppercase tracking-wider transition-colors",
                sevFilter === s
                  ? "bg-white/10 text-ink"
                  : "text-ink-muted hover:text-ink hover:bg-white/5"
              )}
            >
              {s}
            </button>
          )
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="px-5 py-12 text-center">
          <ShieldCheck className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
          <p className="text-sm text-ink-muted">
            No dependencies match these filters.
          </p>
        </div>
      ) : (
        <>
          <div className="hidden md:grid grid-cols-[36px,1fr,140px,120px,1fr,40px] gap-3 px-5 py-2 text-[10px] uppercase tracking-wider text-ink-subtle bg-bg-subtle/40 border-b border-border">
            <div></div>
            <div>Package</div>
            <div>Version</div>
            <div>Severity</div>
            <div>Issue</div>
            <div></div>
          </div>

          <div className="divide-y divide-border">
            {filtered.map((row) => (
              <DepRow
                key={`${row.name}@${row.version}`}
                row={row}
                ecosystem={scan.ecosystem}
                expanded={expanded === `${row.name}@${row.version}`}
                onToggle={() =>
                  setExpanded((prev) =>
                    prev === `${row.name}@${row.version}`
                      ? null
                      : `${row.name}@${row.version}`
                  )
                }
              />
            ))}
          </div>
        </>
      )}
    </Card>
  );
}

function DepRow({
  row,
  ecosystem,
  expanded,
  onToggle,
}: {
  row: ResolvedRow;
  ecosystem: string;
  expanded: boolean;
  onToggle: () => void;
}) {
  const top = row.vulnerabilities[0];
  const fixCommand = buildFixCommand(ecosystem, row.name, top?.fixedVersion);

  return (
    <div>
      <button
        onClick={onToggle}
        disabled={row.vulnerabilities.length === 0}
        className={cn(
          "w-full grid grid-cols-1 md:grid-cols-[36px,1fr,140px,120px,1fr,40px] gap-3 px-5 py-3 items-center text-left text-sm",
          row.vulnerabilities.length > 0
            ? "hover:bg-white/3 transition-colors cursor-pointer"
            : "cursor-default"
        )}
      >
        <div className="hidden md:flex">
          {row.vulnerabilities.length > 0 ? (
            <ChevronRight
              className={cn(
                "w-4 h-4 text-ink-subtle transition-transform",
                expanded && "rotate-90"
              )}
            />
          ) : (
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400/60 mx-auto" />
          )}
        </div>
        <div className="min-w-0">
          <code className="font-mono text-sm">{row.name}</code>
          <p className="text-xs text-ink-subtle capitalize">{row.scope}</p>
        </div>
        <code className="font-mono text-xs text-ink-muted truncate">{row.version}</code>
        <div>
          {row.vulnerabilities.length > 0 ? (
            <Badge tone={row.worstSeverity as Severity}>
              {SEVERITY_LABEL[row.worstSeverity as Severity]}
            </Badge>
          ) : (
            <Badge tone="success">Clean</Badge>
          )}
        </div>
        <div className="text-xs text-ink-muted truncate">
          {row.vulnerabilities.length === 0
            ? "No known issues"
            : row.vulnerabilities.length === 1
              ? top?.summary
              : `${row.vulnerabilities.length} issues — top: ${top?.summary}`}
        </div>
        <div></div>
      </button>

      {expanded && row.vulnerabilities.length > 0 && (
        <div className="px-5 pb-4 space-y-3 bg-bg-subtle/40 border-t border-border">
          {fixCommand && (
            <div className="flex items-center gap-2 mt-3 rounded-md border border-border bg-bg-elevated px-3 py-2">
              <code className="font-mono text-xs text-emerald-400 flex-1 truncate">
                {fixCommand}
              </code>
              <CopyButton value={fixCommand} label="fix command" />
            </div>
          )}
          {row.vulnerabilities.map((v) => (
            <VulnDetail key={v.id} v={v} />
          ))}
        </div>
      )}
    </div>
  );
}

function VulnDetail({ v }: { v: Vulnerability }) {
  return (
    <div className="rounded-md border border-border bg-bg-panel/50 p-4">
      <div className="flex items-center gap-2 flex-wrap mb-2">
        <Badge tone={v.severity}>
          {SEVERITY_LABEL[v.severity]}
          {v.cvssScore !== undefined && ` · ${v.cvssScore.toFixed(1)}`}
        </Badge>
        <a
          href={
            v.id.startsWith("CVE")
              ? `https://nvd.nist.gov/vuln/detail/${v.id}`
              : `https://github.com/advisories/${v.id}`
          }
          target="_blank"
          rel="noreferrer"
          className="font-mono text-xs text-accent-glow hover:underline inline-flex items-center gap-1"
        >
          {v.id}
          <ExternalLink className="w-3 h-3" />
        </a>
        {v.aliases?.slice(0, 2).map((a) => (
          <code key={a} className="font-mono text-[11px] text-ink-subtle">
            {a}
          </code>
        ))}
      </div>
      <p className="text-sm text-ink leading-relaxed">{v.summary}</p>
      {v.fixedVersion && (
        <p className="text-xs text-emerald-400 font-mono mt-2">
          → fix in {v.fixedVersion}
        </p>
      )}
      {v.details && (
        <p className="text-xs text-ink-muted leading-relaxed mt-2 line-clamp-4 whitespace-pre-wrap">
          {v.details}
        </p>
      )}
    </div>
  );
}

function buildFixCommand(
  ecosystem: string,
  name: string,
  fixedVersion?: string
): string | null {
  if (!fixedVersion) return null;
  switch (ecosystem) {
    case "npm":
      return `npm install ${name}@${fixedVersion}`;
    case "PyPI":
      return `pip install ${name}==${fixedVersion}`;
    case "Maven":
      return `# Update <version> to ${fixedVersion} for ${name}`;
    case "Packagist":
      return `composer require ${name}:${fixedVersion}`;
    case "crates.io":
      return `cargo update -p ${name} --precise ${fixedVersion}`;
    default:
      return `# Upgrade ${name} to ${fixedVersion}`;
  }
}
