import type { Dependency } from "../types";
import type { DependencyParser } from "./types";

// Minimal TOML-aware Cargo.lock reader. We don't pull in a full TOML parser
// — instead we walk `[[package]]` sections and extract name/version with a
// regex. This is robust for Cargo.lock format v3+, which has very stable
// structure.

const PACKAGE_BLOCK = /\[\[package\]\]([\s\S]*?)(?=\n\[\[|\n\[|$)/g;

function field(block: string, key: string): string | undefined {
  const re = new RegExp(`\\n${key}\\s*=\\s*"([^"]+)"`);
  const m = block.match(re);
  return m ? m[1] : undefined;
}

export const cargoParser: DependencyParser = {
  ecosystem: "crates.io",
  matches(filename) {
    const f = filename.toLowerCase();
    return f === "cargo.lock" || f.endsWith("/cargo.lock");
  },
  parse(content) {
    const out: Dependency[] = [];
    const seen = new Set<string>();

    let m: RegExpExecArray | null;
    while ((m = PACKAGE_BLOCK.exec(content)) !== null) {
      const block = m[1];
      const name = field(block, "name");
      const version = field(block, "version");
      if (!name || !version) continue;

      const key = `${name}@${version}`;
      if (seen.has(key)) continue;
      seen.add(key);

      out.push({
        name,
        version,
        ecosystem: "crates.io",
        scope: "transitive",
      });
    }

    return out;
  },
};
