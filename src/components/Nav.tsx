"use client";

import Link from "next/link";
import { ArrowUpRight, Github, LayoutDashboard, Menu, X } from "lucide-react";
import { useState } from "react";
import { Logo } from "./Logo";
import { Button } from "./ui/Button";
import { NAV } from "@/content/marketing";
import { useSession } from "@/lib/auth";
import { useMounted } from "@/lib/hooks";

export function Nav() {
  const [open, setOpen] = useState(false);
  const { user } = useSession();
  const mounted = useMounted();
  const isAuthed = mounted && !!user;

  const initials =
    user?.name
      ?.split(/[.\s_-]+/)
      .map((s) => s[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || user?.name?.slice(0, 2).toUpperCase() || "";

  return (
    <header className="sticky top-0 z-40 backdrop-blur-md bg-bg/70 border-b border-border">
      <div className="mx-auto max-w-7xl px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-8">
          <Logo />
          <nav className="hidden md:flex items-center gap-6 text-sm text-ink-muted">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="hover:text-ink transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="hidden md:flex items-center gap-2">
          {isAuthed ? (
            <>
              <Link href="/dashboard">
                <Button variant="ghost" size="sm">
                  <LayoutDashboard className="w-4 h-4" />
                  Dashboard
                </Button>
              </Link>
              <Link
                href="/dashboard/settings"
                className="w-9 h-9 rounded-full bg-gradient-to-br from-accent-glow to-accent grid place-items-center text-xs font-semibold text-white overflow-hidden"
                aria-label="Account"
                title={user?.name}
              >
                {user?.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatarUrl}
                    alt=""
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  initials
                )}
              </Link>
            </>
          ) : (
            <>
              <Link href="/signin">
                <Button variant="ghost" size="sm">
                  Sign in
                </Button>
              </Link>
              <a href="#demo">
                <Button variant="primary" size="sm">
                  Try the scanner
                  <ArrowUpRight className="w-4 h-4" />
                </Button>
              </a>
            </>
          )}
        </div>

        <button
          className="md:hidden text-ink p-2"
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle menu"
        >
          {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {open && (
        <div className="md:hidden border-t border-border bg-bg-panel/95">
          <div className="px-6 py-4 flex flex-col gap-3 text-sm">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="text-ink-muted hover:text-ink py-1"
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-2 flex gap-2">
              {isAuthed ? (
                <Link href="/dashboard" className="flex-1">
                  <Button variant="primary" size="sm" className="w-full">
                    <LayoutDashboard className="w-4 h-4" />
                    Dashboard
                  </Button>
                </Link>
              ) : (
                <>
                  <Link href="/signin" className="flex-1">
                    <Button variant="secondary" size="sm" className="w-full">
                      Sign in
                    </Button>
                  </Link>
                  <a href="#demo" className="flex-1">
                    <Button variant="primary" size="sm" className="w-full">
                      Try the scanner
                    </Button>
                  </a>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
