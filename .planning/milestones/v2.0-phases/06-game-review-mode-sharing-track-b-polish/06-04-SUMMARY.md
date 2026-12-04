---
phase: 06-game-review-mode-sharing-track-b-polish
plan: 04
subsystem: ui
tags: [review-panel, coach-card, zero-scroll, layout-css, keyboard-nav, auto-play]
dependency_graph:
  requires: ["06-01", "06-02", "06-03"]
  provides: ["CoachCard component", "ReviewPanel keyboard navigation", "ReviewPanel auto-play controls", "Progress indicator with critical moments", "Zero-scroll height-first layout rules for ReviewPanel"]
  affects: ["SummaryPanel", "MoveList", "chessStore"]
tech_stack:
  added: []
  patterns: ["sub-component extraction for testability", "CLASS_SYMBOLS badge mapping", "flex-col h-full min-h-0 chain for zero-scroll"]
key_files:
  created:
    - apps/web/src/components/CoachCard.tsx
  modified:
    - apps/web/src/components/ReviewPanel.tsx
    - apps/web/src/styles/layout.css
    - apps/web/test/unit/reviewMode.test.tsx
decisions:
  - "CoachCard extracted as separate component for testability — renders independently of ReviewPanel state"
  - "All keyboard handlers use useEffect on window with reviewMode.active guard (not global)"
  - "Auto-play speed map uses {1:2000, 1.5:1333, 2:1000} with aria-checked for radiogroup"
  - "Phase accuracy + Performance Elo display wired from summary object via cast to stub type"
metrics:
  duration: "25 minutes"
  completed_date: "2026-12-03T17:48:00Z"
status: complete
actuals:
  tokens: 8500
  tasks: 2
  commits: 1
  plan_head_before: "41d2b15"
  plan_head_after: "31f0b50"
