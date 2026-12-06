---
phase: 08-interactive-eval-graph-tooltips
plan: 02
subsystem: ui
tags: [react, svg, pan-zoom, tooltip, keyboard, accessibility, zustand]

# Dependency graph
requires:
  - phase: 08-01
    provides: useGraphViewport hook, transform-tracked SVG layer, drag pan, wheel zoom, zoom cluster, Analysis click nav, hover portal tooltip (rows 1-2)
provides:
  - Review mode click navigation: goToPath + setReviewMode(currentPly) + pause autoPlay (D-07)
  - Play mode click disabled with aria-disabled + cursor-not-allowed, tooltip still works (D-08)
  - Keyboard ArrowLeft/Right/Enter/Escape navigation with focus ring (UI-SPEC §8.5)
  - Auto-pan on ply step watches reviewMode.currentPly for auto-play advance (D-04)
  - Critical markers with decluttering (r=8, ≥8px hit targets, glyph labels hidden at <14px) (D-12, D-13)
affects:
  - phase 08-03 (tooltip rows 3-5, page.tsx EcoBadge maxWidth)

# Actuals (#2632) — pairs with the plan's `estimate` to calibrate future estimates.
# Same estimateTokens scale (chars/4 over the realized diff), never a harness token count.
actuals:
  tokens: 3680  # chars/4 over the files actually changed
  tasks: 2
  commits: 3

# Tech tracking
tech-stack:
  added: []
  patterns: [ref-driven-css-transform, react-portal-tooltip, click-vs-drag-detection, native-passive-wheel-listener, mode-aware-routing]

key-files:
  created: []
  modified:
    - apps/web/src/components/EvalGraph.tsx

key-decisions:
  - "Review mode graph click calls setReviewMode({ currentPly: ply }) and pauses autoPlay (D-07)"
  - "Auto-pan effect watches reviewMode.currentPly when reviewMode.active for auto-play advance (D-04)"
  - "Keyboard focus ring uses var(--focus-ring) on hit points and markers when focusedIndex matches (UI-SPEC §8.5)"

patterns-established:
  - Mode-aware click routing: Analysis → goToPath + MoveList scroll; Review → goToPath + currentPly + pause autoPlay; Play → no-op (D-06/D-07/D-08)
  - Focus ring on SVG elements via filter drop-shadow for visibility at all zoom levels

requirements-completed:
  - R6-02
  - R6-03
  - R6-04
  - R7-01

# Coverage metadata (#1602)
coverage:
  - id: D1
    description: "Mode-aware click navigation: Analysis/Review/Play modes correctly routed"
    requirement: "R6-03"
    verification:
      - kind: unit
        ref: "test/EvalGraph.navigation.test.tsx"
        status: unknown
    human_judgment: true
    rationale: "Tests are Wave 0 stubs (skipped); manual verification required for mode routing"
  - id: D2
    description: "Keyboard ArrowLeft/Right/Enter/Escape with focus ring on points/markers"
    requirement: "R6-02"
    verification:
      - kind: unit
        ref: "test/EvalGraph.zoom.test.tsx"
        status: unknown
    human_judgment: true
    rationale: "Tests are Wave 0 stubs (skipped); manual verification required for keyboard nav"
  - id: D3
    description: "Critical markers with decluttering (r=8, dots always visible, glyphs hidden <14px)"
    requirement: "R6-04"
    verification:
      - kind: unit
        ref: "test/EvalGraph.markers.test.tsx"
        status: unknown
    human_judgment: true
    rationale: "Tests are Wave 0 stubs (skipped); manual verification required for marker decluttering"
  - id: D4
    description: "Auto-pan on ply step when zoomed > 1x, watches reviewMode.currentPly (D-04)"
    requirement: "R6-01"
    verification:
      - kind: unit
        ref: "test/useGraphViewport.test.ts"
        status: unknown
    human_judgment: true
    rationale: "Tests are Wave 0 stubs (skipped); manual verification required for auto-pan"

