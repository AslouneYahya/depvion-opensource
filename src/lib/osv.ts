import type { Dependency, Severity, Vulnerability } from "./types";

const OSV_QUERY_URL = "https://api.osv.dev/v1/querybatch";
const OSV_REQUEST_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_DETAIL_FETCHES = 200;
const DEFAULT_DETAIL_CONCURRENCY = 8;

// Ecosystems that OSV.dev actually supports for batch queries.
// If a parser returns an ecosystem not in this set, we skip the OSV
// query for those deps (they still appear in the scan result with 0 vulns).
const OSV_SUPPORTED_ECOSYSTEMS = new Set([
  "npm",
  "Maven",
  "PyPI",
  "Packagist",
  "crates.io",
  "Go",
  "RubyGems",
  "NuGet",
  "Pub",
  "Hex",
  "SwiftURL",
  "GitHub Actions",
  "Hackage",
  "CRAN",
]);

interface OsvQuery {
  package: { name: string; ecosystem: string };
  version: string;
}

interface OsvVuln {
  id: string;
  aliases?: string[];
  summary?: string;
  details?: string;
  modified?: string;
  published?: string;
  severity?: { type: string; score: string }[];
  database_specific?: { severity?: string };
  affected?: Array<{
    package?: { name?: string; ecosystem?: string };
    ranges?: Array<{
      type?: string;
      events?: Array<{ introduced?: string; fixed?: string }>;
    }>;
  }>;
  references?: { type: string; url: string }[];
}

interface OsvBatchResponse {
  results: Array<{ vulns?: { id: string; modified: string }[] }>;
}

function envPositiveInt(name: string, fallback: number): number {
  const value = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function timeoutSignal(): AbortSignal {
  return AbortSignal.timeout(OSV_REQUEST_TIMEOUT_MS);
}

function parseCvssScore(vector: string): number | undefined {
  // CVSS vectors look like "CVSS:3.1/AV:N/AC:L/.../I:H" — but the second field
  // in OSV is sometimes already the numeric score string. Try numeric first.
  const num = Number.parseFloat(vector);
  if (!Number.isNaN(num) && num >= 0 && num <= 10) return num;
  return undefined;
}

function severityFromScore(score: number | undefined, fallback?: string): Severity {
  if (score !== undefined) {
    if (score >= 9.0) return "critical";
    if (score >= 7.0) return "high";
    if (score >= 4.0) return "medium";
    if (score > 0) return "low";
  }
  switch (fallback?.toLowerCase()) {
    case "critical":
      return "critical";
    case "high":
      return "high";
    case "moderate":
    case "medium":
      return "medium";
    case "low":
      return "low";
    default:
      return "unknown";
  }
}

function fixedVersionFor(vuln: OsvVuln, dep: Dependency): string | undefined {
  for (const aff of vuln.affected ?? []) {
    if (
      aff.package?.name?.toLowerCase() === dep.name.toLowerCase() ||
      aff.package?.name === dep.name
    ) {
      for (const range of aff.ranges ?? []) {
        for (const ev of range.events ?? []) {
          if (ev.fixed) return ev.fixed;
        }
      }
    }
  }
  return undefined;
}

function normalize(vuln: OsvVuln, dep: Dependency): Vulnerability {
  const cvss = vuln.severity?.find((s) => s.type?.startsWith("CVSS"));
  const score = cvss ? parseCvssScore(cvss.score) : undefined;
  const severity = severityFromScore(score, vuln.database_specific?.severity);

  return {
    id: vuln.id,
    aliases: vuln.aliases,
    summary: vuln.summary ?? "Vulnerability disclosed",
    details: vuln.details,
    severity,
    cvssScore: score,
    publishedAt: vuln.published,
    modifiedAt: vuln.modified,
    fixedVersion: fixedVersionFor(vuln, dep),
    references: vuln.references,
  };
}

async function fetchVulnDetails(id: string): Promise<OsvVuln | null> {
  try {
    const res = await fetch(`https://api.osv.dev/v1/vulns/${encodeURIComponent(id)}`, {
      // OSV vuln docs are very stable — cache aggressively.
      next: { revalidate: 3600 },
      signal: timeoutSignal(),
    });
    if (!res.ok) return null;
    return (await res.json()) as OsvVuln;
  } catch {
    return null;
  }
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function run() {
    while (nextIndex < items.length) {
      const current = nextIndex++;
      results[current] = await worker(items[current]);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, () => run())
  );
  return results;
}

/**
 * Query OSV.dev for vulnerabilities matching the given dependencies.
 * Returns a parallel array of vulnerability lists.
 */
export async function queryOsv(
  deps: Dependency[]
): Promise<Vulnerability[][]> {
  if (deps.length === 0) return [];

  // OSV recommends batching, max 1000 queries per request.
  const queries: OsvQuery[] = deps
    .filter(
      (d) =>
        d.version &&
        d.version !== "unknown" &&
        OSV_SUPPORTED_ECOSYSTEMS.has(d.ecosystem)
    )
    .map((d) => ({
      package: { name: d.name, ecosystem: d.ecosystem },
      version: d.version,
    }));

  // Map back to original dep indices: we may have skipped some.
  const queryToDepIndex: number[] = [];
  let qi = 0;
  for (let i = 0; i < deps.length; i++) {
    if (
      deps[i].version &&
      deps[i].version !== "unknown" &&
      OSV_SUPPORTED_ECOSYSTEMS.has(deps[i].ecosystem)
    ) {
      queryToDepIndex[qi++] = i;
    }
  }

  if (queries.length === 0) return deps.map(() => []);

  const batchRes = await fetch(OSV_QUERY_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ queries }),
    // Don't aggressively cache — vulnerability data changes constantly.
    next: { revalidate: 300 },
    signal: timeoutSignal(),
  });

  if (!batchRes.ok) {
    throw new Error(`OSV batch query failed: ${batchRes.status}`);
  }
  const json = (await batchRes.json()) as OsvBatchResponse;
  const results: Vulnerability[][] = deps.map(() => []);

  // Collect unique vuln IDs and dedupe lookup.
  const idsToFetch = new Set<string>();
  json.results.forEach((r) => r.vulns?.forEach((v) => idsToFetch.add(v.id)));
  const detailIds = Array.from(idsToFetch).slice(
    0,
    envPositiveInt("DEPVION_MAX_VULN_DETAILS", DEFAULT_MAX_DETAIL_FETCHES)
  );
  const detailConcurrency = envPositiveInt(
    "DEPVION_OSV_DETAIL_CONCURRENCY",
    DEFAULT_DETAIL_CONCURRENCY
  );

  // Fetch full vuln docs with bounded concurrency to avoid rate-limit pain.
  const detailsList = await mapWithConcurrency(
    detailIds,
    detailConcurrency,
    async (id) => [id, await fetchVulnDetails(id)] as const
  );
  const detailsById = new Map<string, OsvVuln>();
  for (const [id, doc] of detailsList) {
    if (doc) detailsById.set(id, doc);
  }

  json.results.forEach((r, i) => {
    const depIndex = queryToDepIndex[i];
    if (depIndex === undefined) return;
    const dep = deps[depIndex];
    const list: Vulnerability[] = [];
    for (const v of r.vulns ?? []) {
      const doc = detailsById.get(v.id);
      if (doc) {
        list.push(normalize(doc, dep));
      } else {
        list.push({
          id: v.id,
          summary: "Vulnerability disclosed",
          severity: "unknown",
          modifiedAt: v.modified,
        });
      }
    }
    results[depIndex] = list;
  });

  return results;
}
