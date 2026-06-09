"use client";

import {
  Github,
  Gitlab,
  MessagesSquare,
  Package,
  Slack,
  Webhook,
  Zap,
  X,
  Send,
  Trash2,
  Loader2,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ToastProvider";
import { useCallback, useEffect, useState } from "react";

// ─── Types ───────────────────────────────────────────────────────────

interface Integration {
  id: string;
  type: "slack" | "discord" | "email" | "webhook";
  name: string;
  webhookUrl: string;
  enabled: boolean;
  notifyCritical: boolean;
  notifyHigh: boolean;
  notifyMedium: boolean;
  frequency: "instant" | "daily" | "weekly" | "monthly";
  lastDigestAt: string | null;
  createdAt: string;
}

type IntegrationType = "slack" | "discord" | "email" | "webhook";

// ─── Integration metadata ────────────────────────────────────────────

const INTEGRATION_META: Record<
  IntegrationType,
  {
    name: string;
    blurb: string;
    icon: typeof Slack;
    color: string;
    placeholder: string;
    helpText: string;
  }
> = {
  slack: {
    name: "Slack",
    blurb: "Channel alerts when new criticals land. Block Kit formatted messages.",
    icon: Slack,
    color: "#4a154b",
    placeholder: "https://hooks.slack.com/services/T.../B.../...",
    helpText:
      "Create an Incoming Webhook in your Slack workspace settings → Apps → Incoming Webhooks.",
  },
  discord: {
    name: "Discord",
    blurb: "Rich embed posts for teams that live on Discord.",
    icon: MessagesSquare,
    color: "#5865f2",
    placeholder: "https://discord.com/api/webhooks/...",
    helpText:
      "In your Discord channel → Edit Channel → Integrations → Webhooks → New Webhook → Copy URL.",
  },
  webhook: {
    name: "Generic Webhook",
    blurb: "POST JSON to any URL on every scan or new CVE.",
    icon: Webhook,
    color: "#7c5cff",
    placeholder: "https://your-server.com/api/depvion-webhook",
    helpText: "We'll POST a JSON payload with scan results to this URL.",
  },
  email: {
    name: "Email",
    blurb: "Send scan alerts directly to any email address via AWS SES.",
    icon: Zap,
    color: "#0052cc",
    placeholder: "security-team@yourcompany.com",
    helpText:
      "Enter the email address where you want to receive scan alerts and digest reports.",
  },
};

const AVAILABLE_TYPES: IntegrationType[] = ["email"];

// ─── Upcoming (not yet functional) ───────────────────────────────────

const UPCOMING = [
  {
    name: "Slack",
    blurb: "Channel alerts when new criticals land. Block Kit formatted messages.",
    icon: Slack,
    color: "#4a154b",
  },
  {
    name: "Discord",
    blurb: "Rich embed posts for teams that live on Discord.",
    icon: MessagesSquare,
    color: "#5865f2",
  },
  {
    name: "Generic Webhook",
    blurb: "POST JSON to any URL on every scan or new CVE.",
    icon: Webhook,
    color: "#7c5cff",
  },
  {
    name: "GitHub",
    blurb: "Pull request comments and Code Scanning SARIF uploads. Coming Q3.",
    icon: Github,
    color: "#181717",
  },
  {
    name: "GitLab",
    blurb: "MR comments and SAST integration. Coming Q3.",
    icon: Gitlab,
    color: "#fc6d26",
  },
];

// ─── Page ────────────────────────────────────────────────────────────

export default function IntegrationsPage() {
  const toast = useToast();
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState<IntegrationType | null>(null);

  // Fetch integrations on mount
  const fetchIntegrations = useCallback(async () => {
    try {
      const res = await fetch("/api/integrations");
      if (res.ok) {
        const data = (await res.json()) as { integrations: Integration[] };
        setIntegrations(data.integrations);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchIntegrations();
  }, [fetchIntegrations]);

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Disconnect ${name}?`)) return;
    const res = await fetch(`/api/integrations/${id}`, { method: "DELETE" });
    if (res.ok) {
      setIntegrations((prev) => prev.filter((i) => i.id !== id));
      toast.info(`${name} disconnected`);
    } else {
      toast.error("Failed to disconnect");
    }
  };

  const handleToggle = async (id: string, enabled: boolean) => {
    const res = await fetch(`/api/integrations/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ enabled: !enabled }),
    });
    if (res.ok) {
      setIntegrations((prev) =>
        prev.map((i) => (i.id === id ? { ...i, enabled: !enabled } : i))
      );
    }
  };

  const handleTest = async (id: string, name: string) => {
    toast.info(`Testing ${name}...`);
    const res = await fetch(`/api/integrations/${id}/test`, { method: "POST" });
    if (res.ok) {
      toast.success(`Test sent to ${name}!`);
    } else {
      const data = (await res.json()) as { error?: string };
      toast.error(data.error ?? "Test failed");
    }
  };

  // Group connected integrations by type
  const connectedByType = new Map<string, Integration[]>();
  for (const i of integrations) {
    const list = connectedByType.get(i.type) ?? [];
    list.push(i);
    connectedByType.set(i.type, list);
  }

  return (
    <div className="space-y-6 max-w-[1100px] mx-auto">
      <div>
        <p className="text-xs uppercase tracking-wider text-ink-subtle">
          Integrations
        </p>
        <h1 className="text-2xl md:text-3xl font-semibold mt-1 tracking-tight">
          Connect Depvion to your stack
        </h1>
        <p className="text-sm text-ink-muted mt-1">
          We send notifications and SBOM payloads. We never read source code.
        </p>
      </div>

      {/* Connected integrations */}
      {integrations.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-medium text-ink-subtle uppercase tracking-wider">
            Connected
          </h2>
          <div className="grid md:grid-cols-2 gap-3">
            {integrations.map((integration) => {
              const meta = INTEGRATION_META[integration.type];
              return (
                <Card key={integration.id} className="p-5 flex items-start gap-4">
                  <div
                    className="grid place-items-center w-11 h-11 rounded-xl shrink-0"
                    style={{ background: `${meta.color}22`, color: meta.color }}
                  >
                    <meta.icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-medium text-ink truncate">
                        {integration.name}
                      </h3>
                      <Badge tone={integration.enabled ? "success" : "neutral"}>
                        {integration.enabled ? "Active" : "Paused"}
                      </Badge>
                    </div>
                    <p className="text-xs text-ink-muted mt-1 font-mono truncate">
                      {integration.webhookUrl.replace(/^https?:\/\//, "").slice(0, 40)}...
                    </p>
                    <p className="text-xs text-ink-muted mt-0.5">
                      📅 {integration.frequency === "instant" ? "Instant alerts" : `${integration.frequency.charAt(0).toUpperCase() + integration.frequency.slice(1)} digest (auto-rescan)`}
                    </p>
                    <div className="mt-3 flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleTest(integration.id, integration.name)}
                      >
                        <Send className="w-3 h-3" />
                        Test
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          handleToggle(integration.id, integration.enabled)
                        }
                      >
                        {integration.enabled ? "Pause" : "Resume"}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          handleDelete(integration.id, integration.name)
                        }
                        className="text-severity-critical border-severity-critical/30 hover:bg-severity-critical/10"
                      >
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Available integrations */}
      <div className="space-y-3">
        <h2 className="text-sm font-medium text-ink-subtle uppercase tracking-wider">
          {integrations.length > 0 ? "Add more" : "Available"}
        </h2>
        <div className="grid md:grid-cols-2 gap-3">
          {AVAILABLE_TYPES.map((type) => {
            const meta = INTEGRATION_META[type];
            const count = connectedByType.get(type)?.length ?? 0;
            return (
              <Card key={type} className="p-5 flex items-start gap-4" hover>
                <div
                  className="grid place-items-center w-11 h-11 rounded-xl shrink-0"
                  style={{ background: `${meta.color}22`, color: meta.color }}
                >
                  <meta.icon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium text-ink">{meta.name}</h3>
                    {count > 0 && (
                      <Badge tone="accent">{count} connected</Badge>
                    )}
                  </div>
                  <p className="text-sm text-ink-muted mt-1 leading-relaxed">
                    {meta.blurb}
                  </p>
                  <div className="mt-3">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setShowModal(type)}
                    >
                      Connect
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Upcoming */}
      <div className="space-y-3">
        <h2 className="text-sm font-medium text-ink-subtle uppercase tracking-wider">
          Coming soon
        </h2>
        <div className="grid md:grid-cols-2 gap-3">
          {UPCOMING.map((it) => (
            <Card key={it.name} className="p-5 flex items-start gap-4 opacity-60">
              <div
                className="grid place-items-center w-11 h-11 rounded-xl shrink-0"
                style={{ background: `${it.color}22`, color: it.color }}
              >
                <it.icon className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-medium text-ink">{it.name}</h3>
                <p className="text-sm text-ink-muted mt-1 leading-relaxed">
                  {it.blurb}
                </p>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {/* CI API callout */}
      <Card className="p-5 border-accent/30 bg-accent-soft/30 flex items-start gap-3">
        <div className="grid place-items-center w-9 h-9 rounded-lg bg-accent text-white shrink-0">
          <Package className="w-4 h-4" />
        </div>
        <div>
          <p className="text-sm font-medium">Looking for CI scanning?</p>
          <p className="text-xs text-ink-muted mt-1">
            <code className="font-mono">curl -X POST /api/scan</code> with an API key. See the{" "}
            <a href="/docs#github-action" className="text-accent-glow hover:underline">
              docs
            </a>{" "}
            for the request format.
          </p>
        </div>
      </Card>

      {/* Connect Modal */}
      {showModal && (
        <ConnectModal
          type={showModal}
          onClose={() => setShowModal(null)}
          onCreated={(integration) => {
            setIntegrations((prev) => [integration, ...prev]);
            setShowModal(null);
          }}
        />
      )}
    </div>
  );
}

// ─── Connect Modal ───────────────────────────────────────────────────

function ConnectModal({
  type,
  onClose,
  onCreated,
}: {
  type: IntegrationType;
  onClose: () => void;
  onCreated: (integration: Integration) => void;
}) {
  const meta = INTEGRATION_META[type];
  const toast = useToast();
  const [name, setName] = useState(`${meta.name} alerts`);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [notifyCritical, setNotifyCritical] = useState(true);
  const [notifyHigh, setNotifyHigh] = useState(true);
  const [notifyMedium, setNotifyMedium] = useState(false);
  const [frequency, setFrequency] = useState<"instant" | "daily" | "weekly" | "monthly">("weekly");
  const [testFirst, setTestFirst] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!webhookUrl.trim()) {
      setError(type === "email" ? "Email address is required" : "Webhook URL is required");
      return;
    }

    if (type === "email") {
      const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRe.test(webhookUrl.trim())) {
        setError("Enter a valid email address");
        return;
      }
    } else {
      try {
        new URL(webhookUrl);
      } catch {
        setError("Enter a valid URL");
        return;
      }
    }

    setSaving(true);
    try {
      const res = await fetch("/api/integrations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          type,
          name: name.trim() || `${meta.name} integration`,
          webhookUrl: webhookUrl.trim(),
          notifyCritical,
          notifyHigh,
          notifyMedium,
          frequency,
          test: testFirst,
        }),
      });

      const data = (await res.json()) as {
        integration?: Integration;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Failed to create integration");
        return;
      }

      toast.success(`${meta.name} connected!`, "You'll receive alerts on new scans.");
      onCreated(data.integration!);
    } catch (err) {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative bg-bg-surface border border-border rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div
              className="grid place-items-center w-9 h-9 rounded-lg"
              style={{ background: `${meta.color}22`, color: meta.color }}
            >
              <meta.icon className="w-4 h-4" />
            </div>
            <h2 className="text-lg font-semibold">Connect {meta.name}</h2>
          </div>
          <button
            onClick={onClose}
            className="text-ink-muted hover:text-ink p-1 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1.5">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-bg-elevated border border-border rounded-lg text-sm h-10 px-3 focus:outline-none focus:ring-2 focus:ring-accent/50"
              placeholder="My Slack alerts"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5">
              {type === "email" ? "Email address" : "Webhook URL"}
            </label>
            <input
              type={type === "email" ? "email" : "url"}
              value={webhookUrl}
              onChange={(e) => {
                setWebhookUrl(e.target.value);
                setError("");
              }}
              className="w-full bg-bg-elevated border border-border rounded-lg text-sm h-10 px-3 font-mono focus:outline-none focus:ring-2 focus:ring-accent/50"
              placeholder={meta.placeholder}
              autoFocus
            />
            <p className="text-xs text-ink-muted mt-1.5">{meta.helpText}</p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">
              Notify on severity
            </label>
            <div className="flex flex-wrap gap-3">
              <CheckboxItem
                label="Critical"
                checked={notifyCritical}
                onChange={setNotifyCritical}
                color="bg-severity-critical"
              />
              <CheckboxItem
                label="High"
                checked={notifyHigh}
                onChange={setNotifyHigh}
                color="bg-severity-high"
              />
              <CheckboxItem
                label="Medium"
                checked={notifyMedium}
                onChange={setNotifyMedium}
                color="bg-severity-medium"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">
              Notification frequency
            </label>
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as typeof frequency)}
              className="w-full bg-bg-elevated border border-border rounded-lg text-sm h-10 px-3 focus:outline-none focus:ring-2 focus:ring-accent/50"
            >
              <option value="instant">Instant — notify on every scan</option>
              <option value="daily">Daily digest — auto-rescan & summary every 24h</option>
              <option value="weekly">Weekly digest — auto-rescan & summary every 7 days</option>
              <option value="monthly">Monthly digest — auto-rescan & summary every 30 days</option>
            </select>
            <p className="text-xs text-ink-muted mt-1.5">
              {frequency === "instant"
                ? "You'll get a notification every time a project is scanned."
                : `Projects are automatically rescanned and a compiled report is sent ${frequency}.`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="test-first"
              checked={testFirst}
              onChange={(e) => setTestFirst(e.target.checked)}
              className="rounded border-border"
            />
            <label htmlFor="test-first" className="text-sm text-ink-muted">
              Send a test message before saving
            </label>
          </div>

          {error && (
            <div className="text-sm text-severity-critical bg-severity-critical/10 border border-severity-critical/20 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {testFirst ? "Testing & saving..." : "Saving..."}
                </>
              ) : (
                "Connect"
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Checkbox helper ─────────────────────────────────────────────────

function CheckboxItem({
  label,
  checked,
  onChange,
  color,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  color: string;
}) {
  return (
    <label className="flex items-center gap-2 cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="rounded border-border"
      />
      <span className={`w-2 h-2 rounded-full ${color}`} />
      <span className="text-sm">{label}</span>
    </label>
  );
}
