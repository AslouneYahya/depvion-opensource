import { SOCIAL_PROOF } from "@/content/marketing";

export function SocialProof() {
  return (
    <section className="border-y border-border bg-bg-subtle/40">
      <div className="mx-auto max-w-7xl px-6 py-10">
        <p className="text-center text-xs uppercase tracking-[0.18em] text-ink-subtle mb-6">
          Built for the dev tool ecosystem
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4 text-ink-muted">
          {SOCIAL_PROOF.map((name) => (
            <span
              key={name}
              className="text-sm font-medium opacity-70 hover:opacity-100 transition-opacity"
            >
              {name}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
