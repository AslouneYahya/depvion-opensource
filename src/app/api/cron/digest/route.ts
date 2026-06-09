import { NextResponse } from "next/server";
import { listProjects, updateProjectFromScan } from "@/lib/server/projects";
import { scanDependencies } from "@/lib/scan";
import {
  getIntegrationsDueForDigest,
  markDigestSent,
  sendDigest,
  type Integration,
} from "@/lib/server/notifications";
import type { ScanResult } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300; // 5 min max for rescanning all projects

/**
 * POST /api/cron/digest?frequency=daily|weekly|monthly
 *
 * This endpoint should be called by a scheduler (cron job, Docker cron, or
 * external service like cron-job.org). It:
 *   1. Finds all integrations due for a digest at the given frequency
 *   2. For each user, rescans all their projects
 *   3. Compiles a digest summary and sends it to their integrations
 *
 * Security: Protected by CRON_SECRET env var.
 */
export async function POST(req: Request) {
  // Verify cron secret (prevent unauthorized triggers)
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || cronSecret.length < 16) {
    return NextResponse.json({ error: "CRON_SECRET is not configured." }, { status: 503 });
  }
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const frequency = searchParams.get("frequency") as "daily" | "weekly" | "monthly";

  if (!frequency || !["daily", "weekly", "monthly"].includes(frequency)) {
    return NextResponse.json(
      { error: "frequency must be daily, weekly, or monthly" },
      { status: 400 }
    );
  }

  // Get all integrations due for this frequency
  const dueIntegrations = await getIntegrationsDueForDigest(frequency);
  if (dueIntegrations.length === 0) {
    return NextResponse.json({ message: "No digests due", sent: 0 });
  }

  // Group by user
  const byUser = new Map<string, typeof dueIntegrations>();
  for (const row of dueIntegrations) {
    const list = byUser.get(row.user_id) ?? [];
    list.push(row);
    byUser.set(row.user_id, list);
  }

  let totalSent = 0;
  const errors: string[] = [];

  for (const [userId, integrationRows] of byUser) {
    // 1. Get all projects for this user
    const projects = await listProjects(userId);
    if (projects.length === 0) continue;

    // 2. Rescan each project (for npm projects with stored deps)
    const digestProjects: Array<{
      name: string;
      score: number;
      prevScore: number;
      counts: Record<string, number>;
      ecosystem: string;
      totalDeps: number;
    }> = [];

    for (const project of projects) {
      const prevScore = project.score;
      let currentScore = project.score;
      let currentCounts = project.counts;

      try {
        const deps = project.dependencies.length > 0
          ? project.dependencies
          : project.latestScan.findings.map((f) => f.dependency);
        if (deps.length > 0) {
          const result = await scanDependencies(
            project.filename,
            project.ecosystem as ScanResult["ecosystem"],
            deps
          );
          const updated = await updateProjectFromScan(userId, project.id, result);
          if (updated) {
            currentScore = updated.score;
            currentCounts = updated.counts;
          }
        }
      } catch {
        // If rescan fails, use existing data
      }

      digestProjects.push({
        name: project.name,
        score: currentScore,
        prevScore,
        counts: currentCounts,
        ecosystem: project.ecosystem,
        totalDeps: project.totalDeps,
      });
    }

    // 3. Send digest to each due integration for this user
    for (const row of integrationRows) {
      const integration: Integration = {
        id: row.id,
        userId: row.user_id,
        type: row.type,
        name: row.name,
        webhookUrl: row.webhook_url,
        enabled: true,
        notifyCritical: !!row.notify_critical,
        notifyHigh: !!row.notify_high,
        notifyMedium: !!row.notify_medium,
        frequency: row.frequency as Integration["frequency"],
        lastDigestAt: row.last_digest_at instanceof Date ? row.last_digest_at.toISOString() : row.last_digest_at,
        createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
      };

      const result = await sendDigest(integration, digestProjects);
      if (result.ok) {
        await markDigestSent(integration.id);
        totalSent++;
      } else {
        errors.push(`${integration.name}: ${result.error}`);
      }
    }
  }

  return NextResponse.json({
    message: `Digest complete for frequency=${frequency}`,
    usersProcessed: byUser.size,
    sent: totalSent,
    errors: errors.length > 0 ? errors : undefined,
  });
}
