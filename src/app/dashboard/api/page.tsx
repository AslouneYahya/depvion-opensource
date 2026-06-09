"use client";

import { useCallback, useEffect, useState } from "react";
import { KeyRound, Plus, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { useMounted } from "@/lib/hooks";
import { useToast } from "@/components/ToastProvider";
import { relativeTime } from "@/lib/utils";

interface ApiKey {
  id: string;
  label: string;
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export default function ApiKeysPage() {
  const mounted = useMounted();
  const toast = useToast();
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [label, setLabel] = useState("");
  const [revealed, setRevealed] = useState<{ id: string; full: string } | null>(null);

  const fetchKeys = useCallback(async () => {
    try {
      const res = await fetch("/api/keys");
      if (res.ok) {
        const data = (await res.json()) as { keys: ApiKey[] };
        setKeys(data.keys);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchKeys();
  }, [fetchKeys]);

  const generate = async () => {
    const trimmed = label.trim() || "CI key";
    const res = await fetch("/api/keys", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ label: trimmed }),
    });
    const data = (await res.json()) as { key: ApiKey; fullToken: string };
    if (res.ok) {
      setKeys((prev) => [data.key, ...prev]);
      setRevealed({ id: data.key.id, full: data.fullToken });
      setLabel("");
      toast.success("API key created", "Save the full token now — we won't show it again.");
    } else {
      toast.error("Failed to create key");
    }
  };

  const revoke = async (id: string, keyLabel: string) => {
    if (!window.confirm(`Revoke "${keyLabel}"? Apps using this key will fail immediately.`)) return;
    const res = await fetch(`/api/keys/${id}`, { method: "DELETE" });
    if (res.ok) {
      setKeys((prev) => prev.filter((k) => k.id !== id));
      toast.info("Key revoked");
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <p className="text-xs uppercase tracking-wider text-ink-subtle">API</p>
        <h1 className="text-2xl md:text-3xl font-semibold mt-1 tracking-tight">
          API keys
        </h1>
        <p className="text-sm text-ink-muted mt-1">
          Use these as Bearer tokens against the scan API from CI, scripts, or internal tools.
        </p>
      </div>

      <Card className="p-5">
        <h2 className="font-medium mb-3">Create new key</h2>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. CI runner"
            onKeyDown={(e) => e.key === "Enter" && generate()}
            className="flex-1 px-3 h-9 rounded-lg bg-bg-elevated border border-border focus:border-border-strong outline-none text-sm"
          />
          <Button onClick={generate}>
            <Plus className="w-3.5 h-3.5" />
            Create key
          </Button>
        </div>
      </Card>

      {revealed && (
        <Card className="p-5 border-accent/40 bg-accent-soft/30">
          <p className="text-sm font-medium">Your new key</p>
          <p className="text-xs text-ink-muted mt-1">
            This is the only time we'll show the full token. Copy it now.
          </p>
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-border bg-bg-elevated px-3 py-2">
            <code className="flex-1 font-mono text-xs text-ink overflow-x-auto whitespace-nowrap">
              {revealed.full}
            </code>
            <CopyButton value={revealed.full} label="API key" />
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="mt-3"
            onClick={() => setRevealed(null)}
          >
            I've saved it, dismiss
          </Button>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-border">
          <h2 className="font-medium">Active keys</h2>
        </div>
        {!mounted || loading ? null : keys.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <KeyRound className="w-10 h-10 text-ink-subtle mx-auto mb-3" />
            <p className="text-sm text-ink-muted">No keys yet.</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {keys.map((k) => (
              <div key={k.id} className="px-5 py-4 flex items-center gap-3">
                <KeyRound className="w-4 h-4 text-ink-subtle shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{k.label}</p>
                  <p className="text-xs text-ink-subtle font-mono mt-0.5 truncate">
                    {k.prefix}
                  </p>
                </div>
                <div className="text-right text-xs text-ink-subtle shrink-0">
                  <p>created {relativeTime(k.createdAt)}</p>
                  <p>
                    {k.lastUsedAt ? `used ${relativeTime(k.lastUsedAt)}` : "never used"}
                  </p>
                </div>
                <button
                  onClick={() => revoke(k.id, k.label)}
                  className="text-ink-subtle hover:text-severity-critical p-2 rounded transition-colors"
                  aria-label="Revoke key"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-5">
        <h2 className="font-medium mb-2">Quickstart</h2>
        <p className="text-sm text-ink-muted mb-3">
          Use the key as a Bearer token to scan files via the API:
        </p>
        <div className="relative rounded-lg border border-border bg-bg-elevated">
          <pre className="text-xs font-mono p-4 pr-10 overflow-x-auto whitespace-pre">{`curl -X POST https://depvion.com/api/scan \\
  -F "file=@package.json" \\
  -H "Authorization: Bearer dp_live_..."`}</pre>
          <div className="absolute top-2 right-2">
            <CopyButton
              value={`curl -X POST https://depvion.com/api/scan -F "file=@package.json" -H "Authorization: Bearer dp_live_..."`}
            />
          </div>
        </div>
      </Card>
    </div>
  );
}
