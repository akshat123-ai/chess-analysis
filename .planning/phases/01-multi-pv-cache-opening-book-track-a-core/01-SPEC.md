# Phase 1: Multi-PV + Cache + Opening Book (Track A Core) — Specification

**Created:** 2026-11-25
**Ambiguity score:** 0.0825 (gate: ≤ 0.20)
**Requirements:** 4 locked

## Goal

Enable rich multi-line engine analysis (configurable MultiPV 1..5) with persistent SQLite/IndexedDB caching and offline ECO opening classification, all while preserving 100% backward compatibility and the architecture invariant of zero chess logic in `@chess/web`.

## Background

**Current state (codebase reality):**
- `@chess/engine/src/pool.ts`: `EnginePool.analyze()` accepts `AnalysisLimits` (depth/movetime/nodes) but no MultiPV support. Stockfish UCI option `MultiPV` is not managed.
- `@chess/engine/src/orchestrator.ts`: `AnalysisOrchestrator` uses in-memory `AnalysisCache` (Map-based, 1000 entries max, LRU) — no persistence across restarts.
- `@chess/core/src/cache.ts`: `AnalysisCache` keys by `normalizedFen|engineId|multipv` but `multipv` is always 1 today; only replaces if `newDepth >= existingDepth`.
- `@chess/core/src/types/index.ts`: `AnalysisResult` already has `variations?: AnalysisVariation[]` and `multipv?: number` (line count) — the schema supports Multi-PV but is unused.
- `@chess/server/src/app.ts`: SSE streaming endpoint `/api/analysis` returns quick/deep passes; no MultiPV in response, no persistent cache.
- `@chess/web`: Zero chess logic — all evaluation/classification comes from server via API.
- No ECO opening book exists anywhere in the codebase.

**Triggers for this work:**
- Users see only single-line analysis (no alternative candidate moves with scores).
- Every analysis request hits Stockfish fresh — no caching, slow repeat analysis.
- No opening names/classification in move list or review.
- Phase 1 is the foundation for Track A (engine capabilities) and feeds Milestone 2 (interactive review).

## Requirements

### 1. **Multi-PV Analysis Support**

- **Current**: Engine returns exactly one principal variation. `AnalysisLimits` has no `multipv` field. `NativeStockfishEngine` does not send `setoption name MultiPV`. `AnalysisResult.variations` is undefined. SSE stream returns single evaluation per position.
- **Target**: 
  - `AnalysisLimits` gains optional `multipv?: number` (clamped/validated `1..5`, default `1`).
  - `NativeStockfishEngine.analyze()` sends `setoption name MultiPV value <N>` before each job and **resets to `1` after** (allowlist UCI options only — never forward `engineId`, `jobId`, `retries`, `pass`).
  - `EnginePool` and `AnalysisOrchestrator` propagate `multipv` through the call chain.
  - Response uses existing `AnalysisResult.variations[]` (sorted by `multipv` index ascending 1..N) with `evaluation`, `evaluation.pv`, `bestMove` mirrored from `variations[0]` for 100% backward compatibility.
  - SSE stream includes `variations` in each position update.
  - Distinct first moves (`pv[0]`) are preserved even if lines later transpose; only deduplicate if full `pv` sequence identical (keep higher depth / lower `multipv` index).
  - Terminal positions (mate/stalemate) return single `variations` entry with `pv: []` per existing `getTerminalResult`.
  - If Stockfish returns fewer lines than requested, return what it gives.

- **Acceptance**: 
  - [ ] `pnpm test` passes for `packages/engine/test/native.test.ts`, `packages/engine/test/pool.test.ts`, `packages/engine/test/orchestrator.test.ts` with new MultiPV tests.
  - [ ] `POST /api/analysis?multipv=3` returns `variations` array of length 3 (or fewer if position has <3 legal moves), each with `move`, `score`, `depth`, `mate?`, `pv[]`.
  - [ ] `AnalysisResult.evaluation`, `bestMove`, `multipv` (numeric count) unchanged for existing consumers (`multipv=1` default).
  - [ ] Running `multipv=3` job followed by `multipv=1` (omitted) job sends `setoption name MultiPV value 1` and no non-UCI keys reach `sendCommand`.
  - [ ] Aborting a `multipv=3` job mid-search rejects with `'Job cancelled'`, writes zero cache entries, and next job starts with clean `variations`.

