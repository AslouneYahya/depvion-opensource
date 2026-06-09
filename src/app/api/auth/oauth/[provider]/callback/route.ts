import { NextResponse } from "next/server";
import {
  exchangeCode,
  findOrCreateUserFromOAuth,
  getProvider,
  type ProviderId,
} from "@/lib/server/oauth";
import {
  clearOAuthStateCookie,
  readOAuthStateCookie,
} from "@/lib/server/oauthState";
import { getAppOrigin, sanitizeNextPath } from "@/lib/server/origin";
import { setSessionCookie } from "@/lib/server/auth";

export const runtime = "nodejs";

// GET /api/auth/oauth/:provider/callback?code=...&state=...
//
// Validates state (CSRF), exchanges the code for a profile, finds or
// creates the user, sets the session cookie, and redirects to the
// originally-requested `next` URL.
export async function GET(
  req: Request,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider: providerId } = await params;
  const provider = getProvider(providerId);
  if (!provider) {
    return redirectToSignin(req, "Unknown provider.");
  }
  if (provider.id === "dev") {
    // The dev provider has its own consent route; the callback is reused
    // but the body of the consent flow already handles user creation.
    return redirectToSignin(req, "Dev provider routes through /consent.");
  }
  if (!provider.clientId || !provider.clientSecret) {
    return redirectToSignin(
      req,
      `Provider ${provider.label} is not configured.`
    );
  }

  const url = new URL(req.url);
  const origin = getAppOrigin();
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  const cookie = await readOAuthStateCookie();
  await clearOAuthStateCookie();

  if (error) {
    return redirectToSignin(req, `OAuth error: ${error}`);
  }
  if (!code || !state) {
    return redirectToSignin(req, "Missing code or state.");
  }
  if (!cookie || cookie.state !== state) {
    return redirectToSignin(req, "OAuth state mismatch. Try again.");
  }

  const redirectUri = `${origin}/api/auth/oauth/${provider.id}/callback`;
  try {
    const profile = await exchangeCode(provider, code, redirectUri);
    if (!profile.providerUserId) {
      throw new Error("Provider returned no user ID.");
    }
    const user = await findOrCreateUserFromOAuth(provider.id as ProviderId, profile);
    await setSessionCookie(user.id);
    return NextResponse.redirect(`${origin}${sanitizeNextPath(cookie.next)}`);
  } catch (err) {
    console.error("OAuth callback failed", err);
    return redirectToSignin(req, (err as Error).message);
  }
}

function redirectToSignin(_req: Request, error: string): NextResponse {
  return NextResponse.redirect(
    `${getAppOrigin()}/signin?error=${encodeURIComponent(error)}`
  );
}
