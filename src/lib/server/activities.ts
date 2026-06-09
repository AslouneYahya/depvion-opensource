import { query, uid } from "./db";

export type ActivityKind =
  | "scan_created"
  | "scan_rescanned"
  | "project_deleted"
  | "project_starred";

export interface ActivityRecord {
  id: string;
  userId: string;
  projectId: string | null;
  kind: ActivityKind;
  title: string;
  detail: string | null;
  meta: Record<string, unknown> | null;
  createdAt: string;
}

interface Row {
  id: string;
  user_id: string;
  project_id: string | null;
  kind: string;
  title: string;
  detail: string | null;
  meta_json: Record<string, unknown> | string | null;
  created_at: Date;
}

function fromRow(row: Row): ActivityRecord {
  let meta: Record<string, unknown> | null = null;
  if (row.meta_json) {
    meta = typeof row.meta_json === "string" ? JSON.parse(row.meta_json) : row.meta_json;
  }
  return {
    id: row.id,
    userId: row.user_id,
    projectId: row.project_id,
    kind: row.kind as ActivityKind,
    title: row.title,
    detail: row.detail,
    meta,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

export async function recordActivity(input: {
  userId: string;
  projectId?: string | null;
  kind: ActivityKind;
  title: string;
  detail?: string | null;
  meta?: Record<string, unknown> | null;
}): Promise<ActivityRecord> {
  const id = uid("a");
  const now = new Date().toISOString();

  await query(
    `INSERT INTO activities (id, user_id, project_id, kind, title, detail, meta_json, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      id,
      input.userId,
      input.projectId ?? null,
      input.kind,
      input.title,
      input.detail ?? null,
      input.meta ? JSON.stringify(input.meta) : null,
      now,
    ]
  );

  return {
    id,
    userId: input.userId,
    projectId: input.projectId ?? null,
    kind: input.kind,
    title: input.title,
    detail: input.detail ?? null,
    meta: input.meta ?? null,
    createdAt: now,
  };
}

export async function listActivities(userId: string, limit = 50): Promise<ActivityRecord[]> {
  const { rows } = await query<Row>(
    `SELECT * FROM activities WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`,
    [userId, limit]
  );
  return rows.map(fromRow);
}
