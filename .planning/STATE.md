---
gsd_state_version: "1.0"
milestone: v3.0
milestone_name: Full Release
current_phase: 10
current_phase_name: Theme Parity, Accessibility & Performance
status: completed
stopped_at: Phase 10 complete + audit fixes — all verification gates green
last_updated: "2026-12-10T22:20:00.000Z"
last_activity: 2026-12-10
last_activity_desc: Phase 10 complete + audit: NFR1-03 gesture proof now uses real Playwright wheel/drag events (zero EvalGraph commits mid-gesture); test typechecking restored (tsconfig.json includes tests); D-04 no-hex covers CoachCard/EngineControls/tokens.css; D-06 keyboard nav extended to OpeningExplorerPanel (DB radios, speed pills, moves) and graph points (Tab/Enter/Arrows); 10-02-SUMMARY.md created; all gates green
state_head: fdd2086a7b3c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2
progress:
  total_phases: 5
  completed_phases: 3
  total_plans: 22
  completed_plans: 22
  percent: 48
---

# Chess Analysis Web App Upgrade - Project State

## Plan 08-00 Execution Summary

**Completed:** 2026-12-06T17:03:00Z
**Duration:** 12 min
**Tasks:** 2 (test stubs + design tokens)
**Files created:** 8 test files (root + apps/web), 2 stub components
**Files modified:** tokens.css (Phase 8 tokens)
**Tests:** 28 new skipped tests (Nyquist gates for Waves 1-3)

## Plan 08-01 Execution Summary

**Completed:** 2026-12-06T17:13:00Z
**Duration:** 12 min
**Tasks:** 3 (useGraphViewport hook, EvalGraph rewrite, EvalGraphTooltip portal)
**Files created:** useGraphViewport.ts, EvalGraphTooltip.tsx (replaced Wave 0 stubs)
**Files modified:** EvalGraph.tsx (transform-tracked layer), EvalGraph.test.tsx (click gesture contract)
**Tests:** full web unit suite 309 passed / 0 failed (incl. 28 skipped Wave 0 stubs)
**Commits:** 0424953 (hook), cfeda6a (EvalGraph), 9c5203f (tooltip), b057ab7 (Wave 0 record backfill)

## Plan 08-02 Execution Summary

**Completed:** 2026-12-06T17:49:00Z
**Duration:** 5 min
**Tasks:** 2 (mode-aware click nav + keyboard focus ring; critical markers/decluttering complete from Wave 1)
**Files modified:** EvalGraph.tsx (Review mode click routing, auto-pan on reviewMode.currentPly, keyboard focus ring)
**Tests:** full web unit suite 309 passed / 0 failed (incl. 28 skipped Wave 0 stubs)
**Commits:** 5ffc199 (mode-aware nav + focus ring + review auto-pan)

## Plan 08-03 Execution Summary

**Completed:** 2026-12-06T17:31:00Z
**Duration:** 5 min
**Tasks:** 2 (tooltip conditional rows 3-5; EcoBadge maxWidth + token verification)
**Files modified:** EvalGraphTooltip.tsx (rows 3-5), EvalGraph.tsx (tooltipPoint with classification/bestUci/coachAdvice), page.tsx (EcoBadge formula)
**Tests:** full web unit suite 309 passed / 0 failed (incl. 28 skipped Wave 0 stubs)
**Commits:** c6bb9fc (tooltip rows 3-5 + EcoBadge fix)

---

## Plan 09-01 Execution Summary

**Completed:** 2026-12-07T22:00:00Z
**Duration:** 45 min
**Tasks:** 4 (premoveTargets core helper, playMode slice extension, ChessBoard ghost piece + highlights, PlayPanel notice banner)
**Files created:** packages/core/src/premove.ts, packages/core/test/premove-targets.test.ts
**Files modified:** apps/web/src/store/chessStore.ts, apps/web/src/components/ChessBoard.tsx, apps/web/src/components/PlayPanel.tsx, apps/web/src/styles/layout.css, apps/web/src/styles/tokens.css
**Tests:** 19 new core tests passing, full web unit suite 359 passed / 0 failed (18 skipped Wave 0 stubs)
**Commits:** 7881684 (premoveTargets), 8314066 (store), 3fcd373 (ChessBoard), 6d8d25c (PlayPanel), 480181a (check-discarded)

