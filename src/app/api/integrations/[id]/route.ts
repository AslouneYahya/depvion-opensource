import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import {
  getIntegration,
  updateIntegration,
  deleteIntegration,
  testWebhook,
} from "@/lib/server/notifications";
import { assertPublicWebhookUrl } from "@/lib/server/urlSafety";

export const runtime = "nodejs";

// GET /api/integrations/:id
export async function GET(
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

  return NextResponse.json({ integration });
}

// PATCH /api/integrations/:id
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as {
    name?: string;
    webhookUrl?: string;
    enabled?: boolean;
    notifyCritical?: boolean;
    notifyHigh?: boolean;
    notifyMedium?: boolean;
    frequency?: string;
  };

  const existing = await getIntegration(id, user.id);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (body.webhookUrl) {
    if (existing.type === "email") {
      const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRe.test(body.webhookUrl)) {
        return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
      }
    } else {
      try {
        await assertPublicWebhookUrl(body.webhookUrl);
      } catch (err) {
        return NextResponse.json({ error: (err as Error).message }, { status: 400 });
      }
    }
  }

  const validFrequencies = ["instant", "daily", "weekly", "monthly"];
  if (body.frequency && !validFrequencies.includes(body.frequency)) {
    return NextResponse.json(
      { error: `frequency must be one of: ${validFrequencies.join(", ")}` },
      { status: 400 }
    );
  }

  const integration = await updateIntegration(id, user.id, {
    ...body,
    name: body.name?.slice(0, 120),
    frequency: body.frequency as typeof existing.frequency | undefined,
  });

  return NextResponse.json({ integration });
}

// DELETE /api/integrations/:id
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const deleted = await deleteIntegration(id, user.id);
  if (!deleted) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
