import type { Dependency } from "../types";
import type { DependencyParser } from "./types";

// Conda environment files (environment.yml) and lock files (conda-lock.yml).
//
// environment.yml:
//   name: myenv
//   dependencies:
//     - python=3.10
//     - numpy=1.21.0
//     - pandas=1.3.0
//     - pip:
//       - flask==2.0.0
//
// We only handle the `name=version` form. The nested `pip:` block falls
// to the regular requirements logic — but conda-locked pip packages are
// PyPI ecosystem, not Conda. We surface conda packages under PyPI too
// (most of them mirror PyPI names) for OSV coverage.

const CONDA_LINE_RE = /^\s*-\s+([a-zA-Z0-9_\-+.]+)[=\s]+([\w.\-+]+)/;

export const condaParser: DependencyParser = {
  ecosystem: "PyPI",
  matches(filename) {
    const f = filename.toLowerCase();
    return (
      f === "environment.yml" ||
      f === "environment.yaml" ||
      f.endsWith("/environment.yml") ||
      f.endsWith("/environment.yaml") ||
      f === "conda-lock.yml" ||
      f.endsWith("/conda-lock.yml")
    );
  },
  parse(content) {
    const out = new Map<string, Dependency>();
    let inDeps = false;

    for (const rawLine of content.split(/\r?\n/)) {
      if (/^dependencies:/.test(rawLine)) {
        inDeps = true;
        continue;
      }
      // Any other top-level key ends the dependencies section.
      if (inDeps && /^[a-zA-Z]/.test(rawLine) && !rawLine.startsWith("dependencies")) {
        inDeps = false;
      }
      if (!inDeps) continue;

      const m = rawLine.match(CONDA_LINE_RE);
      if (!m) continue;
      const [, name, version] = m;
      // Skip channel/platform spec lines and python itself.
      if (name === "python" || name === "pip") continue;
      // Skip if it's a pinned URL or local path
      if (version.includes("/") || version.includes(":")) continue;
      const key = `${name}@${version}`;
      if (out.has(key)) continue;
      out.set(key, {
        name,
        version,
        ecosystem: "PyPI",
        scope: "direct",
      });
    }

    return Array.from(out.values());
  },
};