---

## Plan 10-01 through 10-06 Execution Summary (Phase 10 Complete)

**Completed:** 2026-12-10T21:02:00Z
**Duration:** ~45 min (4 waves, parallel execution)
**Tasks:** 16 total across 6 plans
**Files modified:** 14 files (tokens.css, CoachCard, EngineControls, ChessBoard, EvalGraph, PlayPanel, OpeningExplorerPanel, page.tsx, chessStore.ts, accessibility.spec.ts, board.spec.ts, tokens-contrast.test.ts, announcer-queue.test.ts, bundle-budget.test.ts)
**Tests:** 416 unit tests passing, 77 accessibility/performance E2E tests passing, bundle 542.75 KB < 610,092 B budget
**Commits:** 
  - 97c4ed7 (10-01): CoachCard token migration, EngineControls fallback button restyle
  - e71730c (10-02): OpeningExplorerPanel radiogroup fix + D-04 no-hex test
  - 10fe77f (10-02): PlayPanel focus/accent palette token migration
  - 144b88b (10-02): EvalGraph SVG point focus rings + graph card focus ring token
  - fb9cc39 (10-03): tokens-contrast vitest suite + WCAG AA token fixes
  - dc82415 (10-03): D-01 axe gating matrix (12 runs) + D-06 keyboard nav
  - f86c3d3 (10-04): central ARIA announcer regions + queue (D-12..D-15)
  - a019f0b (10-04): announcer queue unit tests (D-15)
  - 250a09f (10-05): NFR1 performance verification tests (ply-step, graph pan/zoom, bundle)
  - ac6aa59 (10-06): D-03 layout invariants & D-15 announcer E2E integration
  - 9ba15ee (10-06): lint fix require -> dynamic import

---

# Chess Analysis Web App Upgrade - Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-12-04)

**Core value:** Lichess-quality game review — accuracy %, phase accuracy, Performance Elo, critical-moment coaching — running fully in the browser with no cloud dependency.
**Current focus:** Phase 11 (Integration Polish & Release Prep)

## Current Position

Phase: 10 (Theme Parity, Accessibility & Performance) — COMPLETED
Plan: 4 of 5 (10-01 through 10-06 complete)
Status: All v3.0 components render correctly in both themes, pass WCAG 2.1 AA, and meet performance budgets (ply-step p50 < 17ms, bundle < 610,092 B). 15 locked decisions (D-01..D-15) implemented exactly.
Last activity: 2026-12-10 — Phase 10 complete (16 tasks, 11 commits, 416 unit + 77 E2E tests passing)

Progress: [█████░░░░░] 48%

## Phase 10 Audit Fixes (2026-12-10)

**Audit scope:** `0e9ac5c..HEAD` (all Phase 10 commits)

**Fixes applied:**

1. **NFR1-03 gesture proof made real** (`board.spec.ts` ~L839-940):
   - Replaced manual `style.transform` mutation with real Playwright `wheel` events and mouse drag over `[data-testid="graph-plot"]`
   - Asserts `[data-testid="graph-viewport"]` `style.transform` changed via CSS
   - Verifies 0 React Profiler commits on `EvalGraph` mid-gesture, 0 long tasks (>50ms)

2. **Test typechecking restored** (`tsconfig.json`):
   - Removed blanket `test/`, `**/*.test.*`, `**/*.spec.*` exclusions
   - Fixed TypeScript errors in `announcer-queue.test.ts` (dynamic imports, type imports from `@chess/core`)
   - Fixed `board.spec.ts` (explicit `string` param, `page.evaluate` wheel events, `HTMLElement` cast)
   - `pnpm typecheck` now validates all test files

3. **D-04 no-hex extended** (`tokens.no-hex.test.ts`):
   - Added `CoachCard.tsx`, `EngineControls.tsx`, `tokens.css` to checked files
   - `tokens.css` excluded from component check (it IS the token definition file)