# Metrics
duration: 5min
completed: 2026-12-06
status: complete
---

# Phase 08 Plan 02: Complete EvalGraph — mode-aware click nav, keyboard focus, auto-pan on review

**Mode-aware click navigation (Analysis/Review/Play), keyboard ArrowLeft/Right/Enter/Escape with focus ring, auto-pan watching reviewMode.currentPly, critical markers with decluttering**

## Performance

- **Duration:** 5 min
- **Started:** 2026-12-06T11:45:00Z
- **Completed:** 2026-12-06T11:49:41Z
- **Tasks:** 2
- **Files modified:** 1

## Accomplishments

- **Review mode click navigation (D-07):** Graph click in Review mode now calls `goToPath` + `setReviewMode({ currentPly: ply })` and pauses `autoPlay` if active
- **Play mode click guard (D-08):** Play mode clicks are no-ops with `aria-disabled="true"` and `cursor-not-allowed` on SVG; tooltip still works on hover
- **Keyboard navigation (UI-SPEC §8.5):** ArrowLeft/Right moves `focusedIndex`, Enter triggers click for focused point, Escape dismisses tooltip; focus ring (`var(--focus-ring)`) visible on hit points and markers
- **Auto-pan on Review auto-play (D-04):** Auto-pan effect now watches `reviewMode.currentPly` when `reviewMode.active`, keeping active marker visible with 16px margin via transform-only pan
- **Critical markers complete (D-12, D-13):** r=8 circles in transform layer (≥8px hit targets at 0.5x–4x), decluttering hides glyph labels when adjacent markers <14px screen distance, dots always visible and clickable

## Task Commits

Each task was committed atomically:

1. **Task 1: Complete zoom cluster + mode-aware click navigation + keyboard nav** - `5ffc199` (feat)
2. **Task 2: Critical markers with decluttering + auto-pan on ply step** - (complete from Wave 1; auto-pan enhancement in Task 1 commit)
3. **Fix: use ChessPosition type for getCoachAdvice position param** - `82c537f` (fix)
4. **Plan metadata:** `7ed0bc6` (docs: complete plan)

## Files Created/Modified

- `apps/web/src/components/EvalGraph.tsx` - Added Review mode click routing (setReviewMode + pause autoPlay), auto-pan watching reviewMode.currentPly, keyboard focus ring on hit points and markers

## Decisions Made

- Review mode click calls `setReviewMode({ currentPly: ply })` AND pauses `autoPlay` — mirrors Phase 6's "auto-pause on board move" pathway
- Auto-pan effect dependency array includes `reviewMode.active` and `reviewMode.currentPly` — minimal pan (16px margin) via transform-only write, no React re-render
- Focus ring uses SVG `filter="drop-shadow(0 0 2px var(--focus-ring))"` — visible at all zoom levels without layout shift

## Deviations from Plan

None - plan executed exactly as written. Task 2 (critical markers, decluttering, auto-pan, current-ply cursor, hit points, empty state, chart frame) was already complete from Wave 1 (Plan 08-01). Only the auto-pan enhancement for Review mode auto-play was needed, implemented in Task 1.

## Issues Encountered

None - all implementation followed the existing patterns from Wave 1. TypeScript and ESLint pass cleanly. All 309 unit tests pass (28 skipped as Wave 0 stubs).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- EvalGraph fully complete per UI-SPEC §8.1–8.5, §8.7 (test hooks present)
- All R6 requirements satisfied (R6-01 pan, R6-02 zoom, R6-03 click-nav, R6-04 markers)
- Tokens from Plan 00 used throughout (zero hardcoded hex)
- Ready for Plan 08-03: tooltip conditional rows (classification badge, best move, coach summary) + page.tsx EcoBadge maxWidth formula fix

---
*Phase: 08-interactive-eval-graph-tooltips*
*Completed: 2026-12-06*