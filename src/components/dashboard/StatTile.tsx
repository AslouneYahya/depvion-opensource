import * as React from "react";
import { cn } from "@/lib/utils";
import { Card } from "../ui/Card";

export function StatTile({
  label,
  value,
  delta,
  trend = "flat",
  icon: Icon,
  accent,
}: {
  label: string;
  value: React.ReactNode;
  delta?: string;
  trend?: "up" | "down" | "flat";
  icon: React.ComponentType<{ className?: string }>;
  accent?: string;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div
          className="grid place-items-center w-9 h-9 rounded-lg bg-white/5 text-ink"
          style={accent ? { color: accent, background: `${accent}1a` } : undefined}
        >
          <Icon className="w-4 h-4" />
        </div>
        {delta && (
          <span
            className={cn(
              "text-xs font-medium",
              trend === "up" && "text-emerald-400",
              trend === "down" && "text-severity-critical",
              trend === "flat" && "text-ink-subtle"
            )}
          >
            {delta}
          </span>
        )}
      </div>
      <p className="text-xs text-ink-subtle uppercase tracking-wider">{label}</p>
      <p className="text-2xl font-semibold mt-1 tabular-nums">{value}</p>
    </Card>
  );
}
