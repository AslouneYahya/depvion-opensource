import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import {
  getProject,
  updateProjectFromScan,
} from "@/lib/server/projects";
import { recordActivity } from "@/lib/server/activities";
import { dispatchNotifications, insertNotification } from "@/lib/server/notifications";
import { scanDependencies } from "@/lib/scan";
import type { ScanResult } from "@/lib/types";

export const runtime = "nodejs";

// Rescan replays the stored dependency list against OSV.dev. We don't keep
// the raw manifest, so we re-query OSV with the existing dep list and
// produce a fresh ScanResult bound to the same project.
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  const project = await getProject(user.id, id);
  if (!project) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  const deps = project.dependencies.length > 0
    ? project.dependencies
    : project.latestScan.findings.map((f) => f.dependency);

  if (deps.length === 0) {
    return NextResponse.json(
      { error: "This project was saved before dependency persistence was available. Upload the manifest again to enable rescans." },
      { status: 422 }
    );
  }

  const result: ScanResult = await scanDependencies(
    project.filename,
    project.ecosystem as ScanResult["ecosystem"],
    deps
  );
  const updated = await updateProjectFromScan(user.id, project.id, result);
  if (updated) {
    await recordActivity({
      userId: user.id,
      projectId: updated.id,
      kind: "scan_rescanned",
      title: `Rescanned ${updated.name}`,
      detail: `Score ${updated.score}/100 · ${updated.totalDeps} dependencies`,
      meta: { score: updated.score, counts: updated.counts },
    });

    await dispatchNotifications(user.id, result, updated.name);

    if (updated.counts.critical > 0) {
      await insertNotification(user.id, {
        title: `Critical vulnerabilities in ${updated.name}`,
        body: `Rescan found ${updated.counts.critical} critical CVE${updated.counts.critical > 1 ? "s" : ""}.`,
        href: "/dashboard/vulns",
        tone: "critical",
      });
    } else if (updated.counts.high > 0) {
      await insertNotification(user.id, {
        title: `High-severity issues in ${updated.name}`,
        body: `Rescan found ${updated.counts.high} high-severity CVE${updated.counts.high > 1 ? "s" : ""}.`,
        href: "/dashboard/vulns",
        tone: "warn",
      });
    }
  }
  return NextResponse.json({ project: updated });
}
