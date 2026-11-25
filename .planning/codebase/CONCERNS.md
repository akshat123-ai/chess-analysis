# Codebase Concerns

**Analysis Date:** 2026-11-25

## Tech Debt

### 1. Engine Pool — Console.error in Production Code
- **Issue:** `packages/engine/src/pool.ts:158` uses `console.error('Engine error in pool:', err)` for error handling in the engine pool
- **Files:** `packages/engine/src/pool.ts:158`
- **Impact:** Production errors go to stdout instead of structured logging; no context enrichment; makes debugging harder in production
- **Fix approach:** Replace with the error reporter pattern used in `apps/server/src/errorReporter.ts` (ConsoleErrorReporter) or inject a logger interface

### 2. Classification Rules — Magic Numbers and Hardcoded Thresholds
- **Issue:** `packages/core/src/classification/rules.ts` (338 lines) contains numerous hardcoded thresholds with minimal documentation (e.g., `BRILLIANT_THRESHOLD = 0.95`, `BEST_MOVE_WINPCT_DIFF = 1.5`, `GREAT_WINPCT_DIFF = 5`, `INACCURACY_WINPCT_LOSS = 10`, `MISTAKE_WINPCT_LOSS = 20`, `BLUNDER_WINPCT_LOSS = 30`, material sacrifice bonuses, etc.)
- **Files:** `packages/core/src/classification/rules.ts`
- **Impact:** Difficult to tune classification behavior; thresholds are not configurable at runtime; changes require code modification and rebuild
- **Fix approach:** Move all thresholds to `ClassificationConfig` (already partially exists in `config.ts:49`); make config fully configurable via environment or API; add unit tests for boundary conditions

### 3. Engine Pool — Console.error in Scripts
- **Issue:** Multiple test files and scripts use `console.log`/`console.error` for output (e.g., `packages/engine/scripts/measure-engine.ts:11,30,34`, `packages/core/src/cli.ts:7,14,19,21,29`)
- **Files:** Various test files and scripts
- **Impact:** Inconsistent output handling; cannot control verbosity; test output mixes with actual output
- **Fix approach:** Use a proper logging framework (pino, winston) or structured test reporters; reserve console only for CLI entry points

### 4. Web Store — Massive Single Zustand Store
- **Issue:** `apps/web/src/store/chessStore.ts` is 924 lines with 50+ action methods, mixing UI state, game state, analysis state, play mode, preferences, and live WASM state
- **Files:** `apps/web/src/store/chessStore.ts`
- **Impact:** Violates single responsibility; difficult to test in isolation; state updates cause unnecessary re-renders; tight coupling between unrelated features
- **Fix approach:** Split into domain-specific stores: `useGameStore`, `useAnalysisStore`, `usePlayStore`, `usePreferencesStore`, `useLiveWasmStore`; use selectors to prevent over-fetching

### 5. Job Store — In-Memory Only with No Persistence
- **Issue:** `apps/server/src/jobStore.ts` stores all jobs in memory (`Map<string, JobState>`) with TTL-based cleanup; no persistence across restarts
- **Files:** `apps/server/src/jobStore.ts:67`
- **Impact:** Server restart loses all in-progress and completed jobs; no horizontal scaling possible; memory grows with concurrent jobs
- **Fix approach:** Add Redis backend for job persistence; implement job checkpointing; support horizontal scaling with distributed locking

### 6. Server App — Global Singletons for Pool/Orchestrator/Cache
- **Issue:** `apps/server/src/app.ts:21-24` uses module-level `let pool: EnginePool | null = null`, `orchestrator`, `jobStore`, `cache` — global mutable state
- **Files:** `apps/server/src/app.ts:21-24`
- **Impact:** Makes testing difficult (hard to isolate); prevents running multiple server instances in same process; state leaks between tests
- **Fix approach:** Use Fastify's `decorate` or dependency injection container; instantiate per-request or per-server lifecycle; add `resetForTesting()` functions

