import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { query, uid } from "@/lib/server/db";
import { getAppOrigin } from "@/lib/server/origin";
import { sendTeamInviteEmail } from "@/lib/server/email";

export const runtime = "nodejs";

interface MemberRow {
  id: string;
  workspace_user_id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  invited_at: string;
}

// GET /api/team — list team members
export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { rows } = await query<MemberRow>(
    `SELECT * FROM team_members WHERE workspace_user_id = $1 ORDER BY invited_at DESC`,
    [user.id]
  );

  return NextResponse.json({
    members: rows.map((r) => ({
      id: r.id,
      email: r.email,
      name: r.name,
      role: r.role,
      status: r.status,
      invitedAt: r.invited_at,
    })),
  });
}

// POST /api/team — invite a member
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Check plan (only paid plans can invite)
  if (user.plan === "free") {
    return NextResponse.json(
      { error: "Team invitations require a paid plan." },
      { status: 403 }
    );
  }

  const body = (await req.json()) as { email?: string; name?: string; role?: string };
  if (!body.email) {
    return NextResponse.json({ error: "email is required" }, { status: 400 });
  }

  const email = body.email.trim().toLowerCase();
  const name = body.name?.trim() || email.split("@")[0];
  const role = body.role === "Admin" ? "Admin" : "Member";

  // Check if already invited
  const { rows: existingRows } = await query(
    `SELECT id FROM team_members WHERE workspace_user_id = $1 AND email = $2`,
    [user.id, email]
  );

  if (existingRows.length > 0) {
    return NextResponse.json({ error: "Already invited" }, { status: 409 });
  }

  const id = uid("tm");
  await query(
    `INSERT INTO team_members (id, workspace_user_id, email, name, role, status) VALUES ($1, $2, $3, $4, $5, 'pending')`,
    [id, user.id, email, name, role]
  );

  // Send invite email (non-blocking)
  const baseUrl = getAppOrigin();
  const inviteUrl = `${baseUrl}/signin?invite=${id}&next=/dashboard/team`;
  sendTeamInviteEmail(email, user.name, "Depvion", inviteUrl).catch((err) =>
    console.error("[email] team invite send failed:", err)
  );

  return NextResponse.json({
    member: { id, email, name, role, status: "pending", invitedAt: new Date().toISOString() },
  }, { status: 201 });
}
