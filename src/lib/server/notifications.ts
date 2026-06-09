import { query, uid } from "./db";
import { escapeHtml } from "./html";
import { postWebhookJson } from "./urlSafety";
import type { ScanResult, Severity } from "../types";

// ─── In-app notifications ────────────────────────────────────────────

/**
 * Insert an in-app notification row for the user.
 * Called from the project save flow when critical/high vulns are found.
 */
export async function insertNotification(
  userId: string,
  data: {
    title: string;
    body: string;
    href?: string;
    tone: "info" | "warn" | "critical";
  }
) {
  const id = uid("ntf");
  await query(
    `INSERT INTO notifications (id, user_id, title, body, href, tone)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [id, userId, data.title, data.body, data.href ?? null, data.tone]
  );
}

// ─── Integration types & helpers ─────────────────────────────────────

export interface IntegrationRow {
  id: string;
  user_id: string;
  type: "slack" | "discord" | "email" | "webhook";
  name: string;
  webhook_url: string;
  enabled: boolean;
  notify_critical: boolean;
  notify_high: boolean;
  notify_medium: boolean;
  frequency: string;
  last_digest_at: Date | null;
  created_at: Date;
}

export interface Integration {
  id: string;
  userId: string;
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

function rowToIntegration(row: IntegrationRow): Integration {
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type,
    name: row.name,
    webhookUrl: row.webhook_url,
    enabled: row.enabled,
    notifyCritical: row.notify_critical,
    notifyHigh: row.notify_high,
    notifyMedium: row.notify_medium,
    frequency: (row.frequency as Integration["frequency"]) || "instant",
    lastDigestAt: row.last_digest_at instanceof Date ? row.last_digest_at.toISOString() : row.last_digest_at,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

// ─── CRUD ────────────────────────────────────────────────────────────

export async function getIntegrations(userId: string): Promise<Integration[]> {
  const { rows } = await query<IntegrationRow>(
    `SELECT * FROM integrations WHERE user_id = $1 ORDER BY created_at DESC`,
    [userId]
  );
  return rows.map(rowToIntegration);
}

export async function getIntegration(id: string, userId: string): Promise<Integration | null> {
  const { rows } = await query<IntegrationRow>(
    `SELECT * FROM integrations WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );
  return rows.length > 0 ? rowToIntegration(rows[0]) : null;
}

export async function createIntegration(
  userId: string,
  data: {
    type: Integration["type"];
    name: string;
    webhookUrl: string;
    notifyCritical?: boolean;
    notifyHigh?: boolean;
    notifyMedium?: boolean;
    frequency?: Integration["frequency"];
  }
): Promise<Integration> {
  const id = uid("int");
  await query(
    `INSERT INTO integrations (id, user_id, type, name, webhook_url, notify_critical, notify_high, notify_medium, frequency)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      id,
      userId,
      data.type,
      data.name,
      data.webhookUrl,
      data.notifyCritical !== false,
      data.notifyHigh !== false,
      data.notifyMedium ?? false,
      data.frequency || "instant",
    ]
  );
  return (await getIntegration(id, userId))!;
}

export async function updateIntegration(
  id: string,
  userId: string,
  data: Partial<{
    name: string;
    webhookUrl: string;
    enabled: boolean;
    notifyCritical: boolean;
    notifyHigh: boolean;
    notifyMedium: boolean;
    frequency: Integration["frequency"];
    lastDigestAt: string;
  }>
): Promise<Integration | null> {
  const existing = await getIntegration(id, userId);
  if (!existing) return null;

  const fields: string[] = [];
  const values: unknown[] = [];
  let paramIdx = 1;

  if (data.name !== undefined) { fields.push(`name = $${paramIdx++}`); values.push(data.name); }
  if (data.webhookUrl !== undefined) { fields.push(`webhook_url = $${paramIdx++}`); values.push(data.webhookUrl); }
  if (data.enabled !== undefined) { fields.push(`enabled = $${paramIdx++}`); values.push(data.enabled); }
  if (data.notifyCritical !== undefined) { fields.push(`notify_critical = $${paramIdx++}`); values.push(data.notifyCritical); }
  if (data.notifyHigh !== undefined) { fields.push(`notify_high = $${paramIdx++}`); values.push(data.notifyHigh); }
  if (data.notifyMedium !== undefined) { fields.push(`notify_medium = $${paramIdx++}`); values.push(data.notifyMedium); }
  if (data.frequency !== undefined) { fields.push(`frequency = $${paramIdx++}`); values.push(data.frequency); }
  if (data.lastDigestAt !== undefined) { fields.push(`last_digest_at = $${paramIdx++}`); values.push(data.lastDigestAt); }

  if (fields.length === 0) return existing;

  values.push(id, userId);
  await query(
    `UPDATE integrations SET ${fields.join(", ")} WHERE id = $${paramIdx++} AND user_id = $${paramIdx}`,
    values
  );

  return await getIntegration(id, userId);
}

export async function deleteIntegration(id: string, userId: string): Promise<boolean> {
  const { rowCount } = await query(
    `DELETE FROM integrations WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );
  return (rowCount ?? 0) > 0;
}

