import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { listActivities } from "@/lib/server/activities";

export const runtime = "nodejs";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  return NextResponse.json({ activities: await listActivities(user.id, 50) });
}
