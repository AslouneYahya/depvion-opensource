"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, ShieldCheck, Sparkles, Trash2, Users } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ToastProvider";
import { useSession } from "@/lib/auth";
import { useMounted } from "@/lib/hooks";

interface Member {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  invitedAt: string;
}

export default function TeamPage() {
  const { session } = useSession();
  const toast = useToast();
  const mounted = useMounted();

  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);

  const isPaidPlan = mounted && session?.plan && session.plan !== "free";

  const fetchMembers = useCallback(async () => {
    try {
      const res = await fetch("/api/team");
      if (res.ok) {
        const data = (await res.json()) as { members: Member[] };
        setMembers(data.members);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  const onInvite = async (email: string, name: string, role: string) => {
    const res = await fetch("/api/team", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, name, role }),
    });
    const data = await res.json();

    if (!res.ok) {
      if (res.status === 403) {
        toast.info("Upgrade required", data.error || "Team invitations require a paid plan.");
      } else if (res.status === 409) {
        toast.error("Already invited", `${email} is already on the team.`);
      } else {
        toast.error("Error", data.error || "Could not send invite.");
      }
      return;
    }

    setMembers((prev) => [data.member, ...prev]);
    toast.success("Invite sent", `${email} has been added to your team.`);
    setInviteOpen(false);
  };

  const onRemove = async (id: string, name: string) => {
    if (!window.confirm(`Remove ${name} from the team?`)) return;
    const res = await fetch(`/api/team/${id}`, { method: "DELETE" });
    if (res.ok) {
      setMembers((prev) => prev.filter((m) => m.id !== id));
      toast.info(`${name} removed`);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <p className="text-xs uppercase tracking-wider text-ink-subtle">Team</p>
        <h1 className="text-2xl md:text-3xl font-semibold mt-1 tracking-tight">
          Members
        </h1>
        <p className="text-sm text-ink-muted mt-1">
          Team workspaces are part of the $49/mo Team plan.
        </p>
      </div>

      {!isPaidPlan && (
        <Card className="p-5 flex items-start gap-3 border-accent/30 bg-accent-soft/30">
          <div className="grid place-items-center w-9 h-9 rounded-lg bg-accent text-white shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium">Team plan unlocks shared workspaces</p>
            <p className="text-xs text-ink-muted mt-0.5">
              Role-based access, audit log, and 10 user seats included.
            </p>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              window.location.href = "/#pricing";
            }}
          >
            Upgrade
          </Button>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <h2 className="font-medium">Members ({members.length + 1})</h2>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setInviteOpen(true)}
          >
            <Plus className="w-3.5 h-3.5" />
            Invite member
          </Button>
        </div>
        <div className="divide-y divide-border">
          <MemberRow
            name={mounted ? session?.name ?? "You" : "You"}
            email={mounted ? session?.email ?? "" : ""}
            role="Owner"
            status="active"
            you
          />
          {members.map((m) => (
            <MemberRow
              key={m.id}
              name={m.name}
              email={m.email}
              role={m.role}
              status={m.status}
              onRemove={() => onRemove(m.id, m.name)}
            />
          ))}
        </div>
      </Card>

      <Card className="p-5 flex items-start gap-3">
        <div className="grid place-items-center w-9 h-9 rounded-lg bg-white/5 text-ink-muted shrink-0">
          <ShieldCheck className="w-4 h-4" />
        </div>
        <div>
          <p className="text-sm font-medium">SSO & SAML</p>
          <p className="text-xs text-ink-muted mt-1">
            Enterprise tier supports Okta, Google Workspace, Microsoft Entra,
            and any SAML 2.0 IdP. Email{" "}
            <a href="mailto:hello@depvion.com" className="text-accent-glow hover:underline">
              hello@depvion.com
            </a>
            .
          </p>
        </div>
      </Card>

      <InviteModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        onInvite={onInvite}
        seatsUsed={members.length + 1}
        seatsTotal={isPaidPlan ? 10 : 1}
      />
    </div>
  );
}

function MemberRow({
  name,
  email,
  role,
  status,
  you,
  onRemove,
}: {
  name: string;
  email: string;
  role: string;
  status: string;
  you?: boolean;
  onRemove?: () => void;
}) {
  return (
    <div className="px-5 py-3 flex items-center gap-3">
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-accent-glow to-accent grid place-items-center text-xs font-semibold text-white shrink-0">
        {name
          .split(" ")
          .map((s) => s[0])
          .join("")
          .slice(0, 2)
          .toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium truncate">{name}</p>
          {you && <Badge tone="accent">You</Badge>}
          {status === "pending" && <Badge tone="neutral">Pending</Badge>}
        </div>
        <p className="text-xs text-ink-subtle truncate">{email}</p>
      </div>
      <Badge tone="neutral">{role}</Badge>
      {onRemove && (
        <button
          onClick={onRemove}
          className="text-ink-subtle hover:text-severity-critical p-1 rounded transition-colors"
          aria-label="Remove member"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

function InviteModal({
  open,
  onClose,
  onInvite,
  seatsUsed,
  seatsTotal,
}: {
  open: boolean;
  onClose: () => void;
  onInvite: (email: string, name: string, role: string) => void;
  seatsUsed: number;
  seatsTotal: number;
}) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState("Member");
  const [error, setError] = useState<string | null>(null);

  const handleClose = () => {
    setEmail("");
    setName("");
    setRole("Member");
    setError(null);
    onClose();
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = email.trim();
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRe.test(trimmed)) {
      setError("Enter a valid email address.");
      return;
    }
    onInvite(trimmed, name.trim(), role);
    setEmail("");
    setName("");
    setRole("Member");
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Invite a teammate"
      description={`Seats used: ${seatsUsed} / ${seatsTotal}`}
    >
      <form className="space-y-3" onSubmit={submit}>
        <div>
          <label className="text-xs text-ink-muted block mb-1">Email</label>
          <input
            type="email"
            required
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="teammate@company.com"
            className="w-full bg-bg-panel border border-border rounded-md text-sm h-9 px-3 placeholder:text-ink-subtle focus:border-accent/60 outline-none"
          />
        </div>
        <div>
          <label className="text-xs text-ink-muted block mb-1">
            Display name <span className="text-ink-subtle">(optional)</span>
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Jane Smith"
            className="w-full bg-bg-panel border border-border rounded-md text-sm h-9 px-3 placeholder:text-ink-subtle focus:border-accent/60 outline-none"
          />
        </div>
        <div>
          <label className="text-xs text-ink-muted block mb-1">Role</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full bg-bg-panel border border-border rounded-md text-sm h-9 px-2"
          >
            <option value="Member">Member — read & scan</option>
            <option value="Admin">Admin — manage projects & integrations</option>
          </select>
        </div>

        {error && (
          <p className="text-xs text-severity-critical bg-severity-critical/10 border border-severity-critical/30 rounded-md px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" size="sm" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm">
            <Users className="w-3.5 h-3.5" />
            Send invite
          </Button>
        </div>
      </form>
    </Modal>
  );
}
