import type { Dependency } from "../types";
import type { DependencyParser } from "./types";

// Scala SBT projects declare deps in build.sbt:
//
//   libraryDependencies += "org.scala-lang" %% "scala-library" % "2.13.10"
//   libraryDependencies ++= Seq(
//     "com.typesafe.akka" %% "akka-actor" % "2.6.18",
//     "ch.qos.logback" % "logback-classic" % "1.2.7"
//   )
//
// Notation:
//   org %% artifact % version  → version-specific artifact (Scala-versioned)
//   org % artifact % version   → plain artifact
//
// SBT resolves to Maven Central, so OSV ecosystem is "Maven".

const DEP_LINE_RE =
  /"([^"]+)"\s*%{1,3}\s*"([^"]+)"\s*%\s*"([^"]+)"/g;

export const sbtParser: DependencyParser = {
  ecosystem: "Maven",
  matches(filename) {
    const f = filename.toLowerCase();
    return (
      f === "build.sbt" ||
      f.endsWith("/build.sbt") ||
      f.endsWith(".sbt")
    );
  },
  parse(content) {
    const out = new Map<string, Dependency>();
    const re = new RegExp(DEP_LINE_RE.source, DEP_LINE_RE.flags);
    let m: RegExpExecArray | null;
    while ((m = re.exec(content)) !== null) {
      const [, group, artifact, version] = m;
      // Skip version variables we can't resolve.
      if (version.includes("$") || version.includes("{")) continue;
      const name = `${group}:${artifact}`;
      const key = `${name}@${version}`;
      if (out.has(key)) continue;
      out.set(key, {
        name,
        version,
        ecosystem: "Maven",
        scope: "direct",
      });
    }
    return Array.from(out.values());
  },
};
