import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";

export const runtime = "nodejs";

const DEFAULT_SETTINGS = {
  emailDigest: "weekly",
  notifyOnCritical: true,
  notifyOnHigh: true,
  reachabilityEnabled: true,
  cooldownDays: 3,
};

// GET /api/settings
export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { rows } = await query<{ settings_json: string }>(
    `SELECT settings_json FROM user_settings WHERE user_id = $1`,
    [user.id]
  );

  const raw = rows.length > 0 ? rows[0].settings_json : null;
  const settings = raw
    ? typeof raw === "string" ? JSON.parse(raw) : raw
    : DEFAULT_SETTINGS;
  return NextResponse.json({ settings: { ...DEFAULT_SETTINGS, ...settings } });
}

// PATCH /api/settings
export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as Partial<typeof DEFAULT_SETTINGS>;
  const patch: Partial<typeof DEFAULT_SETTINGS> = {};
  if (body.emailDigest !== undefined) {
    if (!["daily", "weekly", "off"].includes(body.emailDigest)) {
      return NextResponse.json({ error: "emailDigest must be daily, weekly, or off" }, { status: 400 });
    }
    patch.emailDigest = body.emailDigest;
  }
  if (body.notifyOnCritical !== undefined) {
    if (typeof body.notifyOnCritical !== "boolean") return NextResponse.json({ error: "notifyOnCritical must be boolean" }, { status: 400 });
    patch.notifyOnCritical = body.notifyOnCritical;
  }
  if (body.notifyOnHigh !== undefined) {
    if (typeof body.notifyOnHigh !== "boolean") return NextResponse.json({ error: "notifyOnHigh must be boolean" }, { status: 400 });
    patch.notifyOnHigh = body.notifyOnHigh;
  }
  if (body.reachabilityEnabled !== undefined) {
    if (typeof body.reachabilityEnabled !== "boolean") return NextResponse.json({ error: "reachabilityEnabled must be boolean" }, { status: 400 });
    patch.reachabilityEnabled = body.reachabilityEnabled;
  }
  if (body.cooldownDays !== undefined) {
    if (!Number.isInteger(body.cooldownDays) || body.cooldownDays < 0 || body.cooldownDays > 30) {
      return NextResponse.json({ error: "cooldownDays must be an integer from 0 to 30" }, { status: 400 });
    }
    patch.cooldownDays = body.cooldownDays;
  }

  // Get existing settings
  const { rows } = await query<{ settings_json: string }>(
    `SELECT settings_json FROM user_settings WHERE user_id = $1`,
    [user.id]
  );

  const rawExisting = rows.length > 0 ? rows[0].settings_json : null;
  const existing = rawExisting
    ? typeof rawExisting === "string" ? JSON.parse(rawExisting) : rawExisting
    : {};
  const merged = { ...existing, ...patch };

  await query(
    `INSERT INTO user_settings (user_id, settings_json, updated_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT(user_id) DO UPDATE SET settings_json = $2, updated_at = NOW()`,
    [user.id, JSON.stringify(merged)]
  );

  return NextResponse.json({ settings: { ...DEFAULT_SETTINGS, ...merged } });
}
