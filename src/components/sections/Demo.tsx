"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  FileCode2,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import type { ScanResult } from "@/lib/types";
import type { ScanSource } from "@/lib/auth";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { ScanResultView } from "../ScanResultView";
import { SAMPLE_FILES, SUPPORTED_FILENAMES_LABELS } from "./demo-content";
import { useProjects, useSession } from "@/lib/auth";
import { useToast } from "../ToastProvider";

type State =
  | { kind: "idle" }
  | { kind: "scanning"; filename: string }
  | { kind: "done"; result: ScanResult; source: ScanSource }
  | { kind: "error"; message: string };

export function Demo() {
  const [state, setState] = useState<State>({ kind: "idle" });
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const toast = useToast();
  const { addFromScan } = useProjects();
  const { session } = useSession();

  const reset = useCallback(() => setState({ kind: "idle" }), []);

  const saveToDashboard = useCallback(
    async (result: ScanResult, source: ScanSource) => {
      if (!session) {
        // Stash the result so the dashboard scan flow can pick it up after sign-in.
        try {
          sessionStorage.setItem(
            "depvion.pendingScan",
            JSON.stringify({ result, source })
          );
        } catch {
          /* ignore quota */
        }
        toast.info("Sign in to save", "We'll continue where you left off.");
        router.push("/signin?next=/dashboard/scan");
        return;
      }
      try {
        const proj = await addFromScan(result, source);
        toast.success("Saved to dashboard", `${proj.name} is now being tracked.`);
        router.push(`/dashboard/projects/${proj.id}`);
      } catch (err) {
        toast.error("Could not save", (err as Error).message);
      }
    },
    [addFromScan, router, session, toast]
  );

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
        throw new Error(err.error ?? `Scan failed (HTTP ${res.status})`);
      }
      const result = (await res.json()) as ScanResult;
      setState({ kind: "done", result, source });
    } catch (err) {
      setState({
        kind: "error",
        message: (err as Error).message ?? "Scan failed.",
      });
    }
  }, []);

  const submitSample = useCallback(
    async (href: string, label: string) => {
      setState({ kind: "scanning", filename: label });
      try {
        const fileRes = await fetch(href);
        const text = await fileRes.text();
        const res = await fetch("/api/scan", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ filename: label, content: text }),
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(err.error ?? `Scan failed (HTTP ${res.status})`);
        }
        const result = (await res.json()) as ScanResult;
        setState({ kind: "done", result, source: { filename: label, content: text } });
      } catch (err) {
        setState({
          kind: "error",
          message: (err as Error).message ?? "Scan failed.",
        });
      }
    },
    []
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files?.[0];
      if (file) submit(file);
    },
    [submit]
  );

  return (
    <section id="demo" className="relative">
      <div className="mx-auto max-w-7xl px-6 py-20">
        <div className="text-center mb-10">
          <Badge tone="accent">Live demo</Badge>
          <h2 className="mt-4 text-3xl md:text-4xl font-semibold tracking-tight text-gradient">
            Drop in a dependency file. Get answers.
          </h2>
          <p className="mt-3 text-ink-muted max-w-xl mx-auto">
            This is the actual scanner. Files never leave the request — they go
            straight to the OSV.dev query and back.
          </p>
        </div>

        {state.kind === "done" ? (
          <ScanResultView
            result={state.result}
            onReset={reset}
            onSave={() => saveToDashboard(state.result, state.source)}
          />
        ) : (
          <div className="grid lg:grid-cols-[1fr,320px] gap-6">
            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                if (state.kind !== "scanning") inputRef.current?.click();
              }}
              onKeyDown={(e) => {
                if (
                  (e.key === "Enter" || e.key === " ") &&
                  state.kind !== "scanning"
                ) {
                  e.preventDefault();
                  inputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              className={[
                "relative rounded-3xl border-2 border-dashed p-10 md:p-16",
                "bg-bg-panel/40 backdrop-blur-sm transition-all cursor-pointer",
                "outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
                dragOver
                  ? "border-accent bg-accent-soft scale-[1.01]"
                  : "border-border hover:border-border-strong hover:bg-bg-elevated/40",
              ].join(" ")}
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
                  e.target.value = "";
                }}
                accept=".json,.xml,.txt,.lock,.toml,.yaml,.yml,.sum,.mod,.csproj,.config,.gradle,.kts,.resolved,.py,.sbt"
              />
              <div className="flex flex-col items-center text-center gap-4">
                <div className="grid place-items-center w-14 h-14 rounded-2xl bg-accent-soft text-accent-glow">
                  {state.kind === "scanning" ? (
                    <Loader2 className="w-6 h-6 animate-spin" />
                  ) : state.kind === "error" ? (
                    <AlertTriangle className="w-6 h-6 text-severity-high" />
                  ) : (
                    <Upload className="w-6 h-6" />
                  )}
                </div>

                {state.kind === "scanning" && (
                  <>
                    <p className="text-lg font-medium">
                      Scanning <span className="font-mono">{state.filename}</span>
                    </p>
                    <p className="text-sm text-ink-muted">
                      Querying OSV.dev for matching vulnerabilities...
                    </p>
                  </>
                )}

                {state.kind === "error" && (
                  <>
                    <p className="text-lg font-medium">Couldn't scan that file</p>
                    <p className="text-sm text-severity-high max-w-md">
                      {state.message}
                    </p>
                    <Button variant="secondary" size="sm" onClick={reset}>
                      <X className="w-3.5 h-3.5" /> Try another file
                    </Button>
                  </>
                )}

                {state.kind === "idle" && (
                  <>
                    <div>
                      <p className="text-lg font-medium">
                        Drag and drop a dependency file
                      </p>
                      <p className="text-sm text-ink-muted mt-1">
                        or click anywhere here to browse
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 justify-center">
                      <Button
                        onClick={(e) => {
                          e.stopPropagation();
                          inputRef.current?.click();
                        }}
                      >
                        <FileCode2 className="w-4 h-4" />
                        Choose file
                      </Button>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 max-w-md">
                      <span className="text-xs text-ink-subtle">Supports:</span>
                      {SUPPORTED_FILENAMES_LABELS.map((f) => (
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
            </div>

            <aside className="space-y-3">
              <p className="text-xs uppercase tracking-wider text-ink-subtle px-2">
                Or try a sample
              </p>
              {SAMPLE_FILES.map((s) => (
                <button
                  key={s.label}
                  onClick={() => submitSample(s.href, s.label)}
                  disabled={state.kind === "scanning"}
                  className="w-full text-left rounded-xl border border-border bg-bg-panel/50 p-4 hover:border-border-strong hover:bg-bg-elevated transition-colors disabled:opacity-50"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <FileCode2 className="w-4 h-4 text-accent-glow" />
                    <span className="font-mono text-sm">{s.label}</span>
                  </div>
                  <p className="text-xs text-ink-muted leading-relaxed">{s.desc}</p>
                </button>
              ))}
              <div className="rounded-xl border border-border bg-bg-panel/30 p-4 text-xs text-ink-subtle leading-relaxed">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 mb-2" />
                We never store your files. Anonymous scans go straight to OSV
                and back. To save scans for trend tracking, sign in.
              </div>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}
