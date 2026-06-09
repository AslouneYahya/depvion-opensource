import { FEATURES } from "@/content/marketing";
import { Card } from "../ui/Card";
import { Badge } from "../ui/Badge";

export function Features() {
  return (
    <section id="features" className="relative">
      <div className="mx-auto max-w-7xl px-6 py-24">
        <div className="max-w-2xl">
          <Badge tone="accent">What's inside</Badge>
          <h2 className="mt-4 text-3xl md:text-4xl font-semibold tracking-tight text-gradient">
            Built for developers who don't want another security tool to
            babysit.
          </h2>
          <p className="mt-3 text-ink-muted">
            Every feature exists because we asked devs what they actually use,
            then deleted everything else.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURES.map((f) => (
            <Card key={f.title} hover className="p-6">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="grid place-items-center w-10 h-10 rounded-xl bg-accent-soft text-accent-glow">
                  <f.icon className="w-5 h-5" />
                </div>
                {f.badge && <Badge tone="accent">{f.badge}</Badge>}
              </div>
              <h3 className="text-base font-medium text-ink mb-1">{f.title}</h3>
              <p className="text-sm text-ink-muted leading-relaxed">{f.body}</p>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
