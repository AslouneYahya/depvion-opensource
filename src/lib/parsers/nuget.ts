import type { Dependency } from "../types";
import type { DependencyParser } from "./types";

// .NET packages can be declared in three places:
//
//   1. *.csproj  → <PackageReference Include="Foo" Version="1.2.3" />
//   2. packages.config (legacy) → <package id="Foo" version="1.2.3" />
//   3. packages.lock.json (the lockfile, JSON)
//
// We handle all three. CSPROJ_RE and CONFIG_RE are XML-friendly regex
// extracts; the lockfile path uses JSON.parse.

const CSPROJ_RE =
  /<PackageReference\s+[^>]*Include\s*=\s*"([^"]+)"[^>]*Version\s*=\s*"([^"]+)"/gi;
const CSPROJ_RE_REVERSED =
  /<PackageReference\s+[^>]*Version\s*=\s*"([^"]+)"[^>]*Include\s*=\s*"([^"]+)"/gi;
const PACKAGES_CONFIG_RE =
  /<package\s+[^>]*id\s*=\s*"([^"]+)"[^>]*version\s*=\s*"([^"]+)"/gi;

export const nugetParser: DependencyParser = {
  ecosystem: "NuGet",
  matches(filename) {
    const f = filename.toLowerCase();
    return (
      f.endsWith(".csproj") ||
      f === "packages.config" ||
      f.endsWith("/packages.config") ||
      f === "packages.lock.json" ||
      f.endsWith("/packages.lock.json")
    );
  },
  parse(content) {
    const out = new Map<string, Dependency>();

    // packages.lock.json (JSON format)
    const trimmed = content.trim();
    if (trimmed.startsWith("{")) {
      try {
        const json = JSON.parse(trimmed);
        const deps = json?.dependencies;
        if (deps && typeof deps === "object") {
          for (const targetFramework of Object.values<any>(deps)) {
            if (!targetFramework || typeof targetFramework !== "object") continue;
            for (const [name, info] of Object.entries<any>(targetFramework)) {
              const version = info?.resolved ?? info?.requested;
              if (!version) continue;
              const key = `${name}@${version}`;
              if (!out.has(key)) {
                out.set(key, {
                  name,
                  version,
                  ecosystem: "NuGet",
                  scope: info?.type === "Direct" ? "direct" : "transitive",
                });
              }
            }
          }
        }
      } catch {
        /* fall through to XML parsing */
      }
    }

    // .csproj or packages.config (XML)
    const matchers: Array<{ re: RegExp; nameIdx: number; versionIdx: number }> = [
      { re: CSPROJ_RE, nameIdx: 1, versionIdx: 2 },
      { re: CSPROJ_RE_REVERSED, nameIdx: 2, versionIdx: 1 },
      { re: PACKAGES_CONFIG_RE, nameIdx: 1, versionIdx: 2 },
    ];

    for (const { re, nameIdx, versionIdx } of matchers) {
      let m: RegExpExecArray | null;
      const cloned = new RegExp(re.source, re.flags);
      while ((m = cloned.exec(content)) !== null) {
        const name = m[nameIdx];
        const version = m[versionIdx];
        if (!name || !version) continue;
        const key = `${name}@${version}`;
        if (out.has(key)) continue;
        out.set(key, {
          name,
          version,
          ecosystem: "NuGet",
          scope: "direct",
        });
      }
    }

    return Array.from(out.values());
  },
};
