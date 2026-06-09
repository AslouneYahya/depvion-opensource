import { query, uid } from "./db";
import { publicOf, type PublicUser } from "./auth";

// ─── Provider definitions ─────────────────────────────────────────────
//
// Each provider declares the exact endpoints, scopes, and how to map the
// "userinfo" response into our internal user shape. New providers can be
// added by appending an entry here — no other file needs to change.

export type ProviderId = "google" | "github" | "gitlab" | "dev";

interface ProviderConfig {
  id: ProviderId;
  label: string;
  authorizeUrl: string;
  tokenUrl: string;
  userInfoUrl: string;
  scope: string;
  clientId: string | null;
  clientSecret: string | null;
  /** Some providers don't always return email in userinfo (GitHub). */
  emailUrl?: string;
  /** Translate the provider's userinfo JSON into a normalized profile. */
  parseProfile: (
    info: Record<string, unknown>,
    extra?: Record<string, unknown>
  ) => Promise<NormalizedProfile> | NormalizedProfile;
  /** OAuth providers that need special header — GitHub wants Accept: json. */
  tokenRequestHeaders?: Record<string, string>;
  /** GitHub uses application/x-www-form-urlencoded body for token; default true */
  tokenContentType?: "form" | "json";
}

interface NormalizedProfile {
  providerUserId: string;
  email: string | null;
  name: string;
  avatarUrl: string | null;
}

const env = (key: string) => process.env[key] || null;

function makeProviders(): Record<ProviderId, ProviderConfig> {
  return {
    google: {
      id: "google",
      label: "Google",
      authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
      tokenUrl: "https://oauth2.googleapis.com/token",
      userInfoUrl: "https://openidconnect.googleapis.com/v1/userinfo",
      scope: "openid email profile",
      clientId: env("GOOGLE_CLIENT_ID"),
      clientSecret: env("GOOGLE_CLIENT_SECRET"),
      parseProfile: (info) => ({
        providerUserId: String(info.sub ?? ""),
        email: (info.email as string) || null,
        name:
          (info.name as string) ||
          (info.email as string)?.split("@")[0] ||
          "Google user",
        avatarUrl: (info.picture as string) || null,
      }),
    },
    github: {
      id: "github",
      label: "GitHub",
      authorizeUrl: "https://github.com/login/oauth/authorize",
      tokenUrl: "https://github.com/login/oauth/access_token",
      userInfoUrl: "https://api.github.com/user",
      emailUrl: "https://api.github.com/user/emails",
      scope: "read:user user:email",
      clientId: env("GITHUB_CLIENT_ID"),
      clientSecret: env("GITHUB_CLIENT_SECRET"),
      tokenRequestHeaders: { Accept: "application/json" },
      tokenContentType: "form",
      parseProfile: (info, extra) => {
        const emails =
          (extra?.emails as Array<{ email: string; primary: boolean; verified: boolean }>) ??
          [];
        const primary = emails.find((e) => e.primary && e.verified) ?? emails[0];
        return {
          providerUserId: String(info.id ?? ""),
          email: primary?.email || (info.email as string) || null,
          name:
            (info.name as string) ||
            (info.login as string) ||
            "GitHub user",
          avatarUrl: (info.avatar_url as string) || null,
        };
      },
    },
    gitlab: {
      id: "gitlab",
      label: "GitLab",
      authorizeUrl: "https://gitlab.com/oauth/authorize",
      tokenUrl: "https://gitlab.com/oauth/token",
      userInfoUrl: "https://gitlab.com/api/v4/user",
      scope: "read_user",
      clientId: env("GITLAB_CLIENT_ID"),
      clientSecret: env("GITLAB_CLIENT_SECRET"),
      parseProfile: (info) => ({
        providerUserId: String(info.id ?? ""),
        email: (info.email as string) || null,
        name:
          (info.name as string) ||
          (info.username as string) ||
          "GitLab user",
        avatarUrl: (info.avatar_url as string) || null,
      }),
    },
    // Dev provider — activated when DEPVION_DEV_OAUTH=1. No real OAuth flow.
    // The "authorize" endpoint just shows a fake consent page; the callback
    // accepts any email. Useful for local + Playwright tests when you don't
    // have real OAuth apps registered.
    dev: {
      id: "dev",
      label: "Dev (local)",
      authorizeUrl: "/api/auth/oauth/dev/consent",
      tokenUrl: "",
      userInfoUrl: "",
      scope: "",
      clientId: process.env.DEPVION_DEV_OAUTH === "1" ? "dev-stub" : null,
      clientSecret: process.env.DEPVION_DEV_OAUTH === "1" ? "dev-stub" : null,
      parseProfile: () => ({
        providerUserId: "dev-stub",
        email: null,
        name: "Dev user",
        avatarUrl: null,
      }),
    },
  };
}

export function getProvider(id: string): ProviderConfig | null {
  return makeProviders()[id as ProviderId] ?? null;
}

export function listProviders(): Array<{
  id: ProviderId;
  label: string;
  enabled: boolean;
}> {
  return (Object.values(makeProviders()) as ProviderConfig[]).map((p) => ({
    id: p.id,
    label: p.label,
    enabled: !!p.clientId && !!p.clientSecret,
  }));
}

// ─── Authorize URL builder ───────────────────────────────────────────

