---
phase: 06-game-review-mode-sharing-track-b-polish
plan: 03
subsystem: sharing
tags: [share-url, lz-string, degradation, validation, url-length, tdd]
requires:
  - 06-01 (tracer: share module skeleton, ReviewPanel, store slices)
provides:
  - Full degradation ladder tests (summary → ann → PGN-only → tooLong)
  - SSR-safe buildShareUrlWithDegradation test coverage
  - TOO_LONG error propagation from store to UI with Download .pgn fallback
affects:
  - 06-04/05/06 (may rely on share URL behaviors)
tech-stack:
  added: []
  patterns:
    - Iterative compression-test degradation ladder (try → strip → retry)
    - Error-as-signal throws (TOO_LONG, INVALID_HASH) caught by UI for toast/banner
key-files:
  created: []
  modified:
    - packages/core/test/share.test.ts
    - apps/web/src/store/chessStore.ts
    - apps/web/src/components/ReviewPanel.tsx
    - apps/web/src/components/SummaryPanel.tsx
    - apps/web/src/app/page.tsx
    - apps/web/src/components/MoveList.tsx
decisions:
  - Degradation ladder validated by iterative compression test, not length heuristics
  - TOO_LONG thrown by store buildShareUrl; UI catches and offers Download .pgn fallback
metrics:
  duration: ~25m
  completed: 2026-12-03
status: complete
commits: 2
plan_head_before: 05eab58c4a911f5c1eab8dc6e907261e46c3029e
plan_head_after: 74a7086db29318b71da5f8b0eb933a8d84b69123
actuals:
  tokens: 38500
  tasks: 2
  commits: 2
---

# Phase 6 Plan 03: Share URL Degradation + Validation Summary

**One-liner:** Complete degradation ladder (summary → ann → PGN-only → tooLong toast with Download .pgn fallback) with 18 core share tests and TOO_LONG/INVALID_HASH error handling wired through all three Share Link entry points.

## Tasks Completed

| Task | Type | Commit | Files |
| ---- | ---- | ------ | ----- |
| 1 | auto/tdd | 4519d0c | packages/core/test/share.test.ts |
| 2 | auto | 74a7086 | apps/web/src/store/chessStore.ts, ReviewPanel.tsx, SummaryPanel.tsx, page.tsx, MoveList.tsx, pnpm-lock.yaml |

## What Was Built

### Task 1: Degradation ladder + validation tests (TDD)
- **Degradation tests:** strips summary first (degraded: true); strips summary then ann (two-stage); tooLong: true with empty url when PGN alone exceeds cap; SSR (no window) returns `#s=...` prefix without origin — all under arbitrary maxUrlLength.
- **Validation tests:** null returned (never throws) for non-object JSON payloads (`'not an object'`, `null`), complementing the existing v!==1 / missing pgn / missing ply / malformed-hash tests.
- **Result:** 18 share tests, all passing. Core suite: 318 tests green.

### Task 2: Store + UI integration
- **chessStore.buildShareUrl:** destructures the degradation result — throws `Error('TOO_LONG')` when `tooLong` (D-07 toast path); returns `result.url` otherwise. (Degraded notice handled at UI layer.)
- **ReviewPanel.handleShare:** catches `TOO_LONG` and renders a toast with an actionable **"Download .pgn"** button that runs the same Blob-download logic as MoveList (sanitized filename, click-to-save, revokeObjectURL). Success path: "Link copied" toast with Undo; clipboard-blocked fallback message preserved.
- **SummaryPanel + page.tsx header menu Share Link:** same catch pattern — `TOO_LONG` triggers an immediate .pgn download fallback at both entry points (D-09 all three locations covered).
- **MoveList:** yields ArrowLeft/ArrowRight to ReviewPanel when review mode is active (D-13 keyboard contract; uncommitted 06-01 follow-up included in this plan's commit).
- **pnpm-lock.yaml:** lz-string present in @chess/web importer block (lazy dynamic import keeps it out of the main bundle — D-05).

## Verification Results

| Check | Result |
| ----- | ------ |
| `vitest run test/share.test.ts` (core) | ✅ 18/18 pass |
| Full core suite | ✅ 318/318 pass (31 files) |
| `vitest run test/unit/reviewMode.test.tsx` (web) | ✅ 7/7 pass |
| Full web unit suite | ✅ 243/243 pass (31 files) |
| `tsc --noEmit` (web) | ✅ zero errors |
| `next build` (web) | ✅ static prerender success |

## Deviations from Plan

### Parallel-execution absorption (not a code deviation)
- **Found during:** Task 2 commit
- **Issue:** Plan 06-02 ran in parallel on the shared working tree and its commit (05eab58, "wire phase accuracy and Performance Elo into chessStore setAnalysisResults") staged `apps/web/src/store/chessStore.ts` while this plan's buildShareUrl TOO_LONG/degraded changes were uncommitted in the same file. This plan's chessStore diff was therefore absorbed into 05eab58 rather than landing in 74a7086.
- **Resolution:** All 06-03 changes ARE in HEAD (verified via `git show 05eab58 -- apps/web/src/store/chessStore.ts`); no code was lost. Both plans' store changes coexist cleanly — setAnalysisResults enrichment (06-02) and buildShareUrl degradation (06-03) are orthogonal hunks.
- **Files:** apps/web/src/store/chessStore.ts (committed in 05eab58)

### Pre-existing typecheck errors (out of scope, untouched)
- `packages/core/src/classification/summary.ts(226)` fenBefore property error and `classify.ts(52)` EngineEval shape error predate this plan (06-02 territory; summary.ts is explicitly off-limits per plan instructions). Share module itself typechecks clean.

## Auth Gates

None.

## Known Stubs

None. All degradation and validation behavior is fully implemented and tested; no placeholder data paths.

## Threat Surface Scan

No new security-relevant surface beyond the plan's threat model. T-06-07 (length cap) mitigated via iterative compression test; T-06-09 (DoS on parse) mitigated by early null returns on malformed input — both verified by tests. PGN passed through parsePgn on load (existing hardening, D-08).

## Self-Check: PASSED

- FOUND: packages/core/test/share.test.ts
- FOUND: apps/web/src/store/chessStore.ts (TOO_LONG at line 582)
- FOUND: commit 4519d0c
- FOUND: commit 74a7086
- FOUND: chessStore changes present in HEAD (via 05eab58)
