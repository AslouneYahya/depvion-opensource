import { Check, Minus, X } from "lucide-react";
import { COMPARISON } from "@/content/marketing";
import { Badge } from "../ui/Badge";

function Cell({ value }: { value: any }) {
  if (value === true) {
    return <Check className="w-4 h-4 text-emerald-400 mx-auto" />;
  }
  if (value === false) {
    return <X className="w-4 h-4 text-ink-subtle mx-auto" />;
  }
  if (value === "n/a") {
    return <Minus className="w-4 h-4 text-ink-subtle mx-auto" />;
  }
  return (
    <span className="block text-xs text-ink-muted text-center capitalize">
      {String(value)}
    </span>
  );
}

export function Comparison() {
  return (
    <section className="relative">
      <div className="mx-auto max-w-7xl px-6 py-24">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <Badge tone="accent">vs. the field</Badge>
          <h2 className="mt-4 text-3xl md:text-4xl font-semibold tracking-tight text-gradient">
            Honest comparison. No marketing massage.
          </h2>
          <p className="mt-3 text-ink-muted">
            Every other tool here is a great product. Here's where we
            structurally differ.
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-bg-elevated">
              <tr>
                <th className="text-left px-5 py-4 font-medium text-ink">Capability</th>
                <th className="px-3 py-4 text-center font-semibold text-accent-glow">
                  Depvion
                </th>
                <th className="px-3 py-4 text-center font-medium text-ink-muted">Snyk</th>
                <th className="px-3 py-4 text-center font-medium text-ink-muted">
                  Dependabot
                </th>
                <th className="px-3 py-4 text-center font-medium text-ink-muted">Socket</th>
                <th className="px-3 py-4 text-center font-medium text-ink-muted">Aikido</th>
              </tr>
            </thead>
            <tbody>
              {COMPARISON.map((row, i) => (
                <tr
                  key={row.feat}
                  className={i % 2 === 0 ? "bg-bg-subtle/40" : ""}
                >
                  <td className="px-5 py-3 text-ink-muted">{row.feat}</td>
                  <td className="px-3 py-3 bg-accent-soft/30">
                    <Cell value={row.us} />
                  </td>
                  <td className="px-3 py-3">
                    <Cell value={row.snyk} />
                  </td>
                  <td className="px-3 py-3">
                    <Cell value={row.dependabot} />
                  </td>
                  <td className="px-3 py-3">
                    <Cell value={row.socket} />
                  </td>
                  <td className="px-3 py-3">
                    <Cell value={row.aikido} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
