import { getSessionUser } from "@/lib/server/auth";
import { listProjects } from "@/lib/server/projects";
import { DashboardOverview } from "@/components/dashboard/DashboardOverview";

// Server component: pulls user + projects on the server so the first
// paint already matches what the client will render. No hydration drift.
export default async function DashboardPage() {
  const user = (await getSessionUser())!;
  const projects = await listProjects(user.id);
  return <DashboardOverview user={user} projects={projects} />;
}
