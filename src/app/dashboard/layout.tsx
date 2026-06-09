import { redirect } from "next/navigation";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { Topbar } from "@/components/dashboard/Topbar";
import { getSessionUser } from "@/lib/server/auth";
import { listProjects } from "@/lib/server/projects";

// Server-side guard: every dashboard route requires a real session.
// We also fetch projects once here so the Topbar search has data
// without a client round-trip on first render.
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/signin?next=/dashboard");
  }
  const projects = await listProjects(user.id);
  return (
    <div className="min-h-screen flex bg-bg">
      <Sidebar />
      <div className="flex-1 min-w-0">
        <Topbar user={user} projects={projects} />
        <div className="p-6 md:p-8">{children}</div>
      </div>
    </div>
  );
}
