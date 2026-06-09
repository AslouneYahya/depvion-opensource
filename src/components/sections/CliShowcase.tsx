"use client";

import { Check, Terminal } from "lucide-react";
import { Badge } from "../ui/Badge";
import { CopyButton } from "../ui/CopyButton";

const SAMPLE_OUTPUT = `$ curl -s https://depvion.com/api/scan -F file=@package.json

  🛡️  Depvion Scan
  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  Project: my-app
  Dependencies: 47 total
  Score: 62 / 100  (was 45 last scan)

  🔴 CRITICAL (2)
  ┌────────────────────────────────────────┐
  │ lodash@4.17.15                         │
  │ CVE-2021-23337  Command Injection      │
  │ → npm install lodash@4.17.21           │
  ├────────────────────────────────────────┤
  │ axios@0.21.0                           │
  │ CVE-2021-3749  ReDoS                   │
  │ → npm install axios@0.21.2             │
  └────────────────────────────────────────┘

  🟡 HIGH (3)  🟢 MEDIUM (7)  ⚪ LOW (1)`;

export function CliShowcase() {
  return (
    <section id="cli" className="relative">
      <div className="mx-auto max-w-7xl px-6 py-20 grid lg:grid-cols-2 gap-10 items-center">
        <div>
          <Badge tone="accent">API</Badge>
          <h2 className="mt-4 text-3xl md:text-4xl font-semibold tracking-tight text-gradient">
            Automated scans. No repo token.
          </h2>
          <p className="mt-4 text-ink-muted leading-relaxed">
            Create an API key and post a dependency manifest from CI, scripts,
            or internal tooling. The scanner does not need repository OAuth to
            return vulnerability results.
          </p>

          <div className="mt-6 space-y-2">
            {[
              { label: "curl", cmd: "curl -X POST https://depvion.com/api/scan -F file=@package.json" },
              { label: "json", cmd: "POST /api/scan { filename, content }" },
              { label: "auth", cmd: "Authorization: Bearer dp_live_..." },
            ].map((row) => (
              <InstallRow key={row.label} {...row} />
            ))}
          </div>

          <ul className="mt-8 space-y-2 text-sm text-ink-muted">
            {[
              "Multipart and JSON request support",
              "API keys for CI and internal tools",
              "Dashboard history for saved projects",
              "CycloneDX SBOM export from saved dependencies",
            ].map((bullet) => (
              <li key={bullet} className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                {bullet}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-border bg-bg-elevated overflow-hidden shadow-glow">
          <div className="flex items-center gap-2 px-4 py-2 border-b border-border bg-bg-panel">
            <span className="w-3 h-3 rounded-full bg-severity-critical/70" />
            <span className="w-3 h-3 rounded-full bg-severity-medium/70" />
            <span className="w-3 h-3 rounded-full bg-severity-ok/70" />
            <div className="ml-3 flex items-center gap-1.5 text-xs text-ink-subtle">
              <Terminal className="w-3 h-3" />
              ~/projects/my-app
            </div>
            <div className="ml-auto">
              <CopyButton value={SAMPLE_OUTPUT} label="terminal output" />
            </div>
          </div>
          <pre className="text-xs md:text-[13px] leading-relaxed font-mono p-5 overflow-x-auto text-ink whitespace-pre">
            {SAMPLE_OUTPUT}
          </pre>
        </div>
      </div>
    </section>
  );
}

function InstallRow({ label, cmd }: { label: string; cmd: string }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-bg-panel/60 px-3 py-2">
      <span className="text-xs uppercase tracking-wider text-ink-subtle w-10 shrink-0">
        {label}
      </span>
      <code className="font-mono text-sm text-ink flex-1 overflow-x-auto whitespace-nowrap">
        {cmd}
      </code>
      <CopyButton value={cmd} label={`${label} command`} />
    </div>
  );
}
