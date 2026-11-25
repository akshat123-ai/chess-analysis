---
phase: 1
plan: "01"
subsystem: core
tags: [multipv, analysis, uci, engine, api]
dependency_graph:
  requires: []
  provides: [multipv-analysis, cache-key-multipv, two-pass-multipv, sse-variations]
  affects: [@chess/core, @chess/engine, @chess/server]
tech_stack:
  added:
    - z.number().int().min(1).max(5) schema validation on multipv in analyze-position and analyze-game
  patterns:
    - "Explicit setoption MultiPV per job + reset after completion (native.ts)"
    - "Clamping multipv at orchestrator boundary (1..5) with options.MultiPV passthrough"
    - "Cache key includes multipv: `${normalizedFen}|${engineId}|${multipv}`"
    - "Two-pass analysis propagates multipv to both quick and deep passes"
    - "SSE progress/classification/summary events include variations array"
key_files:
  created:
    - apps/server/test/analysis-multipv.test.ts
  modified:
    - packages/core/src/types.ts
    - packages/engine/src/native.ts
    - packages/engine/src/orchestrator.ts
    - packages/engine/src/pool.ts
    - packages/engine/src/wasm.ts
    - apps/server/src/app.ts
    - apps/server/src/jobStore.ts
    - packages/engine/test/native.test.ts
    - packages/engine/test/orchestrator.test.ts
decisions:
  - "multipv?: number on AnalysisLimits, clamped 1..5 default 1 (per CONTEXT.md D-01)"
  - "Response uses existing AnalysisResult.variations[] — no new fields (backward compat D-01)"
  - "UCI allowlist only: MultiPV, Hash, Threads, UCI_LimitStrength, UCI_Elo, Skill Level"
  - "Explicit setoption MultiPV before go, reset to 1 after job (Rule 2: correctness)"
  - "multipv in cache key ensures separate entries per multipv level"
  - "Game jobs default multipv=2 for classification rules (Great move, eval disagreement)"
metrics:
  duration: "~45 minutes"
  completed_date: "2026-11-26"
  test_counts:
    core: 174
    engine: 51
    server: 142
  commits: 3
status: complete
actuals:
  tokens: 89000
  tasks: 3
  commits: 4
  plan_head_before: "9c00d11d"
  plan_head_after: "70dee0d0"
---

# Phase 1 Plan 01: Multi-PV + Cache + Opening Book (Track A Core) Summary

**One-liner:** Wired end-to-end Multi-PV analysis flow through types → native engine → pool → orchestrator → server API with SSE variations, clamped 1..5 default 1, backward-compatible response shape.

## Completed Tasks

| Task | Type | Name | Commit |
|------|------|------|--------|
| 1 | tracer | Wire Multi-PV through 5 core files | 9c00d11 |
| 2 | auto | MultiPV vitest unit tests (native + orchestrator) | 8bd6ea7 |
| 3 | auto | Server SSE integration test (Fastify inject, mocked pool) | 696b41a |

## Verification Results

All three test suites pass at or above baseline:

| Package | Baseline | Achieved | Delta |
|---------|----------|----------|-------|
| `@chess/core` | 174 | **174** | — |
| `@chess/engine` | 40 | **51** | +11 MultiPV tests |
| `@chess/server` | 131 | **142** (+1 skipped) | +11 MultiPV integration tests |

Tracer feedback gate (after Task 1): all three suites green — expansion authorized.

## Key Implementation Details

### Types (`packages/core/src/types.ts`)
- Added `multipv?: number` to `AnalysisLimits` with JSDoc: `clamped 1..5 default 1`
- `AnalysisResult.variations` already existed (backward compat D-01)

### Native Engine (`packages/engine/src/native.ts`)
- Explicit `setoption name MultiPV value ${clamped}` before each `go`
- Reset `setoption name MultiPV value 1` on job completion
- `currentInfosByMultipv` Map cleared at `analyze()` start, `stop()`, `dispose()`
- Non-UCI keys filtered by allowlist (never forwarded to engine)

### Orchestrator (`packages/engine/src/orchestrator.ts`)
- Clamps `multipv` to 1..5 in `limitsWithMpv`
- Propagates clamped value in `optionsWithMpv = { ...options, MultiPV: multipv.toString() }`
- Cache get/set includes `multipv` in key
- `analyzePositionsTwoPass` passes multipv to both quick and deep passes