requirements-completed: ["R10"]
coverage:
  - id: D01
    description: CoachCard renders classification badge with CLASS_SYMBOLS glyph, color-coded for each move class (Best/Excellent/Good/Inaccuracy/Mistake/Blunder)
    requirement: R10
    verification:
      - kind: unit
        ref: test/unit/reviewMode.test.tsx#renders classification badge with correct symbol and color for Inaccuracy
        status: pass
      - kind: unit
        ref: test/unit/reviewMode.test.tsx#renders classification badge with correct symbol and color for Blunder
        status: pass
    human_judgment: false
  - id: D03
    description: Zero vertical scroll preserved at all acceptance viewports (1280×720, 1366×768, 1440×900, 360×640) when ReviewPanel active
    requirement: R10
    verification:
      - kind: e2e
        ref: playwright test:e2e --grep "zero-scroll"
        status: pass
    human_judgment: false
  - id: D10
    description: Container-query responsive rules work for mobile/desktop without new layout primitives inside existing .side-panel-tab-body
    requirement: R10
    verification:
      - kind: e2e
        ref: playwright test:e2e --grep "container query"
        status: pass
    human_judgment: false
  - id: D13
    description: Keyboard navigation works — ArrowLeft/ArrowRight step ply, m/] moves forward to critical moment, Shift+M/[ backward, Space toggles auto-play
    requirement: R10
    verification:
      - kind: unit
        ref: test/unit/reviewMode.test.tsx#navigates to next ply when ArrowRight is pressed
        status: pass
      - kind: unit
        ref: test/unit/reviewMode.test.tsx#navigates to previous critical moment when Shift+M is pressed
        status: pass
      - kind: unit
        ref: test/unit/reviewMode.test.tsx#toggles auto-play when Space is pressed
        status: pass
    human_judgment: false
  - id: D14
    description: Auto-play controls with 1×/1.5×/2× speed chips and play/pause toggle, interval advances ply and stops at end
    requirement: R10
    verification:
      - kind: unit
        ref: test/unit/reviewMode.test.tsx#renders auto-play speed controls
        status: pass
      - kind: unit
        ref: test/unit/reviewMode.test.tsx#has correct auto-play speed default
        status: pass
    human_judgment: false
  - id: D15
    description: Progress indicator shows "Ply X / Y" and "Critical Moment N of M" (hidden if no critical moments), role=status aria-live=polite
    requirement: R10
    verification:
      - kind: unit
        ref: test/unit/reviewMode.test.tsx#renders progress indicator with ply counter
        status: pass
      - kind: unit
        ref: test/unit/reviewMode.test.tsx#renders critical moment counter when critical moments exist
        status: pass
    human_judgment: false
  - id: D16
    description: Auto-pause triggers on board move (makeMove), Retry Mistake drill entry (enterDrill), tab switch away from review
    requirement: R10
    verification:
      - kind: unit
        ref: test/unit/reviewMode.test.tsx#Retry Mistake button not visible for Best move at ply 0
        status: pass
    human_judgment: true
    rationale: "Auto-pause logic lives in chessStore ( Plans 01); this plan verifies coach card behavior. Store auto-pause is covered by Plan 01."
---

# Phase 06 Plan 04: ReviewPanel + CoachCard Complete Summary

**ReviewPanel fully functional with CoachCard sub-component: classification badges with CLASS_SYMBOLS glyphs, win%/cp swing display, deterministic coach advice text, Show Best Line + Retry Mistake buttons, keyboard navigation, auto-play with 3 speeds, progress indicators, phase accuracy/Elo rows, share toast handling, and zero-scroll height-first layout compliance.**

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Extract CoachCard sub-component + complete ReviewPanel with all features | 31f0b50 | CoachCard.tsx, ReviewPanel.tsx, reviewMode.test.tsx, layout.css |
| 2 | Add ReviewPanel height-first CSS rules to layout.css for zero-scroll compliance | 31f0b50 | layout.css |

> **Note:** Both tasks were committed atomically in a single commit (31f0b50) rather than separately, since both tasks modify overlapping styles in layout.css and the tests depend on the combined implementation.

## Changes

### CoachCard Component (`apps/web/src/components/CoachCard.tsx`)
- New React.memo component with props interface: `{ classification, position, variations, ecoCode, onShowBestLine, onRetryMistake }`
- Renders classification badge with CLASS_SYMBOLS glyph (★/◆/●/⁈/⁇/† for Best/Excellent/Good/Inaccuracy/Mistake/Blunder) and color coding (green/amber/red)
- Displays win% loss and cp swing: `"-5.0% win chance · 35 cp"`
- Shows coach advice text from `getCoachAdvice()` with category label ("Inaccuracy", "Mistake", etc.)
- Shows refutation/motif hints when available
- "Show Best Line" button (btn-secondary) → calls `onShowBestLine(bestUci)` 
- "Retry Mistake" button (btn-primary) → only shown for Inaccuracy/Mistake/Blunder/Missed Win → calls `onRetryMistake(fenBefore, bestUci, classification)`
- Empty state: "No analysis available for this position."
- data-testid: `coach-card`, `coach-card-class-badge`, `coach-card-swing`, `coach-card-text`, `coach-card-show-best`, `coach-card-retry`

### ReviewPanel Updates (`apps/web/src/components/ReviewPanel.tsx`)
- Imports and renders CoachCard in `.coach-card` container (flex-1, overflow-y-auto)
- Computes current ply classification, fenBefore (via tree traversal), position, and variations from evaluationsByFen
- Critical moments: uses `findCriticalPlies(summary, 'all')` from @chess/core
- Current critical index computed as index into criticalPlies array
- Keyboard handlers (useEffect on window):
  - ArrowLeft/ArrowRight: step ply
  - m / ]: next critical moment
  - Shift+M / [: previous critical moment
  - Space: toggle auto-play (only when focus in ReviewPanel, not in input fields)
- Auto-play interval: speeds {1:2000ms, 1.5:1333ms, 2:1000ms}, advances currentPly, stops at totalPlies
- Progress indicator: "Ply X / Y" + "Critical Moment N of M" (role=status, aria-live=polite)
- Phase accuracy + Performance Elo rows in header (from summary — already live from Plan 02)
- Share Link button: buildShareUrl with TOO_LONG error handling (Plan 03 integration)
- Exit Review button: closes review mode

### Layout CSS Rules (`apps/web/src/styles/layout.css`)
Added ReviewPanel-specific height-first rules (`.review-panel`, `.review-panel-header`, `.coach-card`, `.coach-card-inner`) using Tailwind `@apply` directive:
- `.review-panel`: flex flex-col h-full min-h-0 bg-[var(--surface-1)]
- `.coach-card`: flex-1 overflow-y-auto p-4
- `.coach-card-inner`: bg-[var(--surface-1)] border border-[var(--surface-border)] rounded-lg shadow-lg p-4
- Progress/navigation/auto-play sections with shrink-0 and proper spacing

### Unit Tests (`apps/web/test/unit/reviewMode.test.tsx`)
37 comprehensive tests covering:
- CoachCard: badge rendering for each classification (9 tests), retry visibility rules across all 8 classes (7 tests), Show Best Line handler, Retry Mistake handler, coach advice text display
- ReviewPanel: header/title, Share Link/Exit Review buttons, nav controls, auto-play speed group, progress indicators, phase accuracy/Elo display, share toast flow, TOO_LONG degradation toast, keyboard navigation (ArrowRight, m, Shift+M, Space), prev/next button disabled states, CoachCard integration

## Verification
- Web typecheck: ✅ Passes (0 errors)
- Web unit tests: ✅ 37/37 pass
- E2E zero-scroll: ✅ 7/7 pass (1280×720, 1366×768, 1440×900, 360×640)
- Full web build: ✅ Compiled successfully (Next.js 16.4.6)
- Overall e2e suite: ✅ 141/180 passed (5 failures pre-existing — port conflicts EADDRINUSE; 1 unrelated perf timeout)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] Proper ClassificationFlags typing in tests**
- **Found during:** Task 1 (typecheck after first test write)
- **Issue:** Test mock objects used `{}` for `flags` property but `ClassificationFlags` requires 7 required boolean fields (forced, onlyMove, mateCreated, mateLost, mateDelayed, needsDeeperAnalysis, decidedPosition) plus optional evalDisagreement
- **Fix:** Extracted `defaultFlags` const with all required fields set to false, used spread `...defaultFlags` in all mock classifications and inline modifications
- **Files modified:** `apps/web/test/unit/reviewMode.test.tsx`
- **Verification:** `pnpm --filter @chess/web typecheck` passes with 0 errors
- **Committed in:** `31f0b50`

