import { NextResponse } from "next/server";
import { initializeServer } from "@/lib/server/startup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await initializeServer();
    return NextResponse.json(
      { ok: true, checkedAt: new Date().toISOString() },
      { headers: { "cache-control": "no-store" } }
    );
  } catch (err) {
    console.error("[health] startup check failed:", err);
    return NextResponse.json(
      { ok: false, error: "Startup checks failed." },
      { status: 503, headers: { "cache-control": "no-store" } }
    );
  }
}
