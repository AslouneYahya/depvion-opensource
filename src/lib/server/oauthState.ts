import { randomBytes } from "crypto";
import { cookies } from "next/headers";

// CSRF protection for OAuth: stash a random `state` in a short-lived
// cookie, then compare it on callback. We piggyback the post-login
// redirect target ("next") on the cookie so the user lands where they
// intended after the round-trip.

const COOKIE = "depvion_oauth_state";

export function generateState(): string {
  return randomBytes(32).toString("base64url");
}

export async function setOAuthStateCookie(state: string, next: string) {
  (await cookies()).set(COOKIE, JSON.stringify({ state, next }), {
    httpOnly: true,
    sameSite: "lax",
    secure:
      process.env.DEPVION_INSECURE_COOKIES === "1"
        ? false
        : process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600, // 10 minutes
  });
}

export async function readOAuthStateCookie(): Promise<{ state: string; next: string } | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { state: string; next: string };
    return parsed;
  } catch {
    return null;
  }
}

export async function clearOAuthStateCookie() {
  (await cookies()).set(COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure:
      process.env.DEPVION_INSECURE_COOKIES === "1"
        ? false
        : process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}
