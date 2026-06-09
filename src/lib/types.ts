// Core domain types for the scanner. Kept dependency-free so they can be
// reused on the server (parsers, OSV client) and the client (UI).

export type Ecosystem =
  | "npm"
  | "Maven"
  | "PyPI"
  | "Packagist"
  | "crates.io"
  | "Go"
  | "RubyGems"
  | "NuGet"
  | "Pub"
  | "Hex"
  | "SwiftURL"
  | "ConanCenter"
  | "GitHub Actions"
  | "Hackage"
  | "CRAN"
  | "CocoaPods";

export type Severity = "critical" | "high" | "medium" | "low" | "unknown";

export interface Dependency {
  /** Display name, e.g. "lodash" or "org.apache.logging.log4j:log4j-core". */
  name: string;
  /** Resolved or declared version. */
  version: string;
  /** OSV / package registry ecosystem identifier. */
  ecosystem: Ecosystem;
  /** Whether this came directly from the file or via a lockfile-resolved transitive. */
  scope?: "direct" | "transitive";
}

export interface Vulnerability {
  id: string; // e.g. "CVE-2021-44228" or "GHSA-..."
  aliases?: string[];
  summary: string;
  details?: string;
  severity: Severity;
  cvssScore?: number;
  publishedAt?: string;
  modifiedAt?: string;
  fixedVersion?: string;
  references?: { type: string; url: string }[];
}

export interface DependencyFinding {
  dependency: Dependency;
  vulnerabilities: Vulnerability[];
}

export interface ScanResult {
  filename: string;
  ecosystem: Ecosystem | "Unknown";
  dependencyCount: number;
  dependencies: Dependency[];
  findings: DependencyFinding[];
  /** Healthy 0-100 score, higher = safer. */
  score: number;
  counts: Record<Severity, number>;
  scannedAt: string;
  durationMs: number;
}
