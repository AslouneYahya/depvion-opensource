"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Bell,
  FileCode2,
  Grid3x3,
  Home,
  Package,
  Settings,
  ShieldCheck,
  Terminal,
  Users,
} from "lucide-react";
import { Logo } from "../Logo";
import { cn } from "@/lib/utils";

const NAV = [
  { label: "Overview", href: "/dashboard", icon: Home },
  { label: "Projects", href: "/dashboard/projects", icon: Grid3x3 },
  { label: "Vulnerabilities", href: "/dashboard/vulns", icon: ShieldCheck },
  { label: "Activity", href: "/dashboard/activity", icon: Activity },
  { label: "Alerts", href: "/dashboard/alerts", icon: Bell },
];

const SECONDARY = [
  { label: "Integrations", href: "/dashboard/integrations", icon: Package },
  { label: "API & CLI", href: "/dashboard/api", icon: Terminal },
  { label: "Team", href: "/dashboard/team", icon: Users },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname() ?? "/dashboard";

  return (
    <aside className="hidden lg:flex w-60 shrink-0 border-r border-border bg-bg-subtle/40 flex-col h-screen sticky top-0">
      <div className="px-5 h-16 flex items-center border-b border-border">
        <Logo />
      </div>

      <div className="flex-1 px-3 py-5 overflow-y-auto">
        <p className="px-3 text-[10px] uppercase tracking-wider text-ink-subtle mb-2">
          Workspace
        </p>
        <nav className="space-y-0.5 mb-6">
          {NAV.map((item) => (
            <NavItem
              key={item.href}
              {...item}
              active={
                pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(item.href))
              }
            />
          ))}
        </nav>

        <p className="px-3 text-[10px] uppercase tracking-wider text-ink-subtle mb-2">
          Manage
        </p>
        <nav className="space-y-0.5">
          {SECONDARY.map((item) => (
            <NavItem
              key={item.href}
              {...item}
              active={pathname.startsWith(item.href)}
            />
          ))}
        </nav>
      </div>

      <div className="p-3 border-t border-border">
        <div className="rounded-xl bg-accent-soft border border-accent/30 p-3">
          <div className="flex items-center gap-2 mb-1.5">
            <FileCode2 className="w-3.5 h-3.5 text-accent-glow" />
            <p className="text-xs font-medium">Quick scan</p>
          </div>
          <p className="text-xs text-ink-muted leading-relaxed">
            Drop a dep file from any project — no setup required.
          </p>
          <Link
            href="/#demo"
            className="mt-2 inline-block text-xs text-accent-glow hover:underline"
          >
            Open scanner →
          </Link>
        </div>
      </div>
    </aside>
  );
}

function NavItem({
  label,
  href,
  icon: Icon,
  active,
}: {
  label: string;
  href: string;
  icon: typeof Home;
  active?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors",
        active
          ? "bg-white/8 text-ink"
          : "text-ink-muted hover:text-ink hover:bg-white/3"
      )}
    >
      <Icon className="w-4 h-4" />
      {label}
    </Link>
  );
}