### 2. **Persistent Analysis Cache (SQLite Server + IndexedDB Web)**

- **Current**: In-memory `AnalysisCache` (Map, 1000 entries, LRU) in `@chess/core`. Lost on server restart. No client-side cache.
- **Target**:
  - **Unified cache interface** (`AnalysisCache` in `@chess/core` extended or wrapped) with pluggable backends.
  - **Server (`@chess/server`)**: SQLite backend (`better-sqlite3` or `node:sqlite`) with in-memory LRU write-through. Async non-blocking writes (WAL mode: `PRAGMA journal_mode = WAL`). Cap: 50,000 entries or 100 MB, 30-day TTL, LRU/oldest-accessed eviction. Key: `${normalizedFen}|${engineId}|${multipv}`. Only replace if `newDepth >= existingDepth`. Create table idempotently on startup (`CREATE TABLE IF NOT EXISTS`). No backfill of in-memory cache on boot.
  - **Web (`@chess/web`)**: IndexedDB backend for completed game analyses & position cache. Cap: 200 analyzed games or 50 MB, 30-day TTL. On `QuotaExceededError`: evict oldest games and retry once; if still full, fail silently with debug warning.
  - Write queue backup: cap pending writes at ~5,000 items; drop oldest/coalesce duplicate keys under backpressure — never block engine/SSE flow.
  - SQLite corruption/open failure: log error, quarantine/disable persistent writes, fall back seamlessly to in-memory `AnalysisCache` without crashing server.
  - Cache hit < 50ms for repeat analysis of same position at same depth.

- **Acceptance**:
  - [ ] `pnpm test` passes for `packages/core/test/cache.test.ts` (extended) and new server/web cache unit tests.
  - [ ] Server restart preserves cached position evaluations in SQLite; client reload preserves analyzed games in IndexedDB without re-running Stockfish.
  - [ ] Insert depth 18, attempt write at depth 10 → depth 18 retained; read at `minDepth=20` → cache miss.
  - [ ] Insert past configured `maxEntries` / expired TTL → LRU/TTL eviction enforces cap.
  - [ ] Simulate corrupt SQLite file / full write queue / `QuotaExceededError` → graceful fallback to in-memory cache with warning log, no server crash.
  - [ ] Repeat analysis of same position at same depth returns cached result < 50ms.

### 3. **ECO Opening Book Integration (Bundled in `@chess/core`)**

- **Current**: No opening classification anywhere. Move list shows raw SAN only.
- **Target**:
  - Bundle Lichess `chess-openings` dataset (CC0 public domain, ~3,000+ openings with ECO code, name, EPD/FEN/PGN moves) directly in `@chess/core` as a static asset (e.g., `openings.json` or generated TS module).
  - Build `Map<string, EcoEntry>` keyed by normalized 4-field FEN (handles transpositions automatically).
  - Expose pure functions (zero SQLite dependency):
    - `getEcoForFen(fen: string): EcoEntry | null` → `{ code, name, moves }`
    - `detectGameOpening(fens: string[]): (EcoEntry & { ply: number }) | null` → walks mainline plies, returns deepest/latest matched ECO entry (so UI shows opening name even mid/late game).
  - Unknown FEN → `null`; multiple ECO matches (transposition) → deterministic tie-break: prefer fewer plies (more canonical mainline) or first sorted ECO code.
  - Malformed dataset entries skipped at build time; runtime lookup never throws.
  - `< 1 ms` per ply lookup.
  - Dataset compiled/validated at build; client bundle size impact minimal (tree-shaken/lazy if needed).

