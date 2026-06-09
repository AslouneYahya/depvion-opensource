"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/Button";
import { useSession } from "@/lib/auth";
import { useToast } from "@/components/ToastProvider";
import { OAuthButtons } from "@/components/OAuthButtons";

export default function SignInPage() {
  return (
    <Suspense fallback={null}>
      <SignInForm />
    </Suspense>
  );
}

function SignInForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/dashboard";
  const inviteId = params.get("invite");
  const initialMode = params.get("mode") === "signup" ? "signup" : "signin";
  const { signIn, signUp } = useSession();
  const toast = useToast();

  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Surface OAuth callback errors via the ?error= query param.
  useEffect(() => {
    const oauthError = params.get("error");
    if (oauthError) setError(oauthError);
  }, [params]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Email and password required.");
      return;
    }
    setSubmitting(true);
    try {
      if (mode === "signup") {
        await signUp(email.trim(), password, name.trim() || undefined);
        toast.success("Account created", "You're signed in.");
      } else {
        await signIn(email.trim(), password);
        toast.success("Signed in", "Welcome back.");
      }
      if (inviteId) {
        const inviteRes = await fetch("/api/team/accept", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ inviteId }),
        });
        if (!inviteRes.ok) {
          const inviteData = (await inviteRes.json().catch(() => ({}))) as { error?: string };
          throw new Error(inviteData.error ?? "Could not accept invite.");
        }
        toast.success("Invite accepted");
      }
      router.push(next);
    } catch (err) {
      const msg = (err as Error).message ?? "Something went wrong.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="flex items-center justify-center p-8">
        <div className="w-full max-w-sm space-y-8">
          <Logo />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {mode === "signup" ? "Create your account" : "Sign in to Depvion"}
            </h1>
            <p className="text-sm text-ink-muted mt-2">
              {mode === "signup"
                ? "Free forever. Unlimited scans. No credit card. No GitHub OAuth."
                : "Welcome back. We'll keep your projects in sync across browsers."}
            </p>
          </div>

          <div className="inline-flex p-1 rounded-lg bg-bg-elevated border border-border text-sm">
            <button
              onClick={() => setMode("signin")}
              className={`px-3 py-1.5 rounded-md transition-colors ${
                mode === "signin" ? "bg-accent text-white" : "text-ink-muted"
              }`}
            >
              Sign in
            </button>
            <button
              onClick={() => setMode("signup")}
              className={`px-3 py-1.5 rounded-md transition-colors ${
                mode === "signup" ? "bg-accent text-white" : "text-ink-muted"
              }`}
            >
              Sign up
            </button>
          </div>

          <OAuthButtons next={next} />

          <div className="relative flex items-center gap-3">
            <span className="flex-1 h-px bg-border" />
            <span className="text-[11px] uppercase tracking-wider text-ink-subtle">
              or with email
            </span>
            <span className="flex-1 h-px bg-border" />
          </div>

          <form onSubmit={onSubmit} className="space-y-3">
            {mode === "signup" && (
              <div>
                <label className="text-xs uppercase tracking-wider text-ink-subtle">
                  Display name (optional)
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Yahya"
                  autoComplete="name"
                  className="mt-1 w-full px-3 h-10 rounded-lg bg-bg-elevated border border-border focus:border-accent outline-none text-sm"
                />
              </div>
            )}
            <div>
              <label className="text-xs uppercase tracking-wider text-ink-subtle">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoFocus
                autoComplete="email"
                placeholder="you@example.com"
                className="mt-1 w-full px-3 h-10 rounded-lg bg-bg-elevated border border-border focus:border-accent outline-none text-sm"
              />
            </div>
            <div>
              <label className="text-xs uppercase tracking-wider text-ink-subtle">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                placeholder={mode === "signup" ? "8+ characters" : "Your password"}
                className="mt-1 w-full px-3 h-10 rounded-lg bg-bg-elevated border border-border focus:border-accent outline-none text-sm"
              />
              {mode === "signin" && (
                <Link
                  href="/forgot-password"
                  className="text-xs text-accent-glow hover:underline mt-1.5 inline-block"
                >
                  Forgot password?
                </Link>
              )}
            </div>

            {error && (
              <p className="text-xs text-severity-critical bg-severity-critical/10 border border-severity-critical/30 px-3 py-2 rounded-md">
                {error}
              </p>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={submitting}
              className="w-full"
            >
              {submitting
                ? mode === "signup"
                  ? "Creating account..."
                  : "Signing in..."
                : mode === "signup"
                  ? "Create account"
                  : "Sign in"}
              {!submitting && <ArrowRight className="w-4 h-4" />}
            </Button>
          </form>

          <p className="text-xs text-ink-subtle">
            {mode === "signup" ? "Already have an account? " : "New here? "}
            <button
              onClick={() => {
                setError(null);
                setMode(mode === "signup" ? "signin" : "signup");
              }}
              className="text-accent-glow hover:underline"
            >
              {mode === "signup" ? "Sign in instead" : "Create one"}
            </button>
          </p>

          <p className="text-xs text-ink-subtle">
            <Link href="/" className="hover:text-ink transition-colors">
              ← Back to home
            </Link>
          </p>
        </div>
      </div>

      <div className="hidden lg:flex items-center justify-center bg-bg-subtle relative overflow-hidden border-l border-border">
        <div className="absolute inset-0 bg-grid-fade pointer-events-none" />
        <div className="relative max-w-md p-10">
          <ShieldCheck className="w-9 h-9 text-accent-glow mb-5" />
          <p className="text-2xl text-gradient font-semibold leading-snug">
            "We dropped Snyk after our renewal quote hit $128K. Depvion saved
            us the line item and the OAuth fight with legal."
          </p>
          <p className="text-sm text-ink-muted mt-4">
            Anonymous · Series B SaaS · April 2026
          </p>
        </div>
      </div>
    </div>
  );
}