export function buildAuthorizeUrl(
  provider: ProviderConfig,
  redirectUri: string,
  state: string
): string {
  if (provider.id === "dev") {
    const u = new URL(provider.authorizeUrl, "http://placeholder.local");
    u.searchParams.set("state", state);
    u.searchParams.set("redirect_uri", redirectUri);
    return `${provider.authorizeUrl}?${u.searchParams.toString()}`;
  }
  const u = new URL(provider.authorizeUrl);
  u.searchParams.set("client_id", provider.clientId!);
  u.searchParams.set("redirect_uri", redirectUri);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", provider.scope);
  u.searchParams.set("state", state);
  // Google needs prompt=consent for refresh tokens (we don't use them yet).
  if (provider.id === "google") {
    u.searchParams.set("prompt", "select_account");
  }
  return u.toString();
}

// ─── Code → access token → profile ───────────────────────────────────

export async function exchangeCode(
  provider: ProviderConfig,
  code: string,
  redirectUri: string
): Promise<NormalizedProfile> {
  if (provider.id === "dev") {
    throw new Error("dev provider doesn't use exchangeCode");
  }

  const body =
    provider.tokenContentType === "form"
      ? new URLSearchParams({
          client_id: provider.clientId!,
          client_secret: provider.clientSecret!,
          code,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
        }).toString()
      : JSON.stringify({
          client_id: provider.clientId,
          client_secret: provider.clientSecret,
          code,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
        });

  const tokenRes = await fetch(provider.tokenUrl, {
    method: "POST",
    headers: {
      "content-type":
        provider.tokenContentType === "form"
          ? "application/x-www-form-urlencoded"
          : "application/json",
      ...(provider.tokenRequestHeaders ?? {}),
    },
    body,
  });
  if (!tokenRes.ok) {
    throw new Error(`Token exchange failed: ${tokenRes.status}`);
  }
  const tokenJson = (await tokenRes.json()) as { access_token?: string; error?: string };
  if (tokenJson.error || !tokenJson.access_token) {
    throw new Error(tokenJson.error ?? "No access_token in response.");
  }

  const userInfoRes = await fetch(provider.userInfoUrl, {
    headers: {
      Authorization: `Bearer ${tokenJson.access_token}`,
      Accept: "application/json",
      "User-Agent": "depvion-app",
    },
  });
  if (!userInfoRes.ok) {
    throw new Error(`User info fetch failed: ${userInfoRes.status}`);
  }
  const info = (await userInfoRes.json()) as Record<string, unknown>;

  let extra: Record<string, unknown> | undefined;
  if (provider.emailUrl) {
    const emailsRes = await fetch(provider.emailUrl, {
      headers: {
        Authorization: `Bearer ${tokenJson.access_token}`,
        Accept: "application/json",
        "User-Agent": "depvion-app",
      },
    });
    if (emailsRes.ok) {
      extra = { emails: await emailsRes.json() };
    }
  }

  return await provider.parseProfile(info, extra);
}

// ─── Find-or-create user from a normalized profile ───────────────────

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

export async function findOrCreateUserFromOAuth(
  providerId: ProviderId,
  profile: NormalizedProfile
): Promise<PublicUser> {
  // 1. Already linked? Just return.
  const { rows: linkedRows } = await query<UserRow>(
    `SELECT u.* FROM oauth_links ol
     JOIN users u ON u.id = ol.user_id
     WHERE ol.provider = $1 AND ol.provider_user_id = $2`,
    [providerId, profile.providerUserId]
  );
  if (linkedRows.length > 0) {
    const linked = linkedRows[0];
    // Refresh avatar if it changed.
    if (profile.avatarUrl && profile.avatarUrl !== linked.avatar_url) {
      await query(`UPDATE users SET avatar_url = $1 WHERE id = $2`, [
        profile.avatarUrl,
        linked.id,
      ]);
      linked.avatar_url = profile.avatarUrl;
    }
    return publicOf(linked);
  }

  // 2. Same email exists? Link this provider to the existing account.
  if (profile.email) {
    const { rows: existingRows } = await query<UserRow>(
      `SELECT * FROM users WHERE LOWER(email) = LOWER($1)`,
      [profile.email.toLowerCase()]
    );
    if (existingRows.length > 0) {
      const existing = existingRows[0];
      await query(
        `INSERT INTO oauth_links (provider, provider_user_id, user_id) VALUES ($1, $2, $3)`,
        [providerId, profile.providerUserId, existing.id]
      );
      if (profile.avatarUrl && !existing.avatar_url) {
        await query(`UPDATE users SET avatar_url = $1 WHERE id = $2`, [
          profile.avatarUrl,
          existing.id,
        ]);
        existing.avatar_url = profile.avatarUrl;
      }
      return publicOf(existing);
    }
  }

  // 3. Brand-new user.
  const id = uid("u");
  const email =
    profile.email?.toLowerCase() ||
    `${providerId}-${profile.providerUserId}@oauth.depvion.local`;
  const name = profile.name || email.split("@")[0];

  await query(
    `INSERT INTO users (id, email, name, password_hash, avatar_url, plan)
     VALUES ($1, $2, $3, NULL, $4, 'free')`,
    [id, email, name, profile.avatarUrl]
  );
  await query(
    `INSERT INTO oauth_links (provider, provider_user_id, user_id) VALUES ($1, $2, $3)`,
    [providerId, profile.providerUserId, id]
  );

  const { rows: freshRows } = await query<UserRow>(
    `SELECT * FROM users WHERE id = $1`,
    [id]
  );
  return publicOf(freshRows[0]);
}
