import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { query } from "@/lib/server/db";

export const runtime = "nodejs";

/**
 * GET /api/auth/verify?token=...
 * Verifies the user's email address.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const token = searchParams.get("token");

  if (!token) {
    return NextResponse.redirect(new URL("/signin?error=invalid_token", req.url));
  }

  const tokenHash = createHash("sha256").update(token).digest("hex");

  const { rows } = await query<{ user_id: string }>(
    `WITH token AS (
       UPDATE email_tokens
       SET used = TRUE
       WHERE token_hash = $1
         AND type = 'verify'
         AND used = FALSE
         AND expires_at > NOW()
       RETURNING user_id
     ), verified AS (
       UPDATE users
       SET email_verified = TRUE
       WHERE id IN (SELECT user_id FROM token)
       RETURNING id
     )
     SELECT user_id FROM token`,
    [tokenHash]
  );

  if (rows.length === 0) {
    return NextResponse.redirect(new URL("/signin?error=invalid_or_expired_token", req.url));
  }

  return NextResponse.redirect(new URL("/dashboard?verified=true", req.url));
}
