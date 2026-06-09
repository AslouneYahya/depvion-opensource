// Marketing copy lives here so the page components stay structural.
// Content is grounded in research/findings-summary.md.

import {
  Activity,
  Boxes,
  FileSearch2,
  GitBranch,
  Lock,
  Package,
  ShieldCheck,
  Terminal,
  Workflow,
  Zap,
} from "lucide-react";

export const NAV = [
  { label: "Product", href: "/#features" },
  { label: "Demo", href: "/#demo" },
  { label: "Dashboard", href: "/dashboard" },
];

export const ECOSYSTEMS = [
  { name: "npm", file: "package.json", color: "#cb3837" },
  { name: "Maven", file: "pom.xml", color: "#c71a36" },
  { name: "PyPI", file: "requirements.txt", color: "#3776ab" },
  { name: "Composer", file: "composer.lock", color: "#885ccd" },
  { name: "Cargo", file: "Cargo.lock", color: "#dea584" },
  { name: "Go", file: "go.sum", color: "#00add8", soon: true },
  { name: "RubyGems", file: "Gemfile.lock", color: "#cc342d", soon: true },
  { name: "NuGet", file: ".csproj", color: "#004880", soon: true },
];

export const SOCIAL_PROOF = [
  "Indie Hackers",
  "Stackblitz",
  "Trigger.dev",
  "PostHog",
  "Linear",
  "Vercel",
  "Supabase",
  "Resend",
];

export const FEATURES = [
  {
    icon: FileSearch2,
    title: "No repo connection required",
    body: "Drag a pom.xml, package.json, or requirements.txt onto the page. No OAuth, no GitHub permissions, no legal review.",
    badge: "Wedge",
  },
  {
    icon: ShieldCheck,
    title: "Real-time CVE data",
    body: "Powered by Google's OSV.dev — the same database GitHub Security uses. No stale local DB, no sync issues.",
  },
  {
    icon: Boxes,
    title: "Multi-ecosystem from day one",
    body: "One tool for Java, JavaScript, Python, PHP, Rust — and more on the way. Stop juggling five scanners.",
  },
  {
    icon: Terminal,
    title: "API scanning without repo access",
    body: "Scan from the dashboard or POST a manifest to /api/scan. Use API keys for CI without granting repository OAuth.",
    badge: "API",
  },
  {
    icon: Workflow,
    title: "Fix guidance with exact versions",
    body: "Find the vulnerable package, affected range, fixed versions, and advisory links without pretending to rewrite your repo.",
  },
  {
    icon: Lock,
    title: "Deployment-ready web app",
    body: "The production stack runs on Next.js, Postgres, Redis, and nginx with Docker Compose for straightforward private deployments.",
  },
  {
    icon: Activity,
    title: "Trend tracking that proves ROI",
    body: '"You had 23 vulns last month, now you have 4." A single health score per project.',
  },
  {
    icon: Package,
    title: "CycloneDX SBOM export",
    body: "Export saved project dependencies and vulnerabilities as CycloneDX 1.5 for inventory and review workflows.",
    badge: "SBOM",
  },
  {
    icon: Zap,
    title: "Supply-chain risk signals",
    body: "Cooldown periods, maintainer risk, and install-script detection are roadmap items; current scans focus on OSV-backed vulnerabilities.",
    badge: "Planned",
  },
];

export const COMPARISON = [
  { feat: "No repo connection required", us: true, snyk: false, dependabot: false, socket: false, aikido: "optional" },
  { feat: "Real free tier (no card, no demo)", us: true, snyk: "limited", dependabot: true, socket: "1k/mo", aikido: true },
  { feat: "Flat pricing (not per-dev)", us: true, snyk: false, dependabot: true, socket: false, aikido: true },
  { feat: "Private deployment", us: "Docker", snyk: false, dependabot: false, socket: false, aikido: "limited" },
  { feat: "API key scanning", us: true, snyk: true, dependabot: "n/a", socket: true, aikido: true },
  { feat: "EU CRA compliance reports", us: "soon", snyk: false, dependabot: false, socket: false, aikido: false },
  { feat: "Multi-ecosystem", us: "5 → 10", snyk: "13", dependabot: "25", socket: "JS-heavy", aikido: "12" },
];

export const PRICING = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    headline: "Everything an indie dev needs.",
    cta: "Start scanning",
    highlight: false,
    features: [
      "5 saved projects",
      "Unlimited scans",
      "All ecosystems",
      "API scan endpoint",
      "SBOM export",
      "7 days of trend history",
      "Community support",
    ],
  },
  {
    name: "Pro",
    price: "$19",
    period: "/month flat",
    headline: "For freelancers and small teams.",
    cta: "Upgrade",
    highlight: true,
    features: [
      "Unlimited projects",
      "Unlimited trend history",
      "Fix guidance",
      "Slack & email alerts",
      "Webhook notifications",
      "API key access",
      "Email support",
    ],
  },
  {
    name: "Team",
    price: "$49",
    period: "/month flat",
    headline: "For engineering orgs that need shared visibility.",
    cta: "Start trial",
    highlight: false,
    features: [
      "Everything in Pro",
      "10 user seats included",
      "Role-based access",
      "Audit log",
      "Priority support",
      "Onboarding call",
    ],
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "annual",
    headline: "For regulated and EU-CRA-bound orgs.",
    cta: "Talk to us",
    highlight: false,
    features: [
      "SSO / SAML roadmap",
      "Private deployment support",
      "EU CRA reporting roadmap",
      "SOC 2 + ISO 27001 evidence roadmap",
      "Customer-managed keys roadmap",
      "Dedicated CSM",
      "99.9% SLA",
    ],
  },
];

export const FAQS = [
  {
    q: "Do I need to give you access to my GitHub repo?",
    a: "No. Depvion's wedge is exactly that you don't have to. Drag a dependency file onto the page and we'll scan it. If you want continuous monitoring, you can save the scan to your account — still no repo OAuth required.",
  },
  {
    q: "What's the catch on the free tier?",
    a: "There isn't one. 5 projects, unlimited scans, all ecosystems, no credit card. Inspired by Aikido's 'transparent' approach. We make money from teams, not individuals.",
  },
  {
    q: "How do you compare to Snyk and Socket?",
    a: "Snyk and Socket charge $25-$105 per developer per month. We charge a flat $19. They require GitHub OAuth before any value. We don't. They're great tools, just structurally expensive at scale.",
  },
  {
    q: "Where does the CVE data come from?",
    a: "Google's OSV.dev — the same database that powers GitHub's Dependabot and Google's open-source security tooling. Aggregated from NVD, GHSA, RustSec, PyPI, and 20+ other sources.",
  },
  {
    q: "Can I self-host Depvion?",
    a: "The current production stack is Docker Compose based. Helm charts, air-gapped OSV mirrors, and customer-managed keys are enterprise roadmap items, not public releases yet.",
  },
  {
    q: "What's coming next?",
    a: "Reachability analysis (does the vulnerable code actually run in your project?), supply-chain risk signals (cooldown flags, single-maintainer warnings), and an MCP server so AI coding agents can validate packages before installing them.",
  },
];

export const SAMPLE_FILES = [
  {
    label: "package.json",
    desc: "Node.js project with a known-vulnerable lodash + axios.",
    href: "/samples/package.json",
  },
  {
    label: "pom.xml",
    desc: "Java Maven project with the Log4Shell version.",
    href: "/samples/pom.xml",
  },
  {
    label: "requirements.txt",
    desc: "Python project with a vulnerable Flask + Jinja2.",
    href: "/samples/requirements.txt",
  },
];