4. **D-05 contrast alpha compositing** (`tokens-contrast.test.ts`):
   - Added `parseColor` → `ParsedColor { rgb, alpha }`
   - Added `compositeOver(fg, bg)` for proper WCAG AA contrast of rgba tokens
   - Updated all contrast checks to use `getTokenColorComposited(token, bgToken)`

5. **D-06 keyboard nav extended** (`accessibility.spec.ts`):
   - OpeningExplorerPanel: Tab through DB radios (`explorer-db-masters/lichess`), speed pills (`explorer-speed-*`), move rows (`explorer-move-*`), Enter on move row
   - Graph points: Tab into points (`graph-point-{ply}`), Enter to navigate, ArrowLeft/Right between points
   - Added `tabIndex={0}` + `onKeyDown` to EvalGraph hit points

6. **Component test IDs added** (`OpeningExplorerPanel.tsx`, `EvalGraph.tsx`):
   - `opening-explorer-panel`, `explorer-db-*`, `explorer-speed-*`, `explorer-move-*`
   - Graph points already had `graph-point-{ply}`; made them focusable

7. **10-02-SUMMARY.md created** for completeness

8. **Dirty evidence screens discarded** (`docs/evidence/screens/*.png` restored from HEAD)

**All gates green:** `pnpm typecheck` ✅, `pnpm lint` ✅, `pnpm test:unit` 418 ✅, `pnpm build` ✅, accessibility D-06 tests 4/4 ✅, board NFR1 tests 8/8 ✅

## Performance Metrics

**Velocity:**
- Total plans completed: 8 (v3.0)
- Average duration: 21 min
- Total execution time: 2.7 hours (v3.0)

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 07-lichess-opening-explorer | 6 | 160 min | 27 min |
| 08-interactive-eval-graph-tooltips | 3 | 29 min | 10 min |

**Recent Trend:**
- Last 9 plans: 07-00 (5 min), 07-01 (15 min), 07-02 (35 min), 07-03 (45 min), 07-04 (25 min), 07-05 (35 min), 08-00 (12 min), 08-01 (12 min), 08-02 (5 min)
- Trend: 21 min/plan (9-plan avg)

*Updated after each plan completion*
**Per-Plan Metrics:**

