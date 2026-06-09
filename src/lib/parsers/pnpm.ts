import type { Dependency } from "../types";
import type { DependencyParser } from "./types";

// pnpm-lock.yaml is YAML (we use a regex extract because we don't bundle a
// YAML parser). The shape we care about — packages keyed by spec like
//   /lodash/4.17.21:
// or in newer pnpm:
//   /lodash@4.17.21:
//     dependencies: ...
//
// We grab `name@version` (or `/name/version`) keys.

const PACKAGE_KEY_RE_AT =
  /^\s{0,2}['"]?\/(@?[^/@\s]+(?:\/[^/@\s]+)?)@([^':\s]+)['"]?:/gm;
const PACKAGE_KEY_RE_SLASH =
  /^\s{0,2}['"]?\/(@?[^/@\s]+(?:\/[^/@\s]+)?)\/([^':\s]+)['"]?:/gm;

export const pnpmParser: DependencyParser = {
  ecosystem: "npm",
  matches(filename) {
    const f = filename.toLowerCase();
    return f === "pnpm-lock.yaml" || f.endsWith("/pnpm-lock.yaml");
  },
  parse(content) {
    const out = new Map<string, Dependency>();

    for (const re of [PACKAGE_KEY_RE_AT, PACKAGE_KEY_RE_SLASH]) {
      const cloned = new RegExp(re.source, re.flags);
      let m: RegExpExecArray | null;
      while ((m = cloned.exec(content)) !== null) {
        const [, name, rawVersion] = m;
        // Strip parentheses-suffixed peer dep specifiers, e.g.
        //   /react-dom@18.2.0(react@18.2.0)
        const version = rawVersion.split("(")[0];
        if (!/^\d/.test(version)) continue; // skip non-version values
        const key = `${name}@${version}`;
        if (out.has(key)) continue;
        out.set(key, {
          name,
          version,
          ecosystem: "npm",
          scope: "transitive",
        });
      }
    }

    return Array.from(out.values());
  },
};
