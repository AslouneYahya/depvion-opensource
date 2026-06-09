import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { query, uid } from "@/lib/server/db";
import { createHash, randomBytes } from "crypto";

export const runtime = "nodejs";

interface KeyRow {
  id: string;
  user_id: string;
  label: string;
  key_prefix: string;
  key_hash: string;
  created_at: Date;
  last_used_at: Date | null;
}

// GET /api/keys — list all keys for the user
export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { rows } = await query<KeyRow>(
    `SELECT id, label, key_prefix, created_at, last_used_at FROM api_keys WHERE user_id = $1 ORDER BY created_at DESC`,
    [user.id]
  );

  return NextResponse.json({
    keys: rows.map((r) => ({
      id: r.id,
      label: r.label,
      prefix: r.key_prefix,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
      lastUsedAt: r.last_used_at instanceof Date ? r.last_used_at.toISOString() : r.last_used_at,
    })),
  });
}

// POST /api/keys — create a new API key
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as { label?: string };
  const label = body.label?.trim() || "Untitled key";

  // Generate a secure random token
  const rawToken = `dp_live_${randomBytes(30).toString("base64url")}`;
  const keyHash = createHash("sha256").update(rawToken).digest("hex");
  const keyPrefix = rawToken.slice(0, 16) + "...";
  const id = uid("key");

  await query(
    `INSERT INTO api_keys (id, user_id, label, key_hash, key_prefix) VALUES ($1, $2, $3, $4, $5)`,
    [id, user.id, label, keyHash, keyPrefix]
  );

  return NextResponse.json({
    key: { id, label, prefix: keyPrefix, createdAt: new Date().toISOString(), lastUsedAt: null },
    fullToken: rawToken,
  }, { status: 201 });
}
