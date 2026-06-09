import { ECOSYSTEMS } from "@/content/marketing";
import { Badge } from "../ui/Badge";

export function Ecosystems() {
  return (
    <section className="relative">
      <div className="mx-auto max-w-7xl px-6 py-20">
        <div className="text-center max-w-2xl mx-auto">
          <Badge tone="neutral">Multi-ecosystem</Badge>
          <h2 className="mt-4 text-3xl md:text-4xl font-semibold tracking-tight text-gradient">
            One tool. Every package manager that matters.
          </h2>
          <p className="mt-3 text-ink-muted">
            Depvion treats all major ecosystems as first-class citizens — same UX, same speed, same depth.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {ECOSYSTEMS.map((eco) => (
            <div
              key={eco.name}
              className="relative rounded-xl border border-border bg-bg-panel/50 p-5 hover:border-border-strong transition-colors"
            >
              <div
                className="w-8 h-8 rounded-md mb-3"
                style={{
                  background: `linear-gradient(135deg, ${eco.color}33, ${eco.color}88)`,
                  border: `1px solid ${eco.color}66`,
                }}
              />
              <p className="font-medium text-sm">{eco.name}</p>
              <code className="font-mono text-xs text-ink-subtle">{eco.file}</code>
              {eco.soon && (
                <span className="absolute top-2 right-2 text-[10px] uppercase tracking-wider text-accent-glow bg-accent-soft px-1.5 py-0.5 rounded">
                  Soon
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
