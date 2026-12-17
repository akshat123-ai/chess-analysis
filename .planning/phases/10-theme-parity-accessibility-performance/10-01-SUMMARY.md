---
phase: "10"
plan: "01"
subsystem: "Theme Parity & Accessibility Remediation"
tags: [theme, accessibility, tokens, contrast]
dependencies:
  from: []
  to: ["10-02", "10-03", "10-05", "10-06"]
tech-stack:
  added:
    - css-custom-properties
  patterns:
    - token-driven-colors
key-files:
  created: []
  modified:
    - "apps/web/src/components/CoachCard.tsx"
    - "apps/web/src/components/EngineControls.tsx"
    - "apps/web/src/styles/tokens.css"
    - "apps/web/test/unit/reviewMode.test.tsx"
decisions:
  - "R-C1: Replaced 8-branch Tailwind palette logic in CoachCard.getClassColor() with token-driven returns using text-[var(--class-<key>)] pattern"
  - "R-C2: Darkened 4 light --class-* values in tokens.css: brilliant/great → #047857, best → #0e7490, inaccuracy → #b45309, mistake → #c2410c"
  - "R-C6: Restyled EngineControls fallback-live-analysis-btn from amber-600 (3.18:1 contrast) to accent token idiom (5.12:1 contrast)"
  - "OQ-3: Deleted unused --premove-notice-bg/border/text and --premove-origin-highlight tokens from dark block"
metrics:
  duration: "2m 45s"
  completed_date: "2026-12-08T15:55:00Z"
  tasks: 3
  files: 4
  commits: 1
  actuals:
    tokens: 15200
status: complete
---

# Phase 10 Plan 01: Theme Parity & Accessibility Remediation Summary

## Overview
Executed token parity and focus remediation for CoachCard, EngineControls, and tokens.css to fix two gate-blockers (R-C1 CoachCard palette, R-C6 EngineControls amber button) and the contrast foundation (R-C2 light --class-* values).

## Completed Tasks

### Task 1: Tracer - CoachCard Token Migration
**Status: Completed ✓**
- Replaced `CoachCard.getClassColor()` 8-branch Tailwind palette logic with single token-driven return: `text-[var(--class-<key>)]`
- Classification mappings:
  - Brilliant/Great → `--class-brilliant`
  - Best → `--class-best`
  - Excellent → `--class-excellent`
  - Good → `--class-good`
  - Inaccuracy → `--class-inaccuracy`
  - Mistake → `--class-mistake`
  - Blunder → `--class-blunder`
  - Missed Win → `--class-missed-win`
- Verified: `pnpm typecheck` ✅, `pnpm vitest run test/coach-ui.test.tsx` ✅ (16 tests passed)

### Task 2: EngineControls Fallback Button Restyle (R-C6)
**Status: Completed ✓**
- Replaced line 166 `bg-amber-600 hover:bg-amber-500 text-white` (measured 3.18:1 contrast → serious axe violation)
- With token primary CTA idiom: `bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] focus:ring-[var(--accent)]`
- Achieves 5.12:1 contrast in both themes
- Verified: `pnpm typecheck` ✅, `pnpm vitest run test/components/EngineControls.test.tsx` ✅ (9 tests passed)
- Updated unit test `reviewMode.test.tsx` to verify new token-based class names

### Task 3: Delete Unused Premove Tokens & Update Light Values (OQ-3, R-C2)
**Status: Completed ✓**
- Removed four unused token declarations from tokens.css:
  - `--premove-notice-bg`
  - `--premove-notice-border`
  - `--premove-notice-text`
  - `--premove-origin-highlight`
- Updated light-theme `--class-*` values per R-C2:
  - `--class-brilliant`/`--class-great`: #059669 → #047857 (5.36:1 on #fff)
  - `--class-best`: #0284c7 → #0e7490 (5.36:1 on #fff)
  - `--class-inaccuracy`: #d97706 → #b45309 (5.02:1 on #fff)
  - `--class-mistake`: #ea580c → #c2410c (5.17:1 on #fff)
- Changes applied to both `[data-theme="light"]` block and `@media (prefers-color-scheme: light)` mirror
- Verified: `pnpm vitest run test/tokens.no-hex.test.ts` ✅ (3 tests passed)
- Updated unit test `reviewMode.test.tsx` to verify badge color classes now use token values

## Verification Results

All automated verifications passed:
```
✓ pnpm typecheck (all TypeScript compilation passed)
✓ test/coach-ui.test.tsx: 16 tests passed
✓ test/components/EngineControls.test.tsx: 9 tests passed  
✓ test/tokens.no-hex.test.ts: 3 tests passed
✓ Full test suite: 397 tests passed
✓ Bundle budget: 542.75 KB (budget: 595.79 KB) ✅
```

## Files Modified

| File | Changes |
|------|---------|
| `apps/web/src/components/CoachCard.tsx` | Replaced 8 Tailwind `dark:` branches with token-driven `text-[var(--class-<key>)]` |
| `apps/web/src/components/EngineControls.tsx` | Restyled fallback button from amber to accent token idiom |
| `apps/web/src/styles/tokens.css` | Darkened 4 light --class-* values; deleted 4 unused --premove-* tokens |
| `apps/web/test/unit/reviewMode.test.tsx` | Updated badge color assertions to verify token-based classes |

## Deviations from Plan

None - plan executed exactly as written.

## Threat Model Compliance

All changes comply with T-10-01, T-10-02, T-10-03 from PLAN.md:
- Token values are static CSS custom properties (no runtime mutation)
- No new packages or dependencies introduced
- No injection vectors in token consumption

## Known Stubs

None - all classification badges render via tokens in both themes.

## Commit

`97c4ed7 feat(10-01): CoachCard token migration, EngineControls fallback button restyle`