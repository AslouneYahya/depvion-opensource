import { SiteShell } from "./SiteShell";
import { PageHero } from "./PageHero";
import { Card } from "./ui/Card";

interface Section {
  heading?: string;
  paragraphs?: string[];
  bullets?: string[];
}

export function MarkdownPage({
  eyebrow,
  title,
  description,
  sections,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  sections: Section[];
}) {
  return (
    <SiteShell>
      <PageHero eyebrow={eyebrow} title={title} description={description} />
      <article className="mx-auto max-w-3xl px-6 pb-20">
        <Card className="p-6 md:p-10 space-y-8">
          {sections.map((s, i) => (
            <section key={i}>
              {s.heading && (
                <h2 className="text-xl font-semibold tracking-tight mb-3">
                  {s.heading}
                </h2>
              )}
              {s.paragraphs?.map((p, j) => (
                <p key={j} className="text-ink-muted leading-relaxed mb-3 text-[15px]">
                  {p}
                </p>
              ))}
              {s.bullets && s.bullets.length > 0 && (
                <ul className="list-disc pl-5 text-ink-muted space-y-1.5 text-[15px]">
                  {s.bullets.map((b, k) => (
                    <li key={k}>{b}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </Card>
      </article>
    </SiteShell>
  );
}
