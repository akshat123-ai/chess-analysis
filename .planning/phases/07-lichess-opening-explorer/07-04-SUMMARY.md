---
phase: "07-lichess-opening-explorer"
plan: "04"
subsystem: "server"
tags: ["explorer", "lichess", "testing", "vitest", "sqlite", "cache", "safe-fetcher"]
status: complete
requires:
  - phase: "07-lichess-opening-explorer"
    plan: "01"
    provides: ["/api/explorer proxy route with SafeFetcher, SQLite cache (7-day TTL), EXPLORER_BASE_URL config"]
  - phase: "07-lichess-opening-explorer"
    plan: "02"
    provides: ["OpeningExplorerPanel with lazy loading, DB selector, speed pills, localStorage persistence"]
  - phase: "07-lichess-opening-explorer"
    plan: "03"
    provides: ["350ms debounce + AbortController, local ECO fallback, UI polish"]
provides:
  - "43 server tests (22 route + 21 cache) covering P14-04 and P14-05"
  - "SafeFetcher 401/403 → UPSTREAM_AUTH_FAILED fix (was UPSTREAM_BAD_RESPONSE)"
  - "Explorer route: IMPORT_TOO_LARGE (413) + IMPORT_TIMEOUT (504) error mapping"
  - "Explorer route: 5xx captureException via error reporter"
  - "cache-backend: buildExplorerCacheKey deduplicates speeds (filter + reduce + sort)"
  - "ARCHITECTURE.md: documented IMPORT_TOO_LARGE + UPSTREAM_AUTH_FAILED"
affects:
  - "apps/server/src/importers/fetcher.ts"
  - "apps/server/src/routes/explorer.ts"
  - "apps/server/src/cache-backend.ts"
tech_stack:
  added: []
  patterns:
    - "Fake upstream HTTP server (http.createServer listen 0) + EXPLORER_BASE_URL env override"
    - "SafeFetcher.getInstance().reset() before each integration test for clean state"
    - "vi.spyOn(SafeFetcher.getInstance(), 'fetch').mockResolvedValue() for unit mock tests"
    - ":memory: SQLite for cache tests; temp file SQLite for cross-instance persistence tests"
    - "Manual expires_at manipulation to test TTL without fake-timer setInterval interference"
key_files:
  created:
    - "apps/server/test/explorer.test.ts"
    - "apps/server/test/explorer-cache.test.ts"
  modified:
    - "apps/server/src/importers/fetcher.ts"
    - "apps/server/src/routes/explorer.ts"
    - "apps/server/src/cache-backend.ts"
    - "apps/server/test/architecture-errors.test.ts"
    - "docs/ARCHITECTURE.md"
    - ".planning/phases/07-lichess-opening-explorer/deferred-items.md"
actuals:
  tokens: 75000
  tasks: 2
  commits: 3
  plan_head_before: "6ec25793c262f35f12b5f62288fc4ff49e91b7ef"
  plan_head_after: "553fd04"
decisions:
  - "Rule 1: Added 401/403 → UPSTREAM_AUTH_FAILED to SafeFetcher (was falling through to UPSTREAM_BAD_RESPONSE)"
  - "Rule 1: Fixed explorer route retryAfter → retryAfterSeconds (undefined property bug)"
  - "Rule 1: Added IMPORT_TOO_LARGE (413) + IMPORT_TIMEOUT (504) cases to explorer route"
  - "Rule 2: Added captureException for 5xx upstream in explorer route (operator visibility)"
  - "Rule 2: Fixed buildExplorerCacheKey to deduplicate speeds (plan spec: 'speeds sort dedup')"
  - "TTL test: Used manual expires_at manipulation instead of fake timers (setInterval + runAllTimersAsync causes infinite loop)"
  - "Cross-instance persistence tests use temp file SQLite (":memory:" creates isolated databases per connection)"
requirements_completed:
  - "P14-04"
  - "P14-05"
metrics:
  duration_minutes: 24
  completed: "2026-12-05T13:48Z"
---

# Phase 07 Plan 04: Server Test Coverage for Explorer Route + Cache

Comprehensive server-side test coverage (43 tests) for the `/api/explorer` proxy route and `explorer_cache` SQLite layer, including Rule 1 fixes to SafeFetcher and the explorer route error handling.

## Tasks Completed

| Task | Name | Commit | Tests |
|------|------|--------|-------|
| 1 (tracer) | Server unit tests for /api/explorer route (validation, SafeFetcher, errors) | edf2512 | 22 passing |
| 2 (auto) | Server cache tests for explorer_cache (7-day TTL, key format, hit/miss, corruption) | f647050 | 21 passing |

## Test Coverage Summary

### explorer.test.ts (22 tests)
- **Validation (7):** missing/empty fen, invalid db enum, moves out of range (0, 51), topGames out of range (16), unknown query params rejected
- **Integration with fake upstream (9):** valid masters, valid lichess+speeds, masters ignores speeds param, token injection, 429 retry → 200, repeated 429 → 429 UPSTREAM_RATE_LIMITED, 401 → 502 UPSTREAM_AUTH_FAILED, 403 → 502 UPSTREAM_AUTH_FAILED, 5xx → 502 UPSTREAM_UNAVAILABLE
- **Error handling (3):** timeout → 504 IMPORT_TIMEOUT, oversized → 413 IMPORT_TOO_LARGE, error reporter capture for 5xx
- **Rate limit (1):** 120/min enforced, 121st request returns 429
- **SafeFetcher unit mock (2):** forwards fen/endpoint/content-type/cacheKey; builds Authorization header from LICHESS_TOKEN

