import type { Dependency } from "../types";
import type { DependencyParser } from "./types";

// yarn.lock format (Yarn 1.x and Berry both supported):
//
//   "lodash@^4.17.0":
//     version "4.17.21"
//     resolved "..."
//
// Berry's lockfile is YAML-flavored; we only care about the "version" line
// inside each block, so a regex over the entire file works for both.
//
// The package name comes from the section header. Yarn quotes it when
// the spec contains special chars; we strip @ranges to derive the name.

const SECTION_RE = /^"?([^"\s,@][^"\s,]*?(?:@[^"\s,]+)?)["@,\s]/;

export const yarnParser: DependencyParser = {
  ecosystem: "npm",
  matches(filename) {
    const f = filename.toLowerCase();
    return f === "yarn.lock" || f.endsWith("/yarn.lock");
  },
  parse(content) {
    const out = new Map<string, Dependency>();

    let currentName: string | null = null;
    for (const rawLine of content.split(/\r?\n/)) {
      // Top-level entries start at column 0 and look like:
      //   "lodash@^4.17.0", "lodash@^4.17.20":
      //   lodash@^4.17.0:
      if (rawLine.length > 0 && !rawLine.startsWith(" ") && !rawLine.startsWith("\t")) {
        currentName = null;
        // Take the first comma-separated spec, then strip the @range portion.
        const firstSpec = rawLine.split(",")[0].trim().replace(/[":]+$/, "").replace(/^"/, "");
        // For scoped packages (@scope/name@^x), the @range is the LAST @ in the string.
        // We split on the last @ that has a version-like suffix.
        const atIdx = firstSpec.lastIndexOf("@");
        if (atIdx > 0) {
          currentName = firstSpec.slice(0, atIdx);
        }
        continue;
      }

      // Inside a section, look for `version "x.y.z"` or `version: x.y.z`
      const trimmed = rawLine.trim();
      if (currentName && (trimmed.startsWith("version ") || trimmed.startsWith("version:"))) {
        const m = trimmed.match(/version[:\s]+"?([^"\s]+)"?/);
        if (!m) continue;
        const version = m[1];
        const key = `${currentName}@${version}`;
        if (out.has(key)) continue;
        out.set(key, {
          name: currentName,
          version,
          ecosystem: "npm",
          scope: "transitive",
        });
      }
    }

    return Array.from(out.values());
  },
};
