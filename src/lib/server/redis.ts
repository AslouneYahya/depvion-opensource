import Redis from "ioredis";

const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6379";

let _redis: Redis | null = null;

/**
 * Get the shared Redis client instance.
 * Used for rate limiting and distributed scheduler locking.
 */
export function getRedis(): Redis {
  if (_redis) return _redis;

  _redis = new Redis(REDIS_URL, {
    maxRetriesPerRequest: 3,
    lazyConnect: true,
    retryStrategy(times) {
      if (times > 10) return null; // stop retrying
      return Math.min(times * 200, 5000);
    },
  });

  _redis.on("error", (err) => {
    console.error("[redis] Connection error:", err.message);
  });

  _redis.on("connect", () => {
    console.log("[redis] Connected");
  });

  _redis.connect().catch(() => {
    // Handled by error event
  });

  return _redis;
}

/**
 * Attempt to acquire a distributed lock using SETNX.
 * Returns true if the lock was acquired, false otherwise.
 * The lock auto-expires after `ttlSeconds`.
 */
export async function acquireLock(
  key: string,
  ttlSeconds: number
): Promise<boolean> {
  const redis = getRedis();
  const result = await redis.set(key, "1", "EX", ttlSeconds, "NX");
  return result === "OK";
}

/**
 * Release a distributed lock.
 */
export async function releaseLock(key: string): Promise<void> {
  const redis = getRedis();
  await redis.del(key);
}
