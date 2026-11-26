# Wave 2 (Persistent Cache) — Summary

## Completed
- **Core cache extension** (`packages/core/src/cache.ts`):
  - Added `PersistentCacheBackend` interface with `init()`, `get()`, `set()`, `entries()`, `close()`
  - Added optional `backend` constructor parameter to `AnalysisCache`
  - Added `hydrate()` method for one-time loading from backend into in-memory LRU
  - Added `isHydrated` getter for orchestrator hydration guard
  - Write-through `set()` calls `backend.set()` fire-and-forget
  - `get()` remains synchronous per spec; hydration is explicit
  - `setFromHydration()` for internal use during hydration (no write-through, no depth check)

- **SQLite backend** (`apps/server/src/cache-backend.ts`):
  - Uses built-in `node:sqlite` (no npm dependencies)
  - WAL mode for concurrency
  - Table: `cache (key TEXT PRIMARY KEY, value TEXT, created_at INTEGER, accessed_at INTEGER)`
  - Async write queue with 5k cap, ~100ms batch flush interval
  - `entries()` returns all rows for hydration
  - `close()` flushes queue and closes DB

- **IndexedDB backend** (`packages/core/src/cache-backend-web.ts`):
  - `IndexedDBPersistentCache` class implementing `PersistentCacheBackend`
  - DB: `ChessAnalysisCache`, store: `entries`
  - Graceful fallback to `NoopPersistentCache` when IDB unavailable (private browsing)
  - Factory function `createPersistentCacheBackend()` for environment detection

- **Server integration** (`apps/server/src/app.ts`):
  - Added `CACHE_DIR` config option (default `.cache`)
  - Initializes `SqlitePersistentCache` on startup
  - Calls `cache.hydrate()` before listening
  - Graceful shutdown (`gracefulShutdown`) flushes write queue and closes backend via `cacheBackend.close()`
  - Added `cacheBackend` module-level variable for disposal

- **Orchestrator hydration guard** (`packages/engine/src/orchestrator.ts`):
  - Before processing positions, calls `cache.hydrate()` if not already hydrated (idempotent)

- **Exports** (`packages/core/src/index.ts`):
  - Exports `cache-backend-web` for web consumption

- **Tests** (`packages/core/test/cache-persistent.test.ts`):
  - 10 tests covering: hydration, write-through, error handling, capacity limits, no-overwrite semantics

## Test Results
- Core: 184 passed (10 new persistent cache tests)
- Engine: 51 passed
- Server: 142 passed + 1 skipped (143 total)
- Web unit: 79 passed
- Bundle budget: 541.63 KB / 595.79 KB (under budget)

## Decisions Confirmed
- `node:sqlite` types resolved via `@types/node` bump to `^22.5.0` (was `^20.0.0`)
- Write queue: 5k cap, ~100ms batch, fire-and-forget (in-memory cache authoritative)
- Hydration: explicit `cache.hydrate()` call, one-time, idempotent
- Cache key format: `${normFen}|${engineId}|${multipv}` (unchanged from Wave 1)
- Web bundle stays under 610,092 byte budget (actual 554,630 bytes = 541.63 KB)

## Files Changed
- `packages/core/src/cache.ts` — PersistentCacheBackend interface, AnalysisCache extensions
- `packages/core/src/cache-backend-web.ts` — NEW: IndexedDB + Noop backends
- `packages/core/src/index.ts` — Export cache-backend-web
- `packages/core/test/cache-persistent.test.ts` — NEW: 10 tests
- `packages/engine/src/orchestrator.ts` — Hydration guard
- `apps/server/src/config.ts` — CACHE_DIR config
- `apps/server/src/cache-backend.ts` — NEW: SqlitePersistentCache
- `apps/server/src/app.ts` — Wire backend init + graceful shutdown
- `apps/server/package.json` — @types/node ^22.5.0

## Open / Deferred
- SQLite LRU eviction policy (currently unbounded; `idx_accessed_at` index exists for future use)
- Web IndexedDB integration in web app (next wave)
- Cache TTL/expiration policy (not in scope for Phase 1)