---

## Known Bugs

### 1. Engine Pool — Race Condition in Worker Restart Logic
- **Symptoms:** Under high load, engine pool may spawn duplicate workers or lose track of active analyses
- **Files:** `packages/engine/src/pool.ts:100-160` (acquire/release logic), `pool.ts:170-220` (restart logic)
- **Trigger:** Concurrent `acquire()` calls when a worker crashes during analysis; `release()` called on already-released worker
- **Workaround:** Pool size defaults to 2; reduces but doesn't eliminate contention
- **Fix approach:** Add mutex/lock around worker lifecycle operations; use atomic state transitions; add integration test for crash-under-load scenario

### 2. Classification — Win Percent Calculation Edge Cases
- **Symptoms:** `winPercentFromCp` in `packages/core/src/classification/winPercent.ts` may produce unexpected results for extreme centipawn values (> 3000) or mate scores
- **Files:** `packages/core/src/classification/winPercent.ts`, `packages/core/src/classification/rules.ts`
- **Trigger:** Engine returns mate scores or very high cp values (> 2000); classification thresholds assume normal cp range
- **Workaround:** Classification treats mate as special case but win% conversion may be inaccurate
- **Fix approach:** Add explicit handling for mate scores in winPercent conversion; clamp cp values to reasonable range before sigmoid; add property-based tests for edge cases

### 3. PGN Parser — Variant Handling Limited
- **Symptoms:** `packages/core/src/pgn.ts` throws `UnsupportedVariantError` for non-standard variants; no fallback for Chess960, King of the Hill, etc.
- **Files:** `packages/core/src/pgn.ts:15-25`, `packages/core/src/pgn.ts:80-100`
- **Trigger:** Importing PGN from Lichess/Chess.com with variant tag `[Variant "Crazyhouse"]` etc.
- **Workaround:** User must filter variants before import
- **Fix approach:** Add variant detection and graceful degradation; support at least Chess960; document supported variants

### 4. Web Store — Undo/Redo Uses Private `_undoneChildren` Property
- **Symptoms:** `apps/web/src/store/chessStore.ts:666, 670, 686-688` adds `_undoneChildren` to `PlyNode` which is not in the type definition
- **Files:** `apps/web/src/store/chessStore.ts:666, 670, 686-688`
- **Trigger:** User clicks undo then redo; TypeScript may not catch this at compile time due to type assertion
- **Workaround:** Currently works at runtime but is fragile
- **Fix approach:** Add `_undoneChildren?: PlyNode[]` to `PlyNode` type in `@chess/core`; or use a separate Map for undone nodes

### 5. Engine Pool — Stale `invocationsByPass` Counter
- **Symptoms:** `packages/engine/src/pool.ts:173` initializes `invocationsByPass = { quick: 0, deep: 0 }` but never increments it in the visible code path
- **Files:** `packages/engine/src/pool.ts:173`, `packages/engine/src/pool.ts:287` (exposed in metrics)
- **Trigger:** Metrics endpoint reports 0 for both quick and deep pass invocations
- **Workaround:** None
- **Fix approach:** Increment counters in `acquire()` or `analyze()` based on pass type; verify metrics output

---

## Security Considerations

### 1. External Process Execution — Stockfish Binary Path
- **Risk:** `apps/server/src/config.ts:14-18` allows `STOCKFISH_PATH` environment variable to specify arbitrary binary path; no validation that the binary is actually Stockfish
- **Files:** `apps/server/src/config.ts:14-18`, `packages/engine/src/native.ts:1-50`
- **Current mitigation:** Default path points to local engine directory; process runs as same user as server
- **Recommendations:** Validate binary signature/checksum on startup; run Stockfish in container/sandbox; restrict `STOCKFISH_PATH` to allowlisted directories; drop privileges for engine process

