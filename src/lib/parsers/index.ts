import type { Dependency, Ecosystem } from "../types";
import { bunParser } from "./bun";
import { cargoParser } from "./cargo";
import { cocoapodsParser } from "./cocoapods";
import { composerParser } from "./composer";
import { conanParser } from "./conan";
import { condaParser } from "./conda";
import { cranParser } from "./cran";
import { githubActionsParser } from "./github-actions";
import { goParser } from "./go";
import { gradleParser } from "./gradle";
import { haskellParser } from "./haskell";
import { hexParser } from "./hex";
import { mavenParser } from "./maven";
import { npmParser } from "./npm";
import { nugetParser } from "./nuget";
import { pnpmParser } from "./pnpm";
import { pubParser } from "./pub";
import { pypiParser } from "./pypi";
import {
  pipfileLockParser,
  poetryLockParser,
  pyprojectParser,
} from "./python-extra";
import { rubygemsParser } from "./rubygems";
import { sbtParser } from "./sbt";
import { swiftParser } from "./swift";
import { yarnParser } from "./yarn";
import type { DependencyParser } from "./types";

// Order matters when filenames overlap (e.g. "package.json" should match
// the npm parser before any generic JSON-aware fallback). Keep more
// specific matchers first.
export const PARSERS: DependencyParser[] = [
  // npm-family
  npmParser,
  yarnParser,
  pnpmParser,
  bunParser,
  // JVM
  mavenParser,
  gradleParser,
  sbtParser,
  // Python
  pypiParser,
  pipfileLockParser,
  poetryLockParser,
  pyprojectParser,
  condaParser,
  // PHP
  composerParser,
  // Rust
  cargoParser,
  // Go
  goParser,
  // Ruby
  rubygemsParser,
  // .NET
  nugetParser,
  // Apple
  swiftParser,
  cocoapodsParser,
  // Dart / Flutter
  pubParser,
  // Elixir
  hexParser,
  // C / C++
  conanParser,
  // R
  cranParser,
  // Haskell
  haskellParser,
  // CI
  githubActionsParser,
];

export interface ParseOutcome {
  ecosystem: Ecosystem | "Unknown";
  dependencies: Dependency[];
}

export function parseFile(filename: string, content: string): ParseOutcome {
  for (const parser of PARSERS) {
    if (parser.matches(filename)) {
      try {
        const deps = parser.parse(content);
        return { ecosystem: parser.ecosystem, dependencies: deps };
      } catch (err) {
        throw new ParseError(
          `Failed to parse ${filename} as ${parser.ecosystem}: ${
            (err as Error).message
          }`
        );
      }
    }
  }
  throw new ParseError(
    `No parser available for "${filename}". Supported: ${SUPPORTED_FILENAMES.join(", ")}.`
  );
}

export class ParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ParseError";
  }
}

export const SUPPORTED_FILENAMES = [
  // Node.js / JavaScript / TypeScript
  "package.json",
  "package-lock.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  "bun.lock",
  // JVM (Java / Kotlin / Scala)
  "pom.xml",
  "build.gradle",
  "build.gradle.kts",
  "gradle.lockfile",
  "build.sbt",
  // Python
  "requirements.txt",
  "Pipfile.lock",
  "poetry.lock",
  "pyproject.toml",
  "environment.yml",
  "conda-lock.yml",
  // PHP
  "composer.json",
  "composer.lock",
  // Rust
  "Cargo.lock",
  // Go
  "go.mod",
  "go.sum",
  // Ruby
  "Gemfile.lock",
  // .NET
  "*.csproj",
  "packages.config",
  "packages.lock.json",
  // Apple
  "Package.resolved",
  "Podfile.lock",
  // Dart / Flutter
  "pubspec.lock",
  // Elixir
  "mix.lock",
  // C / C++
  "conanfile.txt",
  "conanfile.py",
  "conan.lock",
  // R
  "DESCRIPTION",
  "renv.lock",
  // Haskell
  "cabal.project.freeze",
  "stack.yaml.lock",
  // CI
  ".github/workflows/*.yml",
];
