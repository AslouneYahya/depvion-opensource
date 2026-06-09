import type { Dependency } from "../types";
import type { DependencyParser } from "./types";

// Swift Package Manager produces Package.resolved (JSON) which pins each
// dependency to a specific version or commit. We only handle pinned
// versions here — branch/commit pins can't be queried by version against
// OSV.
//
// Two formats exist:
//   v1: { "object": { "pins": [ { "package": "...", "state": { "version": "..." } } ] } }
//   v2: { "pins": [ { "identity": "...", "state": { "version": "..." } } ] }
//
// OSV uses the URL-based identity (e.g. "github.com/Alamofire/Alamofire").
// SwiftPM stores either the pretty package name or the location URL —
// we normalize to whatever's available.

export const swiftParser: DependencyParser = {
  ecosystem: "SwiftURL",
  matches(filename) {
    const f = filename.toLowerCase();
    return (
      f === "package.resolved" ||
      f.endsWith("/package.resolved") ||
      f.endsWith(".xcworkspace/xcshareddata/swiftpm/package.resolved")
    );
  },
  parse(content) {
    const out = new Map<string, Dependency>();
    const json = JSON.parse(content);

    // v1 layout: object.pins
    const v1Pins = json?.object?.pins;
    // v2 layout: pins
    const v2Pins = json?.pins;
    const pins = (Array.isArray(v1Pins) ? v1Pins : Array.isArray(v2Pins) ? v2Pins : []) as Array<any>;

    for (const pin of pins) {
      const version: string | undefined = pin?.state?.version;
      if (!version) continue;
      // Prefer location URL over short name (OSV expects URL form).
      let name: string =
        pin?.location ||
        pin?.repositoryURL ||
        pin?.identity ||
        pin?.package ||
        "";
      if (!name) continue;
      // Strip protocol and trailing .git for OSV's expected form.
      name = name
        .replace(/^https?:\/\//, "")
        .replace(/\.git$/, "")
        .toLowerCase();
      const key = `${name}@${version}`;
      if (out.has(key)) continue;
      out.set(key, {
        name,
        version,
        ecosystem: "SwiftURL",
        scope: "direct",
      });
    }

    return Array.from(out.values());
  },
};
