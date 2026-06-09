import type { Dependency } from "../types";
import type { DependencyParser } from "./types";

// GitHub Actions workflow files (.github/workflows/*.yml) reference reusable
// actions via `uses: owner/repo@version`. OSV tracks vulnerabilities for
// these under the "GitHub Actions" ecosystem (e.g. tj-actions/changed-files
// supply-chain compromise of 2025).
//
// We extract every `uses:` line that points to a GitHub action and pin
// the version. Branch refs and SHA pins are kept verbatim — OSV can match
// SHA pins thanks to the GHSA database.

const USES_LINE_RE = /^\s*-?\s*uses:\s*([^\s#@]+)@([^\s#]+)/gm;

export const githubActionsParser: DependencyParser = {
  ecosystem: "GitHub Actions",
  matches(filename) {
    const f = filename.toLowerCase();
    // Match anything under .github/workflows/ that's a YAML file, plus
    // any user-uploaded workflow yaml.
    return (
      /\.github\/workflows\/.*\.ya?ml$/.test(f) ||
      f.endsWith(".workflow.yml") ||
      f.endsWith(".workflow.yaml") ||
      // Convenience: people often save these locally as plain workflow.yml
      f === "workflow.yml" ||
      f === "workflow.yaml"
    );
  },
  parse(content) {
    const out = new Map<string, Dependency>();
    const re = new RegExp(USES_LINE_RE.source, USES_LINE_RE.flags);
    let m: RegExpExecArray | null;
    while ((m = re.exec(content)) !== null) {
      const [, action, version] = m;
      // Skip Docker action references and local actions.
      if (action.startsWith("docker://") || action.startsWith("./")) continue;
      const key = `${action}@${version}`;
      if (out.has(key)) continue;
      out.set(key, {
        name: action,
        version,
        ecosystem: "GitHub Actions",
        scope: "direct",
      });
    }
    return Array.from(out.values());
  },
};
