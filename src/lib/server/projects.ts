import { query, uid } from "./db";
import type { Dependency, ScanResult, Severity } from "../types";

export interface ProjectRecord {
  id: string;
  userId: string;
  name: string;
  ecosystem: string;
  filename: string;
  score: number;
  totalDeps: number;
  starred: boolean;
  counts: Record<Severity, number>;
  trend: number[];
  latestScan: ScanResult;
  dependencies: Dependency[];
  createdAt: string;
  lastScannedAt: string;
}

interface Row {
  id: string;
  user_id: string;
  name: string;
  ecosystem: string;
  filename: string;
  score: number;
  total_deps: number;
  starred: boolean;
  counts_json: Record<string, number> | string;
  trend_json: number[] | string;
  latest_scan_json: ScanResult | string;
  dependencies_json: Dependency[] | string | null;
  created_at: Date;
  last_scanned_at: Date;
}

function parseJson<T>(value: T | string | null | undefined, fallback: T): T {
  if (value === null || value === undefined) return fallback;
  return typeof value === "string" ? (JSON.parse(value) as T) : value;
}

function dependenciesFromScan(scan: ScanResult): Dependency[] {
  if (Array.isArray(scan.dependencies)) return scan.dependencies;
  return scan.findings.map((f) => f.dependency);
}

function fromRow(row: Row): ProjectRecord {
  const latestScan = parseJson<ScanResult>(row.latest_scan_json, {} as ScanResult);
  const dependencies = parseJson<Dependency[]>(
    row.dependencies_json,
    dependenciesFromScan(latestScan)
  );
  if (!Array.isArray(latestScan.dependencies)) {
    latestScan.dependencies = dependencies;
  }

  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    ecosystem: row.ecosystem,
    filename: row.filename,
    score: row.score,
    totalDeps: row.total_deps,
    starred: row.starred,
    counts: parseJson(row.counts_json, {} as Record<Severity, number>),
    trend: parseJson(row.trend_json, []),
    latestScan,
    dependencies,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    lastScannedAt: row.last_scanned_at instanceof Date ? row.last_scanned_at.toISOString() : String(row.last_scanned_at),
  };
}

export async function listProjects(userId: string): Promise<ProjectRecord[]> {
  const { rows } = await query<Row>(
    `SELECT * FROM projects WHERE user_id = $1 ORDER BY starred DESC, last_scanned_at DESC`,
    [userId]
  );
  return rows.map(fromRow);
}

export async function getProject(userId: string, id: string): Promise<ProjectRecord | null> {
  const { rows } = await query<Row>(
    `SELECT * FROM projects WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );
  return rows.length > 0 ? fromRow(rows[0]) : null;
}

export async function createProjectFromScan(
  userId: string,
  scan: ScanResult,
  suggestedName?: string
): Promise<ProjectRecord> {
  const id = uid("p");
  const name =
    suggestedName?.trim() ||
    scan.filename.replace(/\.(json|xml|txt|lock|toml)$/i, "") ||
    "untitled-project";
  const trend = [scan.score];
  const now = new Date().toISOString();

  await query(
    `INSERT INTO projects
     (id, user_id, name, ecosystem, filename, score, total_deps,
      starred, counts_json, trend_json, latest_scan_json, dependencies_json,
      created_at, last_scanned_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, FALSE, $8, $9, $10, $11, $12, $13)`,
    [
      id,
      userId,
      name,
      scan.ecosystem,
      scan.filename,
      scan.score,
      scan.dependencyCount,
      JSON.stringify(scan.counts),
      JSON.stringify(trend),
      JSON.stringify(scan),
      JSON.stringify(scan.dependencies),
      now,
      now,
    ]
  );

  return (await getProject(userId, id))!;
}

export async function updateProjectFromScan(
  userId: string,
  id: string,
  scan: ScanResult
): Promise<ProjectRecord | null> {
  const existing = await getProject(userId, id);
  if (!existing) return null;
  const trend = [...existing.trend.slice(-13), scan.score];
  const now = new Date().toISOString();

  await query(
    `UPDATE projects SET
      ecosystem = $1, filename = $2, score = $3, total_deps = $4,
      counts_json = $5, trend_json = $6, latest_scan_json = $7,
      dependencies_json = $8, last_scanned_at = $9
     WHERE id = $10 AND user_id = $11`,
    [
      scan.ecosystem,
      scan.filename,
      scan.score,
      scan.dependencyCount,
      JSON.stringify(scan.counts),
      JSON.stringify(trend),
      JSON.stringify(scan),
      JSON.stringify(scan.dependencies),
      now,
      id,
      userId,
    ]
  );

  return await getProject(userId, id);
}

export async function setStarred(userId: string, id: string, starred: boolean): Promise<boolean> {
  const { rowCount } = await query(
    `UPDATE projects SET starred = $1 WHERE id = $2 AND user_id = $3`,
    [starred, id, userId]
  );
  return (rowCount ?? 0) > 0;
}

export async function deleteProject(userId: string, id: string): Promise<boolean> {
  const { rowCount } = await query(
    `DELETE FROM projects WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );
  return (rowCount ?? 0) > 0;
}

export async function deleteAllProjects(userId: string): Promise<number> {
  const { rowCount } = await query(
    `DELETE FROM projects WHERE user_id = $1`,
    [userId]
  );
  return rowCount ?? 0;
}
