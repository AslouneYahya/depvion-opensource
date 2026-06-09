import { cookies } from "next/headers";
import { jwtVerify, SignJWT } from "jose";
import bcrypt from "bcryptjs";
import { query, uid } from "./db";

// JWT signing key. In production this MUST come from env. For local/dev
// we generate one on first boot and store it in the _meta table.
async function getSecret(): Promise<Uint8Array> {
  const fromEnv = process.env.DEPVION_JWT_SECRET;
  if (fromEnv && fromEnv.length >= 32) return new TextEncoder().encode(fromEnv);

  if (process.env.NODE_ENV === "production") {
    throw new Error("DEPVION_JWT_SECRET must be set to at least 32 characters in production.");
  }

  const { rows } = await query<{ v: string }>(
    `SELECT v FROM _meta WHERE k = 'jwt_secret'`
  );
  if (rows.length > 0) return new TextEncoder().encode(rows[0].v);

  const generated = crypto.randomUUID() + crypto.randomUUID();

  await query(
    `INSERT INTO _meta (k, v) VALUES ($1, $2) ON CONFLICT (k) DO NOTHING`,
    ["jwt_secret", generated]
  );
  return new TextEncoder().encode(generated);
}

export const COOKIE_NAME = "depvion_session";
const TOKEN_TTL = "30d";

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  plan: "free" | "pro" | "team" | "enterprise";
  createdAt: string;
  emailVerified: boolean;
}

interface UserRow {
  id: string;
  email: string;
  name: string;
  password_hash: string | null;
  avatar_url: string | null;
  plan: string;
  created_at: Date;
  email_verified: boolean;
}

export async function signToken(userId: string): Promise<string> {
  const secret = await getSecret();
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(TOKEN_TTL)
    .sign(secret);
}

export async function verifyToken(token: string): Promise<string | null> {
  try {
    const secret = await getSecret();
    const { payload } = await jwtVerify(token, secret);
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

function publicShape(row: UserRow): PublicUser {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    avatarUrl: row.avatar_url,
    plan: (row.plan as PublicUser["plan"]) ?? "free",
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    emailVerified: !!row.email_verified,
  };
}

export async function findUserByEmail(email: string): Promise<UserRow | null> {
  const { rows } = await query<UserRow>(
    `SELECT * FROM users WHERE LOWER(email) = LOWER($1)`,
    [email.trim()]
  );
  return rows[0] ?? null;
}

export async function findUserById(id: string): Promise<UserRow | null> {
  const { rows } = await query<UserRow>(
    `SELECT * FROM users WHERE id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

export async function createUser(
  email: string,
  password: string,
  name?: string
): Promise<PublicUser> {
  const trimmedEmail = email.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
    throw new AuthError("Enter a valid email address.");
  }
  if (password.length < 8) {
    throw new AuthError("Password must be at least 8 characters.");
  }
  const existing = await findUserByEmail(trimmedEmail);
  if (existing) {
    throw new AuthError("An account already exists for that email.");
  }
  const hash = await bcrypt.hash(password, 10);
  const id = uid("u");
  const finalName = (name?.trim() || trimmedEmail.split("@")[0]).slice(0, 48);

  try {
    await query(
      `INSERT INTO users (id, email, name, password_hash, plan) VALUES ($1, $2, $3, $4, 'free')`,
      [id, trimmedEmail, finalName, hash]
    );
  } catch (err) {
    if ((err as { code?: string }).code === "23505") {
      throw new AuthError("An account already exists for that email.");
    }
    throw err;
  }

  const row = await findUserById(id);
  return publicShape(row!);
}

export async function verifyPassword(
  email: string,
  password: string
): Promise<PublicUser | null> {
  const row = await findUserByEmail(email);
  if (!row || !row.password_hash) return null;
  const ok = await bcrypt.compare(password, row.password_hash);
  if (!ok) return null;
  if (process.env.DEPVION_REQUIRE_EMAIL_VERIFY === "1" && !row.email_verified) {
    throw new AuthError("Please verify your email before signing in.");
  }
  return publicShape(row);
}

export async function getSessionUser(): Promise<PublicUser | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  const userId = await verifyToken(token);
  if (!userId) return null;
  const row = await findUserById(userId);
  return row ? publicShape(row) : null;
}

function cookieIsSecure(): boolean {
  if (process.env.DEPVION_INSECURE_COOKIES === "1") return false;
  return process.env.NODE_ENV === "production";
}

export async function setSessionCookie(userId: string) {
  const token = await signToken(userId);
  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieIsSecure(),
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearSessionCookie() {
  (await cookies()).set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieIsSecure(),
    path: "/",
    maxAge: 0,
  });
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}

export function publicOf(row: UserRow): PublicUser {
  return publicShape(row);
}
