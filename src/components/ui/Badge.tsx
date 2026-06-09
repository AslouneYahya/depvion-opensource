import * as React from "react";
import { cn } from "@/lib/utils";
import type { Severity } from "@/lib/types";

type Tone = "neutral" | "accent" | "success" | Severity;

const toneClasses: Record<Tone, string> = {
  neutral: "bg-white/8 text-ink-muted border-border",
  accent: "bg-accent-soft text-accent-glow border-accent/30",
  success: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
  critical: "bg-severity-critical/12 text-severity-critical border-severity-critical/30",
  high: "bg-severity-high/12 text-severity-high border-severity-high/30",
  medium: "bg-severity-medium/12 text-severity-medium border-severity-medium/30",
  low: "bg-severity-low/12 text-severity-low border-severity-low/30",
  unknown: "bg-white/8 text-ink-muted border-border",
};

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border",
        toneClasses[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
