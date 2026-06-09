import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import {
  getIntegrations,
  createIntegration,
  testWebhook,
} from "@/lib/server/notifications";
import { assertPublicWebhookUrl } from "@/lib/server/urlSafety";

export const runtime = "nodejs";

// GET /api/integrations — list all integrations for the current user
export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const integrations = await getIntegrations(user.id);
  return NextResponse.json({ integrations });
}

// POST /api/integrations — create a new integration
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as {
    type?: string;
    name?: string;
    webhookUrl?: string;
    notifyCritical?: boolean;
    notifyHigh?: boolean;
    notifyMedium?: boolean;
    frequency?: string;
    test?: boolean;
  };

  if (!body.type || !body.webhookUrl) {
    return NextResponse.json(
      { error: "type and webhookUrl are required" },
      { status: 400 }
    );
  }

  const validTypes = ["slack", "discord", "email", "webhook"];
  if (!validTypes.includes(body.type)) {
    return NextResponse.json(
      { error: `type must be one of: ${validTypes.join(", ")}` },
      { status: 400 }
    );
  }

  // Validate webhook URL format (or email address for email type)
  if (body.type === "email") {
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRe.test(body.webhookUrl)) {
      return NextResponse.json(
        { error: "Enter a valid email address" },
        { status: 400 }
      );
    }
  } else {
    try {
      await assertPublicWebhookUrl(body.webhookUrl);
    } catch (err) {
      return NextResponse.json(
        { error: (err as Error).message },
        { status: 400 }
      );
    }
  }

  const validFrequencies = ["instant", "daily", "weekly", "monthly"];
  if (body.frequency && !validFrequencies.includes(body.frequency)) {
    return NextResponse.json(
      { error: `frequency must be one of: ${validFrequencies.join(", ")}` },
      { status: 400 }
    );
  }

  // Optionally test the webhook before saving
  if (body.test) {
    const testResult = await testWebhook(
      body.type as "slack" | "discord" | "email" | "webhook",
      body.webhookUrl
    );
    if (!testResult.ok) {
      return NextResponse.json(
        { error: `Webhook test failed: ${testResult.error}` },
        { status: 422 }
      );
    }
  }

  const integration = await createIntegration(user.id, {
    type: body.type as "slack" | "discord" | "email" | "webhook",
    name: (body.name || `${body.type} integration`).slice(0, 120),
    webhookUrl: body.webhookUrl,
    notifyCritical: body.notifyCritical,
    notifyHigh: body.notifyHigh,
    notifyMedium: body.notifyMedium,
    frequency: (body.frequency as "instant" | "daily" | "weekly" | "monthly") || "instant",
  });

  return NextResponse.json({ integration }, { status: 201 });
}