### 2. External API Calls — SSRF Protection in Importers
- **Risk:** `apps/server/src/importers/fetcher.ts:108-146` fetches from user-supplied URLs (Lichess/Chess.com game URLs); redirect handling allows same-host redirects but validates hostname
- **Files:** `apps/server/src/importers/fetcher.ts:108-146`, `apps/server/src/importers/lichess.ts:15-30`, `apps/server/src/importers/chesscom.ts`
- **Current mitigation:** Hostname allowlist (`lichess.org`, `www.lichess.org`, `api.chess.com`); manual redirect handling with hostname validation; `redirect: 'manual'` prevents silent redirects
- **Recommendations:** Add URL scheme validation (http/https only); block private IP ranges (10.x, 172.16-31.x, 192.168.x, 169.254.x, 127.x); add request timeout enforcement (already 10s); consider egress firewall rules

### 3. Input Validation — PGN/FEN Size Limits
- **Risk:** `apps/server/src/config.ts:25, 34` sets `MAX_BODY_LIMIT = 5MB` and `IMPORT_MAX_BYTES = 5MB`; large PGNs could cause memory pressure during parsing
- **Files:** `apps/server/src/config.ts:25, 34`, `apps/server/src/routes/import.ts:31-33`, `packages/core/src/pgn.ts`
- **Current mitigation:** Body size limits; streaming parser in fetcher; PGN parser processes game by game
- **Recommendations:** Add per-game size limit; add parsing depth/time limits; consider streaming PGN parser for very large files

### 4. SSE Connections — No Authentication/Authorization
- **Risk:** `apps/server/src/app.ts:500-530` EventSource connections for job progress use job ID only; no auth token validation on SSE endpoint
- **Files:** `apps/server/src/app.ts:500-530`, `apps/server/src/jobStore.ts:356`
- **Current mitigation:** Job IDs are UUIDv4 (unguessable); IP-based rate limiting on job creation
- **Recommendations:** Add signed job tokens or JWT for SSE access; validate job ownership on SSE connect; add `SSE_MAX_CONCURRENT_PER_IP` (already configured at 5)

### 5. Error Reporting — Potential Secret Leakage in Logs
- **Risk:** `apps/server/src/errorReporter.ts:14-21` logs full error stack and context; `apps/server/src/config.ts:78-92` attempts to redact secrets but may miss edge cases
- **Files:** `apps/server/src/errorReporter.ts`, `apps/server/src/config.ts:78-92`
- **Current mitigation:** Config validation redacts known secret env vars (`LICHESS_TOKEN`, `METRICS_TOKEN`) from error messages
- **Recommendations:** Add structured logging with explicit field allowlist; sanitize all context objects before logging; add integration test for secret redaction

### 6. WebSocket/Worker — WASM Engine Loads from Public Path
- **Risk:** `packages/engine/src/wasm.ts:19` loads worker from `/stockfish.js` — assumes file served from public directory; no integrity check
- **Files:** `packages/engine/src/wasm.ts:19`
- **Current mitigation:** Served from same origin; Next.js public folder
- **Recommendations:** Add Subresource Integrity (SRI) hash for WASM binary; serve with `Cross-Origin-Embedder-Policy: require-corp`; verify WASM module checksum on load

---

## Performance Bottlenecks

### 1. Classification — O(n²) Move Classification for Long Games
- **Problem:** `packages/core/src/classification/classify.ts: classifyMove` called per move; `summarizeGame` iterates all moves again; `findCriticalPlies` does another pass
- **Files:** `packages/core/src/classification/classify.ts`, `packages/core/src/classification/summary.ts:145`
- **Cause:** 200-ply game: classification.ts (1190-line test) shows `golden-classification.test.ts:232` takes ~50-100ms per game
- **Improvement path:** Memoize `getContext` results per FEN; batch classify moves; use incremental summary updates; profile with 500+ ply games

