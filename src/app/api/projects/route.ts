import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import {
  createProjectFromScan,
  deleteAllProjects,
  listProjects,
} from "@/lib/server/projects";
import { recordActivity } from "@/lib/server/activities";
import { dispatchNotifications, insertNotification } from "@/lib/server/notifications";
import { ScanLimitError, scanFile } from "@/lib/scan";
import { ParseError } from "@/lib/parsers";

export const runtime = "nodejs";

const MAX_BYTES = 4 * 1024 * 1024;

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  return NextResponse.json({ projects: await listProjects(user.id) });
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    }

    const body = (await req.json()) as {
      filename?: string;
      content?: string;
      name?: string;
    };
    if (!body.filename || !body.content) {
      return NextResponse.json(
        { error: "Body must include filename and content." },
        { status: 400 }
      );
    }

    const contentBytes = new TextEncoder().encode(body.content).byteLength;
    if (contentBytes > MAX_BYTES) {
      return NextResponse.json({ error: "Content too large." }, { status: 413 });
    }

    const scan = await scanFile(body.filename, body.content);
    const project = await createProjectFromScan(user.id, scan, body.name);

    const totalIssues =
      project.counts.critical +
      project.counts.high +
      project.counts.medium +
      project.counts.low;
    await recordActivity({
      userId: user.id,
      projectId: project.id,
      kind: "scan_created",
      title: `Saved ${project.name}`,
      detail: `${project.totalDeps} ${project.ecosystem} dependencies · ${totalIssues} vulnerabilities`,
      meta: {
        score: project.score,
        counts: project.counts,
      },
    });

    await dispatchNotifications(user.id, scan, project.name);

    if (project.counts.critical > 0) {
      await insertNotification(user.id, {
        title: `Critical vulnerabilities in ${project.name}`,
        body: `${project.counts.critical} critical CVE${project.counts.critical > 1 ? "s" : ""} found across ${project.totalDeps} dependencies.`,
        href: "/dashboard/vulns",
        tone: "critical",
      });
    } else if (project.counts.high > 0) {
      await insertNotification(user.id, {
        title: `High-severity issues in ${project.name}`,
        body: `${project.counts.high} high-severity CVE${project.counts.high > 1 ? "s" : ""} found across ${project.totalDeps} dependencies.`,
        href: "/dashboard/vulns",
        tone: "warn",
      });
    }

    return NextResponse.json({ project });
  } catch (err) {
    if (err instanceof ParseError) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    if (err instanceof ScanLimitError) {
      return NextResponse.json({ error: err.message }, { status: 413 });
    }
    console.error("project save failed", err);
    return NextResponse.json({ error: "Could not save project." }, { status: 500 });
  }
}

export async function DELETE() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  const deleted = await deleteAllProjects(user.id);
  await recordActivity({
    userId: user.id,
    projectId: null,
    kind: "project_deleted",
    title: "Reset all projects",
    detail: `${deleted} projects removed`,
  });
  return NextResponse.json({ ok: true, deleted });
}
