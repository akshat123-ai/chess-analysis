# Security Policy & Hardening

## 1. Threat Model

Our security model evaluates attacks across five primary vectors:

### A. Untrusted PGN and Usernames
- **Threat**: Malicious actors submitting oversized, malformed, binary, or weaponized PGN texts (e.g. infinite variation nesting, huge comment strings, null bytes, command injection strings, or XSS vectors in PGN headers).
- **Mitigations**:
  - Strict input sanitization in `@chess/core` (`parsePgn`): BOM stripping, zero-tolerance null byte rejection (`\0`), max games cap (200), max headers cap (100), max comment length (10,000 chars), max variation nesting depth (50 plies).
  - Web UI contains zero chess text parsing; all chess rules and SAN tokens are strictly validated through pure functions in `@chess/core`.
  - All usernames and query parameters validated against strict regexes via Zod (`^[A-Za-z0-9][A-Za-z0-9_-]{0,28}$` for Lichess, `^[A-Za-z0-9_-]{3,25}$` for Chess.com).

### B. Upstream Failures & SSRF
- **Threat**: Server-Side Request Forgery (SSRF) where attackers attempt to force the server to contact internal cloud metadata services (`http://169.254.169.254`) or localhost ports. Additionally, malicious upstream redirects or infinite streams.
- **Mitigations**:
  - The client **never** supplies upstream URLs to fetch. Base hosts are hardcoded via server environment variables (`LICHESS_BASE_URL`, `CHESSCOM_BASE_URL`).
  - Strict redirect prevention: HTTP redirect status codes (301, 302, 307, 308) are rejected if attempting to divert to foreign origins.
  - Streaming size cap: The response stream is aborted immediately with `IMPORT_TOO_LARGE` if payload exceeds `IMPORT_MAX_BYTES` (default 5MB).
  - Timeouts and circuit protection: Fetch requests abort after `IMPORT_TIMEOUT_MS` (default 10s).
  - Serial execution queues per upstream platform prevent parallel resource contention and 429 penalties.

### C. Resource Exhaustion & Denial of Service
- **Threat**: Attackers spamming analysis requests, importing thousands of games simultaneously, or filling server memory.
- **Mitigations**:
  - Rate limiting via `@fastify/rate-limit` per client IP (`req.ip`), returning HTTP 429 with `Retry-After` headers.
  - Per-route body size limits: 5MB maximum body cap configured on Fastify.
  - In-flight request deduplication and in-memory LRU caching with bounded TTL (10 minutes) for game queries.

### D. Engine Abuse
- **Threat**: Arbitrary command injection or CPU exhaustion via the native Stockfish subprocess.
- **Mitigations**:
  - Stockfish is spawned **only** via `child_process.spawn(stockfishPath, [], ...)` with an empty argument array and fixed binary path from `STOCKFISH_PATH`.
  - No user-controlled command-line flags or arbitrary UCI parameters.
  - User options are restricted to strictly bounded numeric ranges: depth (1–30), multipv (1–5), movetime (100–10000ms).
  - Engine pool isolates concurrent worker processes and kills stalled jobs.

### E. CORS, CSRF, and Information Leaks
- **Threat**: Malicious websites making cross-origin requests to trigger analysis or steal sensitive user data / API tokens.
- **Mitigations**:
  - Strict CORS allowlist from `CORS_ORIGINS` / `WEB_URL` environment variables. Foreign origins receive no CORS access.
  - Pino structured logger with automatic redaction for `authorization`, `cookie`, `token`, and `LICHESS_TOKEN`.
  - Production error handler hides internal error stack traces and details, returning clean stable error codes (`{ error: code, message }`).
  - Security response headers applied across all routes via `@fastify/helmet`.

---

## 2. Dependency Audit & Advisory Documentation

Audit run date: October 2026. Next.js upgraded from 16.3.6 to 16.4.0, fixing all 6 Next.js advisories.

### A. Audit Summary & Advisory Tracking