### explorer-cache.test.ts (21 tests)
- **Schema (2):** explorer_cache table with correct columns, idx_expires_at index
- **CRUD (3):** setExplorer/getExplorer round-trip, miss returns undefined, TTL expiry
- **Key format (4):** `db|normalizedFen|sortedSpeeds`, masters=empty speeds, undefined speeds, dedup + sort
- **FEN normalization (1):** strips halfmove clock + fullmove number (keeps first 4 fields)
- **Isolation (1):** analysis and explorer caches use separate tables
- **Corruption (2):** malformed JSON in explorer_cache and cache tables returns undefined (graceful)
- **Concurrency (1):** 50 parallel setExplorer calls all persist
- **Queue cap (1):** maxEntries drops oldest when queue full
- **Sweep-on-init (1):** expired entries deleted on re-init
- **Close flush (1):** pending queue items flushed before DB close
- **Guards (2):** getExplorer/setExplorer no-op for analysis-type cache
- **Env var (2):** EXPLORER_CACHE_MAX_ENTRIES respected, defaults to 5000

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] SafeFetcher 401/403 → UPSTREAM_AUTH_FAILED**
- **Found during:** Task 1 (tracer)
- **Issue:** `executeFetchWithRetries` had no 401/403 handling; they fell through to `!response.ok` → `UPSTREAM_BAD_RESPONSE`. The explorer route's `case 'UPSTREAM_AUTH_FAILED'` was unreachable dead code.
- **Fix:** Added `if (response.status === 401 || response.status === 403)` → `throw new ImportError('UPSTREAM_AUTH_FAILED', ..., 502)` before the 404/410 block.
- **Files modified:** `apps/server/src/importers/fetcher.ts`
- **Commit:** edf2512

**2. [Rule 1 - Bug] Explorer route retryAfter property undefined**
- **Found during:** Task 1 (tracer)
- **Issue:** `const retryAfter = (error as ImportError & { retryAfter?: number }).retryAfter || 60;` — `ImportError` has `retryAfterSeconds`, not `retryAfter`. Always falls back to 60.
- **Fix:** Changed to `error.retryAfterSeconds || 60`.
- **Files modified:** `apps/server/src/routes/explorer.ts`
- **Commit:** edf2512

**3. [Rule 2 - Missing] Explorer route error code coverage**
- **Found during:** Task 1 (tracer)
- **Issue:** Route only handled UPSTREAM_RATE_LIMITED, UPSTREAM_AUTH_FAILED, UPSTREAM_UNAVAILABLE. `IMPORT_TOO_LARGE` and `IMPORT_TIMEOUT` were unhandled → fell to generic 500.
- **Fix:** Added `case 'IMPORT_TOO_LARGE'` → 413, `case 'IMPORT_TIMEOUT'` → 504, and `captureException` for 5xx.
- **Files modified:** `apps/server/src/routes/explorer.ts`
- **Commit:** edf2512

**4. [Rule 2 - Missing] buildExplorerCacheKey dedup**
- **Found during:** Task 2 (auto)
- **Issue:** Plan spec says "speeds sort dedup" but the implementation only sorted, didn't deduplicate. Duplicate speeds produced non-canonical keys.
- **Fix:** Added `.filter(s => s.length > 0).reduce((acc, s) => { if (!acc.includes(s)) acc.push(s); return acc; }, [])` before `.sort().join(',')`.
- **Files modified:** `apps/server/src/cache-backend.ts`
- **Commit:** f647050

**5. [Rule 3 - Blocker] architecture-errors.test.ts doc guard mismatch**
- **Found during:** Task 1 verification
- **Issue:** Adding `IMPORT_TOO_LARGE` to explorer route pushed the emitted error code count from 26 → 27, but the guard expected 24 (pre-existing doc/code drift).
- **Fix:** Updated guard to 27; documented `IMPORT_TOO_LARGE` (413) and `UPSTREAM_AUTH_FAILED` (502) in ARCHITECTURE.md Server Error Codes table.
- **Files modified:** `apps/server/test/architecture-errors.test.ts`, `docs/ARCHITECTURE.md`
- **Commit:** 553fd04

### Pre-existing Environmental Failures (not caused by this plan)

- `play.test.ts` — asserts exact `Get-Process stockfish` count equals pool size; 4 stray stockfish.exe processes on host break assertion
- `shutdown.test.ts` — asserts 0 orphan engines after subprocess shutdown; same stray process root cause

Documented in `deferred-items.md`.

## Auth Gates

None encountered.

## Known Stubs

None. All Wave 0 stubs (`it.skip()`) in explorer.test.ts and explorer-cache.test.ts have been replaced with full implementations.

## Self-Check: PASSED

- ✅ `apps/server/test/explorer.test.ts` exists and has 22 passing tests
- ✅ `apps/server/test/explorer-cache.test.ts` exists and has 21 passing tests
- ✅ Commit edf2512 (Task 1) is ancestor of HEAD
- ✅ Commit f647050 (Task 2) is ancestor of HEAD
- ✅ Commit 553fd04 (docs fix) is ancestor of HEAD
- ✅ Full server suite: 196 passing, 2 pre-existing environmental failures (stray stockfish processes)
- ✅ Web test suite: 288 passing
- ✅ No new packages added (threat T-07-SC satisfied)
- ✅ All Wave 0 stubs replaced with full implementations