### 2. Engine Pool — Serial Queue Per Engine Limits Throughput
- **Problem:** `packages/engine/src/pool.ts` uses single queue per worker; `ENGINE_POOL_SIZE` defaults to 2; no batching of positions
- **Files:** `packages/engine/src/pool.ts:50-100`, `apps/server/src/config.ts:19`
- **Cause:** UCI protocol is request-response; each position waits for previous to complete
- **Improvement path:** Increase pool size based on CPU cores; implement MultiPV to get multiple lines per analysis; add position batching for same-FEN requests; consider persistent analysis sessions

### 3. Job Store — Linear Scan for Active Job Count
- **Problem:** `apps/server/src/jobStore.ts:90-98` iterates all jobs to count active ones; O(n) on every job creation
- **Files:** `apps/server/src/jobStore.ts:90-98, 122-130`
- **Cause:** `Map` iteration; no separate counter for active jobs
- **Improvement path:** Maintain `activeJobCount` counter incremented/decremented on status change; O(1) check

### 4. Web Store — Full Tree Re-renders on Path Change
- **Problem:** `apps/web/src/store/chessStore.ts:300-327` `goToPath` replaces entire `positionCounts` Map and triggers re-render of all components subscribed to store
- **Files:** `apps/web/src/store/chessStore.ts:300-327, 143-148` (zustand create)
- **Cause:** Zustand store is single object; no selector granularity; `positionCounts` is new Map on every navigation
- **Improvement path:** Split store; use shallow equality selectors; memoize `positionCounts` computation; virtualize move list

### 5. PGN Parsing — No Streaming for Large Files
- **Problem:** `packages/core/src/pgn.ts` uses `@mliebelt/pgn-parser` which loads entire PGN into memory
- **Files:** `packages/core/src/pgn.ts:1-252`, `packages/core/test/fuzz-pgn-fen.test.ts:281`
- **Cause:** Parser API is synchronous and blocking
- **Improvement path:** Add streaming PGN parser for imports > 1MB; parse games incrementally; add progress callbacks for UI

---

## Fragile Areas

### 1. Engine Pool — Worker Lifecycle Management
- **Files:** `packages/engine/src/pool.ts:80-160, 170-220`
- **Why fragile:** Complex state machine (idle → analyzing → ready → crashed → restarting); multiple async operations in flight; `AbortController` signals interact with worker promises; restart logic has 5+ retry attempts with exponential backoff
- **Safe modification:** Add integration tests for: crash during analysis, rapid acquire/release, concurrent restarts, shutdown during analysis; use deterministic fake timers in tests
- **Test coverage:** `packages/engine/test/pool.test.ts:268` lines — good unit coverage but missing chaos/integration tests

### 2. Classification Rules — Threshold Interdependencies
- **Files:** `packages/core/src/classification/rules.ts:1-338`, `packages/core/src/classification/config.ts:49`
- **Why fragile:** 20+ thresholds interact non-linearly; changing one threshold (e.g., `BEST_MOVE_WINPCT_DIFF`) affects brilliant/great/best/good/inaccuracy boundaries; no automated verification of classification distribution
- **Safe modification:** Run `golden-classification.test.ts` and `classification-drills.test.ts` after any threshold change; add classification distribution tests (expected % of each class)
- **Test coverage:** `classification.test.ts:1190`, `golden-classification.test.ts:508`, `classification-drills.test.ts:286` — extensive but tests specific positions, not distribution properties

### 3. PGN Parser — External Dependency on @mliebelt/pgn-parser
- **Files:** `packages/core/src/pgn.ts:1`, `packages/core/package.json:22`
- **Why fragile:** Single external dependency for critical parsing; version updates may break API; variant support limited to what library provides; no fallback parser
- **Safe modification:** Pin exact version; add wrapper interface for parser abstraction; maintain fork if upstream abandoned
- **Test coverage:** `pgn.test.ts:46`, `pgn-advanced.test.ts:159`, `fuzz-pgn-fen.test.ts:281`

