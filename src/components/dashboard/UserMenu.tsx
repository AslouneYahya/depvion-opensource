"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Settings, ShieldCheck, Sparkles, User } from "lucide-react";
import { useSession } from "@/lib/auth";
import { useToast } from "../ToastProvider";
import type { PublicUser } from "@/lib/server/auth";

export function UserMenu({ user }: { user: PublicUser }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { signOut } = useSession();
  const router = useRouter();
  const toast = useToast();

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    if (open) document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  const initials =
    user.name
      .split(/[.\s_-]+/)
      .map((s) => s[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || user.name.slice(0, 2).toUpperCase();

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-9 h-9 rounded-full bg-gradient-to-br from-accent-glow to-accent grid place-items-center text-xs font-semibold text-white overflow-hidden"
        aria-label="Account menu"
      >
        {user.avatarUrl ? (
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
      </button>

      {open && (
        <div className="absolute right-0 top-11 w-64 rounded-xl border border-border bg-bg-elevated shadow-glow overflow-hidden z-50 animate-fade-in">
          <div className="px-4 py-3 border-b border-border">
            <p className="text-sm font-medium text-ink truncate">{user.name}</p>
            <p className="text-xs text-ink-subtle truncate">{user.email}</p>
            <div className="mt-2 inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-accent-soft text-accent-glow border border-accent/30">
              <Sparkles className="w-2.5 h-2.5" />
              {user.plan} plan
            </div>
          </div>
          <div className="py-1">
            <MenuButton
              onClick={() => {
                setOpen(false);
                router.push("/dashboard/settings");
              }}
              icon={Settings}
            >
              Settings
            </MenuButton>
            <MenuButton
              onClick={() => {
                setOpen(false);
                router.push("/dashboard/api");
              }}
              icon={ShieldCheck}
            >
              API keys
            </MenuButton>
          </div>
          <div className="border-t border-border py-1">
            <button
              onClick={async () => {
                await signOut();
                setOpen(false);
                toast.info("Signed out");
                router.push("/");
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-ink-muted hover:text-ink hover:bg-white/3 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function MenuButton({
  icon: Icon,
  children,
  onClick,
}: {
  icon: typeof User;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-2 px-3 py-2 text-sm text-ink-muted hover:text-ink hover:bg-white/3 transition-colors"
    >
      <Icon className="w-4 h-4" />
      {children}
    </button>
  );
}
