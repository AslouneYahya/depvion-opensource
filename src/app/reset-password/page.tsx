"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, CheckCircle } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/Button";

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetForm />
    </Suspense>
  );
}

function ResetForm() {
  const params = useSearchParams();
  const token = params.get("token");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8">
        <div className="w-full max-w-sm space-y-6">
          <Logo />
          <h1 className="text-2xl font-semibold">Invalid link</h1>
          <p className="text-sm text-ink-muted">
            This password reset link is invalid or has expired.
          </p>
          <Link href="/forgot-password" className="text-accent-glow hover:underline text-sm">
            Request a new reset link →
          </Link>
        </div>
      </div>
    );
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords don't match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (res.ok) {
        setDone(true);
      } else {
        setError(data.error || "Something went wrong.");
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8">
        <div className="w-full max-w-sm space-y-6">
          <Logo />
          <div className="w-12 h-12 rounded-full bg-green-500/10 flex items-center justify-center">
            <CheckCircle className="w-6 h-6 text-green-500" />
          </div>
          <h1 className="text-2xl font-semibold">Password reset!</h1>
          <p className="text-sm text-ink-muted">
            Your password has been updated. You can now sign in with your new password.
          </p>
          <Link href="/signin">
            <Button variant="primary" size="lg" className="w-full">
              Sign in <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-8">
      <div className="w-full max-w-sm space-y-8">
        <Logo />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Set new password</h1>
          <p className="text-sm text-ink-muted mt-2">
            Choose a new password for your account.
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="text-xs uppercase tracking-wider text-ink-subtle">
              New password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              placeholder="8+ characters"
              autoComplete="new-password"
              className="mt-1 w-full px-3 h-10 rounded-lg bg-bg-elevated border border-border focus:border-accent outline-none text-sm"
            />
          </div>
          <div>
            <label className="text-xs uppercase tracking-wider text-ink-subtle">
              Confirm password
            </label>
            <input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Repeat password"
              autoComplete="new-password"
              className="mt-1 w-full px-3 h-10 rounded-lg bg-bg-elevated border border-border focus:border-accent outline-none text-sm"
            />
          </div>

          {error && (
            <p className="text-xs text-severity-critical bg-severity-critical/10 border border-severity-critical/30 px-3 py-2 rounded-md">
              {error}
            </p>
          )}

          <Button type="submit" variant="primary" size="lg" disabled={submitting} className="w-full">
            {submitting ? "Resetting..." : "Reset password"}
            {!submitting && <ArrowRight className="w-4 h-4" />}
          </Button>
        </form>
      </div>
    </div>
  );
}