### 4. Native Engine — UCI Protocol Parsing
- **Files:** `packages/engine/src/uci.ts:1-127`, `packages/engine/src/native.ts:50-150`
- **Why fragile:** Line-based protocol parsing; handles `info`, `bestmove`, `option` messages; must handle partial lines, buffering, engine restarts; Stockfish version differences in output format
- **Safe modification:** Add protocol conformance tests; test with multiple Stockfish versions; add fuzzing for malformed engine output
- **Test coverage:** `uci.test.ts:160`, `native.test.ts:84` (mocked)

### 5. Web Store — Cross-Feature State Coupling
- **Files:** `apps/web/src/store/chessStore.ts:1-924`
- **Why fragile:** 50+ actions mutate overlapping state slices; `makeMove` triggers play mode logic (line 369); `startServerAnalysis` stops live WASM (line 405); `loadPgn` clears 15+ fields (lines 232-247); implicit dependencies between features
- **Safe modification:** Split store per feature; add integration tests for cross-feature flows (play mode + analysis, undo + preview, etc.)
- **Test coverage:** No dedicated store tests found; tested via E2E (playwright)

---

## Scaling Limits

### 1. Engine Pool — Fixed Pool Size
- **Current capacity:** `ENGINE_POOL_SIZE` default 2 (configurable up to 32)
- **Limit:** Each worker processes one position at a time; 2 workers = ~2 positions/second at depth 18
- **Scaling path:** Increase `ENGINE_POOL_SIZE` to match CPU cores; implement position batching; add horizontal scaling with multiple server instances + Redis job queue

### 2. Job Store — In-Memory Map
- **Current capacity:** Default `JOB_TTL_MS = 5 min`, `maxCompletedJobs = 20`
- **Limit:** Memory grows with concurrent jobs; single-server only; no persistence
- **Scaling path:** Redis-backed job store; distributed job queue (BullMQ, etc.); job checkpointing for recovery

### 3. SSE Connections — Per-IP and Global Limits
- **Current capacity:** `SSE_MAX_CONCURRENT_PER_IP = 5`, global `maxGlobalConcurrent = 20`
- **Limit:** Each SSE connection holds Node.js event loop resources; no WebSocket upgrade
- **Scaling path:** Migrate to WebSockets for bidirectional; add connection pooling; use load balancer with sticky sessions

### 4. Analysis Cache — LRU with Fixed Size
- **Current capacity:** `CACHE_SIZE = 1000` entries default (max 50000)
- **Limit:** In-memory only; lost on restart; no sharing between servers
- **Scaling path:** Redis cache with TTL; cache warming for popular positions; distributed cache invalidation

---

## Dependencies at Risk

### 1. @mliebelt/pgn-parser — Single Maintainer, Low Activity
- **Risk:** Package has ~50k weekly downloads but single maintainer; last release 2023; no TypeScript types included (uses `@types` from DefinitelyTyped)
- **Impact:** PGN parsing is core functionality; breaking changes would block imports
- **Migration plan:** Maintain internal fork; evaluate `chessops` PGN parsing (already a dev dependency); add adapter pattern for parser swap

### 2. chess.js — Core Move Generation/Validation
- **Risk:** Version 1.4.0 (2023); widely used but major version 1.x; potential breaking changes in v2
- **Impact:** Position validation, move generation, FEN parsing all depend on this
- **Migration plan:** Pin version; add integration tests for critical paths; evaluate `chessops` as alternative (already in devDependencies)

### 3. Stockfish Binary — External Runtime Dependency
- **Risk:** Engine requires Stockfish binary at specific path; version mismatches cause UCI protocol issues; no auto-download in production
- **Impact:** Server fails to start if binary missing; analysis fails silently if version incompatible
- **Migration plan:** Add health check endpoint that verifies engine responds to `uci`/`isready`; bundle known-good binary in Docker image; add version compatibility matrix

