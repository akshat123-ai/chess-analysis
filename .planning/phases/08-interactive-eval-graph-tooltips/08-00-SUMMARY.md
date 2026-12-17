---
phase: 08-interactive-eval-graph-tooltips
plan: 00
subsystem: test-infrastructure + design-tokens
tags: [wave-0, test-stubs, design-tokens, nyquist, css-vars]
dependency_graph:
  requires: []
  provides:
    - "Phase 8 test infrastructure for Nyquist sampling"
    - "Design tokens for classification and graph colors (dark/light/prefers-color-scheme)"
    - "Stub components (EvalGraphTooltip, useGraphViewport) for import resolution"
  affects:
    - "apps/web/src/components/EvalGraph.tsx"
    - "apps/web/src/components/EvalGraphTooltip.tsx"
    - "apps/web/src/hooks/useGraphViewport.ts"
    - "apps/web/src/styles/tokens.css"
tech_stack:
  added: []
  patterns: [vitest-it-skip-stubs, css-design-tokens, react-portal-stub]
key_files:
  created:
    - "tests/useGraphViewport.test.ts"
    - "tests/EvalGraph.zoom.test.tsx"
    - "tests/EvalGraph.navigation.test.tsx"
    - "tests/EvalGraph.markers.test.tsx"
    - "tests/EvalGraphTooltip.test.tsx"
    - "tests/EvalGraphTooltip.collision.test.tsx"
    - "tests/e2e/eval-graph-tooltip.spec.ts"
    - "tests/tokens.no-hex.test.ts"
    - "apps/web/test/useGraphViewport.test.ts"
    - "apps/web/test/EvalGraph.zoom.test.tsx"
    - "apps/web/test/EvalGraph.navigation.test.tsx"
    - "apps/web/test/EvalGraph.markers.test.tsx"
    - "apps/web/test/EvalGraphTooltip.test.tsx"
    - "apps/web/test/EvalGraphTooltip.collision.test.tsx"
    - "apps/web/test/tokens.no-hex.test.ts"
    - "apps/web/test/e2e/eval-graph-tooltip.spec.ts"
    - "apps/web/src/components/EvalGraphTooltip.tsx"
    - "apps/web/src/hooks/useGraphViewport.ts"
  modified:
    - "apps/web/src/styles/tokens.css"
decisions:
  - "Test files created in both tests/ (root) and apps/web/test/ (vitest include pattern)"
  - "Minimal stub components created to resolve test imports (Rule 2 deviation)"
  - "EvalGraphTooltip stub uses ReactDOM.createPortal with basic positioning (full collision flip in Wave 1)"
  - "useGraphViewport stub implements ref-driven transform pattern from RESEARCH.md §Pattern 1"
metrics:
  duration: 12m
  completed: "2026-12-06"
status: complete
actuals:
  tokens: 8500
  tasks: 2
  commits: 2
---

# Phase 08 Plan 00: Wave 0 Test Stubs + Design Tokens Summary

**One-liner:** Created 8 test stub files for Nyquist validation gates and added Phase 8 classification/graph design tokens to tokens.css (dark, light, prefers-color-scheme variants).

## Tasks Completed

