export const SUPPORTED_FILENAMES_LABELS = [
  "package.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  "bun.lock",
  "pom.xml",
  "build.gradle",
  "requirements.txt",
  "Pipfile.lock",
  "poetry.lock",
  "pyproject.toml",
  "composer.lock",
  "Cargo.lock",
  "go.sum",
  "Gemfile.lock",
  ".csproj",
  "Package.resolved",
  "pubspec.lock",
  "mix.lock",
  "conanfile.txt",
];

export const SAMPLE_FILES = [
  {
    label: "package.json",
    desc: "Node.js project with vulnerable lodash, axios, and ws.",
    href: "/samples/package.json",
  },
  {
    label: "pom.xml",
    desc: "Java Maven project with the Log4Shell version.",
    href: "/samples/pom.xml",
  },
  {
    label: "requirements.txt",
    desc: "Python project with vulnerable Flask, Jinja2, requests.",
    href: "/samples/requirements.txt",
  },
  {
    label: "go.sum",
    desc: "Go module list with a known-vulnerable version.",
    href: "/samples/go.sum",
  },
  {
    label: "Gemfile.lock",
    desc: "Ruby app with a vulnerable rails version.",
    href: "/samples/Gemfile.lock",
  },
];
