"use client";

import { useState } from "react";
import {
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  RotateCcw,
  Shield,
  ShieldCheck,
} from "lucide-react";
import type { ScanResult, Severity, Vulnerability } from "@/lib/types";
import { Badge } from "./ui/Badge";
import { Button } from "./ui/Button";
import { Card } from "./ui/Card";
import { cn, formatNumber } from "@/lib/utils";

const SEVERITY_LABEL: Record<Severity, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
  unknown: "Unknown",
};

function ScoreRing({ score }: { score: number }) {
  const radius = 36;
  const circ = 2 * Math.PI * radius;
  const dash = (score / 100) * circ;
  const tone =
    score >= 80
      ? "#22c55e"
      : score >= 50
        ? "#f5b400"
        : score >= 25
          ? "#ff8a3d"
          : "#ff4d6d";
  return (
    <div className="relative w-24 h-24">
      <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="8"
        />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={tone}
          strokeWidth="8"
          strokeDasharray={`${dash} ${circ - dash}`}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <div className="text-center">
          <div className="text-2xl font-semibold">{score}</div>
          <div className="text-[10px] uppercase tracking-wider text-ink-subtle">
            score
          </div>
        </div>
      </div>
    </div>
  );
}

function VulnRow({ v, packageName }: { v: Vulnerability; packageName: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-border last:border-0">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-start gap-3 py-3 px-4 text-left hover:bg-white/3 transition-colors"
      >
        <Badge tone={v.severity} className="mt-0.5 shrink-0">
          {SEVERITY_LABEL[v.severity]}
          {v.cvssScore !== undefined && ` · ${v.cvssScore.toFixed(1)}`}
        </Badge>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <code className="font-mono text-sm text-accent-glow">{v.id}</code>
            {v.aliases?.slice(0, 2).map((a) => (
              <code key={a} className="font-mono text-xs text-ink-subtle">
                {a}
              </code>
            ))}
          </div>
          <p className="text-sm text-ink-muted mt-1 line-clamp-2">{v.summary}</p>
          {v.fixedVersion && (
            <p className="text-xs text-emerald-400 mt-1.5 font-mono">
              → fix: upgrade {packageName} to {v.fixedVersion}
            </p>
          )}
        </div>
        <ChevronRight
          className={cn(
            "w-4 h-4 text-ink-subtle mt-1 shrink-0 transition-transform",
            open && "rotate-90"
          )}
        />
      </button>
      {open && (
        <div className="px-4 pb-4 -mt-1 text-sm text-ink-muted space-y-2">
          {v.details && (
            <p className="leading-relaxed whitespace-pre-wrap line-clamp-6">
              {v.details}
            </p>
          )}
          {v.references && v.references.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2">
              {v.references.slice(0, 5).map((ref) => (
                <a
                  key={ref.url}
                  href={ref.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs inline-flex items-center gap-1 text-ink-muted hover:text-accent-glow transition-colors"
                >
                  {ref.type ?? "link"} <ExternalLink className="w-3 h-3" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function ScanResultView({
  result,
  onReset,
  onSave,
}: {
  result: ScanResult;
  onReset: () => void;
  onSave?: () => void;
}) {
  const total =
    result.counts.critical +
    result.counts.high +
    result.counts.medium +
    result.counts.low +
    result.counts.unknown;

  return (
    <div className="animate-fade-in space-y-6">
      <Card className="p-6 md:p-8 flex flex-col md:flex-row gap-6 md:items-center md:justify-between">
        <div className="flex items-center gap-5">
          <ScoreRing score={result.score} />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-xl font-semibold font-mono">
                {result.filename}
              </h3>
              <Badge tone="accent">{result.ecosystem}</Badge>
            </div>
            <p className="text-sm text-ink-muted mt-1">
              {formatNumber(result.dependencyCount)} dependencies scanned in{" "}
              {(result.durationMs / 1000).toFixed(1)}s · {total} vulnerabilities
              found
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(["critical", "high", "medium", "low"] as Severity[]).map((s) =>
                result.counts[s] > 0 ? (
                  <Badge key={s} tone={s}>
                    {result.counts[s]} {SEVERITY_LABEL[s]}
                  </Badge>
                ) : null
              )}
              {total === 0 && (
                <Badge tone="success">
                  <CheckCircle2 className="w-3 h-3" /> No known vulnerabilities
                </Badge>
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={onReset}>
            <RotateCcw className="w-3.5 h-3.5" />
            Scan another file
          </Button>
          <Button variant="primary" size="sm" onClick={onSave}>
            <ShieldCheck className="w-3.5 h-3.5" />
            Save to dashboard
          </Button>
        </div>
      </Card>

      {result.findings.length === 0 ? (
        <Card className="p-10 text-center">
          <Shield className="w-10 h-10 text-emerald-400 mx-auto mb-3" />
          <h4 className="text-lg font-medium">All clear.</h4>
          <p className="text-sm text-ink-muted mt-1">
            No known vulnerabilities matched your dependencies. Re-run the scan
            after each dependency update — new CVEs are filed daily.
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {result.findings.map((f) => (
            <Card key={`${f.dependency.name}@${f.dependency.version}`}>
              <div className="px-4 py-3 flex items-start gap-3 border-b border-border">
                <div className="grid place-items-center w-8 h-8 rounded-lg bg-white/5 text-ink-muted text-xs font-semibold shrink-0">
                  {f.vulnerabilities.length}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <code className="font-mono text-sm">{f.dependency.name}</code>
                    <code className="font-mono text-xs text-ink-subtle">
                      @{f.dependency.version}
                    </code>
                    {f.dependency.scope && (
                      <Badge tone="neutral" className="capitalize">
                        {f.dependency.scope}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
              <div>
                {f.vulnerabilities.map((v) => (
                  <VulnRow key={v.id} v={v} packageName={f.dependency.name} />
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
