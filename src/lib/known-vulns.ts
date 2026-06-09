import type { Vulnerability } from "./types";

// Known vulnerabilities for ecosystems that OSV.dev doesn't cover well.
// This is a curated, manually-maintained list of high-profile supply-chain
// compromises. It supplements OSV — if OSV returns data, we use that;
// this only kicks in for ecosystems where OSV returns nothing.
//
// Sources: GitHub Security Advisories, Socket.dev research, Snyk DB.

interface KnownVuln {
  ecosystem: string;
  /** Package name pattern — exact match or regex. */
  name: string;
  /** Affected version ranges: [introduced, fixed). If fixed is null, all versions after introduced are affected. */
  ranges: Array<{ introduced: string; fixed: string | null }>;
  vuln: Vulnerability;
}

export const KNOWN_VULNS: KnownVuln[] = [
  // ─── GitHub Actions ────────────────────────────────────────────────
  {
    ecosystem: "GitHub Actions",
    name: "tj-actions/changed-files",
    ranges: [{ introduced: "0", fixed: "46.0.1" }],
    vuln: {
      id: "GHSA-mcph-m25j-8j63",
      aliases: ["CVE-2025-30066"],
      summary:
        "tj-actions/changed-files supply-chain compromise — malicious code injected via GitHub Actions cache poisoning, exfiltrating CI secrets to attacker-controlled repos.",
      severity: "critical",
      cvssScore: 9.8,
      publishedAt: "2025-03-15T00:00:00Z",
      fixedVersion: "46.0.1",
      references: [
        { type: "ADVISORY", url: "https://github.com/advisories/GHSA-mcph-m25j-8j63" },
      ],
    },
  },
  {
    ecosystem: "GitHub Actions",
    name: "tj-actions/eslint-changed-files",
    ranges: [{ introduced: "0", fixed: "25.0.1" }],
    vuln: {
      id: "GHSA-mcph-m25j-8j63",
      aliases: ["CVE-2025-30066"],
      summary:
        "tj-actions supply-chain compromise — same campaign as changed-files.",
      severity: "critical",
      cvssScore: 9.8,
      publishedAt: "2025-03-15T00:00:00Z",
      fixedVersion: "25.0.1",
    },
  },
  {
    ecosystem: "GitHub Actions",
    name: "codecov/codecov-action",
    ranges: [{ introduced: "1.0.0", fixed: "1.0.15" }],
    vuln: {
      id: "GHSA-5v5f-3xfp-whc3",
      summary:
        "Codecov Bash Uploader compromise — modified script exfiltrated environment variables including CI tokens and secrets.",
      severity: "critical",
      cvssScore: 9.1,
      publishedAt: "2021-04-15T00:00:00Z",
      fixedVersion: "1.0.15",
      references: [
        { type: "ADVISORY", url: "https://github.com/advisories/GHSA-5v5f-3xfp-whc3" },
      ],
    },
  },
  {
    ecosystem: "GitHub Actions",
    name: "actions/cache",
    ranges: [{ introduced: "0", fixed: "3.2.4" }],
    vuln: {
      id: "GHSA-8v47-8c37-g5qr",
      summary:
        "actions/cache path traversal — allows cache poisoning via crafted cache keys, enabling code execution in subsequent workflow runs.",
      severity: "high",
      cvssScore: 7.5,
      publishedAt: "2023-12-01T00:00:00Z",
      fixedVersion: "3.2.4",
    },
  },
  // ─── CocoaPods ─────────────────────────────────────────────────────
  {
    ecosystem: "CocoaPods",
    name: "Alamofire",
    ranges: [{ introduced: "0", fixed: "5.6.2" }],
    vuln: {
      id: "CVE-2022-24627",
      summary:
        "Alamofire ServerTrustManager hostname validation bypass — allows MITM attacks when custom ServerTrustPolicy is used.",
      severity: "high",
      cvssScore: 7.4,
      publishedAt: "2022-02-09T00:00:00Z",
      fixedVersion: "5.6.2",
    },
  },
  // ─── SwiftURL (Package.resolved) ───────────────────────────────────
  {
    ecosystem: "SwiftURL",
    name: "github.com/alamofire/alamofire",
    ranges: [{ introduced: "0", fixed: "5.6.2" }],
    vuln: {
      id: "CVE-2022-24627",
      summary:
        "Alamofire ServerTrustManager hostname validation bypass — allows MITM attacks when custom ServerTrustPolicy is used.",
      severity: "high",
      cvssScore: 7.4,
      publishedAt: "2022-02-09T00:00:00Z",
      fixedVersion: "5.6.2",
    },
  },
  // ─── ConanCenter (C/C++) ───────────────────────────────────────────
  {
    ecosystem: "ConanCenter",
    name: "openssl",
    ranges: [{ introduced: "1.0.0", fixed: "1.1.1l" }],
    vuln: {
      id: "CVE-2021-3711",
      summary:
        "OpenSSL SM2 decryption buffer overflow — allows remote code execution via crafted SM2 content.",
      severity: "critical",
      cvssScore: 9.8,
      publishedAt: "2021-08-24T00:00:00Z",
      fixedVersion: "1.1.1l",
      references: [
        { type: "WEB", url: "https://www.openssl.org/news/secadv/20210824.txt" },
      ],
    },
  },
  {
    ecosystem: "ConanCenter",
    name: "openssl",
    ranges: [{ introduced: "3.0.0", fixed: "3.0.7" }],
    vuln: {
      id: "CVE-2022-3602",
      summary:
        "OpenSSL X.509 certificate verification buffer overrun — crafted email address in certificate can cause crash or RCE.",
      severity: "high",
      cvssScore: 7.5,
      publishedAt: "2022-11-01T00:00:00Z",
      fixedVersion: "3.0.7",
      references: [
        { type: "WEB", url: "https://www.openssl.org/news/secadv/20221101.txt" },
      ],
    },
  },
  {
    ecosystem: "ConanCenter",
    name: "zlib",
    ranges: [{ introduced: "0", fixed: "1.2.12" }],
    vuln: {
      id: "CVE-2018-25032",
      summary:
        "zlib memory corruption — certain inputs to deflate can cause out-of-bounds write.",
      severity: "high",
      cvssScore: 7.5,
      publishedAt: "2022-03-25T00:00:00Z",
      fixedVersion: "1.2.12",
      references: [
        { type: "WEB", url: "https://nvd.nist.gov/vuln/detail/CVE-2018-25032" },
      ],
    },
  },
  {
    ecosystem: "ConanCenter",
    name: "libcurl",
    ranges: [{ introduced: "7.0.0", fixed: "7.79.0" }],
    vuln: {
      id: "CVE-2021-22945",
      summary:
        "libcurl MQTT double-free — when using MQTT, a malicious server can trigger use-after-free.",
      severity: "critical",
      cvssScore: 9.1,
      publishedAt: "2021-09-15T00:00:00Z",
      fixedVersion: "7.79.0",
    },
  },
  {
    ecosystem: "ConanCenter",
    name: "boost",
    ranges: [{ introduced: "1.0.0", fixed: "1.80.0" }],
    vuln: {
      id: "CVE-2012-2677",
      summary:
        "Boost.Pool integer overflow — allows denial of service via crafted pool allocation size.",
      severity: "medium",
      cvssScore: 5.0,
      publishedAt: "2012-07-17T00:00:00Z",
      fixedVersion: "1.80.0",
    },
  },
];

// Simple semver-ish comparison for matching version ranges.
function versionCompare(a: string, b: string): number {
  const pa = a.split(/[.\-+]/).map((s) => parseInt(s, 10) || 0);
  const pb = b.split(/[.\-+]/).map((s) => parseInt(s, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function matchKnownVulns(
  ecosystem: string,
  name: string,
  version: string
): Vulnerability[] {
  const results: Vulnerability[] = [];
  for (const kv of KNOWN_VULNS) {
    if (kv.ecosystem !== ecosystem) continue;
    if (kv.name.toLowerCase() !== name.toLowerCase()) continue;
    for (const range of kv.ranges) {
      const afterIntro = versionCompare(version, range.introduced) >= 0;
      const beforeFix = range.fixed
        ? versionCompare(version, range.fixed) < 0
        : true;
      if (afterIntro && beforeFix) {
        results.push(kv.vuln);
        break;
      }
    }
  }
  return results;
}
