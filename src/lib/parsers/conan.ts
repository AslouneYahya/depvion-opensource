import type { Dependency } from "../types";
import type { DependencyParser } from "./types";

// Conan (C/C++ package manager) uses conanfile.txt and conanfile.py.
// conanfile.txt has a [requires] section with `name/version` lines.
// conanfile.py declares them as `requires = "name/version"` strings.
//
// OSV ecosystem name for Conan packages is "ConanCenter".

const REQUIRE_TXT_LINE = /^([a-zA-Z0-9_\-+.]+)\/([\w.\-+]+)/;

export const conanParser: DependencyParser = {
  ecosystem: "ConanCenter",
  matches(filename) {
    const f = filename.toLowerCase();
    return (
      f === "conanfile.txt" ||
      f.endsWith("/conanfile.txt") ||
      f === "conanfile.py" ||
      f.endsWith("/conanfile.py") ||
      f === "conan.lock" ||
      f.endsWith("/conan.lock")
    );
  },
  parse(content) {
    const out = new Map<string, Dependency>();

    // conanfile.txt: pull lines from [requires] (and [build_requires]) sections
    let inRequires = false;
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line.startsWith("[")) {
        inRequires = /\[(?:tool_)?(?:build_)?requires\]/i.test(line);
        continue;
      }
      if (inRequires) {
        const m = line.match(REQUIRE_TXT_LINE);
        if (m) {
          const [, name, version] = m;
          const key = `${name}@${version}`;
          if (!out.has(key)) {
            out.set(key, {
              name,
              version,
              ecosystem: "ConanCenter",
              scope: "direct",
            });
          }
        }
      }
    }

    // conanfile.py: requires = "boost/1.74.0" or self.requires("boost/1.74.0")
    const pyRe = /(?:self\.requires\s*\(\s*|requires\s*=\s*)["']([a-zA-Z0-9_\-+.]+)\/([\w.\-+]+)/g;
    let m: RegExpExecArray | null;
    while ((m = pyRe.exec(content)) !== null) {
      const [, name, version] = m;
      const key = `${name}@${version}`;
      if (!out.has(key)) {
        out.set(key, {
          name,
          version,
          ecosystem: "ConanCenter",
          scope: "direct",
        });
      }
    }

    // conan.lock JSON format
    const trimmed = content.trim();
    if (trimmed.startsWith("{")) {
      try {
        const json = JSON.parse(trimmed);
        const nodes = json?.graph_lock?.nodes ?? json?.requires ?? {};
        for (const value of Object.values<any>(nodes)) {
          const ref: string | undefined = value?.ref;
          if (!ref) continue;
          // ref looks like "name/version@user/channel#hash"
          const [base] = ref.split("@");
          const [name, version] = base.split("/");
          if (!name || !version) continue;
          const key = `${name}@${version}`;
          if (!out.has(key)) {
            out.set(key, {
              name,
              version,
              ecosystem: "ConanCenter",
              scope: "transitive",
            });
          }
        }
      } catch {
        /* ignore */
      }
    }

    return Array.from(out.values());
  },
};
