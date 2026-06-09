import type { Dependency } from "../types";
import type { DependencyParser } from "./types";

const VERSION_CLEAN = /^[\^~>=<\s]+/;

function cleanVersion(raw: string): string {
  if (!raw) return "0.0.0";
  // Take the first concrete version-looking token from any range.
  const match = raw.match(/\d+\.\d+\.\d+([-+][\w.\-]*)?/);
  if (match) return match[0];
  return raw.replace(VERSION_CLEAN, "").trim() || "0.0.0";
}

export const npmParser: DependencyParser = {
  ecosystem: "npm",
  matches(filename) {
    const f = filename.toLowerCase();
    return (
      f === "package.json" ||
      f.endsWith("/package.json") ||
      f === "package-lock.json" ||
      f.endsWith("/package-lock.json")
    );
  },
  parse(content) {
    const json = JSON.parse(content);
    const out = new Map<string, Dependency>();

    // package-lock.json v2/v3 has top-level `packages` map keyed by node_modules paths.
    if (json.packages && typeof json.packages === "object") {
      for (const [path, info] of Object.entries<any>(json.packages)) {
        if (!path || path === "") continue;
        const name = info?.name ?? path.split("node_modules/").pop();
        const version = info?.version;
        if (!name || !version) continue;
        const key = `${name}@${version}`;
        if (!out.has(key)) {
          out.set(key, {
            name,
            version,
            ecosystem: "npm",
            scope: "transitive",
          });
        }
      }
    }

    // package-lock.json v1 has `dependencies`.
    if (json.dependencies && !json.packages) {
      const walk = (deps: Record<string, any>, scope: "direct" | "transitive") => {
        for (const [name, info] of Object.entries<any>(deps)) {
          const version = info?.version;
          if (!version) continue;
          const key = `${name}@${version}`;
          if (!out.has(key)) {
            out.set(key, { name, version, ecosystem: "npm", scope });
          }
          if (info.dependencies) walk(info.dependencies, "transitive");
        }
      };
      walk(json.dependencies, "direct");
    }

    // package.json declared deps. These take priority and are marked direct.
    const directBuckets = ["dependencies", "devDependencies", "optionalDependencies"];
    for (const bucket of directBuckets) {
      const obj = json[bucket];
      if (!obj || typeof obj !== "object") continue;
      for (const [name, raw] of Object.entries<string>(obj)) {
        const version = cleanVersion(raw);
        const key = `${name}@${version}`;
        out.set(key, { name, version, ecosystem: "npm", scope: "direct" });
      }
    }

    return Array.from(out.values());
  },
};