### 4. fast-check — Property-Based Testing Only in Dev
- **Risk:** Used in `classification.test.ts` for property tests; not a runtime dependency
- **Impact:** Low — only affects test reliability
- **Migration plan:** Pin version; monitor for breaking changes in arbitrary/FC APIs

---

## Missing Critical Features

### 1. Health Check / Readiness Endpoint
- **Problem:** No `/health` or `/ready` endpoint for Kubernetes/Docker health checks
- **Blocks:** Production deployment with proper orchestration; zero-downtime deployments
- **Files:** `apps/server/src/app.ts` — missing route

### 2. Structured Logging with Correlation IDs
- **Problem:** `console.error`/`console.log` throughout; no request ID propagation; no structured JSON logs
- **Blocks:** Debugging production issues; log aggregation (Datadog, Loki, etc.)
- **Files:** `packages/engine/src/pool.ts:158`, `apps/server/src/errorReporter.ts`

### 3. Authentication / Authorization
- **Problem:** No auth on any endpoint; all API calls anonymous
- **Blocks:** Multi-tenant deployment; rate limiting per user; paid tiers
- **Files:** `apps/server/src/routes/*.ts` — no auth middleware

### 4. API Versioning
- **Problem:** Routes at `/api/*` with no version prefix
- **Blocks:** Breaking changes to API contract; client migration
- **Files:** `apps/server/src/routes/import.ts:50`, `apps/server/src/routes/play.ts:15`

### 5. Request/Response Validation for Internal Types
- **Problem:** Zod schemas only for incoming requests; internal types (AnalysisResult, MoveClassification) not validated at boundaries
- **Blocks:** Catching engine output changes; defensive programming
- **Files:** `apps/server/src/routes/*.ts`, `packages/core/src/types/index.ts`

---

## Test Coverage Gaps

### 1. Engine Pool — Crash Recovery Under Load
- **What's not tested:** Multiple simultaneous worker crashes; rapid acquire/release during restart; queue backpressure when all workers down
- **Files:** `packages/engine/test/pool.test.ts:268`
- **Risk:** Production crashes cause job loss or stuck queue
- **Priority:** High

### 2. Classification — Property-Based Tests for Threshold Boundaries
- **What's not tested:** Exhaustive boundary testing for all 20+ thresholds; classification distribution invariants (e.g., "blunder % should be < 5% for GM games")
- **Files:** `packages/core/test/classification.test.ts:1190` (has fast-check but limited to winPercent functions)
- **Risk:** Threshold changes produce unexpected classification shifts
- **Priority:** High

### 3. PGN Import — Malformed/Adversarial Input
- **What's not tested:** PGN with invalid moves, missing tags, huge variations, encoding attacks, zip bombs (via multipart)
- **Files:** `packages/core/test/pgn.test.ts:46`, `pgn-advanced.test.ts:159`, `fuzz-pgn-fen.test.ts:281`
- **Risk:** DoS via malicious PGN; crashes on edge cases
- **Priority:** Medium

### 4. Web Store — State Machine Invariants
- **What's not tested:** Undo/redo stack consistency; preview + variation interaction; play mode + analysis conflict; concurrent mutations
- **Files:** No dedicated store tests; only E2E via playwright
- **Risk:** UI state corruption; lost moves; analysis/play mode conflicts
- **Priority:** High

### 5. Server — Integration Tests for Full Flow
- **What's not tested:** PGN import → analysis → classification → SSE progress → completion; play mode with engine; cancel/restart flows
- **Files:** `apps/server/test/` — directory doesn't exist
- **Risk:** End-to-end regressions; API contract drift
- **Priority:** High

### 6. WASM Engine — Browser Compatibility
- **What's not tested:** Worker termination on page unload; memory pressure handling; cross-origin isolation requirements; mobile browser limits
- **Files:** `packages/engine/test/placeholder.test.ts:5` (only placeholder)
- **Risk:** Silent failures in production browsers
- **Priority:** Medium

---

*Concerns audit: 2026-11-25*