"use client";

import type { SavedProject } from "./store";

// Minimal CycloneDX 1.5 export for the projects list. This is intentionally
// shaped like real SBOM output so users can pipe it into their compliance
// tooling. We stamp a Depvion tool identifier in metadata so audit trails
// know where the bundle came from.

interface CdxComponent {
  "bom-ref": string;
  type: "library" | "application";
  name: string;
  version: string;
  purl: string;
}

interface CdxBom {
  bomFormat: "CycloneDX";
  specVersion: "1.5";
  serialNumber: string;
  version: 1;
  metadata: {
    timestamp: string;
    tools: { vendor: string; name: string; version: string }[];
    component?: { type: "application"; name: string };
  };
  components: CdxComponent[];
}

function toPurl(ecosystem: string, name: string, version: string): string {
  // Map our ecosystem labels to PURL types.
  const eco = ecosystem.toLowerCase();
  const pkgType =
    eco === "npm"
      ? "npm"
      : eco === "maven"
        ? "maven"
        : eco === "pypi"
          ? "pypi"
          : eco === "packagist"
            ? "composer"
            : eco === "crates.io"
              ? "cargo"
              : "generic";
  // For Maven we expect "group:artifact" — translate to PURL group/name.
  if (pkgType === "maven" && name.includes(":")) {
    const [group, artifact] = name.split(":");
    return `pkg:maven/${encodeURIComponent(group)}/${encodeURIComponent(artifact)}@${encodeURIComponent(version)}`;
  }
  return `pkg:${pkgType}/${encodeURIComponent(name)}@${encodeURIComponent(version)}`;
}

function uuidv4(): string {
  // RFC 4122 v4-shaped string. Crypto-strong when available, otherwise
  // best-effort — still unique enough for an SBOM serial number.
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  const r = () => Math.random().toString(16).slice(2, 10).padEnd(8, "0");
  return `${r()}-${r().slice(0, 4)}-4${r().slice(0, 3)}-a${r().slice(0, 3)}-${r()}${r().slice(0, 4)}`;
}

export function buildSbomForProject(project: SavedProject): CdxBom {
  const dependencies = project.dependencies ?? [];
  const components: CdxComponent[] =
    dependencies.length > 0
      ? dependencies.map((dep) => ({
          "bom-ref": `${dep.ecosystem}/${dep.name}@${dep.version}`,
          type: "library",
          name: dep.name,
          version: dep.version,
          purl: toPurl(dep.ecosystem, dep.name, dep.version),
        }))
      : [
          {
            "bom-ref": `root/${project.id}`,
            type: "library",
            name: project.name,
            version: "0.0.0",
            purl: toPurl(project.ecosystem, project.name, "0.0.0"),
          },
        ];

  return {
    bomFormat: "CycloneDX",
    specVersion: "1.5",
    serialNumber: `urn:uuid:${uuidv4()}`,
    version: 1,
    metadata: {
      timestamp: new Date().toISOString(),
      tools: [{ vendor: "Depvion", name: "depvion-web", version: "0.1.0" }],
      component: { type: "application", name: project.name },
    },
    components,
  };
}

function downloadJson(filename: string, payload: unknown) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Export a single project's SBOM. */
export function exportProjectSbom(project: SavedProject) {
  const bom = buildSbomForProject(project);
  downloadJson(`${project.name}.cdx.json`, bom);
}

/** Export all projects bundled as a CycloneDX assembly. */
export function exportSbom(projects: SavedProject[]) {
  if (projects.length === 1) return exportProjectSbom(projects[0]);
  const components: CdxComponent[] = projects.flatMap((p): CdxComponent[] => {
    const deps = p.dependencies ?? [];
    if (deps.length === 0) {
      return [{
        "bom-ref": `project/${p.id}`,
        type: "application",
        name: p.name,
        version: "0.0.0",
        purl: toPurl(p.ecosystem, p.name, "0.0.0"),
      }];
    }
    return deps.map((dep) => ({
      "bom-ref": `project/${p.id}/${dep.ecosystem}/${dep.name}@${dep.version}`,
      type: "library",
      name: dep.name,
      version: dep.version,
      purl: toPurl(dep.ecosystem, dep.name, dep.version),
    }));
  });
  const bundle = {
    bomFormat: "CycloneDX",
    specVersion: "1.5",
    serialNumber: `urn:uuid:${uuidv4()}`,
    version: 1,
    metadata: {
      timestamp: new Date().toISOString(),
      tools: [{ vendor: "Depvion", name: "depvion-web", version: "0.1.0" }],
    },
    components,
  };
  downloadJson(`depvion-workspace-sbom.cdx.json`, bundle);
}
