"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { FAQS } from "@/content/marketing";
import { Badge } from "../ui/Badge";
import { cn } from "@/lib/utils";

export function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <section className="relative">
      <div className="mx-auto max-w-3xl px-6 py-24">
        <div className="text-center mb-10">
          <Badge tone="neutral">FAQ</Badge>
          <h2 className="mt-4 text-3xl md:text-4xl font-semibold tracking-tight text-gradient">
            Things devs actually ask us.
          </h2>
        </div>

        <div className="rounded-2xl border border-border bg-bg-panel/50 divide-y divide-border">
          {FAQS.map((f, i) => {
            const isOpen = open === i;
            return (
              <div key={f.q}>
                <button
                  className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-white/3 transition-colors"
                  onClick={() => setOpen(isOpen ? -1 : i)}
                >
                  <span className="font-medium text-ink">{f.q}</span>
                  <ChevronDown
                    className={cn(
                      "w-4 h-4 text-ink-subtle transition-transform shrink-0",
                      isOpen && "rotate-180"
                    )}
                  />
                </button>
                {isOpen && (
                  <p className="px-5 pb-5 text-sm text-ink-muted leading-relaxed">
                    {f.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
