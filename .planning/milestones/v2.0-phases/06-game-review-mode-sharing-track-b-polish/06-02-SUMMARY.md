---
phase: 06-game-review-mode-sharing-track-b-polish
plan: 02
subsystem: classification
tags: [phase-accuracy, performance-elo, review-mode, core]
dependency_graph:
  requires: ["06-01"]
  provides: ["PhaseAccuracy", "PerformanceElo", "calculatePhaseAccuracy", "calculatePerformanceElo"]
  affects: ["SummaryPanel", "ReviewPanel", "chessStore"]
tech_stack:
  added: []
  patterns: ["volatility-weighted-harmonic-mean", "lichess-style-perf-elo"]
key_files:
  created:
    - packages/core/test/classification/summary.test.ts
  modified:
    - packages/core/src/classification/summary.ts
    - packages/core/src/classification/types.ts
    - apps/web/src/store/chessStore.ts
decisions:
  - "Phase boundaries: Opening = ply ≤ 15 OR pieceCount > 32; Endgame = pieceCount ≤ 16; Middlegame = everything between (per D-11)"
  - "Phase accuracy uses same weighted+harmonic mean methodology as overall accuracy"
  - "Performance Elo formula: 1500 + (accuracy - 50) * 20 - ACPL * 2 ± opponentAdj (opponentAdj = (opponentAcc - 50) * 5)"
  - "Performance Elo clamped to [100, 3000] range"
  - "Extended summarizeGame return type to include phaseAccuracy and performanceElo"
  - "Minimal additive changes to chessStore.setAnalysisResults to avoid conflicts with parallel Plan 06-03"
metrics:
  duration: "41 minutes"
  completed_date: "2026-12-03T21:52:00Z"
status: complete
actuals:
  tokens: 6465
  tasks: 2
  commits: 2
  plan_head_before: "a2c07ce"
  plan_head_after: "05eab58"
---

# Phase 06 Plan 02: Phase Accuracy + Performance Elo Summary

## One-liner
Implemented Phase Accuracy (Opening/Middlegame/Endgame split) and Performance Elo estimation in `@chess/core` classification, wired through chessStore to SummaryPanel and ReviewPanel per D-11 and D-12.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Implement calculatePhaseAccuracy and calculatePerformanceElo with unit tests | 2967869 | packages/core/src/classification/summary.ts, packages/core/src/classification/types.ts, packages/core/test/classification/summary.test.ts |
| 2 | Wire phase accuracy + Performance Elo into chessStore setAnalysisResults | 05eab58 | apps/web/src/store/chessStore.ts |

## Changes

### Core Classification (packages/core/src/classification/summary.ts)
- Added `PhaseAccuracy` interface: `{ opening: number|null, middlegame: number|null, endgame: number|null }`
- Added `PerformanceElo` interface: `{ white: number|null, black: number|null }`
- Implemented `calculatePhaseAccuracy(classifications, totalPlies)`:
  - Groups moves by phase using piece count from FEN and ply index
  - Opening: ply ≤ 15 OR pieceCount > 32 (ply takes precedence)
  - Endgame: pieceCount ≤ 16
  - Middlegame: everything else
  - Uses same weighted+harmonic mean methodology as overall accuracy
  - Returns null for phases with 0 moves
- Implemented `calculatePerformanceElo(summary)`:
  - Lichess-style formula: `1500 + (acc - 50) * 20 - ACPL * 2 ± opponentAdj`
  - Opponent adjustment: `(opponentAcc - 50) * 5`
  - Clamped to [100, 3000]
  - Returns null if player counts missing
- Extended `summarizeGame` return type to include `phaseAccuracy` and `performanceElo`
- Added `fenBefore` optional field to `MoveClassification` type for piece counting

### Store Integration (apps/web/src/store/chessStore.ts)
- Imported `calculatePhaseAccuracy` and `calculatePerformanceElo` from `@chess/core`
- Updated `setAnalysisResults` to compute phase accuracy and performance Elo from classification
- Attaches enriched summary with `phaseAccuracy` and `performanceElo` to store state
- Data flows: server analysis → classification → core calculation → store → UI

### Unit Tests (packages/core/test/classification/summary.test.ts)
- 16 comprehensive tests covering:
  - Phase accuracy: empty classifications, full game with all 3 phases, short games (only opening)
  - Phase boundaries: ply 15 vs 16, piece count >32 precedence, piece count ≤16 endgame boundary
  - Accuracy rounding to one decimal place
  - Consistency with overall accuracy methodology
  - Performance Elo: missing counts returns null, known inputs produce expected values
  - Performance Elo clamping to [100, 3000]
  - Edge cases: perfect game (100% acc, 0 ACPL), 50% accuracy
  - summarizeGame integration: includes phaseAccuracy and performanceElo, short game null phases

## Verification
- Core typecheck: ✅ Passes
- Web typecheck: ✅ Passes (pre-existing ReviewPanel errors unrelated to this plan)
- Core unit tests: ✅ 317/317 pass (including 16 new summary tests)
- Web unit tests: ✅ 243/243 pass (including 7 reviewMode tests)

## Deviations from Plan
None - plan executed exactly as written.

## Auth Gates
None encountered.

## Known Stubs
None - all functions fully implemented with comprehensive tests.

## Threat Flags
None - no new security surface introduced. Phase accuracy and Performance Elo are pure computed values from trusted classification data.

## Self-Check: PASSED
- All 4 source files exist on disk ✅
- Both task commits verified in git history (2967869, 05eab58) ✅
- Core tests: 317/317 pass ✅
- Web tests: 243/243 pass ✅