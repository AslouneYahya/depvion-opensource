import { ActivityFeed } from "@/components/dashboard/ActivityFeed";

export default function ActivityPage() {
  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <p className="text-xs uppercase tracking-wider text-ink-subtle">Activity</p>
        <h1 className="text-2xl md:text-3xl font-semibold mt-1 tracking-tight">
          Recent activity
        </h1>
        <p className="text-sm text-ink-muted mt-1">
          Every scan, fix, alert, and config change in your workspace.
        </p>
      </div>
      <ActivityFeed />
    </div>
  );
}
