import { NextResponse } from "next/server";
import {
  buildAuthorizeUrl,
  getProvider,
} from "@/lib/server/oauth";
import {
  generateState,
  setOAuthStateCookie,
} from "@/lib/server/oauthState";
import { getAppOrigin, sanitizeNextPath } from "@/lib/server/origin";

export const runtime = "nodejs";

// GET /api/auth/oauth/:provider?next=/dashboard
// Builds the authorize URL and redirects the user to the provider.
export async function GET(
  req: Request,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider: providerId } = await params;
  const provider = getProvider(providerId);
  if (!provider) {
    return NextResponse.json({ error: "Unknown provider." }, { status: 404 });
  }
  if (!provider.clientId || !provider.clientSecret) {
    return NextResponse.json(
      {
        error: `Provider ${provider.label} is not configured. Set ${provider.id.toUpperCase()}_CLIENT_ID and ${provider.id.toUpperCase()}_CLIENT_SECRET.`,
      },
      { status: 503 }
    );
  }

  const url = new URL(req.url);
  const next = sanitizeNextPath(url.searchParams.get("next"));
  const origin = getAppOrigin();
  const redirectUri = `${origin}/api/auth/oauth/${provider.id}/callback`;
  const state = generateState();
  await setOAuthStateCookie(state, next);

  let authorizeUrl = buildAuthorizeUrl(provider, redirectUri, state);
  if (authorizeUrl.startsWith("/")) {
    authorizeUrl = `${origin}${authorizeUrl}`;
  }
  return NextResponse.redirect(authorizeUrl);
}
