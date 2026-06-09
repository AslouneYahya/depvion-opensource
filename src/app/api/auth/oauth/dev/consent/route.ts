import { NextResponse } from "next/server";

export const runtime = "nodejs";

// Dev OAuth provider — only enabled when DEPVION_DEV_OAUTH=1.
// Renders a tiny HTML form that simulates a real consent screen, then
// posts back to /complete to finish the login.
export async function GET(req: Request) {
  if (process.env.DEPVION_DEV_OAUTH !== "1") {
    return NextResponse.json(
      { error: "Dev OAuth disabled. Set DEPVION_DEV_OAUTH=1." },
      { status: 503 }
    );
  }
  const url = new URL(req.url);
  const state = url.searchParams.get("state") ?? "";

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Depvion · Dev OAuth consent</title>
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    :root { color-scheme: dark; }
    body { background:#08090a; color:#f6f7f8; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
           min-height:100vh; margin:0; display:flex; align-items:center; justify-content:center; padding:24px; }
    .card { width:100%; max-width:420px; background:#111316; border:1px solid rgba(255,255,255,0.08);
            border-radius:16px; padding:24px; }
    h1 { font-size:20px; margin:0 0 8px; }
    p { font-size:14px; color:#9ba1a8; margin:0 0 16px; line-height:1.5; }
    label { display:block; font-size:11px; text-transform:uppercase; letter-spacing:.08em; color:#6b7177; margin-bottom:6px; }
    input { width:100%; height:40px; padding:0 12px; border-radius:10px; background:#16191d;
            border:1px solid rgba(255,255,255,0.08); color:#f6f7f8; font-size:14px; outline:none; }
    input:focus { border-color:#7c5cff; }
    .row { margin-bottom:14px; }
    .actions { display:flex; gap:8px; margin-top:8px; }
    button { flex:1; height:44px; border-radius:12px; font-size:14px; font-weight:500; cursor:pointer; border:1px solid rgba(255,255,255,0.14); background:transparent; color:#f6f7f8; }
    button.primary { background:#7c5cff; border-color:#7c5cff; }
    .badge { display:inline-block; padding:2px 8px; border-radius:999px; background:rgba(124,92,255,0.15); color:#a48bff; font-size:11px; margin-bottom:12px; }
  </style>
</head>
<body>
  <form class="card" action="/api/auth/oauth/dev/complete" method="POST">
    <span class="badge">Dev OAuth · DEPVION_DEV_OAUTH=1</span>
    <h1>Consent simulation</h1>
    <p>This is a local stub used for testing the OAuth flow without registering a real provider. Approving signs you in as the user below.</p>
    <input type="hidden" name="state" value="${state}" />
    <div class="row">
      <label>Email</label>
      <input name="email" type="email" required value="dev-user@depvion.test" />
    </div>
    <div class="row">
      <label>Display name</label>
      <input name="name" required value="Dev User" />
    </div>
    <div class="actions">
      <button type="button" onclick="history.back()">Cancel</button>
      <button class="primary" type="submit">Approve</button>
    </div>
  </form>
</body>
</html>`;
  return new NextResponse(html, {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}
