import type { Dependency } from "../types";
import type { DependencyParser } from "./types";

// R packages live on CRAN. The two file shapes we see:
//
//   1. DESCRIPTION (metadata file)
//        Imports: dplyr (>= 1.0.0), ggplot2 (>= 3.3.0)
//        Depends: R (>= 4.0)
//
//   2. renv.lock (renv lockfile, JSON)
//        { "Packages": { "dplyr": { "Version": "1.1.0", "Source": "Repository", ... } } }

const DESC_REQUIRE_RE = /([A-Za-z][A-Za-z0-9.]*)\s*\(>=?\s*([\d.\-]+)\s*\)/g;

export const cranParser: DependencyParser = {
  ecosystem: "CRAN",
  matches(filename) {
    const f = filename.toLowerCase();
    return (
      f === "description" ||
      f.endsWith("/description") ||
      f === "renv.lock" ||
      f.endsWith("/renv.lock")
    );
  },
  parse(content) {
    const out = new Map<string, Dependency>();
    const trimmed = content.trim();

    // renv.lock is JSON
    if (trimmed.startsWith("{")) {
      try {
        const json = JSON.parse(trimmed);
        const packages = json?.Packages ?? {};
        for (const [name, info] of Object.entries<any>(packages)) {
          const version: string | undefined = info?.Version;
          if (!version) continue;
          if (name === "R") continue;
          const key = `${name}@${version}`;
          if (out.has(key)) continue;
          out.set(key, {
            name,
            version,
            ecosystem: "CRAN",
            scope: "direct",
          });
        }
        return Array.from(out.values());
      } catch {
        /* fall through */
      }
    }

    // DESCRIPTION format: parse the Imports/Depends/LinkingTo fields
    // (which can span multiple lines).
    let buffer = "";
    let inDepField = false;
    for (const rawLine of content.split(/\r?\n/)) {
      // Field names are at column 0 with a colon.
      if (/^[A-Z][A-Za-z]+:/.test(rawLine)) {
        // flush previous buffer
        if (buffer && inDepField) {
          extractAndPush(buffer, out);
        }
        buffer = "";
        const fieldName = rawLine.split(":")[0];
        inDepField = ["Imports", "Depends", "Suggests", "LinkingTo"].includes(
          fieldName
        );
        if (inDepField) {
          buffer = rawLine.slice(rawLine.indexOf(":") + 1);
        }
      } else if (inDepField) {
        buffer += " " + rawLine;
      }
    }
    if (buffer && inDepField) extractAndPush(buffer, out);

    return Array.from(out.values());
  },
};

function extractAndPush(buffer: string, out: Map<string, Dependency>) {
  const re = new RegExp(DESC_REQUIRE_RE.source, DESC_REQUIRE_RE.flags);
  let m: RegExpExecArray | null;
  while ((m = re.exec(buffer)) !== null) {
    const [, name, version] = m;
    if (name === "R") continue;
    const key = `${name}@${version}`;
    if (out.has(key)) continue;
    out.set(key, {
      name,
      version,
      ecosystem: "CRAN",
      scope: "direct",
    });
  }
}
