"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { Button } from "../ui/Button";
import { NotificationsPopover } from "./NotificationsPopover";
import { UserMenu } from "./UserMenu";
import type { PublicUser } from "@/lib/server/auth";
import type { ProjectRecord } from "@/lib/server/projects";

export function Topbar({
  user,
  projects,
}: {
  user: PublicUser;
  projects: ProjectRecord[];
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node))
        setOpen(false);
    };
    if (open) document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  const q = query.trim().toLowerCase();
  const matches = !q
    ? []
    : projects
        .filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.ecosystem.toLowerCase().includes(q) ||
            p.filename.toLowerCase().includes(q)
        )
        .slice(0, 6);

  return (
    <header className="sticky top-0 z-30 h-16 bg-bg/80 backdrop-blur-md border-b border-border flex items-center px-6 gap-4">
      <div className="relative flex-1 max-w-md" ref={popRef}>
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-subtle" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="Search projects, CVEs, packages..."
          className="w-full pl-9 pr-12 h-9 rounded-lg bg-bg-panel border border-border focus:border-border-strong outline-none text-sm placeholder:text-ink-subtle text-ink transition-colors"
        />
        <kbd className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-white/5 border border-border text-[10px] text-ink-subtle">
          ⌘K
        </kbd>

        {open && q.length > 0 && (
          <div className="absolute top-11 inset-x-0 rounded-xl border border-border bg-bg-elevated shadow-glow overflow-hidden animate-fade-in">
            {matches.length === 0 ? (
              <p className="px-4 py-6 text-sm text-ink-subtle text-center">
                No matches for "{query}"
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {matches.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/dashboard/projects/${p.id}`}
                      onClick={() => setOpen(false)}
                      className="flex items-center justify-between px-4 py-2.5 hover:bg-white/3 transition-colors"
                    >
                      <div>
                        <p className="text-sm font-medium">{p.name}</p>
                        <p className="text-xs text-ink-subtle font-mono">
                          {p.ecosystem} · {p.filename}
                        </p>
                      </div>
                      <span className="text-xs text-ink-subtle">{p.score}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 ml-auto">
        <NotificationsPopover />
        <Button
          size="sm"
          variant="primary"
          onClick={() => router.push("/dashboard/scan")}
        >
          <Plus className="w-3.5 h-3.5" />
          New scan
        </Button>
        <div className="ml-1">
          <UserMenu user={user} />
        </div>
      </div>
    </header>
  );
}
