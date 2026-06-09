import type { Dependency } from "../types";
import type { DependencyParser } from "./types";

// Gradle declares deps in a few shapes:
//   1. Groovy DSL (build.gradle):
//        implementation 'group:artifact:version'
//        implementation "group:artifact:$version"   (variable — skip)
//        implementation group: 'g', name: 'a', version: 'v'
//
//   2. Kotlin DSL (build.gradle.kts):
//        implementation("group:artifact:version")
//        api("group:artifact:version")
//
//   3. Gradle's verification metadata or dependency-locking files
//      (gradle.lockfile) — best-effort.
//
// We don't resolve transitive deps here; that requires running Gradle
// itself. This parser handles directly-declared dependencies.

const STRING_DEP_RE =
  /(?:implementation|api|compileOnly|runtimeOnly|testImplementation|testCompileOnly|testRuntimeOnly|annotationProcessor|kapt|compile)\s*\(?\s*["']([^"']+)["']/g;

const MAP_DEP_RE =
  /(?:implementation|api|compileOnly|runtimeOnly|testImplementation|testCompileOnly|testRuntimeOnly)\s*\(?\s*group\s*[:=]\s*["']([^"']+)["']\s*,\s*name\s*[:=]\s*["']([^"']+)["']\s*,\s*version\s*[:=]\s*["']([^"']+)["']/g;

const LOCKFILE_LINE_RE = /^([\w.\-]+):([\w.\-]+):([\w.\-+]+)/gm;

export const gradleParser: DependencyParser = {
  ecosystem: "Maven",
  matches(filename) {
    const f = filename.toLowerCase();
    return (
      f === "build.gradle" ||
      f === "build.gradle.kts" ||
      f.endsWith("/build.gradle") ||
      f.endsWith("/build.gradle.kts") ||
      f === "gradle.lockfile" ||
      f.endsWith("/gradle.lockfile")
    );
  },
  parse(content) {
    const out = new Map<string, Dependency>();

    // String deps: 'group:artifact:version'
    {
      const re = new RegExp(STRING_DEP_RE.source, STRING_DEP_RE.flags);
      let m: RegExpExecArray | null;
      while ((m = re.exec(content)) !== null) {
        const spec = m[1];
        // Skip specs with variable substitution we can't resolve.
        if (spec.includes("$")) continue;
        const parts = spec.split(":");
        if (parts.length < 3) continue;
        const [group, artifact, version] = parts;
        if (!group || !artifact || !version) continue;
        const name = `${group}:${artifact}`;
        const key = `${name}@${version}`;
        if (out.has(key)) continue;
        out.set(key, { name, version, ecosystem: "Maven", scope: "direct" });
      }
    }

    // Map-style deps
    {
      const re = new RegExp(MAP_DEP_RE.source, MAP_DEP_RE.flags);
      let m: RegExpExecArray | null;
      while ((m = re.exec(content)) !== null) {
        const [, group, artifact, version] = m;
        const name = `${group}:${artifact}`;
        const key = `${name}@${version}`;
        if (out.has(key)) continue;
        out.set(key, { name, version, ecosystem: "Maven", scope: "direct" });
      }
    }

    // gradle.lockfile: lines like "group:artifact:version=configurations"
    if (/^[\w.\-]+:[\w.\-]+:[\w.\-+]+=/m.test(content)) {
      const re = new RegExp(LOCKFILE_LINE_RE.source, LOCKFILE_LINE_RE.flags);
      let m: RegExpExecArray | null;
      while ((m = re.exec(content)) !== null) {
        const [, group, artifact, version] = m;
        if (group.startsWith("#")) continue;
        const name = `${group}:${artifact}`;
        const key = `${name}@${version}`;
        if (out.has(key)) continue;
        out.set(key, {
          name,
          version,
          ecosystem: "Maven",
          scope: "transitive",
        });
      }
    }

    return Array.from(out.values());
  },
};