// ─── Notification dispatch ───────────────────────────────────────────

/**
 * Sends notifications to all enabled integrations for a user based on scan results.
 * Called after a scan completes with findings.
 */
export async function dispatchNotifications(
  userId: string,
  scan: ScanResult,
  projectName?: string
): Promise<{ sent: number; errors: string[] }> {
  // Only dispatch to "instant" integrations. Scheduled ones are handled by the digest cron.
  const allIntegrations = await getIntegrations(userId);
  const integrations = allIntegrations.filter(
    (i) => i.enabled && i.frequency === "instant"
  );
  if (integrations.length === 0) return { sent: 0, errors: [] };

  // Determine max severity in this scan
  const hasCritical = scan.counts.critical > 0;
  const hasHigh = scan.counts.high > 0;
  const hasMedium = scan.counts.medium > 0;

  let sent = 0;
  const errors: string[] = [];

  for (const integration of integrations) {
    // Check if this integration cares about the severities found
    const shouldNotify =
      (hasCritical && integration.notifyCritical) ||
      (hasHigh && integration.notifyHigh) ||
      (hasMedium && integration.notifyMedium);

    if (!shouldNotify) continue;

    try {
      switch (integration.type) {
        case "slack":
          await sendSlackNotification(integration, scan, projectName);
          break;
        case "discord":
          await sendDiscordNotification(integration, scan, projectName);
          break;
        case "webhook":
          await sendGenericWebhook(integration, scan, projectName);
          break;
        case "email":
          await sendEmailNotification(integration, scan, projectName);
          break;
      }
      sent++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`${integration.name}: ${msg}`);
      console.error(`[notifications] Failed to send to ${integration.name}:`, msg);
    }
  }

  return { sent, errors };
}

// ─── Slack Notification ──────────────────────────────────────────────

async function sendSlackNotification(integration: Integration, scan: ScanResult, projectName?: string) {
  const title = projectName ? `🔍 Scan complete: ${projectName}` : `🔍 Scan complete: ${scan.filename}`;
  const severityLine = [
    scan.counts.critical > 0 ? `🔴 ${scan.counts.critical} Critical` : null,
    scan.counts.high > 0 ? `🟠 ${scan.counts.high} High` : null,
    scan.counts.medium > 0 ? `🟡 ${scan.counts.medium} Medium` : null,
  ].filter(Boolean).join("  •  ");

  const payload = {
    blocks: [
      { type: "header", text: { type: "plain_text", text: title, emoji: true } },
      { type: "section", fields: [
        { type: "mrkdwn", text: `*Score:* ${scan.score}/100` },
        { type: "mrkdwn", text: `*Dependencies:* ${scan.dependencyCount}` },
        { type: "mrkdwn", text: `*Ecosystem:* ${scan.ecosystem}` },
        { type: "mrkdwn", text: `*Findings:* ${scan.findings.length}` },
      ]},
      { type: "section", text: { type: "mrkdwn", text: severityLine || "✅ No vulnerabilities found" } },
    ],
  };

  const res = await postWebhookJson(integration.webhookUrl, payload);
  if (!res.ok) throw new Error(`Slack returned ${res.status}`);
}

// ─── Discord Notification ────────────────────────────────────────────

