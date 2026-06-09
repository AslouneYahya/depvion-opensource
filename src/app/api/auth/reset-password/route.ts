import { NextResponse } from "next/server";
import { createHash } from "crypto";
import bcrypt from "bcryptjs";
import { query } from "@/lib/server/db";

export const runtime = "nodejs";

/**
 * POST /api/auth/reset-password
 * Resets the user's password using a valid token.
 */
export async function POST(req: Request) {
  const { token, password } = (await req.json()) as {
    token?: string;
    password?: string;
  };

  if (!token || !password) {
    return NextResponse.json(
      { error: "Token and new password required." },
      { status: 400 }
    );
  }

  if (password.length < 8) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters." },
      { status: 400 }
    );
  }

  const tokenHash = createHash("sha256").update(token).digest("hex");

  const hash = await bcrypt.hash(password, 10);
  const { rows } = await query<{ user_id: string }>(
    `WITH token AS (
       UPDATE email_tokens
       SET used = TRUE
       WHERE token_hash = $1
         AND type = 'reset'
         AND used = FALSE
         AND expires_at > NOW()
       RETURNING user_id
     ), password_update AS (
       UPDATE users
       SET password_hash = $2
       WHERE id IN (SELECT user_id FROM token)
       RETURNING id
     ), invalidate AS (
       UPDATE email_tokens
       SET used = TRUE
       WHERE user_id IN (SELECT user_id FROM token)
         AND type = 'reset'
         AND used = FALSE
     )
     SELECT user_id FROM token`,
    [tokenHash, hash]
  );

  if (rows.length === 0) {
    return NextResponse.json({ error: "Invalid or expired token." }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