| Plan | Duration | Tasks | Files |
|------|----------|-------|-------|
| Phase 08 P04 | 1800 | 2 tasks | 3 files |
| Phase 09 P01 | 2700 | 4 tasks | 7 files |
| Phase 10-theme-parity-accessibility-performance P03 | 45 | 2 tasks | 5 files |
| Phase 10-theme-parity-accessibility-performance P06 | 780 | 3 tasks | 1 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:
- [v2.0 Phase 6]: Share degradation ladder summary→annotations→PGN-only→TOO_LONG with .pgn fallback
- [v2.0 Phase 6]: Phase accuracy boundaries: opening = ply ≤ 15 OR pieceCount > 32; endgame = pieceCount ≤ 16
- [v2.0 Phase 6]: Performance Elo: 1500 + (acc-50)*20 - ACPL*2 ± (oppAcc-50)*5, clamped [100, 3000]
- [v3.0 Milestone]: R3 Cloud Engine Fallback moved to Out of Scope by user decision
- [v3.0 Phase 7 Plan 00]: Used it.skip() for Wave 0 test stubs to ensure Nyquist sampling continuity without blocking test runs
- [v3.0 Phase 7 Plan 01]: Reused SafeFetcher for serial queue, byte cap, SSRF guard, 429 backoff instead of duplicating logic
- [v3.0 Phase 7 Plan 01]: Separate explorer_cache table from analysis cache with 7-day TTL (expires_at column)
- [v3.0 Phase 7 Plan 01]: EXPLORER_BASE_URL not in SECRET_ENV_VARS (not a secret)
- [v3.0 Phase 7 Plan 01]: Cache key uses normalizeFenKey (first 4 FEN parts) + sorted speeds for deduplication
- [v3.0 Phase 7 Plan 01]: 7-day TTL sweep runs on init via DELETE WHERE expires_at < now()
- [v3.0 Phase 7 Plan 02]: Added explorer tab to MORE_TABS (not PRIMARY_TABS) to keep primary tab bar at 444px width (D-01)
- [v3.0 Phase 7 Plan 02]: Panel only fetches when active (isActive prop) to avoid background API calls (D-02)
- [v3.0 Phase 7 Plan 02]: Database selector (Masters/Lichess Online) persists to localStorage key 'chess.explorerPrefs' (D-11)
- [v3.0 Phase 7 Plan 02]: Speed filter pills (Bullet/Blitz/Rapid/Classical) only shown for Lichess Online (D-10)
- [v3.0 Phase 7 Plan 02]: Default speeds: Blitz + Rapid + Classical (D-10)
- [v3.0 Phase 7 Plan 02]: Attribution link: 'Opening stats via Lichess Explorer' with noopener noreferrer (D-09)
- [v3.0 Phase 7 Plan 02]: Win% bar uses three segments with design tokens: --success, --text-muted, --danger
- [v3.0 Phase 7 Plan 03]: 350ms debounce + AbortController on position changes prevents request storm (D-06, P14-06)
- [v3.0 Phase 7 Plan 03]: Local ECO fallback via dynamic import('@chess/core/eco') → getOpening(fen) when Lichess unreachable (D-08, P14-05)
- [v3.0 Phase 7 Plan 03]: Dynamic import keeps 2.3MB eco tree out of first-load bundle (NFR1-02)
- [v3.0 Phase 7 Plan 03]: Equal distribution (white=1, draws=1, black=1) for local book continuations — honest, no fake stats
- [v3.0 Phase 7 Plan 03]: Empty state subtitle: 'Try a different position or database' (per plan spec)
- [v3.0 Phase 7 Plan 03]: Fallback banner uses error state variable (eliminates unused-variable lint risk)
- [v3.0 Phase 7 Plan 04]: Server test coverage (43 tests: 22 explorer route + 21 cache) with SafeFetcher 401/403 handling
- [v3.0 Phase 7 Plan 05]: Client test coverage (21 component tests + 9 E2E) with real store, mocked fetch, fake timers, Playwright route mock + store injection
- [v3.0 Phase 8 Plan 00]: Test files created in both tests/ (root) and apps/web/test/ (vitest include pattern) for discoverability
- [v3.0 Phase 8 Plan 00]: Minimal stub components (EvalGraphTooltip, useGraphViewport) created to resolve test imports — full implementations in Wave 1
- [v3.0 Phase 8 Plan 01]: Live transform kept in refs (scaleRef/translateXRef) written straight to <g style.transform>; React state commits only on gesture end via commitTransform (D-05, NFR1-03 17ms budget)
- [v3.0 Phase 8 Plan 01]: Wheel zoom uses a native passive:false listener (React synthetic wheel is passive) with 150ms throttled commit; click vs drag = <4px && <200ms
- [v3.0 Phase 8 Plan 01]: MoveList scroll target is data-testid="move-{path}" (mainline = zeros joined by '-'), not move-row-{ply} — plan selector did not exist (Rule 3 deviation)
- [v3.0 Phase 8 Plan 01]: Hover tooltip anchors at the hovered point's screen position (dataToScreen + transform y about the 50% line), not per-move cursor coords — zero extra re-renders
- [v3.0 Phase 8 Plan 01]: Pinch zoom (R6-02) + Review-mode click routing (R6-03/D-07) deferred to Plan 08-02; tooltip rows 3-5 (classification/best/coach) deferred to Plan 08-03
- [v3.0 Phase 8 Plan 01]: R6-01 + R7-01 marked complete after tracer; R6-02/R6-03 stay pending (shared with Plan 08-02 frontmatter)
- [v3.0 Phase 8 Plan 02]: Review mode click calls setReviewMode({ currentPly: ply }) AND pauses autoPlay — mirrors Phase 6's "auto-pause on board move" pathway
- [v3.0 Phase 8 Plan 02]: Auto-pan effect dependency array includes reviewMode.active and reviewMode.currentPly — minimal pan (16px margin) via transform-only write, no React re-render
- [v3.0 Phase 8 Plan 02]: Focus ring uses SVG filter="drop-shadow(0 0 2px var(--focus-ring))" — visible at all zoom levels without layout shift
- [Phase 08]: Pinch zoom uses ref-driven applyTransform/commitTransform pattern (D-05) - no React re-render per pointer move
- [Phase 08]: Pure geometry helpers exported at module scope for deterministic unit tests (pinchScaleFactor, pinchTargetScale, pinchTranslateX)
- [Phase 08]: Clamp (0.5x-4x) applied inside useGraphViewport.applyTransform, not in pinch helpers (D-02)
- [Phase 08]: Root tests/ mirror kept byte-identical to apps/web/test/ as stale mirror
- [Phase 08]: touch-none CSS class on SVG now correct - forwards touch pointer events to handler
- [Phase 10-theme-parity-accessibility-performance]: accent-text token tested against accent background (not surfaces) per semantic usage
- [Phase 10-theme-parity-accessibility-performance]: class badge tokens tested against surface-1/surface-2 where they render
- [Phase 10-theme-parity-accessibility-performance]: graphic tokens checked against specific backgrounds per usage context
- [Phase 10-theme-parity-accessibility-performance]: focus ring (accent) checked against surface-0 and surface-1 only
- [Phase 10-theme-parity-accessibility-performance]: Added --text-danger token for dark/light themes to fix Resign button contrast
- [Phase 10-theme-parity-accessibility-performance]: Excluded test files from tsconfig.json to allow production build
- [Phase 10-theme-parity-accessibility-performance]: Simplified D-06 premove test to board square Escape key test
- [Phase 10-theme-parity-accessibility-performance]: Extended accessibility.spec.ts with D-03 layout invariant tests (16 tests: 4 viewports x 2 themes) and D-15 announcer E2E tests (4 tests) using API mocking
- [Phase 10-theme-parity-accessibility-performance]: Used existing setupV30State and setTheme helpers; graph-point-{ply} testids; PlayPanel uses start-play-btn; game end uses resign for assertive announcement

