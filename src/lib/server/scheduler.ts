/**
 * Production-grade scheduler with Redis distributed locking.
 * 
 * - Checks every hour if any digests are due
 * - Uses Redis SETNX lock to prevent duplicate sends across multiple instances
 * - Rescans all projects for users with due integrations
 * - Sends the digest email/slack/discord based on their chosen frequency
 */

import { randomBytes } from "crypto";
import Redis from "ioredis";
import { getIntegrationsDueForDigest, markDigestSent, sendDigest } from "./notifications";
import { listProjects, updateProjectFromScan } from "./projects";
import { scanDependencies } from "../scan";
import type { ScanResult } from "../types";
import type { Integration } from "./notifications";

const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6379";
const LOCK_TTL = 1800; // 30 min lock prevents overlap during large digest runs
const CHECK_INTERVAL = 60 * 60 * 1000; // 1 hour

let schedulerStarted = false;
let redis: Redis | null = null;

function getRedis(): Redis {
  if (!redis) {
    redis = new Redis(REDIS_URL, {
      maxRetriesPerRequest: 3,
      lazyConnect: true,
      retryStrategy(times) {
        if (times > 5) return null; // Stop retrying after 5 attempts
        return Math.min(times * 200, 2000);
      },
    });
    redis.on("error", (err) => {
      console.error("[scheduler] Redis error:", err.message);
    });
  }
  return redis;
}

/**
 * Acquire a distributed lock using Redis SET NX EX.
 * Returns true if lock acquired, false if another instance holds it.
 */
async function acquireLock(
  key: string,
  owner: string,
  ttlSeconds: number
): Promise<boolean> {
  try {
    const r = getRedis();
    const result = await r.set(key, owner, "EX", ttlSeconds, "NX");
    return result === "OK";
  } catch (err) {
    console.warn("[scheduler] Redis unavailable, skipping locked digest run", err);
    return false;
  }
}

async function releaseLock(key: string, owner: string): Promise<void> {
  try {
    const r = getRedis();
    await r.eval(
      "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
      1,
      key,
      owner
    );
  } catch {
    // Non-critical
  }
}

export function startScheduler() {
  if (schedulerStarted) return;
  schedulerStarted = true;

  console.log("[scheduler] Started — checking for due digests every hour");

  // Run 15s after startup (gives DB time to initialize)
  setTimeout(() => runAllDigests(), 15_000);

  // Then run every hour
  setInterval(() => runAllDigests(), CHECK_INTERVAL);
}

async function runAllDigests() {
  const lockKey = "depvion:scheduler:digest_lock";

  const lockOwner = `${process.pid}:${randomBytes(16).toString("base64url")}`;
  // Try to acquire lock (prevents duplicate runs across instances)
  const locked = await acquireLock(lockKey, lockOwner, LOCK_TTL);
  if (!locked) {
    console.log("[scheduler] Another instance is running digests, skipping");
    return;
  }

  console.log(`[scheduler] Checking for due digests at ${new Date().toISOString()}`);

  try {
    for (const frequency of ["daily", "weekly", "monthly"] as const) {
      try {
        await runDigestForFrequency(frequency);
      } catch (err) {
        console.error(`[scheduler] Error running ${frequency} digest:`, err);
      }
    }
  } finally {
    await releaseLock(lockKey, lockOwner);
  }
}

async function runDigestForFrequency(frequency: "daily" | "weekly" | "monthly") {
  const dueIntegrations = await getIntegrationsDueForDigest(frequency);
  if (dueIntegrations.length === 0) return;

  // Group by user
  const byUser = new Map<string, typeof dueIntegrations>();
  for (const row of dueIntegrations) {
    const list = byUser.get(row.user_id) ?? [];
    list.push(row);
    byUser.set(row.user_id, list);
  }

  console.log(`[scheduler] ${frequency}: ${dueIntegrations.length} integrations due for ${byUser.size} users`);

  for (const [userId, integrationRows] of byUser) {
    const projects = await listProjects(userId);
    if (projects.length === 0) continue;

    // Rescan each project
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
        // Use existing data if rescan fails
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

    // Send to each due integration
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
        console.log(`[scheduler] ✓ Sent ${frequency} digest to ${integration.name} (${integration.type})`);
      } else {
        console.error(`[scheduler] ✗ Failed: ${integration.name} — ${result.error}`);
      }
    }
  }
}
