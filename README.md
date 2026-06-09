# Depvion

**Dependency security scanner** — upload a manifest, get CVEs, fix versions, and a health score. No repo required.

🔗 **Live platform: [depvion.com](https://depvion.com)**

[![CI/CD](https://github.com/AslouneYahya/Depvion/actions/workflows/deploy.yml/badge.svg)](https://github.com/AslouneYahya/Depvion/actions)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

---

## Preview

### Landing Page
Upload any dependency manifest directly from the homepage — no account, no repository access required. Paste or drop your file and get results instantly.

![Home](screenshots/depvion-home.png)

### Scan Dashboard
After a scan, the dashboard breaks down every vulnerable dependency with its CVE ID, severity, and the exact fix version to upgrade to. A health score (0–100) gives you an at-a-glance picture of your project's security posture.

![Dashboard](screenshots/dashboard.png)

---

## Architecture

```
User ──→ depvion.com ──→ Nginx ──→ Next.js (Node.js)
                                       │
                          ┌────────────┼────────────┬────────────┐
                          ▼            ▼            ▼            ▼
                       Postgres      Redis      OSV.dev API   Prometheus
                      (scans,      (scheduler,   (CVE data)   (metrics)
                       users)       cache)                        │
                                                               Grafana
                                                            (dashboard)
```

### Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16, React 18, Tailwind CSS |
| Backend | Next.js API routes (Node.js runtime) |
| Database | PostgreSQL 16 |
| Cache | Redis 7 |
| Auth | JWT (HS256) + bcrypt + OAuth (Google, GitHub, GitLab) |
| Container | Docker, Docker Compose |
| CI/CD | GitHub Actions → GHCR → DigitalOcean Droplet |
| Monitoring | Prometheus + Grafana (auto-provisioned) |

---

## Quick Start

```bash
# 1. Clone and install
cd production
npm install

# 2. Copy env and fill in values
cp .env.example .env

# 3. Start dependencies
docker compose up -d postgres redis

# 4. Run migrations + start dev server
npm run dev
```

Open http://localhost:3000.

### Using Docker

```bash
docker compose up --build -d
```

---

## CI/CD Pipeline

![CI/CD Pipeline](screenshots/cicd-pipeline.png)

The pipeline runs on every push to `main`:

1. **Lint** — ESLint
2. **Type Check** — TypeScript compiler
3. **Build & Publish** — Docker image → `ghcr.io/aslouneyahya/depvion-web`
4. **Deploy** — SSH → droplet → `docker compose pull && up`
5. **Health Check** — `curl https://depvion.com/api/health` (retry x12)
6. **Smoke Tests** — Playwright E2E tests against the live production app
7. **Rollback** — auto-reverts if health check or smoke tests fail

Images are tagged with both `:latest` and `:${{ github.sha }}`.

---

## Tests

```bash
# Run end-to-end tests (starts the app automatically)
npm test

# Run with Playwright UI
npm run test:ui
```

Tests use the sample files in `public/samples/` as fixtures.

---

## API

### `POST /api/scan`

Scan a dependency file:

```json
{
  "filename": "package-lock.json",
  "content": "{...file contents as string...}"
}
```

Returns `dependencyCount`, `score` (0–100), `findings` with CVEs, and fix versions.

### `GET /api/health`

Liveness check — returns `{ ok: true }` when the server is ready.

### `GET /api/metrics`

Prometheus-formatted metrics (scraped by the monitoring stack):

```
depvion_uptime_seconds 1234
depvion_memory_heap_bytes 83886080
depvion_memory_rss_bytes 125829120
```

---

## Monitoring

![Grafana Dashboard](screenshots/grafana-dashboard.png)

Prometheus scrapes the app's `/api/metrics` endpoint every 15s. Grafana is pre-configured with the Prometheus datasource and an auto-provisioned dashboard (`Depvion App Overview`) showing uptime, memory, and Node.js version.

### Stack

| Service | Role | Port |
|---|---|---|
| Prometheus | Metrics storage & querying | 9090 |
| Grafana | Visualization & dashboards | 3001 |

### Running

Monitoring is integrated into the main Docker Compose stack — it starts automatically with:

```bash
docker compose up -d
```

### Access

In production, ports are behind a cloud firewall. Use SSH tunnels to access dashboards locally:

```bash
# Grafana
ssh -L 3001:localhost:3001 root@&lt;droplet-ip&gt;

# Prometheus (optional)
ssh -L 9090:localhost:9090 root@&lt;droplet-ip&gt;
```

Then open http://localhost:3001 (admin / admin) and http://localhost:9090.

### Provisioning

- **Datasource**: Prometheus is configured as the default datasource via `monitoring/grafana/datasources/datasource.yml`
- **Dashboard**: `Depvion App Overview` is loaded from `monitoring/grafana/dashboards/depvion-overview.json` and set as the home dashboard
- **Scrape config**: Prometheus targets `web:3000/api/metrics` via `monitoring/prometheus/prometheus.yml`

---

## Supported Ecosystems

npm, Yarn, pnpm, Bun, Maven, Gradle, sbt, pip, Pipenv, Poetry, Conda, Composer, Cargo, Go, RubyGems, NuGet, Swift, CocoaPods, Pub, Hex, Conan, CRAN, Haskell (cabal/stack), GitHub Actions — **25 parsers** across **16 ecosystems**.

---

## License

MIT
