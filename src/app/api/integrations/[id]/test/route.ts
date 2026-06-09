import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { getIntegration, testWebhook } from "@/lib/server/notifications";

export const runtime = "nodejs";

// POST /api/integrations/:id/test — send a test notification
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const integration = await getIntegration(id, user.id);
  if (!integration) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const result = await testWebhook(integration.type, integration.webhookUrl);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error ?? "Test failed" },
      { status: 422 }
    );
  }

  return NextResponse.json({ ok: true, message: "Test notification sent!" });
}
