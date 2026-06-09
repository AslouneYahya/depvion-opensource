import type { Dependency } from "../types";
import type { DependencyParser } from "./types";

// go.mod and go.sum are both supported.
// go.mod: `require name version` lines (and `require ( ... )` blocks)
// go.sum: `name version hash` per line. Each module appears twice (once
//         for the .mod and once for the .zip), so we dedupe.

const REQUIRE_LINE = /^\s*([^\s]+)\s+(v[\d][\w.\-+]*)/;

export const goParser: DependencyParser = {
  ecosystem: "Go",
  matches(filename) {
    const f = filename.toLowerCase();
    return (
      f === "go.mod" ||
      f.endsWith("/go.mod") ||
      f === "go.sum" ||
      f.endsWith("/go.sum")
    );
  },
  parse(content) {
    const out = new Map<string, Dependency>();
    const isModFile = /(?:^|\n)\s*module\s+/.test(content);
    let inRequireBlock = false;

    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("//")) continue;

      // Track multi-line `require ( ... )` block in go.mod
      if (line === "require (") {
        inRequireBlock = true;
        continue;
      }
      if (inRequireBlock && line === ")") {
        inRequireBlock = false;
        continue;
      }

      let target = line;
      // Single-line `require name version` from go.mod
      if (line.startsWith("require ")) target = line.slice(8);

      const match = target.match(REQUIRE_LINE);
      if (!match) continue;
      const [, name, rawVersion] = match;
      // go.sum has `name version/go.mod hash` and `name version hash` —
      // we only want the package version, not the .mod entry.
      const version = rawVersion.split("/")[0];
      const key = `${name}@${version}`;
      if (out.has(key)) continue;

      out.set(key, {
        name,
        version,
        ecosystem: "Go",
        scope: "direct",
      });
    }

    return Array.from(out.values());
  },
};
