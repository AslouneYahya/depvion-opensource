import type { Dependency } from "../types";
import type { DependencyParser } from "./types";

// CocoaPods writes Podfile.lock with this shape:
//
//   PODS:
//     - Alamofire (5.4.0)
//     - SwiftyJSON (5.0.0):
//       - Alamofire (~> 5.0)
//
// Each PODS entry pins an exact version. Sub-spec deps (the indented
// dashes) are listed as their own top-level entry too, so we just grab
// every "name (version)" pair from the PODS section.

const POD_LINE_RE = /^\s*-\s+([\w/+\-.]+)\s+\(([\w.\-+]+)\)/;

export const cocoapodsParser: DependencyParser = {
  ecosystem: "CocoaPods",
  matches(filename) {
    const f = filename.toLowerCase();
    return (
      f === "podfile.lock" ||
      f.endsWith("/podfile.lock") ||
      f === "manifest.lock" || // CocoaPods also writes this duplicate
      f.endsWith("/manifest.lock")
    );
  },
  parse(content) {
    const out = new Map<string, Dependency>();
    let inPodsSection = false;

    for (const rawLine of content.split(/\r?\n/)) {
      // Top-level keys land at column 0 with no leading whitespace.
      if (/^[A-Z]/.test(rawLine)) {
        inPodsSection = rawLine.trim() === "PODS:";
        continue;
      }
      if (!inPodsSection) continue;

      const m = rawLine.match(POD_LINE_RE);
      if (!m) continue;
      // Subspecs look like "Foo/Bar" — for OSV we want the parent pod.
      const [, rawName, version] = m;
      const name = rawName.split("/")[0];
      const key = `${name}@${version}`;
      if (out.has(key)) continue;
      out.set(key, {
        name,
        version,
        ecosystem: "CocoaPods",
        scope: "direct",
      });
    }

    return Array.from(out.values());
  },
};
