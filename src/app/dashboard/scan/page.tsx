"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  FileCode2,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import type { ScanResult } from "@/lib/types";
import type { ScanSource } from "@/lib/auth";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ScanResultView } from "@/components/ScanResultView";
import { useProjects } from "@/lib/auth";
import { useToast } from "@/components/ToastProvider";

const SUPPORTED = [
  "package.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  "bun.lock",
  "pom.xml",
  "build.gradle",
  "build.sbt",
  "requirements.txt",
  "Pipfile.lock",
  "poetry.lock",
  "pyproject.toml",
  "environment.yml",
  "composer.lock",
  "Cargo.lock",
  "go.sum",
  "Gemfile.lock",
  ".csproj",
  "Package.resolved",
  "Podfile.lock",
  "pubspec.lock",
  "mix.lock",
  "conanfile.txt",
  "DESCRIPTION",
  "renv.lock",
  "workflow.yml",
];

type State =
  | { kind: "idle" }
  | { kind: "scanning"; filename: string }
  | { kind: "done"; result: ScanResult; source: ScanSource | null }
  | { kind: "error"; message: string };

export default function NewScanPage() {
  const [state, setState] = useState<State>({ kind: "idle" });
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const toast = useToast();
  const { addFromScan } = useProjects();

  const submit = useCallback(async (file: File) => {
    setState({ kind: "scanning", filename: file.name });
    try {
      const content = await file.text();
      const source = { filename: file.name, content };
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(source),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error ?? `HTTP ${res.status}`);
      }
      const result = (await res.json()) as ScanResult;
      setState({ kind: "done", result, source });
    } catch (err) {
      setState({ kind: "error", message: (err as Error).message });
    }
  }, []);

  const reset = () => setState({ kind: "idle" });

  // Pick up a pending scan stashed by the home demo when the user wasn't
  // signed in — gives them seamless continuation after auth.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("depvion.pendingScan");
      if (raw) {
        const pending = JSON.parse(raw) as
          | { result: ScanResult; source: ScanSource }
          | ScanResult;
        sessionStorage.removeItem("depvion.pendingScan");
        if ("result" in pending && "source" in pending) {
          setState({ kind: "done", result: pending.result, source: pending.source });
        } else {
          setState({ kind: "done", result: pending, source: null });
        }
      }
    } catch {
      /* ignore */
    }
  }, []);

  const onSave = async (result: ScanResult, source: ScanSource | null) => {
    if (!source) {
      toast.error("Could not save", "Scan source expired. Upload the file again.");
      return;
    }
    try {
      const proj = await addFromScan(result, source);
      toast.success("Saved to dashboard", proj.name);
      router.push(`/dashboard/projects/${proj.id}`);
    } catch (err) {
      toast.error("Could not save", (err as Error).message);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <Badge tone="accent">New scan</Badge>
        <h1 className="mt-3 text-2xl md:text-3xl font-semibold tracking-tight">
          Scan a dependency file
        </h1>
        <p className="text-sm text-ink-muted mt-1">
          Drop your file. The result lands in your projects list automatically
          if you save it.
        </p>
      </div>

      {state.kind === "done" ? (
        <ScanResultView
          result={state.result}
          onReset={reset}
          onSave={() => onSave(state.result, state.source)}
        />
      ) : (
        <Card
          className="p-12 border-2 border-dashed cursor-pointer hover:bg-bg-elevated/40 transition-colors"
          {...({} as Record<string, unknown>)}
        >
          <input
            ref={inputRef}
            type="file"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) submit(f);
              // Reset value so re-uploading the same file fires onChange.
              e.target.value = "";
            }}
            accept=".json,.xml,.txt,.lock,.toml,.yaml,.yml,.sum,.mod,.csproj,.config,.gradle,.kts,.resolved,.py,.sbt"
          />
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              if (state.kind !== "scanning") inputRef.current?.click();
            }}
            onKeyDown={(e) => {
              if ((e.key === "Enter" || e.key === " ") && state.kind !== "scanning") {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const f = e.dataTransfer.files?.[0];
              if (f) submit(f);
            }}
            className={`flex flex-col items-center text-center gap-4 transition-all outline-none focus-visible:ring-2 focus-visible:ring-accent/60 rounded-xl ${
              dragOver ? "scale-[1.01]" : ""
            }`}
          >
            <div className="grid place-items-center w-14 h-14 rounded-2xl bg-accent-soft text-accent-glow">
              {state.kind === "scanning" ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                <Upload className="w-6 h-6" />
              )}
            </div>

            {state.kind === "scanning" && (
              <>
                <p className="text-lg font-medium">
                  Scanning{" "}
                  <span className="font-mono">{state.filename}</span>
                </p>
                <p className="text-sm text-ink-muted">
                  Querying OSV.dev for matching vulnerabilities...
                </p>
              </>
            )}

            {state.kind === "error" && (
              <>
                <p className="text-lg font-medium">Scan failed</p>
                <p className="text-sm text-severity-high max-w-md">{state.message}</p>
                <Button variant="secondary" size="sm" onClick={reset}>
                  <X className="w-3.5 h-3.5" /> Try another file
                </Button>
              </>
            )}

            {state.kind === "idle" && (
              <>
                <div>
                  <p className="text-lg font-medium">Drag and drop a file</p>
                  <p className="text-sm text-ink-muted mt-1">
                    or click anywhere here to browse
                  </p>
                </div>
                <Button
                  onClick={(e) => {
                    e.stopPropagation();
                    inputRef.current?.click();
                  }}
                >
                  <FileCode2 className="w-4 h-4" />
                  Choose file
                </Button>
                <div className="flex flex-wrap items-center justify-center gap-1.5 max-w-md">
                  <span className="text-xs text-ink-subtle">Supports:</span>
                  {SUPPORTED.map((f) => (
                    <code
                      key={f}
                      className="text-xs font-mono px-1.5 py-0.5 rounded bg-white/5 text-ink-muted"
                    >
                      {f}
                    </code>
                  ))}
                </div>
              </>
            )}
          </div>
        </Card>
      )}

      <Card className="p-5 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">Prefer automation?</p>
          <p className="text-xs text-ink-muted mt-0.5 font-mono">
            POST /api/scan with an API key
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push("/docs")}
          className="shrink-0"
        >
          Read API docs
          <ArrowRight className="w-3.5 h-3.5" />
        </Button>
      </Card>
    </div>
  );
}
