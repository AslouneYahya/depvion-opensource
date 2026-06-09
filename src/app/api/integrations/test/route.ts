import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { getIntegration, testWebhook } from "@/lib/server/notifications";

export const runtime = "nodejs";

/**
 * POST /api/integrations/test
 * Sends a test notification to a specific integration.
 */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const body = (await req.json()) as { integrationId: string };
  if (!body.integrationId) {
    return NextResponse.json(
      { error: "integrationId is required." },
      { status: 400 }
    );
  }

  const integration = await getIntegration(body.integrationId, user.id);
  if (!integration) {
    return NextResponse.json({ error: "Integration not found." }, { status: 404 });
  }

  const result = await testWebhook(integration.type, integration.webhookUrl);

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error || "Failed to deliver test message." },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true, message: "Test notification sent successfully." });
}
