import type { Dependency } from "../types";
import type { DependencyParser } from "./types";

// composer.lock pins exact versions for every install — the ideal input.
// composer.json declares ranges; we still parse it but mark versions as
// approximate when they aren't an exact pin.

function cleanVersion(raw: string): string {
  if (!raw) return "unknown";
  // strip leading "v" and operator characters
  return raw.replace(/^[v^~>=<\s]+/, "").trim() || "unknown";
}

export const composerParser: DependencyParser = {
  ecosystem: "Packagist",
  matches(filename) {
    const f = filename.toLowerCase();
    return (
      f === "composer.lock" ||
      f.endsWith("/composer.lock") ||
      f === "composer.json" ||
      f.endsWith("/composer.json")
    );
  },
  parse(content) {
    const json = JSON.parse(content);
    const out = new Map<string, Dependency>();

    // composer.lock has top-level `packages` and `packages-dev` arrays.
    const lockBuckets: Array<[any[] | undefined, "direct" | "transitive"]> = [
      [json.packages, "direct"],
      [json["packages-dev"], "direct"],
    ];
    for (const [arr, scope] of lockBuckets) {
      if (!Array.isArray(arr)) continue;
      for (const pkg of arr) {
        if (!pkg?.name || !pkg?.version) continue;
        const version = cleanVersion(pkg.version);
        const key = `${pkg.name}@${version}`;
        if (!out.has(key)) {
          out.set(key, {
            name: pkg.name,
            version,
            ecosystem: "Packagist",
            scope,
          });
        }
      }
    }

    // composer.json declared deps.
    const declaredBuckets = ["require", "require-dev"];
    for (const bucket of declaredBuckets) {
      const obj = json[bucket];
      if (!obj || typeof obj !== "object") continue;
      for (const [name, raw] of Object.entries<string>(obj)) {
        if (name === "php" || name.startsWith("ext-")) continue;
        const version = cleanVersion(raw);
        const key = `${name}@${version}`;
        if (!out.has(key)) {
          out.set(key, { name, version, ecosystem: "Packagist", scope: "direct" });
        }
      }
    }

    return Array.from(out.values());
  },
};
