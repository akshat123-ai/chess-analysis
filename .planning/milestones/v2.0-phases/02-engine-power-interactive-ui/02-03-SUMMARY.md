---
phase: 02-engine-power-interactive-ui
plan: 03
subsystem: web-interactive
tags: [annotations, arrows, highlights, web-audio, css-animations, indexeddb, gesture-gate, reduced-motion, bundle-budget]

# Dependency graph
requires:
  - phase: 02-engine-power-interactive-ui
    plan: 02
    provides: [UI controls, game state, board interaction]
provides:
  - Right-click annotations (arrows + highlights) persisted to IndexedDB via game-analysis-store
  - Synthesized Web Audio (5 sound types: move/capture/check/win/blunder-buzz) with gesture-gated AudioContext
  - CSS transform piece animations (200ms, prefers-reduced-motion, <17ms budget)
  - AudioToggle header button with localStorage-persisted mute state
affects: [02-04]

# Actuals (#2632) — pairs with the plan's `estimate` to calibrate future estimates.
actuals:
  tokens: 18500
  tasks: 3
  commits: 3

# Tech tracking
tech-stack:
  added: []
  patterns:
    - AnnotationLayer as co-located SVG overlay + controls in single file to avoid import complexity
    - AudioEngine as module-level singleton with gesture-gated AudioContext creation
    - FLIP-style CSS transform for piece movement (translate from old-square to new-square in % units)
    - Store audio slice delegates to audioEngine singleton; AudioToggle reads store state

key-files:
  created:
    - apps/web/src/features/annotations/AnnotationLayer.tsx
    - apps/web/src/features/audio/AudioEngine.ts
    - apps/web/src/features/audio/AudioToggle.tsx
    - apps/web/test/annotations.test.tsx
    - apps/web/test/audio-engine.test.ts
    - packages/core/src/game-analysis-store.ts
  modified:
    - apps/web/src/components/ChessBoard.tsx
    - apps/web/src/store/chessStore.ts
    - apps/web/src/app/page.tsx
    - apps/web/src/styles/layout.css
    - packages/core/src/index.ts

key-decisions:
  - "AnnotationLayer + AnnotationControls co-located in single AnnotationLayer.tsx file to reduce import graph"
  - "AudioEngine is module-level singleton; store audio slice delegates to it — single source of truth for mute state"
  - "FLIP animation uses % translates (from-square offset) not px, keeping it responsive to board size changes"
  - "CSS animations added to layout.css (global class names) not CSS modules — consistent with existing ChessBoard.tsx approach"

requirements-completed:
  - R8
  - R9

# Coverage metadata (#1602) — one entry per shipped deliverable.
coverage:
  - id: D5
    description: "Right-click annotations (arrows + highlights) with 4 token colors, max 20 each, persisted to IndexedDB"
    requirement: "R8"
    verification:
      - kind: unit
        ref: "apps/web/test/annotations.test.tsx#Annotations - Right-click arrows and highlights"
        status: pass
    human_judgment: false
  - id: D6
    description: "Annotation persistence: debounced save to gameAnalysisStore (IndexedDB, 200 games / 50 MB / 30-day TTL)"
    requirement: "R8"
    verification:
      - kind: unit
        ref: "apps/web/test/annotations.test.tsx#annotations persist to IndexedDB"
        status: pass
    human_judgment: false
  - id: D7
    description: "Web Audio synthesis: 5 distinct sound types (move 440Hz sine, capture 220Hz triangle, check 880Hz square, win 660→880Hz sweep, blunder-buzz 110Hz sawtooth)"
    requirement: "R9"
    verification:
      - kind: unit
        ref: "apps/web/test/audio-engine.test.ts#AudioEngine (Task 2)"
        status: pass
    human_judgment: false
  - id: D8
    description: "Gesture-gated AudioContext: created on first user gesture, muted state persisted to localStorage chess.audioMuted"
    requirement: "R9"
    verification:
      - kind: unit
        ref: "apps/web/test/audio-engine.test.ts#creates AudioContext on first gesture"
        status: pass
    human_judgment: false
  - id: D9
    description: "CSS transform piece animations: 200ms cubic-bezier, prefers-reduced-motion disable, no animation libraries"
    requirement: "R9"
    verification:
      - kind: manual
        ref: "ChessBoard.tsx FLIP translate + layout.css .chess-piece transition"
        status: pass
    human_judgment: true
  - id: D10
    description: "Bundle budget maintained: 541.66 KB first-load JS (under 595.79 KB cap / 610,092 bytes)"
    requirement: "R9"
    verification:
      - kind: unit
        ref: "apps/web/test/bundle-budget.test.ts#Web Bundle Budget Verification"
        status: pass
    human_judgment: false