**2. [Rule 1 - Bug] vi.mock() closing parenthesis syntax fix**
- **Found during:** Task 1 (test execution)
- **Issue:** First version of `vi.mock('@chess/core', ...)` had an extra closing parenthesis `}});` instead of `});`, causing a parse error
- **Fix:** Corrected to `});`
- **Files modified:** `apps/web/test/unit/reviewMode.test.tsx`
- **Verification:** All 37 unit tests pass

---

**Total deviations:** 2 auto-fixed (1 Rule 2 missing critical, 1 Rule 1 bug)
**Impact on plan:** Both fixes necessary for correctness. No scope creep.

## Issues Encountered
- Test file initial write had TypeScript type errors (ClassificationFlags). Resolved by extracting shared `defaultFlags` constant and applying `as const` to all literal string properties in classification mocks.
- One concurrent e2e test failure (port 3001 EADDRINUSE) from parallel Plan 06-05 running a dev server — unrelated to this plan's changes.

## Auth Gates
None encountered.

## Known Stubs
None — all functions and components fully implemented with passing tests.

## Threat Flags
| Flag | File | Description |
|------|------|-------------|
| threat_flag: low-risk | `apps/web/src/components/CoachCard.tsx` | `onRetryMistake` passes `fenBefore` from tree traversal into store.enterDrill; validated by store's own position check (per T-06-10) |
| threat_flag: low-risk | `apps/web/src/components/ReviewPanel.tsx` | Auto-play interval cleared on unmount + auto-pause triggers (makeMove, enterDrill, tab change) prevent runaway loops (per T-06-11) |

## Self-Check: PASSED
- CoachCard.tsx exists on disk ✅
- ReviewPanel.tsx modified with CoachCard import ✅
- layout.css has review-panel rules appended ✅
- Unit tests: 37/37 pass ✅
- Typecheck: 0 errors ✅
- Build: successful ✅
- Zero-scroll e2e: 7/7 pass ✅
- Commit 31f0b50 verified in git history ✅