| Task | Name | Files |
|------|------|-------|
| 1 | Create test stubs for all Phase 8 components | tests/*.test.ts/tsx, tests/e2e/*.spec.ts, apps/web/test/*.test.ts/tsx |
| 2 | Add Phase 8 classification + graph tokens to tokens.css | apps/web/src/styles/tokens.css |

## Test Files Created

### Wave 0 Unit Test Stubs (it.skip() pattern)
- **tests/useGraphViewport.test.ts** — R6-01 (pan), R6-02 (zoom), NFR1-03 (no re-render) — 5 tests
- **tests/EvalGraph.zoom.test.tsx** — R6-02 zoom controls — 3 tests
- **tests/EvalGraph.navigation.test.tsx** — R6-03 click navigation — 4 tests
- **tests/EvalGraph.markers.test.tsx** — R6-04 markers + declutter — 4 tests
- **tests/EvalGraphTooltip.test.tsx** — R7-01/R7-02 tooltip content — 5 tests
- **tests/EvalGraphTooltip.collision.test.tsx** — R7-03 collision flip — 4 tests
- **tests/e2e/eval-graph-tooltip.spec.ts** — E2E happy path — 5 tests
- **tests/tokens.no-hex.test.ts** — R12-02 no hardcoded hex — 3 tests

All test files also copied to `apps/web/test/` (vitest include pattern) and `apps/web/test/e2e/` (Playwright testDir).

### Design Tokens Added to tokens.css

Three blocks added:

1. **`:root`** (dark theme default) — lines 124–141:
   - `--class-brilliant` through `--class-book` (11 classification tokens)
   - `--graph-curve`, `--graph-curve-area`, `--graph-cursor`, `--graph-marker-ring` (4 graph tokens)

2. **`[data-theme="light"]`** — lines 192–209:
   - Same 15 tokens with light-theme values

3. **`@media (prefers-color-scheme: light)`** — lines 241–258:
   - Same 15 tokens with light-theme values

### Stub Components Created (Rule 2 deviation)

- **`apps/web/src/components/EvalGraphTooltip.tsx`** — Minimal portal stub for import resolution. Full collision-aware positioning in Wave 1.
- **`apps/web/src/hooks/useGraphViewport.ts`** — Ref-driven transform stub per RESEARCH.md §Pattern 1. Full gesture handling in Wave 1.

## Verification

- [x] `pnpm test:unit -- --run` exits 0 (33 passed files, 7 skipped files; 309 passed tests, 28 skipped tests)
- [x] Each test file contains declared `it.skip()` test names
- [x] No test file blocks the suite (all skipped)
- [x] `pnpm test:unit -- --run test/tokens.no-hex.test.ts` passes (3 skipped)
- [x] tokens.css contains all Phase 8 tokens in :root, [data-theme="light"], and @media (prefers-color-scheme: light) blocks

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing functionality] Created stub components for test import resolution**
- **Found during:** Task 1 (test stubs)
- **Issue:** Test files import `EvalGraphTooltip` and `useGraphViewport` which didn't exist yet, causing syntax errors when vitest tried to resolve module imports
- **Fix:** Created minimal stub implementations of both components/hook
- **Files created:** `apps/web/src/components/EvalGraphTooltip.tsx`, `apps/web/src/hooks/useGraphViewport.ts`
- **Commit:** (included in task commits)

**2. [Rule 3 - Blocking issue] Fixed import paths and reserved word**
- **Found during:** Task 1 (test stubs)
- **Issue:** Initial test files used `../apps/web/src/...` import paths (correct for root-level `tests/`) but `apps/web/test/` needs `../src/...`; also `eval` parameter name caused strict-mode syntax error
- **Fix:** Updated import paths to `../src/...` and renamed `eval` parameter to `e`
- **Files modified:** All test files in `apps/web/test/`

## Known Stubs

| Stub | File | Line | Reason |
|------|------|------|--------|
| EvalGraphTooltip basic positioning | apps/web/src/components/EvalGraphTooltip.tsx | 30-48 | Wave 0 stub — full collision flip in Wave 1 (Plan 08-01) |
| useGraphViewport basic transform | apps/web/src/hooks/useGraphViewport.ts | 25-112 | Wave 0 stub — full gesture handling in Wave 1 (Plan 08-01) |

## Threat Flags

None — no new security-relevant surface introduced in Wave 0. Test stubs and CSS tokens are inert.

## Self-Check

- [x] All 8 test files exist in both `tests/` and `apps/web/test/`
- [x] tokens.css updated with Phase 8 tokens in all three theme blocks
- [x] Stub components created for import resolution
- [x] Unit tests pass (309 passed, 28 skipped)