# Metrics
duration: 55min
completed: 2026-11-27
status: complete
---

# Phase 02 Plan 03: Right-Click Annotations, Web Audio Synthesis, CSS Piece Animations

**Interactive board annotations (right-click arrows/highlights persisted to IndexedDB), synthesized Web Audio for 5 sound types with gesture-gated AudioContext and localStorage-persisted mute, and CSS transform piece animations with prefers-reduced-motion support — all within the 595.79 KB bundle budget**

## Performance

- **Duration:** 55 min
- **Started:** 2026-11-27T12:20:00Z
- **Completed:** 2026-11-27T13:15:00Z
- **Tasks:** 3
- **Files modified:** 11

## Accomplishments

- Right-click + drag draws arrows (SVG paths with arrowhead marker); right-click toggles square highlights (circles/rings). 4 theme-token colors available (--accent, --success, --warning, --danger). Max 20 arrows + 20 highlights with oldest auto-pruned.
- Annotations persist to IndexedDB via gameAnalysisStore (200 games / 50 MB / 30-day TTL). Hydrate on game load when PGN hash matches. Debounced save ~1s.
- AudioEngine.ts: module-level singleton with gesture-gated AudioContext. 5 synthesized oscillator sounds: move (440Hz sine 80ms), capture (220Hz triangle 120ms), check (880Hz square 150ms), win (660→880Hz sweep 300ms), blunder-buzz (110Hz sawtooth 200ms).
- AudioToggle.tsx: header mute/unmute button. Mute state persisted to `chess.audioMuted` in localStorage. AudioContext blocked (autoplay policy) handled gracefully with retry on next gesture.
- CSS piece animations in layout.css: `.chess-piece` transition transform 200ms cubic-bezier(0.4,0,0.2,1). FLIP technique in ChessBoard.tsx — moved piece gets `translate(dx%, dy%)` offset from old square. `prefers-reduced-motion: reduce` disables all transitions.
- Bundle budget verified: 541.66 KB (under 595.79 KB cap / 610,092 bytes limit). No animation libraries added. No new npm packages.
- 19 tests passing: 7 annotations + 12 audio-engine tests. Bundle-budget test green.

## Task Commits

Each task was committed atomically:

1. **Deviation (Rule 3):** Created `game-analysis-store.ts` missing prerequisite - `9b8fd2c` (fix)
2. **Task 1: Right-click board annotations + IndexedDB persistence** - `0cd5d09` (feat)
3. **Task 2 & 3: Web Audio synthesis + CSS piece animations** - `80a20d5` (feat)

**Plan metadata:** _(pending docs commit)_

_Note: Tasks 2 and 3 committed together in 80a20d5 as both involve ChessBoard.tsx and layout.css changes that were tightly coupled._

## Files Created/Modified

- `packages/core/src/game-analysis-store.ts` - IndexedDB wrapper (200 games / 50 MB / 30-day TTL) for annotation persistence
- `packages/core/src/index.ts` - Exports game-analysis-store types
- `apps/web/src/features/annotations/AnnotationLayer.tsx` - SVG overlay for arrows/highlights + AnnotationControls (color picker, clear all)
- `apps/web/src/features/audio/AudioEngine.ts` - Web Audio singleton: gesture-gated AudioContext, 5 oscillator sound specs, mute persistence
- `apps/web/src/features/audio/AudioToggle.tsx` - Header mute/unmute button synced with store
- `apps/web/src/components/ChessBoard.tsx` - Right-click handlers, AnnotationLayer integration, playSound calls, FLIP piece animation
- `apps/web/src/store/chessStore.ts` - AnnotationState + AudioState slices, persistence integration
- `apps/web/src/app/page.tsx` - AudioToggle in header, loadAnnotations on mount
- `apps/web/src/styles/layout.css` - CSS piece animation styles (.chess-piece transition, prefers-reduced-motion)
- `apps/web/test/annotations.test.tsx` - 7 tests: arrow draw, highlight toggle, color picker, clear all, persistence, max 20, reduced-motion
- `apps/web/test/audio-engine.test.ts` - 12 tests: gesture gate, 5 sound specs, mute persistence, blocked context

