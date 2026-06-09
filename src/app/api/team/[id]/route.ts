import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";

export const runtime = "nodejs";

// DELETE /api/team/:id — remove a member
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { rowCount } = await query(
    `DELETE FROM team_members WHERE id = $1 AND workspace_user_id = $2`,
    [id, user.id]
  );

  if ((rowCount ?? 0) === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}

// PATCH /api/team/:id — update role
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as { role?: string };
  if (!body.role || !["Member", "Admin"].includes(body.role)) {
    return NextResponse.json({ error: "role must be Member or Admin" }, { status: 400 });
  }

  const { rowCount } = await query(
    `UPDATE team_members SET role = $1 WHERE id = $2 AND workspace_user_id = $3`,
    [body.role, id, user.id]
  );

  if ((rowCount ?? 0) === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
