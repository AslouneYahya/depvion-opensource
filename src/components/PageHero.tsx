import { Badge } from "./ui/Badge";

export function PageHero({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <section className="relative overflow-hidden">
      <div className="bg-hero-grid absolute inset-0 pointer-events-none opacity-50" />
      <div className="relative mx-auto max-w-4xl px-6 pt-20 pb-12 text-center">
        {eyebrow && (
          <div className="mb-5">
            <Badge tone="accent">{eyebrow}</Badge>
          </div>
        )}
        <h1 className="text-4xl md:text-5xl font-semibold tracking-tight text-gradient">
          {title}
        </h1>
        {description && (
          <p className="mt-4 text-ink-muted text-lg max-w-2xl mx-auto leading-relaxed">
            {description}
          </p>
        )}
      </div>
    </section>
  );
}
