"use client";

import { useState } from "react";
import { Filter, Plus, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { ProjectsTable } from "@/components/dashboard/ProjectsTable";
import { Button } from "@/components/ui/Button";
import { useProjects } from "@/lib/auth";
import { useMounted } from "@/lib/hooks";
import { Card } from "@/components/ui/Card";

const ECOSYSTEMS = [
  "All",
  "npm",
  "Maven",
  "PyPI",
  "Packagist",
  "crates.io",
];

export default function ProjectsListPage() {
  const router = useRouter();
  const { projects } = useProjects();
  const mounted = useMounted();
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");

  const filtered = (mounted ? projects : []).filter((p) => {
    const ecoOk = filter === "All" || p.ecosystem === filter;
    const q = query.trim().toLowerCase();
    const queryOk =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.filename.toLowerCase().includes(q);
    return ecoOk && queryOk;
  });

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wider text-ink-subtle">
            All projects
          </p>
          <h1 className="text-2xl md:text-3xl font-semibold mt-1 tracking-tight">
            Projects
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            {filtered.length} of {mounted ? projects.length : 0} shown.
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={() => router.push("/dashboard/scan")}
        >
          <Plus className="w-3.5 h-3.5" />
          New scan
        </Button>
      </div>

      <Card className="p-3 flex flex-col md:flex-row gap-3 md:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-subtle" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects..."
            className="w-full pl-9 pr-3 h-9 rounded-lg bg-bg-elevated border border-border focus:border-border-strong outline-none text-sm placeholder:text-ink-subtle"
          />
        </div>
        <div className="flex items-center gap-1 flex-wrap">
          <Filter className="w-3.5 h-3.5 text-ink-subtle ml-1" />
          {ECOSYSTEMS.map((eco) => (
            <button
              key={eco}
              onClick={() => setFilter(eco)}
              className={`px-2.5 py-1 rounded-md text-xs transition-colors ${
                filter === eco
                  ? "bg-accent text-white"
                  : "text-ink-muted hover:text-ink hover:bg-white/5"
              }`}
            >
              {eco}
            </button>
          ))}
        </div>
      </Card>

      <ProjectsTable projects={filtered} />
    </div>
  );
}
