import { randomBytes } from "crypto";
import { Pool, type QueryResultRow } from "pg";
import { runMigrations } from "./migrate";

// PostgreSQL connection pool. Uses DATABASE_URL from environment.
function databaseUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  if (process.env.NODE_ENV === "production") {
    throw new Error("DATABASE_URL is required in production.");
  }
  return "postgresql://depvion:depvion_secret@localhost:5432/depvion";
}

const DATABASE_URL = databaseUrl();

let _pool: Pool | null = null;
let _migrationPromise: Promise<void> | null = null;

export function getPool(): Pool {
  if (_pool) return _pool;

  _pool = new Pool({
    connectionString: DATABASE_URL,
    max: 20,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });

  _pool.on("error", (err) => {
    console.error("[db] Unexpected pool error:", err);
  });

  return _pool;
}

/**
 * Initialize the database schema.
 * Called by the startup health endpoint and still guarded on first query.
 */
export async function ensureMigrations(): Promise<void> {
  if (!_migrationPromise) {
    _migrationPromise = runMigrations(getPool()).catch((err) => {
      _migrationPromise = null;
      throw err;
    });
  }
  await _migrationPromise;
}

/**
 * Execute a parameterized query against the pool.
 * Automatically initializes the DB on first call.
 */
export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<{ rows: T[]; rowCount: number | null }> {
  await ensureMigrations();
  const pool = getPool();
  const result = await pool.query<T>(text, params);
  return { rows: result.rows, rowCount: result.rowCount };
}

/**
 * Generate a prefixed unique ID (same logic as before).
 */
export function uid(prefix = "id"): string {
  return `${prefix}_${randomBytes(16).toString("base64url")}`;
}
