# External Integrations

**Analysis Date:** 2026-11-25

## APIs & External Services

**Chess Platform Importers:**
- Lichess API - Used to stream games and export PGN data by username or game ID (`apps/server/src/importers/lichess.ts`).
  - Base URL: `https://lichess.org` (configurable via `LICHESS_BASE_URL` in `apps/server/src/importers/config.ts`)
  - Endpoints consumed: `/api/games/user/{username}`, `/game/export/{gameId}`
  - Format: PGN streaming (`application/x-chess-pgn`)
  - Client/Transport: Custom `SafeFetcher` HTTP fetcher with rate limiting, in-flight request deduplication, serial queueing per upstream, manual redirect validation, and memory caching (`apps/server/src/importers/fetcher.ts`).
  - Auth: Optional personal access token via `Authorization: Bearer <LICHESS_TOKEN>` (`LICHESS_TOKEN` env var).
- Chess.com Published-Data API - Used to retrieve game archives and monthly game PGN exports by username (`apps/server/src/importers/chesscom.ts`).
  - Base URL: `https://api.chess.com` (configurable via `CHESSCOM_BASE_URL` in `apps/server/src/importers/config.ts`)
  - Endpoints consumed: `/pub/player/{username}/games/archives`, `/pub/player/{username}/games/{year}/{month}`
  - Format: REST JSON containing PGN strings
  - Client/Transport: Custom `SafeFetcher` HTTP fetcher with User-Agent identification and exponential retry handling.
  - Auth: None (Public API requiring strict User-Agent header).

## Data Storage

**Databases:**
- None / In-memory - Game analysis jobs and evaluation cache are stored in an in-memory job store (`apps/server/src/jobStore.ts`) and ephemeral fetch cache (`apps/server/src/importers/fetcher.ts`). No persistent SQL/NoSQL database connection required.

**File Storage:**
- Local Filesystem Only - Docker containers use local filesystem binaries for Stockfish (`/usr/local/bin/stockfish`) and static asset serve directories (`public/`, `.next/static/`).

**Caching:**
- In-memory SafeFetcher cache (`apps/server/src/importers/fetcher.ts`) - Caches up to 500 fetched upstream PGN/JSON responses with configurable TTL (`cacheTtlMs`).

## Authentication & Identity

**Auth Provider:**
- None - The analysis server and frontend web client operate as a public, stateless utility without user accounts or authentication middleware. Optional Bearer token authentication is supported solely for outbound Lichess API requests (`LICHESS_TOKEN`).

## Monitoring & Observability

**Error Tracking:**
- Local error reporting service (`apps/server/src/errorReporter.ts`) - Captures and formats error stack traces and Fastify error responses.

**Logs:**
- Standard output (stdout / stderr) - Docker logs aggregated from Fastify and Next.js processes. Nginx access and error logs stored at `/var/log/nginx/error.log`.

**Metrics:**
- Custom Fastify metrics collector (`apps/server/src/metrics.ts`) - Tracks server request counts, engine pool utilization, job latencies, and system health status exposed via `/health` and `/ready` endpoints.

## CI/CD & Deployment

**Hosting:**
- Containerized Docker deployment using Docker Compose (`docker-compose.yml`) or cloud container platforms (AWS ECS, GCP Cloud Run, DigitalOcean App Platform).

**CI Pipeline:**
- Automated test scripts run in standard CI environments (`pnpm test`, `pnpm typecheck`, `pnpm build`, `pnpm test:ref`).

## Environment Configuration

**Required env vars:**
- `PORT` - HTTP port for server (default `3001`) and web (default `3000`).
- `HOST` / `HOSTNAME` - Host binding IP address (default `0.0.0.0`).
- `STOCKFISH_PATH` - Binary executable location for Stockfish engine (default `/usr/local/bin/stockfish`).
- `STOCKFISH_NUMA_POLICY` - NUMA policy configuration for engine processes (default `none`).
- `STOCKFISH_THREADS` - Thread count per engine instance in pool (default `1`).
- `ENGINE_POOL_SIZE` - Number of concurrent engine worker processes (default `3`).

**Optional env vars:**
- `LICHESS_TOKEN` - Personal access token for Lichess API rate limit increases.
- `LICHESS_BASE_URL` - Base URL override for Lichess API testing.
- `CHESSCOM_BASE_URL` - Base URL override for Chess.com API testing.
- `TRUST_PROXY` - Enable reverse proxy trust for client IP determination in Fastify.

**Secrets location:**
- Environment variables or host `.env` file (never committed to repository).

## Webhooks & Callbacks

**Incoming:**
- None detected.

**Outgoing:**
- Server-Sent Events (SSE) - Real-time streaming of engine evaluation progress and game analysis results from `apps/server` to `apps/web`.

---

*Integration audit: 2026-11-25*