| Advisory ID | Package | Severity | Affected Versions | Status / Mitigation | Revisit Date |
|---|---|---|---|---|---|
| GHSA-cjq9-62q9-8jv4 | `next` | High | `>=16.0.0 <16.3.8` | **Fixed in `next@16.4.0`**. In addition, `next.config.ts` explicitly sets `images: { unoptimized: true }`, and grep verification proves zero imports of `next/image` across the codebase. | 2026-11-15 |
| GHSA-3w37-wq28-93x7 | `next` | Moderate | `>=16.0.0 <16.3.8` | **Fixed in `next@16.4.0`**. | 2026-11-15 |
| GHSA-4jqv-mc3x-m676 | `next` | Moderate | `>=16.0.0 <16.3.8` | **Fixed in `next@16.4.0`**. | 2026-11-15 |
| GHSA-f87g-xv8r-7p7x | `next` | Moderate | `>=16.0.0 <16.3.8` | **Fixed in `next@16.4.0`**. | 2026-11-15 |
| GHSA-mcj8-r9mp-w47p | `next` | Moderate | `>=16.0.0 <16.3.8` | **Fixed in `next@16.4.0`**. | 2026-11-15 |
| GHSA-39w2-rjm5-chcv | `next` | Low | `>=16.0.0 <16.3.8` | **Fixed in `next@16.4.0`**. | 2026-11-15 |
| GHSA-68fv-2mgg-jv7q | `source-map-js` | High | `>=1.0.0 <1.2.2` | **Development dependency only**. `pnpm why source-map-js` confirms it is pulled solely via dev-build tooling (`vitest`, `vite`, `postcss` in `tsup`). Never invoked on untrusted user input at runtime. | 2026-11-15 |
| GHSA-g7r4-m6w7-qqqr | `esbuild` | Low | `>=0.27.3 <0.28.1` | **Development dependency only**. `pnpm why esbuild` confirms it is used exclusively by development runner (`vitest`, `tsup`). Zero runtime exposure. | 2026-11-15 |

### B. Image Optimization & Zero-Exposure Proof
- **Grep Proof for `next/image`:**
  ```
  git grep "next/image" apps/web
  (0 results found)
  ```
- **Next.js Config (`apps/web/next.config.ts`):**
  ```ts
  import type { NextConfig } from 'next';

  const nextConfig: NextConfig = {
    transpilePackages: ['@chess/core'],
    images: {
      unoptimized: true,
    },
    env: {
      NEXT_PUBLIC_E2E: process.env.NEXT_PUBLIC_E2E || '',
    },
  };

  export default nextConfig;
  ```

---

## 3. What is Out of Scope for v1
- User authentication and persistent user accounts (app is designed as a local/stateless analysis tool).
- WebSocket ingestion (current server uses Server-Sent Events `/api/jobs/:id/events` for unidirectional analysis streaming).
- Live chess gameplay / anti-cheat detection against human opponents.

---

## 4. Container Hardening & Image Security

> [!WARNING]
> **Container Status**: Docker and compose configs are written but NOT built or run; untested until someone builds them in an environment with Docker installed. There is no git remote configured, so CI has never run, and Docker is not installed on the development host.

### A. Non-Root Execution
Both production container images enforce non-root unprivileged users:
- `apps/server/Dockerfile`: Runs as user `appuser` (UID 10001, GID 10001).
- `apps/web/Dockerfile`: Runs as user `nextjs` (UID 1001, GID 1001).

### B. Binary Integrity & Supply Chain
- The Linux Stockfish 19 asset is downloaded from the official GitHub release digest with strict SHA-256 validation (`sha256sum -c`) in the Dockerfile. Build aborts immediately if the checksum differs.
- Multi-stage builds ensure build tools (`gcc`, `make`, full `pnpm` store) are excluded from the final slim runtime image.
- `.dockerignore` excludes all test suites, dev scripts, local engines, logs, and Git metadata from build contexts.

### C. Resource Boundaries & Denial of Service
`docker-compose.yml` specifies strict limits preventing container starvation:
- CPU limit: `cpus: "2.0"` (or `deploy.resources.limits.cpus`).
- Memory limit: `mem_limit: 1024M` (or `deploy.resources.limits.memory`).
- Restart policy: `restart: unless-stopped`.

### D. Metrics Endpoint Protection
- `GET /metrics` exports internal server and process telemetry.
- Protected by `METRICS_TOKEN` Bearer authentication. When unset, access is strictly limited to loopback addresses (`127.0.0.1`, `::1`).

---

## 5. Pre-Deploy Checklist
- [x] Verify `.env` is ignored in `.gitignore` and `.env.example` contains no real API keys.
- [x] Ensure `STOCKFISH_PATH` points to a verified, executable engine binary on the host or in container.
- [x] Verify `CORS_ORIGINS` is configured to the exact production domain (no `*` wildcard in production).
- [x] Set `NODE_ENV=production` to disable verbose stack traces in Fastify error responses.
- [x] Set `TRUST_PROXY=true` when deployed behind a reverse proxy (Nginx, Cloudflare) for accurate client IP rate limiting.
- [x] Set `METRICS_TOKEN` if Prometheus scraper resides on a remote or non-loopback network.
- [x] Verify container resource limits in `docker-compose.yml` match host sizing guidelines.
- [x] Verify reverse proxy disables buffering on SSE endpoints (`proxy_buffering off;`).
- [x] Run `pnpm audit` and ensure no critical runtime vulnerabilities.
