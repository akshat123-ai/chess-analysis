---
phase: 08-interactive-eval-graph-tooltips
plan: 03
subsystem: interactive-eval-graph
status: complete
tags: [react, portal-tooltip, design-tokens, classification, coach-advice]
requires:
  - phase: 08-02
    provides: Mode-aware click nav, keyboard focus ring, auto-pan
  - file: apps/web/src/styles/tokens.css
    provides: --class-*, --graph-* tokens for theme parity
provides:
  - file: apps/web/src/components/EvalGraphTooltip.tsx
    provides: Complete tooltip with conditional rows 3-5 (classification, best move, coach)
  - file: apps/web/src/components/EvalGraph.tsx
    provides: Tooltip data with classification, bestUci, coachAdvice
  - file: apps/web/src/app/page.tsx
    provides: EcoBadge maxWidth formula reserving room for zoom cluster
affects:
  - Phase 10 theme/a11y/perf audit (all Phase 8 colors now token-based)
tech-stack:
  added: []
  patterns: [conditional-tooltip-rows, class-to-token-suffix, coach-advice-integration]
key-files:
  modified:
    - apps/web/src/components/EvalGraphTooltip.tsx
    - apps/web/src/components/EvalGraph.tsx
    - apps/web/src/app/page.tsx
decisions:
  - Class name to token suffix: "Missed Win" → "missed-win" via toLowerCase().replace(/\s+/g, '-')
  - Coach advice position: ChessPosition.fromFen(point.fen) — proper position for missed-book + tactical motif detection
  - bestUci source: classification.bestUci (per RESEARCH.md Open Questions resolution)
metrics:
  duration: 5 min
  completed: 2026-12-06
  tasks: 2
  files: 3
actuals:
  tokens: 12000 # chars/4 over the diff
  tasks: 2
  commits: 1
---

# Phase 08 Plan 03: Tooltip Rows 3-5 + EcoBadge Fix Summary

Completed all conditional tooltip rows (classification badge + swing, best move, coach summary + refutation + motif) per UI-SPEC §8.3 and D-11. Applied one-line EcoBadge maxWidth fix in page.tsx to reserve room for the zoom cluster. Verified zero hardcoded hex in all Phase 8 files (R12-02).

## Completed

- **Task 1 — EvalGraphTooltip.tsx conditional rows 3-5** (commit `c6bb9fc`):
  - Row 3: Classification badge + glyph + swing — renders when `classification !== null`; color via `var(--class-${classToTokenSuffix(class)})`; swing shows "−3.1% win chance · 42 cp" in mono muted
  - Row 4: Best move — renders when `bestUci` exists; "Best" label in muted, UCI in `var(--primary)`
  - Row 5: Coach summary + refutation + motif — renders when `coachAdvice !== null`; text in sans 12px line-height 1.5; refutation in 11px mono opacity-70; motif in 11px opacity-60
  - All rows use `data-testid` hooks: `graph-tooltip-class`, `graph-tooltip-best`, `graph-tooltip-coach`

- **Task 2 — EvalGraph.tsx tooltip data + page.tsx EcoBadge fix** (same commit):
  - `tooltipPoint` useMemo now builds `EvalGraphTooltipData` with `classification`, `bestUci` (from `classification.bestUci`), and `coachAdvice` (via `getCoachAdvice` with `ChessPosition.fromFen(point.fen)`)
  - `page.tsx` EcoBadge: `Math.max(180, Math.min(300, panelWidth - 160))` → `Math.max(96, Math.min(280, panelWidth - 260))` — reserves 260px for zoom cluster instead of 160px

## Verification

- `pnpm exec tsc --noEmit` (apps/web): **exit 0**
- `pnpm exec vitest run`: **309 passed, 28 skipped (Wave 0 stubs), 0 failed**
- Hex audit: zero `#hex` matches in `EvalGraph.tsx`, `EvalGraphTooltip.tsx`, `useGraphViewport.ts` (R12-02)
- Profiler wrapper preserved in page.tsx (render-budget test hooks intact)

## Deviations from Plan

### Auto-fixed issues (Rules 1–3)

1. **[Rule 1 - Bug] ChessPosition constructor is private** (Task 1): `new ChessPosition(fen)` failed with TS2673. Fixed by using the static factory `ChessPosition.fromFen(point.fen)`.
2. **[Rule 3 - Unused imports] CoachOutput + CLASS_SYMBOLS in EvalGraph.tsx** (Task 2): These types are only used in EvalGraphTooltip.tsx, not in EvalGraph.tsx. Removed from the import statement to avoid lint warnings.

## Known Stubs

None new. Pre-existing Wave 0 `it.skip()` stubs (28 tests) remain skipped — they are the Nyquist gates that will be promoted when the test implementations are written. The tooltip conditional rows are now complete; the test stubs will exercise them.

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: injection | EvalGraphTooltip.tsx | `coachAdvice.text` is rendered as a text node — no user input, deterministic from `getCoachAdvice`. Safe. |
| threat_flag: tampering | page.tsx | EcoBadge width formula is clamped (96–280px) — cannot cause overflow. Safe. |

## Self-Check

- `apps/web/src/components/EvalGraphTooltip.tsx` — FOUND (rewritten with rows 3-5)
- `apps/web/src/components/EvalGraph.tsx` — FOUND (tooltipPoint updated)
- `apps/web/src/app/page.tsx` — FOUND (EcoBadge formula updated)
- Commit `c6bb9fc` — FOUND on `agent-02-03-wave3`
- Full web unit suite green (309/0) at commit time

## Self-Check: PASSED