async function sendDiscordNotification(integration: Integration, scan: ScanResult, projectName?: string) {
  const title = projectName ? `Scan complete: ${projectName}` : `Scan complete: ${scan.filename}`;
  const color = scan.counts.critical > 0 ? 0xff4444 : scan.counts.high > 0 ? 0xff8800 : scan.counts.medium > 0 ? 0xffcc00 : 0x44cc44;

  const payload = {
    embeds: [{
      title, color,
      fields: [
        { name: "Score", value: `${scan.score}/100`, inline: true },
        { name: "Dependencies", value: `${scan.dependencyCount}`, inline: true },
        { name: "Ecosystem", value: scan.ecosystem, inline: true },
        { name: "Critical", value: `${scan.counts.critical}`, inline: true },
        { name: "High", value: `${scan.counts.high}`, inline: true },
        { name: "Medium", value: `${scan.counts.medium}`, inline: true },
      ],
      footer: { text: "Depvion Security Scanner" },
      timestamp: scan.scannedAt,
    }],
  };

  const res = await postWebhookJson(integration.webhookUrl, payload);
  if (!res.ok) throw new Error(`Discord returned ${res.status}`);
}

// ─── Generic Webhook ─────────────────────────────────────────────────

async function sendGenericWebhook(integration: Integration, scan: ScanResult, projectName?: string) {
  const payload = {
    event: "scan.completed",
    project: projectName ?? scan.filename,
    score: scan.score,
    ecosystem: scan.ecosystem,
    dependencyCount: scan.dependencyCount,
    counts: scan.counts,
    findingsCount: scan.findings.length,
    scannedAt: scan.scannedAt,
    topFindings: scan.findings.slice(0, 5).map((f) => ({
      name: f.dependency.name, version: f.dependency.version,
      severity: f.vulnerabilities[0]?.severity, cve: f.vulnerabilities[0]?.id,
    })),
  };

  const res = await postWebhookJson(integration.webhookUrl, payload);
  if (!res.ok) throw new Error(`Webhook returned ${res.status}`);
}

// ─── Email Notification ──────────────────────────────────────────────

async function sendEmailNotification(integration: Integration, scan: ScanResult, projectName?: string) {
  const { sendEmail } = await import("./email");
  const title = projectName ? `Depvion Scan: ${projectName}` : `Depvion Scan: ${scan.filename}`;
  const safeTitle = escapeHtml(title);
  const html = `<div style="font-family:-apple-system,sans-serif;max-width:600px;margin:0 auto;padding:32px 20px;">
    <h2 style="color:#1a1a2e;">${safeTitle}</h2>
    <p>Score: <strong>${scan.score}/100</strong> - ${scan.dependencyCount} dependencies - ${scan.findings.length} vulnerable</p>
  </div>`;

  await sendEmail({ to: integration.webhookUrl, subject: title, html, text: title });
}

// ─── Scheduled Digest Functions ──────────────────────────────────────

export async function getIntegrationsDueForDigest(frequency: "daily" | "weekly" | "monthly"): Promise<IntegrationRow[]> {
  const now = new Date();
  let cutoff: Date;
  switch (frequency) {
    case "daily": cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000); break;
    case "weekly": cutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000); break;
    case "monthly": cutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000); break;
  }

  const { rows } = await query<IntegrationRow>(
    `SELECT * FROM integrations WHERE enabled = TRUE AND frequency = $1 AND (last_digest_at IS NULL OR last_digest_at < $2)`,
    [frequency, cutoff.toISOString()]
  );
  return rows;
}

export async function markDigestSent(integrationId: string): Promise<void> {
  await query(`UPDATE integrations SET last_digest_at = NOW() WHERE id = $1`, [integrationId]);
}

export type DigestProject = {
  name: string;
  score: number;
  prevScore: number;
  counts: Record<string, number>;
  ecosystem: string;
  totalDeps: number;
};

