"use client";

import { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useProjects, useSession } from "@/lib/auth";
import { useMounted } from "@/lib/hooks";
import { useToast } from "@/components/ToastProvider";

interface Settings {
  emailDigest: string;
  notifyOnCritical: boolean;
  notifyOnHigh: boolean;
  reachabilityEnabled: boolean;
  cooldownDays: number;
}

const DEFAULT_SETTINGS: Settings = {
  emailDigest: "weekly",
  notifyOnCritical: true,
  notifyOnHigh: true,
  reachabilityEnabled: true,
  cooldownDays: 3,
};

export default function SettingsPage() {
  const { session, signOut } = useSession();
  const { reset: resetProjects } = useProjects();
  const mounted = useMounted();
  const toast = useToast();
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  // Fetch settings from DB
  const fetchSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings");
      if (res.ok) {
        const data = (await res.json()) as { settings: Settings };
        setSettings(data.settings);
      }
    } catch {
      // use defaults
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  // Persist settings to DB
  const update = async (patch: Partial<Settings>) => {
    const newSettings = { ...settings, ...patch };
    setSettings(newSettings);
    try {
      await fetch("/api/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(patch),
      });
      toast.success("Settings saved");
    } catch {
      toast.error("Failed to save settings");
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <p className="text-xs uppercase tracking-wider text-ink-subtle">Settings</p>
        <h1 className="text-2xl md:text-3xl font-semibold mt-1 tracking-tight">
          Workspace settings
        </h1>
        <p className="text-sm text-ink-muted mt-1">
          Personal & workspace preferences.
        </p>
      </div>

      <Card className="p-6">
        <h2 className="font-medium mb-4">Account</h2>
        <Row label="Email">
          <code className="text-sm text-ink-muted font-mono">
            {mounted ? session?.email ?? "guest@depvion.com" : "guest@depvion.com"}
          </code>
        </Row>
        <Row label="Plan">
          <Badge tone="accent">{mounted ? session?.plan ?? "free" : "free"}</Badge>
        </Row>
      </Card>

      <Card className="p-6 space-y-4">
        <h2 className="font-medium">Notifications</h2>
        <Row label="Email digest">
          <select
            value={settings.emailDigest}
            onChange={(e) => update({ emailDigest: e.target.value })}
            className="bg-bg-elevated border border-border rounded-md text-sm h-9 px-2"
          >
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="off">Off</option>
          </select>
        </Row>
        <Row
          label="Notify on critical CVEs"
          desc="Send alerts the instant a critical CVE matches a tracked project."
        >
          <Toggle
            on={settings.notifyOnCritical}
            onChange={(on) => update({ notifyOnCritical: on })}
          />
        </Row>
        <Row label="Notify on high CVEs">
          <Toggle
            on={settings.notifyOnHigh}
            onChange={(on) => update({ notifyOnHigh: on })}
          />
        </Row>
        <Row
          label="Integrations"
          desc="Manage Slack, Discord, and webhook connections."
        >
          <a
            href="/dashboard/integrations"
            className="text-sm text-accent-glow hover:underline"
          >
            Manage integrations →
          </a>
        </Row>
      </Card>

      <Card className="p-6 space-y-4">
        <h2 className="font-medium">Scanning</h2>
        <Row
          label="Reachability analysis"
          desc="Hide CVEs that aren't imported anywhere in your code."
        >
          <Toggle
            on={settings.reachabilityEnabled}
            onChange={(on) => update({ reachabilityEnabled: on })}
          />
        </Row>
        <Row
          label="Cooldown days"
          desc="Flag dependencies published in the last N days as supply-chain risk."
        >
          <input
            type="number"
            min={0}
            max={30}
            value={settings.cooldownDays}
            onChange={(e) => update({ cooldownDays: Number(e.target.value) })}
            className="bg-bg-elevated border border-border rounded-md text-sm h-9 px-3 w-24"
          />
        </Row>
      </Card>

      <Card className="p-6 border-severity-critical/30">
        <h2 className="font-medium text-severity-critical mb-2">Danger zone</h2>
        <Row
          label="Reset all projects"
          desc="Remove all saved projects from your workspace."
        >
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (window.confirm("Delete all projects? This cannot be undone.")) {
                fetch("/api/projects", { method: "DELETE" })
                  .then(() => resetProjects())
                  .then(() => toast.info("Projects reset"))
                  .catch(() => toast.error("Reset failed"));
              }
            }}
          >
            Reset
          </Button>
        </Row>
        <Row label="Sign out">
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              await signOut();
              toast.info("Signed out");
              window.location.href = "/";
            }}
            className="text-severity-critical border-severity-critical/30 hover:bg-severity-critical/10"
          >
            Sign out
          </Button>
        </Row>
      </Card>
    </div>
  );
}

function Row({
  label,
  desc,
  children,
}: {
  label: string;
  desc?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 py-2.5 border-b border-border last:border-0">
      <div>
        <p className="text-sm font-medium">{label}</p>
        {desc && <p className="text-xs text-ink-muted mt-0.5">{desc}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Toggle({
  on,
  onChange,
}: {
  on: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={`relative h-6 w-11 rounded-full transition-colors ${
        on ? "bg-accent" : "bg-white/10"
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
          on ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}