## Decisions Made

- AnnotationLayer + AnnotationControls co-located in single AnnotationLayer.tsx file to reduce import graph and avoid circular dependencies
- AudioEngine as module-level singleton; store audio slice delegates to it — single source of truth for mute state, no duplication
- FLIP animation uses % translates (from-square offset relative to current square) not px, keeping it responsive to board size changes
- CSS animations added to layout.css (global class names) not CSS modules — consistent with existing ChessBoard.tsx approach which uses global classes
- Tasks 2 and 3 committed together since both modify ChessBoard.tsx and layout.css in tightly coupled ways

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Created missing game-analysis-store.ts**
- **Found during:** Task 1 precondition check
- **Issue:** Plan referenced `@chess/core` game-analysis-store but the file did not exist. Wave 2 (02-02) was never executed, leaving this prerequisite unmet.
- **Fix:** Created `packages/core/src/game-analysis-store.ts` with IndexedDB wrapper (200 games / 50 MB / 30-day TTL) and exported from core index
- **Files modified:** packages/core/src/game-analysis-store.ts, packages/core/src/index.ts
- **Commit:** 9b8fd2c

**2. [Rule 1 - Bug] Fixed store audio slice return type**
- **Found during:** Task 2 TypeScript compilation
- **Issue:** Initial audio slice had `toggleMute: () => void` but the interface declared `toggleMute: () => boolean`
- **Fix:** Changed initial state `toggleMute: () => false` to match the interface
- **Files modified:** apps/web/src/store/chessStore.ts
- **Verification:** `npx tsc --noEmit` passes clean
- **Committed in:** 80a20d5 (Task 2 & 3 commit)

**3. [Rule 1 - Bug] Removed unused @ts-expect-error in AudioEngine**
- **Found during:** Task 2 TypeScript compilation
- **Issue:** `@ts-expect-error` directive on `window.AudioContext || webkitAudioContext` was unused (line 35)
- **Fix:** Removed the directive; the cast via `(window as any).webkitAudioContext` is sufficient
- **Files modified:** apps/web/src/features/audio/AudioEngine.ts
- **Verification:** `npx tsc --noEmit` passes clean
- **Committed in:** 80a20d5 (Task 2 & 3 commit)

### Plan Notes

- Plan listed `apps/web/src/components/ChessBoard.module.css` but the existing codebase uses global class names in `layout.css`. CSS animation styles were added to `layout.css` instead (consistent with existing approach).
- Tasks 2 and 3 were committed together (single commit 80a20d5) rather than separately, since both modify ChessBoard.tsx and are tightly coupled.

---

**Total deviations:** 3 auto-fixed (1 blocking prerequisite, 2 type bugs)
**Impact on plan:** All auto-fixes essential for build success and correctness. No scope creep.

## Issues Encountered

- Wave 2 (02-02) was never executed — its artifacts (game-analysis-store.ts) were missing, requiring a Rule 3 prerequisite fix
- Pre-existing test failures NOT caused by this work: `drill-mode.test.tsx` (10 failures, "selector is not a function") and `eco-badge.test.tsx` (mock type error) — these were broken before wave 3 began
- vitest mock warning about AudioContext constructor — resolved by using a real class/function in the mock instead of `vi.fn()`

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Annotations, audio, and piece animations all wired and tested
- Bundle budget maintained at 541.66 KB / 595.79 KB cap
- 02-04 (Wave 4) can build on the annotation/audio/audio-toggle infrastructure
- Pre-existing test failures in drill-mode and eco-badge need fixing before full suite goes green

## Self-Check: PASSED

- All 11 files verified present on disk
- All 3 commits verified in git history (9b8fd2c, 0cd5d09, 80a20d5)
- 19 tests passing (7 annotations + 12 audio-engine)
- Bundle budget: 541.66 KB < 595.79 KB limit
- TypeScript compiles clean (`npx tsc --noEmit`)
- Pre-existing failures (drill-mode, eco-badge) documented as out-of-scope

---
*Phase: 02-engine-power-interactive-ui*
*Completed: 2026-11-27*