export async function sendDigest(integration: Integration, projects: DigestProject[]): Promise<{ ok: boolean; error?: string }> {
  try {
    switch (integration.type) {
      case "slack": await sendSlackDigest(integration, projects); break;
      case "discord": await sendDiscordDigest(integration, projects); break;
      case "webhook": await sendWebhookDigest(integration, projects); break;
      case "email": await sendEmailDigest(integration, projects); break;
      default: return { ok: false, error: "Unsupported type" };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

// ─── Slack Digest ────────────────────────────────────────────────────

async function sendSlackDigest(integration: Integration, projects: DigestProject[]) {
  const totalCritical = projects.reduce((s, p) => s + (p.counts.critical || 0), 0);
  const totalHigh = projects.reduce((s, p) => s + (p.counts.high || 0), 0);
  const avgScore = Math.round(projects.reduce((s, p) => s + p.score, 0) / projects.length);
  const freq = integration.frequency === "daily" ? "Daily" : integration.frequency === "weekly" ? "Weekly" : "Monthly";

  const projectLines = projects.slice(0, 10).map((p) => {
    const trend = p.score > p.prevScore ? "📈" : p.score < p.prevScore ? "📉" : "➡️";
    return `${trend} *${p.name}* — ${p.score}/100 (${p.counts.critical || 0}C / ${p.counts.high || 0}H / ${p.counts.medium || 0}M)`;
  });

  const payload = {
    blocks: [
      { type: "header", text: { type: "plain_text", text: `📊 ${freq} Security Digest`, emoji: true } },
      { type: "section", fields: [
        { type: "mrkdwn", text: `*Projects:* ${projects.length}` },
        { type: "mrkdwn", text: `*Avg Score:* ${avgScore}/100` },
        { type: "mrkdwn", text: `*Critical:* ${totalCritical}` },
        { type: "mrkdwn", text: `*High:* ${totalHigh}` },
      ]},
      { type: "section", text: { type: "mrkdwn", text: projectLines.join("\n") || "No projects." } },
      { type: "context", elements: [{ type: "mrkdwn", text: `Depvion • ${new Date().toLocaleDateString()}` }] },
    ],
  };

  const res = await postWebhookJson(integration.webhookUrl, payload);
  if (!res.ok) throw new Error(`Slack returned ${res.status}`);
}

// ─── Discord Digest ──────────────────────────────────────────────────

async function sendDiscordDigest(integration: Integration, projects: DigestProject[]) {
  const totalCritical = projects.reduce((s, p) => s + (p.counts.critical || 0), 0);
  const totalHigh = projects.reduce((s, p) => s + (p.counts.high || 0), 0);
  const avgScore = Math.round(projects.reduce((s, p) => s + p.score, 0) / projects.length);
  const freq = integration.frequency === "daily" ? "Daily" : integration.frequency === "weekly" ? "Weekly" : "Monthly";
  const color = totalCritical > 0 ? 0xff4444 : totalHigh > 0 ? 0xff8800 : 0x44cc44;

  const projectLines = projects.slice(0, 10).map((p) => {
    const trend = p.score > p.prevScore ? "📈" : p.score < p.prevScore ? "📉" : "➡️";
    return `${trend} **${p.name}** — ${p.score}/100 (${p.counts.critical || 0}C / ${p.counts.high || 0}H / ${p.counts.medium || 0}M)`;
  });

  const payload = {
    embeds: [{
      title: `📊 ${freq} Security Digest`, color,
      fields: [
        { name: "Projects", value: `${projects.length}`, inline: true },
        { name: "Avg Score", value: `${avgScore}/100`, inline: true },
        { name: "Critical", value: `${totalCritical}`, inline: true },
        { name: "High", value: `${totalHigh}`, inline: true },
      ],
      description: projectLines.join("\n") || "No projects.",
      footer: { text: "Depvion Security Scanner" },
      timestamp: new Date().toISOString(),
    }],
  };

  const res = await postWebhookJson(integration.webhookUrl, payload);
  if (!res.ok) throw new Error(`Discord returned ${res.status}`);
}

// ─── Webhook Digest ──────────────────────────────────────────────────

async function sendWebhookDigest(integration: Integration, projects: DigestProject[]) {
  const payload = {
    event: "digest", frequency: integration.frequency, date: new Date().toISOString(),
    summary: {
      projectCount: projects.length,
      avgScore: Math.round(projects.reduce((s, p) => s + p.score, 0) / projects.length),
      totalCritical: projects.reduce((s, p) => s + (p.counts.critical || 0), 0),
      totalHigh: projects.reduce((s, p) => s + (p.counts.high || 0), 0),
    },
    projects,
  };

  const res = await postWebhookJson(integration.webhookUrl, payload);
  if (!res.ok) throw new Error(`Webhook returned ${res.status}`);
}

// ─── Email Digest ────────────────────────────────────────────────────

async function sendEmailDigest(integration: Integration, projects: DigestProject[]) {
  const { sendEmail } = await import("./email");
  const totalCritical = projects.reduce((s, p) => s + (p.counts.critical || 0), 0);
  const totalHigh = projects.reduce((s, p) => s + (p.counts.high || 0), 0);
  const totalMedium = projects.reduce((s, p) => s + (p.counts.medium || 0), 0);
  const avgScore = Math.round(projects.reduce((s, p) => s + p.score, 0) / projects.length);
  const totalDeps = projects.reduce((s, p) => s + p.totalDeps, 0);
  const freq = integration.frequency === "daily" ? "Daily" : integration.frequency === "weekly" ? "Weekly" : "Monthly";
  const dateStr = new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const scoreColor = avgScore >= 80 ? "#16a34a" : avgScore >= 50 ? "#ea580c" : "#dc2626";
  const sorted = [...projects].sort((a, b) => a.score - b.score);

  const projectRows = sorted.slice(0, 15).map((p) => {
    const trend = p.score > p.prevScore ? "up" : p.score < p.prevScore ? "down" : "flat";
    const trendColor = p.score > p.prevScore ? "#16a34a" : p.score < p.prevScore ? "#dc2626" : "#888";
    const barColor = p.score >= 80 ? "#16a34a" : p.score >= 50 ? "#f59e0b" : "#dc2626";
    const safeName = escapeHtml(p.name);
    const safeEcosystem = escapeHtml(p.ecosystem);
    return `<tr>
      <td style="padding:12px 16px;border-bottom:1px solid #f1f3f5;">
        <strong style="font-size:14px;color:#1a1a2e;">${safeName}</strong><br>
        <span style="font-size:12px;color:#888;">${safeEcosystem} - ${p.totalDeps} deps</span>
      </td>
      <td style="padding:12px 16px;border-bottom:1px solid #f1f3f5;text-align:center;">
        <span style="font-size:13px;font-weight:600;color:${barColor};">${p.score}/100</span>
        <span style="font-size:11px;color:${trendColor};font-weight:600;"> ${trend}${p.score !== p.prevScore ? Math.abs(p.score - p.prevScore) : ""}</span>
      </td>
      <td style="padding:12px 16px;border-bottom:1px solid #f1f3f5;font-size:13px;">
        ${p.counts.critical ? `<span style="background:#fef2f2;color:#dc2626;padding:2px 6px;border-radius:4px;font-size:11px;font-weight:600;">${p.counts.critical} CRIT</span> ` : ""}
        ${p.counts.high ? `<span style="background:#fff7ed;color:#ea580c;padding:2px 6px;border-radius:4px;font-size:11px;font-weight:600;">${p.counts.high} HIGH</span> ` : ""}
        ${p.counts.medium ? `<span style="background:#fefce8;color:#ca8a04;padding:2px 6px;border-radius:4px;font-size:11px;font-weight:600;">${p.counts.medium} MED</span>` : ""}
        ${!p.counts.critical && !p.counts.high && !p.counts.medium ? `<span style="color:#16a34a;">✓ Clean</span>` : ""}
      </td>
    </tr>`;
  }).join("");

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://depvion.com").replace(/\/$/, "");
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#f8f9fa;font-family:-apple-system,sans-serif;">
  <div style="max-width:640px;margin:0 auto;padding:24px 16px;">
    <div style="background:linear-gradient(135deg,#1a1a2e 0%,#2d1b69 100%);border-radius:12px;padding:32px;margin-bottom:24px;">
      <table style="width:100%;"><tr>
        <td><h1 style="color:white;margin:0;font-size:22px;">📊 ${freq} Security Digest</h1>
          <p style="color:rgba(255,255,255,0.7);margin:8px 0 0;font-size:14px;">${dateStr}</p></td>
        <td style="text-align:right;">
          <div style="background:rgba(255,255,255,0.1);border-radius:8px;padding:12px 16px;display:inline-block;">
            <span style="color:rgba(255,255,255,0.6);font-size:11px;text-transform:uppercase;">Avg Score</span><br>
            <span style="color:${scoreColor};font-size:28px;font-weight:700;">${avgScore}</span><span style="color:rgba(255,255,255,0.5);font-size:14px;">/100</span>
          </div></td>
      </tr></table>
    </div>
    <table style="width:100%;margin-bottom:24px;" cellpadding="0" cellspacing="0"><tr>
      <td style="padding:0 4px 0 0;width:25%;"><div style="background:white;border-radius:8px;padding:16px;text-align:center;border:1px solid #e5e7eb;"><div style="font-size:24px;font-weight:700;">${projects.length}</div><div style="font-size:11px;color:#888;text-transform:uppercase;margin-top:4px;">Projects</div></div></td>
      <td style="padding:0 4px;width:25%;"><div style="background:white;border-radius:8px;padding:16px;text-align:center;border:1px solid #e5e7eb;"><div style="font-size:24px;font-weight:700;color:#dc2626;">${totalCritical}</div><div style="font-size:11px;color:#888;text-transform:uppercase;margin-top:4px;">Critical</div></div></td>
      <td style="padding:0 4px;width:25%;"><div style="background:white;border-radius:8px;padding:16px;text-align:center;border:1px solid #e5e7eb;"><div style="font-size:24px;font-weight:700;color:#ea580c;">${totalHigh}</div><div style="font-size:11px;color:#888;text-transform:uppercase;margin-top:4px;">High</div></div></td>
      <td style="padding:0 0 0 4px;width:25%;"><div style="background:white;border-radius:8px;padding:16px;text-align:center;border:1px solid #e5e7eb;"><div style="font-size:24px;font-weight:700;">${totalDeps}</div><div style="font-size:11px;color:#888;text-transform:uppercase;margin-top:4px;">Deps</div></div></td>
    </tr></table>
    <div style="background:white;border-radius:12px;border:1px solid #e5e7eb;overflow:hidden;margin-bottom:24px;">
      <div style="padding:16px 20px;border-bottom:1px solid #f1f3f5;"><h2 style="margin:0;font-size:16px;">Project Health</h2></div>
      <table style="width:100%;border-collapse:collapse;">
        <thead><tr style="background:#f8f9fa;">
          <th style="padding:10px 16px;text-align:left;font-size:11px;text-transform:uppercase;color:#888;">Project</th>
          <th style="padding:10px 16px;text-align:center;font-size:11px;text-transform:uppercase;color:#888;">Score</th>
          <th style="padding:10px 16px;text-align:left;font-size:11px;text-transform:uppercase;color:#888;">Issues</th>
        </tr></thead>
        <tbody>${projectRows}</tbody>
      </table>
    </div>
    <div style="text-align:center;margin-bottom:24px;">
      <a href="${appUrl}/dashboard" style="display:inline-block;background:#7c5cff;color:white;padding:12px 32px;border-radius:8px;text-decoration:none;font-weight:500;">View Dashboard →</a>
    </div>
    <div style="text-align:center;padding:16px;border-top:1px solid #e5e7eb;">
      <p style="margin:0;font-size:12px;color:#888;">Depvion Security Scanner · <a href="${appUrl}/dashboard/settings" style="color:#7c5cff;">Manage notifications</a></p>
    </div>
  </div>
</body></html>`;

  const text = `${freq} Security Digest — ${dateStr}\n${projects.length} projects | Avg: ${avgScore}/100 | ${totalCritical}C ${totalHigh}H ${totalMedium}M`;

  const result = await sendEmail({
    to: integration.webhookUrl,
    subject: `📊 ${freq} Security Digest — ${totalCritical + totalHigh} issues across ${projects.length} projects`,
    html, text,
  });
  if (!result.ok) throw new Error("Email digest send failed");
}

// ─── Test Webhook ────────────────────────────────────────────────────

export async function testWebhook(type: Integration["type"], webhookUrl: string): Promise<{ ok: boolean; error?: string }> {
  try {
    if (type === "slack") {
      const res = await postWebhookJson(webhookUrl, { blocks: [{ type: "section", text: { type: "mrkdwn", text: "✅ *Depvion* — Webhook test successful!" } }] });
      if (!res.ok) return { ok: false, error: `Slack returned ${res.status}` };
    } else if (type === "discord") {
      const res = await postWebhookJson(webhookUrl, { embeds: [{ title: "✅ Depvion — Webhook test successful!", color: 0x44cc44 }] });
      if (!res.ok) return { ok: false, error: `Discord returned ${res.status}` };
    } else if (type === "webhook") {
      const res = await postWebhookJson(webhookUrl, { event: "test", message: "Depvion webhook test" });
      if (!res.ok) return { ok: false, error: `Webhook returned ${res.status}` };
    } else if (type === "email") {
      const { sendEmail } = await import("./email");
      const result = await sendEmail({ to: webhookUrl, subject: "✅ Depvion — Email test", html: "<h2>Email alerts active!</h2><p>You'll receive scan alerts here.</p>", text: "Depvion email test successful." });
      if (!result.ok) return { ok: false, error: "Email send failed" };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Connection failed" };
  }
}