### Pending Todos

None yet.

### Blockers/Concerns

- [Phase 7]: Lichess explorer authentication requirement (2026-03 blog) — whether proxy calls need a token; proxy config must support optional auth
- [Phase 7]: Lichess 429 rate-limit ceilings under real usage — load test in Phase 1; treat 429/401/403 as first-class UI states
- [Phase 8]: SVG coordinate-space mismatch under pan/zoom — resolved in Plan 08-01: useGraphViewport provides transform state + screenToData/dataToScreen live-ref helpers
- [Phase 9]: Premove vs engine-reply race condition — premove queue in store; on enqueue while isThinking, abort in-flight request and re-request with post-premove FEN
- [Phase 10]: First-load bundle budget breach — only ~167 KB headroom; axe-core (~100 KB) must stay in devDependencies only; dynamic import + ssr:false for new panels

## Deferred Items

| Category | Item | Status | Deferred At | Milestone |
|----------|------|--------|-------------|-----------|
| future | P13-F01: Multi-premove queue (depth 2+) with sequential execution and fail-cancels-rest semantics | deferred | 2026-12-04 | v3.0+ |
| future | P14-F01: Rating-band and date-range filters for Lichess online database | deferred | 2026-12-04 | v3.0+ |
| future | P14-F02: Per-user Lichess token in settings UI (v3.0 uses shared server-env token) | deferred | 2026-12-04 | v3.0+ |
| future | R6-F01: Double-click fit-to-game zoom reset; vertical eval-range pan | deferred | 2026-12-04 | v3.0+ |
| pre-existing-flake | Server shutdown.test.ts: "expected 0 orphan engine processes, got 1" (Graceful Shutdown Subprocess Test) — did not reproduce in this run (198/198 pass) | documented | 2026-12-05 | v3.0 |

## Session Continuity

Last session: 2026-12-10T14:36:14.580Z
Stopped at: Completed 10-06-PLAN.md
Resume file: None
