"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

interface ProviderInfo {
  id: "google" | "github" | "gitlab" | "dev";
  label: string;
  enabled: boolean;
}

const ICONS: Record<ProviderInfo["id"], React.ReactNode> = {
  google: (
    <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.92h5.5c-.24 1.43-1.7 4.2-5.5 4.2a6.32 6.32 0 1 1 0-12.64 5.7 5.7 0 0 1 4.05 1.58l2.76-2.66A9.6 9.6 0 0 0 12 2a10 10 0 1 0 0 20c5.78 0 9.6-4.06 9.6-9.78 0-.66-.07-1.16-.16-1.66H12z"
      />
    </svg>
  ),
  github: (
    <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true" fill="currentColor">
      <path d="M12 .5a12 12 0 0 0-3.79 23.39c.6.11.82-.26.82-.58v-2.04c-3.34.73-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.09-.75.08-.74.08-.74 1.21.09 1.84 1.25 1.84 1.25 1.07 1.84 2.81 1.31 3.5 1 .11-.78.42-1.31.76-1.61-2.66-.3-5.46-1.33-5.46-5.93 0-1.31.47-2.38 1.24-3.22-.13-.31-.54-1.54.12-3.21 0 0 1.01-.32 3.31 1.23a11.5 11.5 0 0 1 6 0c2.3-1.55 3.3-1.23 3.3-1.23.66 1.67.25 2.9.12 3.21.77.84 1.24 1.91 1.24 3.22 0 4.61-2.81 5.62-5.48 5.92.43.37.81 1.1.81 2.22v3.29c0 .32.22.7.83.58A12 12 0 0 0 12 .5z" />
    </svg>
  ),
  gitlab: (
    <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
      <path fill="#FC6D26" d="m12 21.42 4.4-13.55H7.6L12 21.42z" />
      <path fill="#E24329" d="M12 21.42 7.6 7.87H1.43L12 21.42z" />
      <path fill="#FCA326" d="m1.43 7.87-1.34 4.13a.91.91 0 0 0 .33 1.02L12 21.42 1.43 7.87z" />
      <path fill="#E24329" d="M1.43 7.87h6.17L4.95 1.7a.46.46 0 0 0-.87 0L1.43 7.87z" />
      <path fill="#FC6D26" d="m12 21.42 4.4-13.55h6.17L12 21.42z" />
      <path fill="#FCA326" d="m22.57 7.87 1.34 4.13a.91.91 0 0 1-.33 1.02L12 21.42l10.57-13.55z" />
      <path fill="#E24329" d="M22.57 7.87H16.4L19.05 1.7a.46.46 0 0 1 .87 0l2.65 6.17z" />
    </svg>
  ),
  dev: (
    <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true" fill="currentColor">
      <path d="M9 18l-6-6 6-6 1.4 1.4L5.8 12l4.6 4.6L9 18zm6 0l-1.4-1.4L18.2 12l-4.6-4.6L15 6l6 6-6 6z" />
    </svg>
  ),
};

export function OAuthButtons({ next = "/dashboard" }: { next?: string }) {
  const [providers, setProviders] = useState<ProviderInfo[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/providers")
      .then((r) => r.json())
      .then((data: { providers: ProviderInfo[] }) => {
        if (cancelled) return;
        setProviders(data.providers);
      })
      .catch(() => {
        if (!cancelled) setProviders([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (providers === null) {
    return (
      <div className="flex items-center justify-center py-3 text-ink-subtle">
        <Loader2 className="w-4 h-4 animate-spin" />
      </div>
    );
  }

  const enabled = providers.filter((p) => p.enabled);
  if (enabled.length === 0) return null;

  return (
    <div className="space-y-2">
      {enabled.map((p) => (
        <a
          key={p.id}
          href={`/api/auth/oauth/${p.id}?next=${encodeURIComponent(next)}`}
          className="w-full inline-flex items-center justify-center gap-2 h-10 rounded-lg border border-border bg-bg-elevated hover:border-border-strong hover:bg-white/5 text-sm text-ink transition-colors"
        >
          {ICONS[p.id]}
          Continue with {p.label}
        </a>
      ))}
    </div>
  );
}
