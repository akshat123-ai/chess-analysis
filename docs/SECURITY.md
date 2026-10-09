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

Audit run date: October 2026.

| Advisory ID | Package | Severity | Affected Versions | Status / Mitigation | Revisit Date |
|---|---|---|---|---|---|
| GHSA-68fv-2mgg-jv7q | `source-map-js` | High | `>=1.0.0 <1.2.2` | **Development dependency only**. Pulled via `vitest` / `vite` / `postcss` build tooling. Not present in runtime server or production bundle. | 2026-11-15 |
| GHSA-cjq9-62q9-8jv4 | `next` | High | `>=16.0.0 <16.3.8` | **Mitigated**. Next.js Image Optimization SSRF. The application does not use Next.js `<Image />` optimizer endpoints (`/_next/image`); piece sprites and UI graphics are rendered using pure SVGs and static assets. | 2026-11-15 |
| GHSA-mcj8-r9mp-w47p | `next` | Moderate | `>=16.0.0 <16.3.8` | Next.js development server Denial of Service via unhandled request errors. Mitigated in production deployment. | 2026-11-15 |
| GHSA-g7r4-m6w7-qqqr | `esbuild` | Low | `>=0.27.3 <0.28.1` | Arbitrary file read in development server on Windows. Dev tooling only via vitest runner. | 2026-11-15 |
| GHSA-39w2-rjm5-chcv | `next` | Low | `>=16.0.0 <16.3.8` | Information disclosure in development server MCP endpoint. Dev server only. | 2026-11-15 |

---

## 3. What is Out of Scope for v1
- User authentication and persistent user accounts (app is designed as a local/stateless analysis tool).
- WebSocket ingestion (current server uses Server-Sent Events `/api/jobs/:id/events` for unidirectional analysis streaming).
- Live chess gameplay / anti-cheat detection against human opponents.

---

## 4. Pre-Deploy Checklist
- [x] Verify `.env` is ignored in `.gitignore` and `.env.example` contains no real API keys.
- [x] Ensure `STOCKFISH_PATH` points to a verified, executable engine binary on the host.
- [x] Verify `CORS_ORIGINS` is configured to the exact production domain (no `*` wildcard in production).
- [x] Set `NODE_ENV=production` to disable verbose stack traces in Fastify error responses.
- [x] Set `TRUST_PROXY` to true if behind a reverse proxy (e.g., Nginx, Cloudflare) for accurate client IP rate limiting.
- [x] Verify body size cap `MAX_BODY_LIMIT` and response size cap `IMPORT_MAX_BYTES`.
- [x] Run `pnpm audit` and ensure no critical runtime vulnerabilities.
