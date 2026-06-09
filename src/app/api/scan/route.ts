import { NextResponse } from "next/server";
import { ScanLimitError, scanFile } from "@/lib/scan";
import { ParseError } from "@/lib/parsers";
import { getSessionUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { createHash } from "crypto";

export const runtime = "nodejs";

const MAX_BYTES = 4 * 1024 * 1024; // 4MB hard cap; lockfiles can be big

/**
 * Verify a Bearer token against the api_keys table.
 * Returns the user_id if valid, null otherwise.
 * Also updates last_used_at on successful auth.
 */
async function verifyApiKey(token: string): Promise<string | null> {
  const keyHash = createHash("sha256").update(token).digest("hex");
  const { rows } = await query<{ id: string; user_id: string }>(
    `SELECT id, user_id FROM api_keys WHERE key_hash = $1`,
    [keyHash]
  );

  if (rows.length === 0) return null;

  // Update last_used_at
  await query(`UPDATE api_keys SET last_used_at = NOW() WHERE id = $1`, [rows[0].id]);

  return rows[0].user_id;
}

export async function POST(req: Request) {
  try {
    // Auth: check session OR API key in Authorization header
    const user = await getSessionUser();
    let authedUserId: string | null = user?.id ?? null;

    if (!authedUserId) {
      const authHeader = req.headers.get("authorization");
      if (authHeader?.startsWith("Bearer ")) {
        const token = authHeader.slice(7);
        if (token.startsWith("dp_live_")) {
          authedUserId = await verifyApiKey(token);
        }
      }
    }

    // The scan endpoint works without auth (public), but API key auth
    // allows tracking usage. We don't gate it behind auth.

    const contentType = req.headers.get("content-type") ?? "";

    let filename: string | null = null;
    let content: string | null = null;

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "Missing 'file' field." },
          { status: 400 }
        );
      }
      if (file.size > MAX_BYTES) {
        return NextResponse.json(
          { error: `File too large. Max ${MAX_BYTES / 1024 / 1024}MB.` },
          { status: 413 }
        );
      }
      filename = file.name;
      content = await file.text();
    } else if (contentType.includes("application/json")) {
      const body = (await req.json()) as { filename?: string; content?: string };
      if (!body.filename || !body.content) {
        return NextResponse.json(
          { error: "Provide JSON with 'filename' and 'content'." },
          { status: 400 }
        );
      }
      if (body.content.length > MAX_BYTES) {
        return NextResponse.json({ error: "Content too large." }, { status: 413 });
      }
      filename = body.filename;
      content = body.content;
    } else {
      return NextResponse.json(
        { error: "Use multipart/form-data with 'file' or JSON with filename+content." },
        { status: 415 }
      );
    }

    const result = await scanFile(filename!, content!);
    return NextResponse.json(result, {
      headers: { "cache-control": "no-store" },
    });
  } catch (err) {
    if (err instanceof ParseError) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    if (err instanceof ScanLimitError) {
      return NextResponse.json({ error: err.message }, { status: 413 });
    }
    console.error("scan failed", err);
    return NextResponse.json(
      { error: "Scan failed. Try again or check file format." },
      { status: 500 }
    );
  }
}
