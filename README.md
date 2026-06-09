# Depvion

**Dependency security scanner** — upload a manifest, get CVEs, fix versions, and a health score. No repo required.

[![CI/CD](https://github.com/AslouneYahya/Depvion/actions/workflows/deploy.yml/badge.svg)](https://github.com/AslouneYahya/Depvion/actions)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

---

## Architecture

```
User ──→ depvion.com ──→ Nginx ──→ Next.js (Node.js)
                                       │
                          ┌────────────┼────────────┐
                          ▼            ▼            ▼
                       Postgres      Redis      OSV.dev API
                      (scans,      (scheduler,   (CVE data)
                       users)       cache)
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

The pipeline runs on every push to `main`:

1. **Lint** — ESLint
2. **Type Check** — TypeScript compiler
3. **Build & Publish** — Docker image → `ghcr.io/aslouneyahya/depvion-web`
4. **Deploy** — SSH → droplet → `docker compose pull && up`
5. **Health Check** — `curl https://depvion.com/api/health` (retry x12)
6. **Rollback** — auto-reverts if health check fails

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

```bash
# Start alongside the app
docker compose -f docker-compose.yml -f monitoring/docker-compose.yml up -d

# Grafana: http://localhost:3001  (admin / admin)
# Prometheus: http://localhost:9090
```

A pre-built dashboard (`Depvion App Overview`) is auto-provisioned in Grafana.

---

## Supported Ecosystems

npm, Yarn, pnpm, Bun, Maven, Gradle, sbt, pip, Pipenv, Poetry, Conda, Composer, Cargo, Go, RubyGems, NuGet, Swift, CocoaPods, Pub, Hex, Conan, CRAN, Haskell (cabal/stack), GitHub Actions — **25 parsers** across **16 ecosystems**.

---

## License

MIT
