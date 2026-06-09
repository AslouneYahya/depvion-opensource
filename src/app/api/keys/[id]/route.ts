import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";

export const runtime = "nodejs";

// DELETE /api/keys/:id — revoke a key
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
    `DELETE FROM api_keys WHERE id = $1 AND user_id = $2`,
    [id, user.id]
  );

  if ((rowCount ?? 0) === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
