import type { Dependency } from "../types";
import type { DependencyParser } from "./types";

// Three additional Python dependency files beyond requirements.txt:
//
//   1. Pipfile.lock — JSON, contains "default" and "develop" sections.
//   2. poetry.lock — TOML, has [[package]] sections (similar to Cargo).
//   3. pyproject.toml — TOML, [tool.poetry.dependencies] table.
//
// poetry/pyproject parsing uses regex (no full TOML parser) — it covers
// the common shapes: `name = "version"` and `name = { version = "...", ... }`.

export const pipfileLockParser: DependencyParser = {
  ecosystem: "PyPI",
  matches(filename) {
    const f = filename.toLowerCase();
    return f === "pipfile.lock" || f.endsWith("/pipfile.lock");
  },
  parse(content) {
    const out = new Map<string, Dependency>();
    const json = JSON.parse(content);

    for (const bucket of ["default", "develop"] as const) {
      const obj = json[bucket];
      if (!obj || typeof obj !== "object") continue;
      for (const [name, info] of Object.entries<any>(obj)) {
        // Pipfile.lock pins versions like "version": "==1.2.3"
        const raw =
          (info?.version as string)?.replace(/^==/, "") ??
          (info?.ref as string) ??
          "unknown";
        const key = `${name}@${raw}`;
        if (out.has(key)) continue;
        out.set(key, {
          name,
          version: raw,
          ecosystem: "PyPI",
          scope: bucket === "default" ? "direct" : "direct",
        });
      }
    }

    return Array.from(out.values());
  },
};

// poetry.lock: TOML with [[package]] blocks.
const POETRY_PACKAGE_BLOCK = /\[\[package\]\]([\s\S]*?)(?=\n\[\[|\n\[(?!\[)|$)/g;
const POETRY_FIELD = (key: string) =>
  new RegExp(`\\n${key}\\s*=\\s*"([^"]+)"`);

export const poetryLockParser: DependencyParser = {
  ecosystem: "PyPI",
  matches(filename) {
    const f = filename.toLowerCase();
    return f === "poetry.lock" || f.endsWith("/poetry.lock");
  },
  parse(content) {
    const out = new Map<string, Dependency>();
    let m: RegExpExecArray | null;
    const blockRe = new RegExp(POETRY_PACKAGE_BLOCK.source, POETRY_PACKAGE_BLOCK.flags);
    while ((m = blockRe.exec(content)) !== null) {
      const block = m[1];
      const name = block.match(POETRY_FIELD("name"))?.[1];
      const version = block.match(POETRY_FIELD("version"))?.[1];
      if (!name || !version) continue;
      const key = `${name}@${version}`;
      if (out.has(key)) continue;
      out.set(key, {
        name,
        version,
        ecosystem: "PyPI",
        scope: "transitive",
      });
    }
    return Array.from(out.values());
  },
};

// pyproject.toml: extract [tool.poetry.dependencies] entries.
// Two shapes:
//   foo = "^1.2.3"
//   foo = { version = "^1.2.3", ... }
const PYPROJECT_DEP_LINE =
  /^\s*([a-zA-Z0-9_\-.]+)\s*=\s*(?:"([^"]+)"|\{[^}]*version\s*=\s*"([^"]+)")/gm;

export const pyprojectParser: DependencyParser = {
  ecosystem: "PyPI",
  matches(filename) {
    const f = filename.toLowerCase();
    return f === "pyproject.toml" || f.endsWith("/pyproject.toml");
  },
  parse(content) {
    const out = new Map<string, Dependency>();

    // Find any [tool.poetry.dependencies], [project.dependencies], or
    // [tool.poetry.group.X.dependencies] section, then scan its body.
    const sectionRe =
      /\[(?:tool\.poetry(?:\.group\.[^.]+)?\.dependencies|project)\]([\s\S]*?)(?=\n\[|$)/g;
    let s: RegExpExecArray | null;
    while ((s = sectionRe.exec(content)) !== null) {
      const body = s[1];
      const lineRe = new RegExp(PYPROJECT_DEP_LINE.source, PYPROJECT_DEP_LINE.flags);
      let m: RegExpExecArray | null;
      while ((m = lineRe.exec(body)) !== null) {
        const [, name, simple, complex] = m;
        if (name === "python") continue; // not a real package
        const raw = (simple ?? complex ?? "").replace(/^[\^~>=<\s]+/, "");
        const version = raw || "unknown";
        const key = `${name}@${version}`;
        if (out.has(key)) continue;
        out.set(key, {
          name,
          version,
          ecosystem: "PyPI",
          scope: "direct",
        });
      }
    }

    return Array.from(out.values());
  },
};
