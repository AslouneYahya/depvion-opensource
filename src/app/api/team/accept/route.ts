import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { inviteId } = (await req.json()) as { inviteId?: string };
  if (!inviteId) {
    return NextResponse.json({ error: "inviteId is required" }, { status: 400 });
  }

  const { rowCount } = await query(
    `UPDATE team_members
     SET status = 'active', name = $1
     WHERE id = $2 AND LOWER(email) = LOWER($3) AND status = 'pending'`,
    [user.name, inviteId, user.email]
  );

  if ((rowCount ?? 0) === 0) {
    return NextResponse.json({ error: "Invite not found for this user." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
