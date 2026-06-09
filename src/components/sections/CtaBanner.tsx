import { ArrowRight } from "lucide-react";
import { Button } from "../ui/Button";

export function CtaBanner() {
  return (
    <section className="relative">
      <div className="mx-auto max-w-7xl px-6 pb-24">
        <div className="relative overflow-hidden rounded-3xl border border-accent/30 bg-gradient-to-br from-accent-soft via-bg-panel to-bg-elevated p-12 md:p-16 text-center">
          <div className="absolute inset-0 bg-grid-fade pointer-events-none" />
          <h2 className="relative text-3xl md:text-5xl font-semibold tracking-tight text-gradient">
            Stop guessing. Start scanning.
          </h2>
          <p className="relative mt-4 text-ink-muted max-w-xl mx-auto">
            Drag a file. See your CVEs. Free forever for individual devs. No
            sales call. No credit card.
          </p>
          <div className="relative mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <a href="#demo">
              <Button size="lg" variant="primary">
                Try the scanner
                <ArrowRight className="w-4 h-4" />
              </Button>
            </a>
            <a href="/docs#api">
              <Button size="lg" variant="outline">
                View API docs
              </Button>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
