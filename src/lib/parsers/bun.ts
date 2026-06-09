import type { Dependency } from "../types";
import type { DependencyParser } from "./types";

// bun.lockb is a binary format we can't read without Bun's runtime.
// bun.lock (text) is JSON-with-comments that ships with Bun 1.1+. It
// contains a "packages" map keyed by `name@version`.

export const bunParser: DependencyParser = {
  ecosystem: "npm",
  matches(filename) {
    const f = filename.toLowerCase();
    return f === "bun.lock" || f.endsWith("/bun.lock");
  },
  parse(content) {
    const out = new Map<string, Dependency>();

    // Bun's text lockfile uses JSONC (JSON + comments). Strip comments
    // before parsing. We only need top-level `packages` keys, so a
    // tolerant parse path: regex out the keys.
    //
    // Format example:
    //   "packages": {
    //     "lodash": ["lodash@4.17.21", "...", { ... }],
    //     "react@^18.0.0": ["react@18.2.0", { ... }]
    //   }

    const re = /"([^"]+)":\s*\[\s*"([^@"]+@[^"\s]+)"/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(content)) !== null) {
      const spec = m[2];
      // spec looks like "name@1.2.3" or "@scope/name@1.2.3"
      const lastAt = spec.lastIndexOf("@");
      if (lastAt <= 0) continue;
      const name = spec.slice(0, lastAt);
      const version = spec.slice(lastAt + 1);
      if (!/^\d/.test(version)) continue;
      const key = `${name}@${version}`;
      if (out.has(key)) continue;
      out.set(key, {
        name,
        version,
        ecosystem: "npm",
        scope: "transitive",
      });
    }
    return Array.from(out.values());
  },
};
