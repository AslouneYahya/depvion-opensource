import type { Dependency } from "../types";
import type { DependencyParser } from "./types";

// Dart / Flutter use pubspec.lock (YAML). Each package looks like:
//
//   packages:
//     http:
//       dependency: "direct main"
//       description:
//         name: http
//         url: "https://pub.dartlang.org"
//       source: hosted
//       version: "0.13.0"
//
// We only want hosted packages (path/git deps can't be queried by version).

const PACKAGE_BLOCK_RE =
  /^\s{2}([a-zA-Z0-9_]+):\s*\n([\s\S]*?)(?=^\s{2}[a-zA-Z0-9_]+:|^[a-zA-Z]|\Z)/gm;

export const pubParser: DependencyParser = {
  ecosystem: "Pub",
  matches(filename) {
    const f = filename.toLowerCase();
    return f === "pubspec.lock" || f.endsWith("/pubspec.lock");
  },
  parse(content) {
    const out = new Map<string, Dependency>();
    // Find the "packages:" section
    const idx = content.indexOf("packages:");
    if (idx === -1) return [];
    const body = content.slice(idx + "packages:".length);

    const re = new RegExp(PACKAGE_BLOCK_RE.source, PACKAGE_BLOCK_RE.flags);
    let m: RegExpExecArray | null;
    while ((m = re.exec(body)) !== null) {
      const name = m[1];
      const inner = m[2];
      // Skip non-hosted packages (path, git) — version matching against OSV
      // requires a registry source.
      const sourceMatch = inner.match(/source:\s*(\S+)/);
      if (sourceMatch && sourceMatch[1] !== "hosted") continue;
      const verMatch = inner.match(/version:\s*"([^"]+)"/);
      if (!verMatch) continue;
      const version = verMatch[1];
      const key = `${name}@${version}`;
      if (out.has(key)) continue;
      out.set(key, {
        name,
        version,
        ecosystem: "Pub",
        scope: "transitive",
      });
    }
    return Array.from(out.values());
  },
};
