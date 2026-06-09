import type { Dependency } from "../types";
import type { DependencyParser } from "./types";

// Parses requirements.txt with `==` pins. Other operators are best-effort.
// Lines starting with `#` or empty are skipped. Editable / VCS / URL
// requirements are ignored — they can't be matched against OSV by version.

const PIN_RE = /^([A-Za-z0-9_.\-]+)\s*(==|>=|<=|~=|!=|>|<)?\s*([A-Za-z0-9_.\-+!*]+)?/;

export const pypiParser: DependencyParser = {
  ecosystem: "PyPI",
  matches(filename) {
    const f = filename.toLowerCase();
    return (
      f === "requirements.txt" ||
      f.endsWith("/requirements.txt") ||
      f.endsWith("requirements.txt") ||
      /requirements[\w.\-]*\.txt$/i.test(f)
    );
  },
  parse(content) {
    const out: Dependency[] = [];
    const seen = new Set<string>();

    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.split("#")[0].trim();
      if (!line) continue;
      if (line.startsWith("-")) continue; // -r, -e, etc.
      if (line.startsWith("git+") || line.startsWith("http")) continue;

      const m = line.match(PIN_RE);
      if (!m) continue;
      const [, name, op, version] = m;
      if (!name) continue;

      // Only `==` gives us an exact version we can safely query OSV for.
      const v = op === "==" && version ? version : version ?? "unknown";

      const key = `${name.toLowerCase()}@${v}`;
      if (seen.has(key)) continue;
      seen.add(key);

      out.push({
        name,
        version: v,
        ecosystem: "PyPI",
        scope: "direct",
      });
    }

    return out;
  },
};
