import Link from "next/link";

import { cn } from "@/lib/utils";

export function Logo({ className, withWord = true }: { className?: string; withWord?: boolean }) {
  return (
    <Link
      href="/"
      className={cn(
        "inline-flex items-center gap-2 text-ink font-semibold tracking-tight",
        className
      )}
      aria-label="Depvion home"
    >
      <span className="relative grid place-items-center w-7 h-7 rounded-lg bg-gradient-to-br from-accent-glow to-accent shadow-glow">
        <svg viewBox="0 0 24 24" className="w-4 h-4 text-bg" fill="none" strokeWidth={2.5}>
          <path
            d="M12 3 L20 7 V13 C20 17 16.4 20.4 12 22 C7.6 20.4 4 17 4 13 V7 Z"
            stroke="currentColor"
            fill="rgba(0,0,0,0.15)"
          />
          <path
            d="M9 12 L11 14 L15 10"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {withWord && <span className="text-base">Depvion</span>}
    </Link>
  );
}
