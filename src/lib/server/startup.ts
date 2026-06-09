import { ensureMigrations, getPool } from "./db";
import { getRedis } from "./redis";
import { startScheduler } from "./scheduler";

let startupPromise: Promise<void> | null = null;

export async function initializeServer(): Promise<void> {
  if (!startupPromise) {
    startupPromise = (async () => {
      await ensureMigrations();

      const pool = getPool();
      await pool.query("SELECT 1");

      const redis = getRedis();
      await redis.ping();

      startScheduler();
    })().catch((err) => {
      startupPromise = null;
      throw err;
    });
  }

  await startupPromise;
}
