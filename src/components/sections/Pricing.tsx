"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { PRICING } from "@/content/marketing";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { cn } from "@/lib/utils";
import { useSession } from "@/lib/auth";
import { useMounted } from "@/lib/hooks";
import { useToast } from "../ToastProvider";

export function Pricing() {
  const router = useRouter();
  const { user } = useSession();
  const mounted = useMounted();
  const toast = useToast();
  const isAuthed = mounted && !!user;

  const onCta = (planName: string) => () => {
    if (planName === "Enterprise") {
      // mailto can fail silently in browsers without a mail client.
      // We trigger it but also surface a toast with the address as a fallback.
      window.location.href =
        "mailto:hello@depvion.com?subject=Enterprise+inquiry";
      toast.info("Email us", "hello@depvion.com — we reply within one business day.");
      return;
    }

    if (planName === "Free") {
      // Already free — send to dashboard if logged in, else create an account.
      router.push(isAuthed ? "/dashboard" : "/signin?next=/dashboard");
      return;
    }

    // Pro / Team — auth-gated upgrade flow.
    if (isAuthed) {
      router.push("/dashboard/settings#billing");
      toast.info(
        `${planName} plan`,
        "Self-serve billing is coming. Email hello@depvion.com to upgrade today."
      );
    } else {
      router.push("/signin?next=/dashboard/settings");
    }
  };

  return (
    <section id="pricing" className="relative">
      <div className="mx-auto max-w-7xl px-6 py-24">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <Badge tone="accent">Pricing</Badge>
          <h2 className="mt-4 text-3xl md:text-4xl font-semibold tracking-tight text-gradient">
            Flat. Public. No demo wall.
          </h2>
          <p className="mt-3 text-ink-muted">
            We don't charge per developer. We don't hide pricing behind sales
            calls. The team plan is $49/month flat. That's it.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {PRICING.map((plan) => (
            <div
              key={plan.name}
              className={cn(
                "rounded-2xl border p-6 flex flex-col",
                plan.highlight
                  ? "border-accent/60 bg-accent-soft/40 shadow-glow"
                  : "border-border bg-bg-panel/50"
              )}
            >
              {plan.highlight && (
                <Badge tone="accent" className="self-start mb-4">
                  Most popular
                </Badge>
              )}
              <h3 className="text-lg font-medium">{plan.name}</h3>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-3xl font-semibold">{plan.price}</span>
                <span className="text-sm text-ink-muted">{plan.period}</span>
              </div>
              <p className="text-sm text-ink-muted mt-2 leading-relaxed">
                {plan.headline}
              </p>
              <Button
                variant={plan.highlight ? "primary" : "outline"}
                size="md"
                className="mt-5"
                onClick={onCta(plan.name)}
              >
                {plan.cta}
              </Button>
              <ul className="mt-6 space-y-2 text-sm">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-ink-muted">
                    <Check className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <p className="text-center text-xs text-ink-subtle mt-8">
          Annual plans get 20% off. Startups under $1.5M funded get 30% off.
          Non-profits are free. Email <code className="text-ink-muted">hello@depvion.com</code>.
        </p>
      </div>
    </section>
  );
}
