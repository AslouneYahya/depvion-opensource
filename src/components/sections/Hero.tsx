"use client";

import { ArrowRight, Sparkles } from "lucide-react";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { useCopyToClipboard } from "@/lib/hooks";
import { useToast } from "../ToastProvider";
import { Check, Copy } from "lucide-react";

export function Hero() {
  const { copied, copy } = useCopyToClipboard();
  const toast = useToast();

  const installCommand = "curl -X POST https://depvion.com/api/scan -F file=@package.json";
  const isCopied = copied !== null;

  return (
    <section className="relative overflow-hidden">
      <div className="bg-hero-grid absolute inset-0 pointer-events-none" />
      <div className="absolute inset-x-0 top-0 h-[700px] bg-grid-fade pointer-events-none" />

      <div className="relative mx-auto max-w-7xl px-6 pt-24 pb-20 md:pt-32 md:pb-28 text-center">
        <h1 className="text-4xl md:text-6xl lg:text-7xl font-semibold tracking-tight leading-[1.05] text-gradient animate-fade-in">
          Dependency security
          <br />
          made simple.
        </h1>

        <p className="mt-6 max-w-2xl mx-auto text-base md:text-lg text-ink-muted leading-relaxed animate-fade-in">
          Drop in a <code className="text-accent-glow font-mono">pom.xml</code>,{" "}
          <code className="text-accent-glow font-mono">package.json</code>, or{" "}
          <code className="text-accent-glow font-mono">requirements.txt</code> —
          get vulnerability results in under 10 seconds. No OAuth. No repo
          access. No credit card.
        </p>

        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3 animate-fade-in">
          <a href="#demo">
            <Button size="lg" variant="primary">
              Scan a file now
              <ArrowRight className="w-4 h-4" />
            </Button>
          </a>
          <Button
            size="lg"
            variant="outline"
            onClick={async () => {
              const ok = await copy(installCommand, "API scan command");
              if (ok) toast.success("Copied API command");
              else toast.error("Couldn't copy. Try again.");
            }}
            aria-label="Copy API scan command"
          >
            <span className="font-mono text-sm">{installCommand}</span>
            {isCopied ? (
              <Check className="w-4 h-4 text-emerald-400" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </Button>
        </div>
      </div>
    </section>
  );
}