- **Acceptance**:
  - [ ] `pnpm test` passes for new `packages/core/test/eco.test.ts`.
  - [ ] `getEcoForFen` returns correct ECO for Opera Game (C41), Evergreen Game (C52), Sicilian Najdorf (B90), Ruy Lopez (C60-C99).
  - [ ] Fuzz invalid/empty/unknown FENs → `null` return with zero throws.
  - [ ] `detectGameOpening` returns deepest match for a full game mainline.
  - [ ] `pnpm build` + `apps/web/test/bundle-budget.test.ts` → zero bundle budget regression.
  - [ ] ECO lookup `< 1 ms` per ply (verified in unit test).

### 4. **Boundaries & Exclusions (Architecture Invariants)**

- **Current**: Architecture invariants documented in `ARCHITECTURE.md` and `PROJECT.md`.
- **Target**: Explicitly lock the following as **out of scope for Phase 1**:
  - **No external network calls**: Do NOT add calls to Lichess Opening Explorer, Chess.com Cloud Eval, or any external API. All features work offline.
  - **No play mode changes**: `POST /api/play/move` with `UCI_LimitStrength` behavior unchanged.
  - **Zero chess logic in `@chess/web`**: All chess rules, FEN/PGN parsing, ECO matching, classification remain in `@chess/core` (and `@chess/engine`/`@chess/server`).
  - **No MultiPV state leakage**: Already covered in R1 but reiterated as invariant.
  - **Priority if cuts forced**: 1) Multi-PV + UCI isolation (must-keep), 2) Bundled ECO (keep), 3) Persistent SQLite/IndexedDB cache (first to defer).

- **Acceptance**:
  - [ ] `pnpm lint` passes with zero errors; `grep -r "chess\.js\|chessops" apps/web/src` returns no matches.
  - [ ] `pnpm typecheck` passes with zero `any` in production source (`apps/web/src/**/*.ts*`).
  - [ ] Offline Playwright run (no network) → all Phase 1 features functional.
  - [ ] Existing test baseline unchanged: core:174, engine:40, server:131, web-unit:79, web-e2e:149 all green.
  - [ ] `AnalysisResult.evaluation`, `bestMove`, numeric `multipv` intact; cancelling one subscriber of a deduplicated in-flight job does NOT abort other active subscribers.

## Boundaries

**In scope:**
- Multi-PV (1..5) support in `AnalysisLimits`, `EnginePool`, `NativeStockfishEngine`, `AnalysisOrchestrator`, SSE API, and WASM live analysis
- Unified cache interface with SQLite backend (server) and IndexedDB backend (web), async write-through, LRU/TTL eviction, caps
- Bundled ECO dataset in `@chess/core` with pure FEN-keyed lookup (`getEcoForFen`, `detectGameOpening`)
- Backward-compatible `AnalysisResult` response (`variations[]` + mirrored `evaluation`/`pv`/`bestMove`)
- Request deduplication for concurrent analysis of same position (`${normalizedFen}|${engineId}|${multipv}` with ref-counting)
- All acceptance criteria tests passing; zero regressions

**Out of scope:**
- Network calls to external opening/analysis APIs (Lichess, Chess.com, etc.) — deferred to Phase 2 (Cloud Engine Fallback)
- `POST /api/play/move` strength behavior changes — separate concern
- Chess logic in `@chess/web` — architecture invariant, never in scope
- Opening Explorer UI (search/browse openings) — Track B, Phase 4+
- Game review mode, interactive eval graph, annotation layer — Track B, Milestone 2
- Shareable analysis URLs — Phase 6
- Engine profiles (bullet/blitz/rapid/classical/analysis) — Phase 2
- SSE streaming hardening (heartbeat, progress events) — Phase 3

## Constraints

- **Performance**: SSE streaming first frame < 500ms; board interaction < 16ms frame time; cache hit < 50ms; ECO lookup < 1ms/ply.
- **Compatibility**: 100% backward compatibility for all existing API consumers (web, mobile, third-party).
- **Bundle size**: `@chess/web` initial bundle must not regress (ECO dataset tree-shaken/lazy-loaded).
- **Dependencies**: No new runtime dependencies for `@chess/core` (ECO dataset bundled as static asset). Server adds `better-sqlite3` (or uses `node:sqlite` if Node ≥ 22). Web uses native IndexedDB.
- **Platform**: Node.js ≥ 20 (for `node:sqlite` option) / browsers: Chrome 100+, Firefox 100+, Safari 15+, Edge 100+.
- **Test suite**: All existing tests must remain green; new tests added for each requirement.

