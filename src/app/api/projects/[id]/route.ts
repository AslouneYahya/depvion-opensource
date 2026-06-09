import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import {
  deleteProject,
  getProject,
  setStarred,
} from "@/lib/server/projects";
import { recordActivity } from "@/lib/server/activities";

export const runtime = "nodejs";

export async function GET(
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
  return NextResponse.json({ project });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  const body = (await req.json()) as { starred?: boolean };
  if (typeof body.starred === "boolean") {
    await setStarred(user.id, id, body.starred);
    if (body.starred) {
      const project = await getProject(user.id, id);
      if (project) {
        await recordActivity({
          userId: user.id,
          projectId: project.id,
          kind: "project_starred",
          title: `Starred ${project.name}`,
          detail: null,
        });
      }
    }
  }
  const project = await getProject(user.id, id);
  if (!project) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }
  return NextResponse.json({ project });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  const existing = await getProject(user.id, id);
  const ok = await deleteProject(user.id, id);
  if (ok && existing) {
    await recordActivity({
      userId: user.id,
      projectId: null,
      kind: "project_deleted",
      title: `Deleted ${existing.name}`,
      detail: `${existing.ecosystem} · ${existing.filename}`,
    });
  }
  return NextResponse.json({ ok });
}
