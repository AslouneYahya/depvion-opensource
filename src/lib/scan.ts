import { parseFile } from "./parsers";
import { queryOsv } from "./osv";
import { matchKnownVulns } from "./known-vulns";
import type {
  Dependency,
  DependencyFinding,
  Ecosystem,
  ScanResult,
  Severity,
} from "./types";

const DEFAULT_MAX_DEPENDENCIES = 500;

function maxDependencies(): number {
  const raw = Number.parseInt(process.env.DEPVION_MAX_SCAN_DEPS ?? "", 10);
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_MAX_DEPENDENCIES;
}

export class ScanLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ScanLimitError";
  }
}

/**
 * Health score: opinionated 0-100 scoring.
 * Uses diminishing penalties so the score degrades gracefully rather than
 * immediately hitting 0 for projects with many findings.
 * First few vulns of each severity hit hard, subsequent ones less so.
 */
function computeScore(counts: Record<Severity, number>): number {
  // Diminishing penalty: first vuln costs full weight, each additional costs less
  const diminishing = (count: number, weight: number) =>
    count === 0 ? 0 : weight * (1 + Math.log2(count));

  const penalty =
    diminishing(counts.critical, 12) +
    diminishing(counts.high, 6) +
    diminishing(counts.medium, 2.5) +
    diminishing(counts.low, 0.5);

  return Math.max(0, Math.min(100, Math.round(100 - penalty)));
}

const SEVERITY_RANK: Record<Severity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  unknown: 4,
};

async function scanDependencyList(
  filename: string,
  ecosystem: Ecosystem | "Unknown",
  dependencies: Dependency[],
  startedAt: number
): Promise<ScanResult> {
  const depLimit = maxDependencies();
  if (dependencies.length > depLimit) {
    throw new ScanLimitError(
      `Scan has ${dependencies.length} dependencies. Max supported is ${depLimit}.`
    );
  }
  const vulnLists = await queryOsv(dependencies);

  const findings: DependencyFinding[] = [];
  const counts: Record<Severity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    unknown: 0,
  };

  dependencies.forEach((dep, i) => {
    let vulns = vulnLists[i] ?? [];
    // Supplement with curated known-vulns for ecosystems OSV doesn't cover.
    if (vulns.length === 0) {
      const known = matchKnownVulns(dep.ecosystem, dep.name, dep.version);
      if (known.length > 0) vulns = known;
    }
    if (vulns.length > 0) {
      // Sort vulns by severity desc within a finding.
      vulns.sort(
        (a, b) =>
          SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
          (b.cvssScore ?? 0) - (a.cvssScore ?? 0)
      );
      for (const v of vulns) counts[v.severity] = (counts[v.severity] ?? 0) + 1;
      findings.push({ dependency: dep, vulnerabilities: vulns });
    }
  });

  // Findings: sort by worst severity, then most vulns, then name.
  findings.sort((a, b) => {
    const aWorst = SEVERITY_RANK[a.vulnerabilities[0]?.severity ?? "unknown"];
    const bWorst = SEVERITY_RANK[b.vulnerabilities[0]?.severity ?? "unknown"];
    if (aWorst !== bWorst) return aWorst - bWorst;
    if (a.vulnerabilities.length !== b.vulnerabilities.length) {
      return b.vulnerabilities.length - a.vulnerabilities.length;
    }
    return a.dependency.name.localeCompare(b.dependency.name);
  });

  const score = computeScore(counts);

  return {
    filename,
    ecosystem,
    dependencyCount: dependencies.length,
    dependencies,
    findings,
    score,
    counts,
    scannedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
  };
}

export async function scanFile(
  filename: string,
  content: string
): Promise<ScanResult> {
  const start = Date.now();
  const parsed = parseFile(filename, content);
  return scanDependencyList(filename, parsed.ecosystem, parsed.dependencies, start);
}

export async function scanDependencies(
  filename: string,
  ecosystem: Ecosystem | "Unknown",
  dependencies: Dependency[]
): Promise<ScanResult> {
  return scanDependencyList(filename, ecosystem, dependencies, Date.now());
}