## Acceptance Criteria

- [ ] **R1-A1**: `POST /api/analysis?fen=<FEN>&depth=18&multipv=3` returns `variations` array (length 3 or fewer) with `move`, `score`, `depth`, `mate?`, `pv[]` for each line.
- [ ] **R1-A2**: `AnalysisResult.evaluation`, `bestMove`, numeric `multipv` fields unchanged for `multipv=1` (default) consumers.
- [ ] **R1-A3**: `EnginePool` job with `multipv=3` followed by job without `multipv` sends `setoption name MultiPV value 1` and no non-UCI keys reach engine.
- [ ] **R1-A4**: Aborted `multipv=3` job rejects cleanly, zero cache writes, next job starts with clean state.
- [ ] **R2-A1**: Server restart → cached positions still served from SQLite; client reload → analyzed games still in IndexedDB.
- [ ] **R2-A2**: Repeat analysis same position/depth → cache hit < 50ms.
- [ ] **R2-A3**: Depth 18 stored; depth 10 write ignored; `minDepth=20` read → miss (depth 18 retained).
- [ ] **R2-A4**: Insert >50k entries or >100MB / 30d TTL → LRU/TTL eviction enforces cap.
- [ ] **R2-A5**: Corrupt SQLite / full write queue / `QuotaExceededError` → graceful fallback to in-memory, no crash, warning logged.
- [ ] **R3-A1**: `getEcoForFen` returns correct ECO for Opera Game (C41), Evergreen (C52), Najdorf (B90), Ruy Lopez (C60-C99).
- [ ] **R3-A2**: Invalid/unknown FEN → `null`, zero throws.
- [ ] **R3-A3**: `detectGameOpening` returns deepest match for full game mainline.
- [ ] **R3-A4**: `pnpm build` + bundle budget test → zero regression.
- [ ] **R3-A5**: ECO lookup < 1ms/ply in unit test.
- [ ] **R4-A1**: `pnpm lint` passes, zero `any` in `apps/web/src`, no direct chess-rule imports in web.
- [ ] **R4-A2**: Offline Playwright run → Phase 1 features work.
- [ ] **R4-A3**: All existing test counts unchanged and green.
- [ ] **R4-A4**: Concurrent duplicate request: caller A aborts, caller B receives full result.

## Edge Coverage

**Coverage:** 6/6 applicable edges resolved · 0 unresolved

| Category | Requirement | Status | Resolution / Reason |
|----------|-------------|--------|---------------------|
| adjacency | R1 | ✅ covered | Keep all distinct `pv[0]` moves even if later transpose; only deduplicate if full `pv` sequence identical (keep higher depth/lower `multipv` index). Acceptance: R1-A1, R1-A3. |
| empty | R1 | ✅ covered | Return whatever lines Stockfish gives (fewer than requested). Terminal positions: single `variations` entry with `pv: []` per `getTerminalResult`. Acceptance: R1-A1. |
| ordering | R1 | ✅ covered | Preserve Stockfish's authoritative `multipv` index order (ascending 1..N). Acceptance: R1-A1. |
| unclassified | R2 | ✅ covered | SQLite write queue cap 5k, drop oldest/coalesce on backpressure; corruption → quarantine + fallback to in-memory; IndexedDB quota → evict oldest + retry once, then silent fail with debug warning. Acceptance: R2-A4, R2-A5. |
| unclassified | R3 | ✅ covered | Unknown FEN → `null`; multiple ECO matches → prefer fewer plies (canonical) or first sorted ECO code; malformed dataset rows skipped at build. Acceptance: R3-A2, R3-A5. |
| concurrency | R4 | ✅ covered | Deduplicate in-flight by `${normalizedFen}|${engineId}|${multipv}` if `inFlightDepth >= requestedDepth`; subscriber ref-counting; abort only unsubscribes caller, underlying job aborted when refs drop to 0. Acceptance: R4-A4. |

