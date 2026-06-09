import { NextResponse } from "next/server";
import { createHash, randomBytes } from "crypto";
import { query, uid } from "@/lib/server/db";
import { getAppOrigin } from "@/lib/server/origin";
import { findUserByEmail } from "@/lib/server/auth";
import { sendPasswordResetEmail } from "@/lib/server/email";

export const runtime = "nodejs";

/**
 * POST /api/auth/forgot-password
 * Sends a password reset email if the user exists.
 * Always returns 200 to prevent email enumeration.
 */
export async function POST(req: Request) {
  const { email } = (await req.json()) as { email?: string };

  if (!email) {
    return NextResponse.json({ error: "Email required." }, { status: 400 });
  }

  const user = await findUserByEmail(email);

  // Always return success to prevent email enumeration
  if (!user) {
    return NextResponse.json({ ok: true });
  }

  // Generate reset token
  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour
  const id = uid("et");

  await query(
    `INSERT INTO email_tokens (id, user_id, type, token_hash, expires_at)
     VALUES ($1, $2, 'reset', $3, $4)`,
    [id, user.id, tokenHash, expiresAt]
  );

  const baseUrl = getAppOrigin();
  const resetUrl = `${baseUrl}/reset-password?token=${token}`;

  sendPasswordResetEmail(user.email, user.name, resetUrl).catch((err) =>
    console.error("[email] reset send failed:", err)
  );

  return NextResponse.json({ ok: true });
}
