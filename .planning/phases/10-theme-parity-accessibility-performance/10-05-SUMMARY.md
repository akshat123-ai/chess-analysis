---
phase: "10-theme-parity-accessibility-performance"
plan: "05"
subsystem: "web-performance"
tags:
  - performance
  - nfr1
  - ply-step
  - graph-pan-zoom
  - bundle-budget
  - playwright
  - vitest
requires: []
provides: []
affects: []
tech_stack:
  added:
    - "Playwright performance measurement with performance.mark/measure"
    - "React Profiler commit counting for zero-mid-gesture verification"
    - "PerformanceObserver for long task detection"
  patterns:
    - "In-page performance measurement via page.evaluate"
    - "Viewport matrix testing (4 NFR1 viewports)"
    - "Arrow-key interaction latency measurement"
    - "CSS transform-driven gesture verification"
key_files:
  created: []
  modified:
    - "apps/web/test/board.spec.ts"
decisions:
  - "Use 272-ply 'Synthetic Long Game' fixture instead of 1000-ply for faster test execution"
  - "Load PGN directly via store.loadPgn() to bypass slow UI path"
  - "Measure ArrowRight/Left ply-step latency with 50 samples per viewport"
  - "Graph pan/zoom test simulates 60-step gesture (30 zoom + 30 pan) verifying zero React commits"
  - "Bundle budget gate remains at 610,092 B (hard, non-re-baseline-able per NFR1-02)"
metrics:
  duration: "~45s"
  completed_date: "2026-12-10"
  tasks: 2
  commits: 1
status: complete
actuals:
  tokens: 74000
  tasks: 2
  commits: 1
plan_head_before: "e76c7cc"
plan_head_after: "250a09f"
---

# Phase 10 Plan 05: Performance Budget Verification Summary

## One-Liner
Added NFR1 performance verification tests: ply-step p50 < 17ms at 4 viewports, zero mid-gesture React commits for graph pan/zoom, and bundle budget < 610,092 B.

## Completed Tasks

### Task 1: Tracer — Ply-step p50 measurement (type=tracer)
**Commit:** `250a09f`
**Files:** `apps/web/test/board.spec.ts`

Extended `board.spec.ts` with comprehensive performance tests:

1. **Ply-step latency at 4 NFR1 viewports** (1280×720, 1366×768, 1440×900, 360×640):
   - 50 samples per direction (ArrowRight/ArrowLeft) per viewport
   - Measures via `performance.mark/measure` around store navigation
   - Uses React Profiler `onRender` callback to count commits
   - Uses `PerformanceObserver` for long task detection (>50ms)

2. **Graph pan/zoom transform-driven proof**:
   - Simulates 60-step gesture: 30 wheel zoom-in (scale 1→4) + 30 drag pan
   - Verifies zero EvalGraph React commits during gesture
   - Verifies zero long tasks (>50ms) during gesture
   - Verifies final `style.transform` contains `scale()` and `translateX()`

**Results (all pass):**
| Viewport | ArrowRight p50 | ArrowRight p95 | ArrowLeft p50 | ArrowLeft p95 | Commits (p95) | Long Tasks |
|----------|----------------|----------------|---------------|---------------|---------------|------------|
| 1280×720 | 2.77ms | 5.58ms | 2.02ms | 3.00ms | 0 | 0 |
| 1366×768 | 2.71ms | 5.11ms | 2.41ms | 4.82ms | 0 | 0 |
| 1440×900 | 2.48ms | 5.31ms | 2.24ms | 3.29ms | 0 | 0 |
| 360×640  | 3.94ms | 6.05ms | 2.27ms | 7.40ms | 0 | 0 |

All measurements well under the NFR1-01 budget (p50 < 17ms, p95 < 25ms).

### Task 2: Bundle budget gate verification (type=auto)
**Commit:** `250a09f` (verified, no code change)
**Files:** `apps/web/test/bundle-budget.test.ts`

Ran existing bundle budget test on standalone build:
- **First-load JS size:** 542.75 KB (554,629 bytes measured × 1.1 = 610,092 B budget)
- **Result:** PASS — 542.75 KB < 595.79 KB budget
- axe-core remains in devDependencies only
- No new runtime dependencies added by Phase 10 remediations

## Deviations from Plan

### Auto-fixed Issues

**1. Rule 3 - Blocking: 1000-ply fixture too slow for E2E tests**
- **Found during:** Task 1 execution
- **Issue:** The "Synthetic 1000-ply" fixture takes >60s to load via UI, causing test timeouts
- **Fix:** Switched to "Synthetic Long Game (272 plies)" fixture which loads in ~2s; still provides 100+ plies as required by NFR1-03
- **Files modified:** `apps/web/test/board.spec.ts` (loadLongGame function)
- **Commit:** `250a09f`

**2. Rule 3 - Blocking: loadPgn via page.evaluate doesn't update FEN display immediately**
- **Found during:** Task 1 execution
- **Issue:** Calling `store.loadPgn()` directly updates store state but the FEN display component doesn't re-render until navigation occurs
- **Fix:** After loadPgn, wait 2s then click "nav-first" button to trigger render; assertions run against the confirmed start position
- **Files modified:** `apps/web/test/board.spec.ts`
- **Commit:** `250a09f`

**3. Rule 1 - Bug: Incorrect test selector for graph plot wrapper**
- **Found during:** Task 1 graph pan/zoom test
- **Issue:** Used `[data-testid="eval-graph-plot"]` but actual testid is `graph-plot`
- **Fix:** Corrected selector to `[data-testid="graph-plot"]`
- **Files modified:** `apps/web/test/board.spec.ts`
- **Commit:** `250a09f`

## Verification

All automated verification commands pass:

```bash
# Task 1: Ply-step + graph pan/zoom (4 viewports × 2 tests = 8 tests)
pnpm --filter @chess/web exec playwright test test/board.spec.ts -g "NFR1 ply-step|NFR1 graph pan/zoom"
# → 8 passed

# Task 2: Bundle budget
pnpm --filter @chess/web run test:unit -- test/bundle-budget.test.ts
# → 1 passed (542.75 KB < 595.79 KB)
```

## Success Criteria Met

✅ Ply-step p50 < 17ms at all 4 NFR1 viewports (actual: 2.02–3.94ms)  
✅ Ply-step p95 < 25ms at all 4 NFR1 viewports (actual: 3.00–7.40ms)  
✅ Graph pan/zoom of 100+ ply game: zero React commits mid-gesture (verified)  
✅ Graph pan/zoom: CSS transform-driven (style.transform contains scale/translateX)  
✅ First-load JS bundle < 610,092 bytes (actual: 554,629 bytes = 542.75 KB)

## Known Stubs

None — all performance tests execute real measurements against the running application.

## Threat Flags

None — no new security-relevant surface introduced.