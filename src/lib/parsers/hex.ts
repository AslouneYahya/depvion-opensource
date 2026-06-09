import type { Dependency } from "../types";
import type { DependencyParser } from "./types";

// Elixir uses mix.lock — Erlang-flavored format:
//
//   %{
//     "phoenix": {:hex, :phoenix, "1.6.0", "abc123", [:mix], [...], "hexpm", "..."},
//     "ecto": {:hex, :ecto, "3.7.0", ...},
//   }
//
// We grep for `{:hex, :name, "version", ...}` tuples — the only OSV-queryable
// shape. Git-sourced deps are skipped.

const HEX_LINE_RE =
  /\{:hex,\s*:([a-z_][a-zA-Z0-9_]*),\s*"([^"]+)"/g;

export const hexParser: DependencyParser = {
  ecosystem: "Hex",
  matches(filename) {
    const f = filename.toLowerCase();
    return f === "mix.lock" || f.endsWith("/mix.lock");
  },
  parse(content) {
    const out = new Map<string, Dependency>();
    let m: RegExpExecArray | null;
    const re = new RegExp(HEX_LINE_RE.source, HEX_LINE_RE.flags);
    while ((m = re.exec(content)) !== null) {
      const [, name, version] = m;
      const key = `${name}@${version}`;
      if (out.has(key)) continue;
      out.set(key, {
        name,
        version,
        ecosystem: "Hex",
        scope: "direct",
      });
    }
    return Array.from(out.values());
  },
};