## Prohibitions (must-NOT)

**Coverage:** 10/10 applicable prohibitions resolved · 0 unresolved

| Prohibition (must-NOT statement) | Requirement | Status | Verification / Reason |
|----------------------------------|-------------|--------|------------------------|
| `EnginePool` / `NativeStockfishEngine` MUST NOT leak `MultiPV` or non-UCI metadata (`engineId`, `jobId`, `retries`, `pass`) across consecutive jobs; every job MUST explicitly set `MultiPV` (defaulting back to `1`) and allowlist UCI options. | R1 | resolved | `test` — vitest | target: `packages/engine/test/native.test.ts`, `packages/engine/test/pool.test.ts` | Run `multipv=3` job then `multipv=1` (omitted) job; assert `setoption name MultiPV value 1` sent and no non-UCI keys reach `sendCommand`. |
| Cancelled or timed-out jobs MUST NOT resolve with partial `variations` or pollute `AnalysisCache`; `currentInfosByMultipv` MUST be cleared on `stop()`, error, and completion. | R1 | resolved | `test` — vitest | target: `packages/engine/test/native.test.ts`, `packages/engine/test/orchestrator.test.ts` | Abort active `multipv=3` job mid-search; assert rejection `'Job cancelled'`, zero cache writes, clean `variations` on next job. |
| Analysis MUST NOT mutate caller FEN/position objects, and MUST NOT collapse two PVs that start with different `pv[0]` moves even if they later transpose. | R1 | resolved | `test` — vitest | target: `packages/core/test/immutability.test.ts`, `packages/engine/test/native.test.ts` | Assert caller objects unchanged and distinct `pv[0]` lines preserved. |
| Neither SQLite nor IndexedDB cache MUST serve an entry with `depth < minDepth` or overwrite a deeper entry with a shallower one for the same `${normalizedFen}|${engineId}|${multipv}` key. | R2 | resolved | `test` — vitest | target: `packages/core/test/cache.test.ts` + server SQLite cache test | Store depth 18, attempt write at depth 10 and read at `minDepth=20`; assert depth 18 retained and `minDepth=20` misses. |
| Server SQLite cache MUST NOT exceed `50,000` entries (or `100 MB`) / `30d` TTL, and Web IndexedDB MUST NOT exceed `200` games (or `50 MB`) / `30d` TTL. | R2 | resolved | `test` — vitest | target: `packages/core/test/cache.test.ts` & server/web cache unit tests | Insert past configured `maxEntries` / expired TTL; assert LRU/TTL eviction enforces cap. |
| SQLite write queue backup, DB corruption, or IndexedDB `QuotaExceededError` MUST NOT crash the server, corrupt in-memory `AnalysisCache`, or block SSE progress. | R2 | resolved | `test` — vitest | target: server SQLite cache & web IndexedDB unit tests | Simulate corrupt SQLite file / full write queue / `QuotaExceededError`; assert graceful fallback to in-memory cache with warning log. |
| `getEcoForFen` / `detectGameOpening` MUST NOT throw on malformed FENs or unknown positions (return `null` safely). | R3 | resolved | `test` — vitest | target: `packages/core/test/fen.test.ts` + new `eco.test.ts` | Fuzz invalid/empty/unknown FENs; assert `null` return with zero throws. |
| Bundled ECO dataset MUST NOT push `@chess/web` initial bundle over the existing bundle budget (keep dataset compact/lazy or tree-shaken). | R3 | resolved | `test` — vitest | target: `apps/web/test/bundle-budget.test.ts` | Run existing bundle budget test after `pnpm build`; assert zero budget regression. |
| `@chess/web` MUST NOT implement chess legality, FEN/PGN parsing, or ECO matching directly; production files MUST have zero `any` types. | R4 | resolved | `test` — eslint + grep | target: `pnpm lint` & `apps/web/src` | `pnpm lint` passes zero errors; no direct chess-rule imports (`chess.js` / `chessops`) in `apps/web`. |
| Phase 1 Multi-PV, cache, and ECO features MUST NOT make external HTTP requests (e.g., to Lichess/Chess.com opening APIs). | R4 | resolved | `judgment` — code review + offline Playwright run | Code review: no `fetch`/`axios` to external APIs in Phase 1 code; offline Playwright run verifies features work without network. |
| `AnalysisResult.evaluation`, `bestMove`, and numeric `multipv` MUST remain intact, and cancelling one subscriber of a deduplicated in-flight job MUST NOT abort other active subscribers. | R4 | resolved | `test` — vitest | target: `packages/engine/test/orchestrator.test.ts`, `apps/web/test/components/LinesPanel.test.tsx` | Existing test suite passes unchanged; concurrent duplicate request test where caller A aborts and caller B still receives full result. |

