"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Mail } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/Button";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError("Enter your email address.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (res.ok) {
        setSent(true);
      } else {
        const data = await res.json();
        setError(data.error || "Something went wrong.");
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-8">
      <div className="w-full max-w-sm space-y-8">
        <Logo />

        {sent ? (
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center">
              <Mail className="w-6 h-6 text-accent" />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight">Check your email</h1>
            <p className="text-sm text-ink-muted">
              If an account exists for <strong>{email}</strong>, we sent a password reset link.
              Check your inbox (and spam folder).
            </p>
            <p className="text-xs text-ink-subtle">
              <Link href="/signin" className="text-accent-glow hover:underline">
                ← Back to sign in
              </Link>
            </p>
          </div>
        ) : (
          <>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Reset your password</h1>
              <p className="text-sm text-ink-muted mt-2">
                Enter your email and we'll send you a link to reset your password.
              </p>
            </div>

            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <label className="text-xs uppercase tracking-wider text-ink-subtle">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoFocus
                  placeholder="you@example.com"
                  className="mt-1 w-full px-3 h-10 rounded-lg bg-bg-elevated border border-border focus:border-accent outline-none text-sm"
                />
              </div>

              {error && (
                <p className="text-xs text-severity-critical bg-severity-critical/10 border border-severity-critical/30 px-3 py-2 rounded-md">
                  {error}
                </p>
              )}

              <Button type="submit" variant="primary" size="lg" disabled={submitting} className="w-full">
                {submitting ? "Sending..." : "Send reset link"}
                {!submitting && <ArrowRight className="w-4 h-4" />}
              </Button>
            </form>

            <p className="text-xs text-ink-subtle">
              <Link href="/signin" className="hover:text-ink transition-colors">
                ← Back to sign in
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
