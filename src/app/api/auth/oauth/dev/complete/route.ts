import { NextResponse } from "next/server";
import { findOrCreateUserFromOAuth } from "@/lib/server/oauth";
import {
  clearOAuthStateCookie,
  readOAuthStateCookie,
} from "@/lib/server/oauthState";
import { getAppOrigin, sanitizeNextPath } from "@/lib/server/origin";
import { setSessionCookie } from "@/lib/server/auth";

export const runtime = "nodejs";

// POST handler called by the dev consent form. Validates state, then
// fakes a NormalizedProfile and reuses the same find-or-create flow as
// real providers.
export async function POST(req: Request) {
  if (process.env.DEPVION_DEV_OAUTH !== "1") {
    return NextResponse.json({ error: "Disabled." }, { status: 503 });
  }
  const form = await req.formData();
  const state = String(form.get("state") ?? "");
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const name = String(form.get("name") ?? "").trim();

  const cookie = await readOAuthStateCookie();
  await clearOAuthStateCookie();

  const origin = getAppOrigin();
  if (!cookie || cookie.state !== state) {
    return NextResponse.redirect(
      `${origin}/signin?error=${encodeURIComponent("OAuth state mismatch.")}`,
      { status: 303 }
    );
  }
  if (!email) {
    return NextResponse.redirect(
      `${origin}/signin?error=${encodeURIComponent("Email required.")}`,
      { status: 303 }
    );
  }

  const user = await findOrCreateUserFromOAuth("dev", {
    providerUserId: email, // stable by email for dev
    email,
    name: name || email.split("@")[0],
    avatarUrl: null,
  });
  await setSessionCookie(user.id);

  return NextResponse.redirect(`${origin}${sanitizeNextPath(cookie.next)}`, {
    status: 303,
  });
}
