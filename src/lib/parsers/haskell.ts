import type { Dependency } from "../types";
import type { DependencyParser } from "./types";

// Haskell packages live on Hackage. Two file shapes:
//
//   1. cabal.project.freeze
//        constraints: any.aeson ==2.0.3.0,
//                     any.bytestring ==0.11.3.0,
//
//   2. stack.yaml.lock (YAML)
//        snapshots:
//          - completed:
//              size: 12345
//              url: ...
//              ...
//        packages:
//          - completed:
//              hackage: aeson-2.0.3.0@sha256:abc
//
// We extract `name version` pairs from both formats.

const CABAL_FREEZE_RE = /any\.([a-zA-Z][\w-]*)\s*==\s*([\w.\-]+)/g;
const STACK_HACKAGE_RE = /hackage:\s*([a-zA-Z][\w-]*)-([\w.\-]+)(?:@|$)/g;

export const haskellParser: DependencyParser = {
  ecosystem: "Hackage",
  matches(filename) {
    const f = filename.toLowerCase();
    return (
      f === "cabal.project.freeze" ||
      f.endsWith("/cabal.project.freeze") ||
      f === "stack.yaml.lock" ||
      f.endsWith("/stack.yaml.lock")
    );
  },
  parse(content) {
    const out = new Map<string, Dependency>();

    for (const re of [CABAL_FREEZE_RE, STACK_HACKAGE_RE]) {
      const cloned = new RegExp(re.source, re.flags);
      let m: RegExpExecArray | null;
      while ((m = cloned.exec(content)) !== null) {
        const [, name, version] = m;
        const key = `${name}@${version}`;
        if (out.has(key)) continue;
        out.set(key, {
          name,
          version,
          ecosystem: "Hackage",
          scope: "direct",
        });
      }
    }
    return Array.from(out.values());
  },
};