## Ambiguity Report

| Dimension | Score | Min | Status | Notes |
|-----------|-------|-----|--------|-------|
| Goal Clarity | 0.95 | 0.75 | ✓ | Specific measurable outcome with schema details |
| Boundary Clarity | 0.90 | 0.70 | ✓ | Explicit in/out scope with cut priority |
| Constraint Clarity | 0.90 | 0.65 | ✓ | Performance budgets, compat, bundle size, deps, platform |
| Acceptance Criteria | 0.90 | 0.70 | ✓ | 18 pass/fail checkboxes across all requirements |
| **Ambiguity** | **0.0825** | **≤0.20** | **✓** | Well below gate |

Status: ✓ = met minimum, ⚠ = below minimum (planner treats as assumption)

## Interview Log

| Round | Perspective | Question summary | Decision locked |
|-------|-------------|-----------------|-----------------|
| 1 | Researcher | Multi-PV API design: `AnalysisLimits.multipv` vs separate options | Add `multipv?: number` (1..5, default 1) to `AnalysisLimits`; strict UCI allowlist & reset per job |
| 1 | Researcher | Cache layer: SQLite vs unified interface | Unified interface with pluggable backends: SQLite (server), IndexedDB (web) |
| 1 | Researcher | ECO source: Scid/PC vs Lichess dataset | Bundle Lichess `chess-openings` (CC0, ~3000) in `@chess/core` |
| 1 | Researcher | Boundaries: network calls, play mode, web chess logic | Explicit exclusions: no external APIs, no play changes, zero chess in web |
| 2 | Simplifier | Multi-PV response format: `variations` vs new field | Use existing `AnalysisResult.variations[]` + mirror `evaluation`/`pv`/`bestMove` from `variations[0]` |
| 2 | Simplifier | Cache write-through: sync vs async | Sync in-memory, async SQLite (WAL, non-blocking), graceful shutdown flush |
| 2 | Simplifier | ECO interface: simple Map vs prefix-tree | Simple `Map<string, EcoEntry>` keyed by normalized FEN; pure in `@chess/core` |
| 2 | Simplifier | Migration/backfill: backfill in-memory cache on startup | No backfill — only persist new analyses; `CREATE TABLE IF NOT EXISTS` on startup |
| 2 | Simplifier | Minimal viable scope: cut priority | 1) Multi-PV + UCI isolation (must), 2) ECO (keep), 3) Persistent cache (defer first) |
| 2 | Simplifier | Edge: adjacency (transpositions) | Keep distinct `pv[0]`; deduplicate only if full `pv` identical |
| 2 | Simplifier | Edge: empty (terminal/insufficient lines) | Return what Stockfish gives; terminal → single entry `pv: []` |
| 2 | Simplifier | Edge: ordering (equal scores) | Stockfish's authoritative `multipv` index order |
| 2 | Simplifier | Edge: cache failure/backpressure | Queue cap 5k, drop/coalesce; corruption → quarantine+fallback; quota → evict+retry |
| 2 | Simplifier | Edge: ECO unknown/malformed | `null` return; tie-break fewer plies/first code; build-time validation |
| 2 | Simplifier | Edge: concurrency dedup | Ref-counted in-flight dedup by key; abort unsubscribes caller only |

---

*Phase: 01-multi-pv-cache-opening-book-track-a-core*
*Spec created: 2026-11-25*
*Next step: /gsd-discuss-phase 1 — implementation decisions (how to build what's specified above)*