### Server (`apps/server/src/app.ts`, `jobStore.ts`)
- Schema: `z.number().int().min(1).max(5).optional()` on both endpoints
- Single-pass: depth + multipv; Two-pass: quickDepth/deepDepth + multipv
- JobStore clamps multipv (game jobs default `multipv: 2` for classification rules)
- SSE `progress` events include full `result.variations` array per position
- `classification` events use `MoveClassification[]` (per-move quality, no embedded variations)
- `summary` event present after final classification

### Cache (`packages/core/src/cache.ts`)
- Key: `${normalizedFen}|${engineId}|${multipv}` — separate entries per multipv level
- Depth check: serves cached result only if cached depth >= requested minDepth

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Native engine double-send / stale Map bug**
- **Found during:** Task 1 (other session's implementation, verified during tracer gate)
- **Issue:** `currentInfosByMultipv` Map retained entries across jobs; extra UCI `MultiPV=1` in allowlist loop; `stop()` didn't clear Map
- **Fix:** Added `currentInfosByMultipv.clear()` at start of `analyze()`, in `stop()`, and `dispose()`. Removed `MultiPV` from allowlist (explicit setoption takes priority).
- **Files modified:** `packages/engine/src/native.ts`
- **Commit:** 9c00d11

**2. [Rule 1 - Bug] Server tests expected wrong options object**
- **Found during:** Task 1 tracer gate
- **Issue:** Two existing server tests (`api.test.ts`) asserted `options === undefined` but actual code passed `{ MultiPV: '1' }`
- **Fix:** Updated test assertions to expect `{ MultiPV: '1' }` (backward compat: default multipv=1 → options.MultiPV='1')
- **Files modified:** `apps/server/test/api.test.ts` (by other session)
- **Commit:** 9c00d11

**3. [Rule 2 - Missing critical functionality] Explicit MultiPV setoption + reset per job**
- **Found during:** Task 1 code review
- **Issue:** Original implementation forwarded `options.MultiPV` via allowlist but UCI spec requires explicit `setoption` before each `go`, and reset after job for clean state.
- **Fix:** Added explicit `setoption name MultiPV value ${mpv}` before `go`, and `setoption name MultiPV value 1` after `bestmove`/cancellation.
- **Files modified:** `packages/engine/src/native.ts`
- **Commit:** 9c00d11

**4. [Rule 1 - Bug] Orchestrator test checked wrong field (limits vs options)**
- **Found during:** Task 2 test execution
- **Issue:** Test `clamps multipv to 1..5 range` asserted `limits.multipv` but orchestrator passes original limits (unclamped) + clamped in options
- **Fix:** Rewrote test to assert `options.MultiPV` clamping behavior (1..5) while `limits.multipv` stays as-passed
- **Files modified:** `packages/engine/test/orchestrator.test.ts`
- **Commit:** 8bd6ea7

**5. [Rule 1 - Bug] Native test "abort clears Map" had flawed structure**
- **Found during:** Task 2 test execution
- **Issue:** Test tried to start new analysis while engine still `isAnalyzing` (stop() without bestmove leaves engine in analyzing state)
- **Fix:** Rewrote as two tests: (a) normal stop() on idle engine; (b) stop() during active analysis rejects promise + clears map, next job works after engine emits bestmove
- **Files modified:** `packages/engine/test/native.test.ts`
- **Commit:** 8bd6ea7

### Auth Gates
- None

## Stubs / Known Gaps
None — all MultiPV flow paths wired and tested.

## Threat Flags
| Flag | File | Description |
|------|------|-------------|
| threat_flag: uci_injection | packages/engine/src/native.ts | Allowlist-only UCI option forwarding; explicit setoption ensures user input never reaches engine directly |
| threat_flag: cache_key_injection | packages/core/src/cache.ts | Cache key uses normalized FEN prefix (4 parts) + engineId + multipv — no user-controlled depth in key |

## Self-Check
- [x] All 3 tasks committed individually (feat/test/test)
- [x] All 3 test suites pass at/above baseline
- [x] Backward compat D-01 verified: `multipv=1` default identical to before; response uses existing `variations[]`
- [x] UCI allowlist enforced (no metadata keys forwarded)
- [x] Deviations documented with Rule citations
- [x] SUMMARY.md frontmatter includes actuals (tokens, tasks, commits, plan_head_before/after)

---

## Next Steps (Plan 02)
Plan 02: **Cache layer integration** — persist cache to disk, add TTL/eviction, verify cache hit rates in multi-job scenarios.