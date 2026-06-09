import type { Dependency } from "../types";
import type { DependencyParser } from "./types";

// Gemfile.lock has a structured format we can parse without a full TOML/Bundler
// reader. The `GEM specs` section pins exact versions:
//   GEM
//     remote: https://rubygems.org/
//     specs:
//       rails (7.0.4)
//       rack (2.2.3)
//
// We grab `name (version)` pairs in any specs: section.

const SPEC_LINE = /^\s{2,}([a-zA-Z0-9_\-.]+)\s+\(([\w.\-]+)\)$/;

export const rubygemsParser: DependencyParser = {
  ecosystem: "RubyGems",
  matches(filename) {
    const f = filename.toLowerCase();
    return f === "gemfile.lock" || f.endsWith("/gemfile.lock");
  },
  parse(content) {
    const out = new Map<string, Dependency>();
    let inSpecs = false;

    for (const rawLine of content.split(/\r?\n/)) {
      // Section markers come at column 0 with no leading space.
      if (/^[A-Z]/.test(rawLine)) {
        // entering a new top-level section — reset specs flag
        inSpecs = false;
      }
      if (rawLine.trim() === "specs:") {
        inSpecs = true;
        continue;
      }
      if (!inSpecs) continue;

      const m = rawLine.match(SPEC_LINE);
      if (!m) continue;
      const [, name, version] = m;
      const key = `${name}@${version}`;
      if (out.has(key)) continue;
      out.set(key, {
        name,
        version,
        ecosystem: "RubyGems",
        scope: "direct",
      });
    }

    return Array.from(out.values());
  },
};
