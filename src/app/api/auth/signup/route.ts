import { NextResponse } from "next/server";
import { createHash, randomBytes } from "crypto";
import {
  AuthError,
  createUser,
  setSessionCookie,
} from "@/lib/server/auth";
import { query, uid } from "@/lib/server/db";
import { getAppOrigin } from "@/lib/server/origin";
import { sendVerificationEmail } from "@/lib/server/email";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const { email, password, name } = (await req.json()) as {
      email?: string;
      password?: string;
      name?: string;
    };
    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password required." },
        { status: 400 }
      );
    }
    const user = await createUser(email, password, name);
    await setSessionCookie(user.id);

    // Generate verification token
    const token = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(); // 24h
    const id = uid("et");

    await query(
      `INSERT INTO email_tokens (id, user_id, type, token_hash, expires_at)
       VALUES ($1, $2, 'verify', $3, $4)`,
      [id, user.id, tokenHash, expiresAt]
    );

    // Send verification email (non-blocking)
    const baseUrl = getAppOrigin();
    const verifyUrl = `${baseUrl}/api/auth/verify?token=${token}`;
    sendVerificationEmail(user.email, user.name, verifyUrl).catch((err) =>
      console.error("[email] verification send failed:", err)
    );

    return NextResponse.json({ user, verificationSent: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("signup failed", err);
    return NextResponse.json(
      { error: "Could not create account." },
      { status: 500 }
    );
  }
}
