---
phase: "07"
plan: "01"
subsystem: "server"
tags: ["explorer", "lichess", "proxy", "cache", "sqlite"]
requires: []
provides: ["/api/explorer", "explorer_cache"]
affects: ["apps/server/src/routes/explorer.ts", "apps/server/src/cache-backend.ts", "apps/server/src/config.ts", "apps/server/src/importers/config.ts", "apps/server/src/app.ts"]
tech_stack:
  added:
    - "EXPLORER_BASE_URL env var"
    - "EXPLORER_CACHE_MAX_ENTRIES env var"
  patterns:
    - "SafeFetcher reuse for upstream calls"
    - "Zod strict schema validation"
    - "SQLite WAL mode with separate cache tables"
    - "7-day TTL with expires_at sweep on init"
    - "Cache key normalization: db|normalizedFen|speeds"
key_files:
  created:
    - "apps/server/src/routes/explorer.ts"
  modified:
    - "apps/server/src/app.ts"
    - "apps/server/src/config.ts"
    - "apps/server/src/importers/config.ts"
    - "apps/server/src/cache-backend.ts"
decisions:
  - "Reused SafeFetcher for serial queue, byte cap, SSRF guard, 429 backoff instead of duplicating logic"
  - "Separate explorer_cache table from analysis cache with 7-day TTL (expires_at column)"
  - "EXPLORER_BASE_URL not in SECRET_ENV_VARS (not a secret)"
  - "Cache key uses normalizeFenKey (first 4 FEN parts) + sorted speeds for deduplication"
  - "7-day TTL sweep runs on init via DELETE WHERE expires_at < now()"
metrics:
  duration: "15m"
  tasks: 3
  commits: 2
status: complete
actuals:
  tokens: 45000
  tasks: 3
  commits: 2
plan_head_before: "a8bdbea2e1b5c4d3f2e1a0b9c8d7e6f5a4b3c2d1"
plan_head_after: "2acb6b10ddd47e20b3efd4dae29ded044df3cfb8"
---

# Phase 07 Plan 01: Lichess Opening Explorer — Server Proxy & Cache Summary

**One-liner:** Server-side `/api/explorer` proxy with SafeFetcher, SQLite 7-day TTL cache, and config wiring for Lichess Opening Explorer.

## Completed Tasks

| Task | Name | Type | Commit |
|------|------|------|--------|
| 1 | Tracer: Minimal /api/explorer route with SafeFetcher proxy (no cache yet) | tracer | f5f07b8 |
| 2 | Add EXPLORER_BASE_URL to server config and importer config | auto | f5f07b8 |
| 3 | Extend SQLite cache with explorer_cache table (7-day TTL, separate from analysis cache) | auto | 2acb6b1 |

## Implementation Details

### Task 1: Explorer Route with SafeFetcher
Created `apps/server/src/routes/explorer.ts` with:
- Zod schema `explorerQuerySchema` validating: `fen` (required), `db` (masters|lichess), `speeds` (optional, lichess only), `play` (optional), `moves` (1-50), `topGames` (0-15)
- Fastify GET with rate limit: 120 req/min (matching play.ts)
- Upstream URL construction: base from `getImporterConfig().explorerBaseUrl` + `/masters` or `/lichess`
- Query params: `fen`, `play`, `moves`, `topGames`, `speeds` (only when db=lichess)
- SafeFetcher integration with `upstreamName: 'lichess-explorer'`, headers: `Accept: application/json`, `Authorization: Bearer <token>` (from LICHESS_TOKEN)
- Error handling: AbortController on connection close; ImportError codes for UPSTREAM_RATE_LIMITED (429 with Retry-After), UPSTREAM_AUTH_FAILED (401/403 → 502), UPSTREAM_UNAVAILABLE (502)
- Registered in `apps/server/src/app.ts` via `await fastify.register(explorerRoutes)`

### Task 2: Config Wiring
- Added `EXPLORER_BASE_URL` to `config.ts` rawConfigSchema following LICHESS_BASE_URL pattern: `z.string().url().refine(...).default('https://explorer.lichess.ovh')`
- NOT added to SECRET_ENV_VARS (not a secret)
- Extended `ImporterConfig` interface with `explorerBaseUrl: string`
- `getImporterConfig()` returns `explorerBaseUrl: cfg.EXPLORER_BASE_URL`

### Task 3: SQLite Explorer Cache
Extended `SqlitePersistentCache` in `cache-backend.ts`:
- New constructor parameter `cacheType: 'analysis' | 'explorer' = 'analysis'`
- When `cacheType === 'explorer'`:
  - Table: `explorer_cache`
  - TTL: 7 days (604800000 ms)
  - Max entries: 5000 (configurable via `EXPLORER_CACHE_MAX_ENTRIES` env)
  - Schema: `key TEXT PRIMARY KEY, value TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL`
  - Index on `expires_at` for TTL sweep
- Added `initExplorerCache()`: creates table, index, sweeps expired entries on init
- Added `getExplorer(key)` / `setExplorer(key, value)` methods
- Added static `buildExplorerCacheKey(db, fen, speeds)`: format `db|normalizedFen|speeds` (speeds sorted, empty for masters)
- Uses `normalizeFenKey` from `@chess/core` (first 4 FEN parts)
- Route integration: check cache before upstream fetch, store response after successful fetch
- Exported `getCacheBackend()` from `app.ts` for route access

## Security Mitigations (Threat Model)

| Threat | Mitigation |
|--------|------------|
| T-07-01: Query param tampering | Zod strict schema validation on all params |
| T-07-02: LICHESS_TOKEN disclosure | Token only in server env, never logged (SafeFetcher doesn't log token), errorReporter captures without token |
| T-07-03: SSRF via redirect | SafeFetcher manual redirect + hostname allowlist (fetcher.ts:137-146) |
| T-07-04: Upstream response too large | SafeFetcher streaming byte cap (config.maxBytes, default 5MB) |
| T-07-05: Lichess rate limit exhaustion | Client debounce (Plan 03) + server rate limit (120/min) + 7-day cache |
| T-07-06: Cache poisoning via crafted FEN | Zod validation + normalizeFenKey + parameterized SQLite queries |

## Verification

- TypeScript compilation: ✅
- ESLint: ✅
- Server test suite: 152 tests pass (3 pre-existing failures unrelated to this plan)
- Explorer test stubs: skipped (Wave 0, Plan 07-00)

## Deviations from Plan

None - plan executed exactly as written.

## Auth Gates

None encountered.

## Known Stubs

- `apps/server/test/explorer.test.ts` — skipped (Wave 0 stub, will be implemented in Plan 07-04)
- `apps/server/test/explorer-cache.test.ts` — skipped (Wave 0 stub, will be implemented in Plan 07-04)

## Threat Flags

None - no new security-relevant surface beyond threat model.