import type { Dependency } from "../types";
import type { DependencyParser } from "./types";

// Light-weight Maven POM parser. We don't resolve property substitutions or
// the dependencyManagement inheritance chain — that requires a real Maven
// session. For an MVP we extract <dependency> blocks with literal versions.

const DEPENDENCY_BLOCK = /<dependency>([\s\S]*?)<\/dependency>/g;
const TAG = (name: string) =>
  new RegExp(`<${name}>\\s*([\\s\\S]*?)\\s*<\\/${name}>`, "i");

function extract(block: string, tag: string): string | undefined {
  const m = block.match(TAG(tag));
  return m ? m[1].trim() : undefined;
}

export const mavenParser: DependencyParser = {
  ecosystem: "Maven",
  matches(filename) {
    const f = filename.toLowerCase();
    return f === "pom.xml" || f.endsWith("/pom.xml");
  },
  parse(content) {
    const out: Dependency[] = [];
    const seen = new Set<string>();

    let match: RegExpExecArray | null;
    while ((match = DEPENDENCY_BLOCK.exec(content)) !== null) {
      const block = match[1];
      const groupId = extract(block, "groupId");
      const artifactId = extract(block, "artifactId");
      let version = extract(block, "version");

      if (!groupId || !artifactId) continue;
      // Skip property-driven versions we can't resolve safely.
      if (!version || version.startsWith("${")) version = "unknown";

      const name = `${groupId}:${artifactId}`;
      const key = `${name}@${version}`;
      if (seen.has(key)) continue;
      seen.add(key);

      out.push({
        name,
        version,
        ecosystem: "Maven",
        scope: "direct",
      });
    }

    return out;
  },
};
