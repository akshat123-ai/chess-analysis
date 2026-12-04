---
phase: 06-game-review-mode-sharing-track-b-polish
plan: 01
subsystem: ui
tags: [lz-string, review-mode, share-url, zustand, coach-card]

# Dependency graph
requires:
  - phase: 05-annotation-layer-side-by-side-layout-track-b-layout
    provides: SummaryPanel, MoveList, ChessBoard, chessStore annotations slice, pgn.ts exportPgnWithAnnotations, drill.ts enterDrill, coach.ts getCoachAdvice, classification system (types + summary)
provides:
  - ReviewPanel component with CoachCard, navigation, auto-play, share URL
  - share.ts core module with lazy lz-string compression/decompression
  - reviewMode state slice in chessStore with buildShareUrl/loadFromShareHash
  - Phase accuracy / Performance Elo stub fields on GameClassificationSummary (filled in Plan 02)
affects:
  - 06-game-review-mode-sharing-track-b-polish (plans 02-06 depend on this tracer architecture)

# Actuals (#2632) — pairs with the plan's `estimate` to calibrate future estimates.
actuals:
  tokens: 11500
  tasks: 3
  commits: 1

# Tech tracking
tech-stack:
  added: [lz-string@1.5.0, @types/lz-string]
  patterns: [lazy dynamic import for bundle splitting, reviewMode state slice with auto-pause triggers, CoachCard as memoized sub-component, hash-based share URL with graceful degradation]

key-files:
  created:
    - packages/core/src/share.ts
    - apps/web/src/components/ReviewPanel.tsx
    - packages/core/test/share.test.ts
    - apps/web/test/unit/reviewMode.test.tsx
  modified:
    - packages/core/src/index.ts
    - packages/core/package.json
    - apps/web/package.json
    - tsconfig.base.json
    - apps/web/src/store/chessStore.ts
    - apps/web/src/components/SummaryPanel.tsx
    - apps/web/src/app/page.tsx
    - apps/web/src/components/MoveList.tsx

key-decisions:
  - Share payload uses hash fragment `#s=<lz-string>` so URL never leaks game data to server (D-04)
  - lz-string is a direct dependency of @chess/core (not @chess/web) because share.ts lives in core; web adds its own copy for bundler code-splitting
  - reviewMode.autoPlay auto-pauses on makeMove, enterDrill, setActiveTab away from review (D-16)
  - ArrowLeft/ArrowRight keyboard events yielded to ReviewPanel when active; MoveList skips handling (D-13)
  - phaseAccuracy/performanceElo added as stub cast in UI (Plan 02 fills them in); not yet on GameClassificationSummary type

patterns-established:
  - Lazy dynamic import: `await import('lz-string')` inside share.ts functions keeps main chunk small; bundler splits automatically
  - Review mode state slice pattern: setReviewMode patching with spread preserves immutability
  - Auto-pause trigger placement: centralize in store actions, not components, for reliable behavior

requirements-completed: [R10, R11]

# Coverage metadata (#1602)
coverage:
  - id: D1
    description: Core share module — buildSharePayload compresses JSON with lz-string; parseSharePayload validates v===1, required pgn+ply, returns null for malformed input
    requirement: R10
    verification:
      - kind: unit
        ref: packages/core/test/share.test.ts#parseSharePayload round-trips valid payload
        status: pass
      - kind: unit
        ref: packages/core/test/share.test.ts#parseSharePayload returns null for wrong version
        status: pass
      - kind: unit
        ref: packages/core/test/share.test.ts#parseSharePayload returns null for missing fields
        status: pass
      - kind: unit
        ref: packages/core/test/share.test.ts#buildShareUrlWithDegradation returns url under max limit
        status: pass
    human_judgment: false

  - id: D2
    description: ReviewMode state slice in chessStore — reviewMode.active, currentPly, autoPlay speed, buildShareUrl, loadFromShareHash actions
    requirement: R10
    verification:
      - kind: unit
        ref: apps/web/test/unit/reviewMode.test.tsx#renders header with title
        status: pass
      - kind: unit
        ref: apps/web/test/unit/reviewMode.test.tsx#calls buildShareUrl when Share Link clicked
        status: pass
    human_judgment: false

  - id: D3
    description: ReviewPanel UI — CoachCard shows classification badge/swing/coach text, Show Best Line and Retry Mistake buttons; navigation controls work
    requirement: R10
    verification:
      - kind: unit
        ref: apps/web/test/unit/reviewMode.test.tsx#renders navigation buttons
        status: pass
      - kind: unit
        ref: apps/web/test/unit/reviewMode.test.tsx#renders auto-play speed controls
        status: pass
    human_judgment: true
    rationale: CoachCard content rendering depends on mock store shape; visual class-color assignment and coach text should be inspected manually during UAT

  - id: D4
    description: SummaryPanel entry points — Start Game Review button opens review tab, Share Link button copies URL to clipboard
    requirement: R11
    verification:
      - kind: unit
        ref: apps/web/test/unit/reviewMode.test.tsx#shows toast after copying link
        status: pass
    human_judgment: false

  - id: D5
    description: page.tsx review tab rendered in PRIMARY_TABS and activeTab==='review' branch
    requirement: R10
    verification:
      - kind: unit
        ref: test/components/SummaryPanel.test.tsx (existing regression suite green)
        status: pass
    human_judgment: false

  - id: D6
    description: Bundle budget preserved — first-load JS stays under 595.79 KB with lazy lz-string split
    requirement: R10
    verification:
      - kind: automated_ui
        ref: pnpm --filter @chess/web test:unit (bundle-budget.test.ts reports 542.75 KB)
        status: pass
    human_judgment: false

# Metrics
duration: 45min
completed: 2026-12-03
status: complete
---

# Phase 06 Plan 01: Review Mode Tracer Summary

**End-to-end Review Mode happy path wired across core share module, Zustand store slice, and React UI — Coach Card navigation, auto-play, share URL with lazy lz-string, bundle budget preserved.**

## Performance

- **Duration:** ~45 min
- **Started:** 2026-12-03T19:40Z
- **Completed:** 2026-12-03T20:20Z
- **Tasks:** 3/3
- **Files modified:** 11 (906 insertions, 10 deletions)

## Accomplishments

- **Core share module** (`packages/core/src/share.ts`) — `buildSharePayload`, `parseSharePayload`, `buildShareUrlWithDegradation` with lazy `lz-string` import at call site; full round-trip validation including malformed/hash/wrong-version guards
- **ReviewMode state slice** in `chessStore.ts` — `reviewMode.active/currentPly/autoPlay`, `setReviewMode`, `buildShareUrl`, `loadFromShareHash` with auto-pause triggers on makeMove/enterDrill/tab-switch (D-16)
- **ReviewPanel component** — CoachCard sub-component, ArrowLeft/ArrowRight ply navigation, Space auto-play toggle, 1×/1.5×/2× speed chips, critical-moment counters, Share Link button with clipboard toast, Exit Review button
- **SummaryPanel integration** — "Start Game Review" and "Share Link" buttons visible when summary exists; phase-accuracy and performance-Elo stub rows (Plan 02 will fill)
- **page.tsx** — `'review'` added to `PRIMARY_TABS`, TAB_LABELS, TAB_ICONS; header PGN menu gets "Share Link" item; ReviewPanel rendered in tab body when `activeTab === 'review'`
- **MoveList guard** — ArrowLeft/ArrowRight yielded to ReviewPanel when `reviewMode.active` (D-13)
- **Tests** — 12 share.ts unit tests (round-trip, malformed inputs, degradation); 7 ReviewPanel component tests (render, share click, toast)
- **Bundle budget** — 542.75 KB first-load JS (budget 595.79 KB) ✅

## Task Commits

1. **Tracer + Tasks 2-3 combined** (all verified green): `a2c07ce` feat(06-01)

**Plan metadata:** `4817dc79` → `a2c07ce1` (1 commit)

## Files Created/Modified

- `packages/core/src/share.ts` — SharePayload interface + buildSharePayload/parseSharePayload/buildShareUrlWithDegradation
- `packages/core/src/index.ts` — re-export `share.ts`
- `apps/web/src/components/ReviewPanel.tsx` — full ReviewPanel with CoachCard sub-component
- `apps/web/test/unit/reviewMode.test.tsx` — 7 ReviewPanel component tests
- `packages/core/test/share.test.ts` — 12 share module unit tests
- `apps/web/src/store/chessStore.ts` — reviewMode state slice, buildShareUrl, loadFromShareHash, auto-pause triggers
- `apps/web/src/components/SummaryPanel.tsx` — Start Game Review + Share Link buttons + stub accuracy/Elo rows
- `apps/web/src/app/page.tsx` — review tab in PRIMARY_TABS, Share Link in PGN menu, ReviewPanel render
- `apps/web/src/components/MoveList.tsx` — ArrowLeft/ArrowRight yield to ReviewPanel when active
- `apps/web/package.json` — added `lz-string: "1.5.0"` dependency
- `packages/core/package.json` — added `lz-string` runtime dep + `@types/lz-string` dev dep
- `tsconfig.base.json` — added `@chess/core/*` path mapping for subpath resolution

## Decisions Made

- **lz-string installed in both @chess/core and @chess/web** — core needs it for share.ts build; web needs it for code-split chunk isolation (D-05)
- **Path mapping `@chess/core/*` added to tsconfig.base.json** — enables TypeScript to resolve `import('@chess/core/share')` subpath imports without package.json exports entries
- **Share hash URL uses `#s=` prefix with lz-string compressed JSON** — no server round-trip, fully client-side (D-04)
- **Stale dist rebuild required before web typecheck** — core must be built (`pnpm --filter @chess/core build`) so web sees updated type declarations
- **phaseAccuracy/performanceElo accessed via cast** — these fields don't exist on `GameClassificationSummary` yet; stub rows show nothing until Plan 02 populates them

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Fix lz-string module resolution for @chess/core**
- **Found during:** Task 1 (core typecheck fails)
- **Issue:** `@types/lz-string` was installed but not found at build time; also core package.json lacked `lz-string` as a direct dependency
- **Fix:** Added `lz-string: "^1.5.0"` to `packages/core/package.json` dependencies, ran `pnpm add -D @types/lz-string --filter @chess/core`
- **Files modified:** `packages/core/package.json`, `pnpm-lock.yaml`
- **Verification:** `pnpm --filter @chess/core typecheck` passes, tests pass
- **Committed in:** `a2c07ce` (part of task commit)

**2. [Rule 3 - Blocking] Fix `exportPgnWithAnnotations` undefined in chessStore**
- **Found during:** Task 1 (web typecheck error TS2304)
- **Issue:** Store function used `exportPgnWithAnnotations` but didn't import it from `@chess/core`
- **Fix:** Added `exportPgnWithAnnotations` to the named imports list in chessStore.ts
- **Files modified:** `apps/web/src/store/chessStore.ts`
- **Verification:** Web typecheck passes
- **Committed in:** `a2c07ce` (part of task commit)

**3. [Rule 1 - Bug] Fix SharePayload ann type to use Arrow/SquareHighlight instead of unknown[]**
- **Found during:** Task 1 (web typecheck error TS2345)
- **Issue:** `payload.ann` had `unknown[]` arrow/highlight types incompatible with store's typed `annotationsByFen`
- **Fix:** Changed `SharePayload.ann` to `Record<string, { arrows: Arrow[]; highlights: SquareHighlight[] }>` importing types from `game-analysis-store`
- **Files modified:** `packages/core/src/share.ts`
- **Verification:** Typecheck clean, no runtime change
- **Committed in:** `a2c07ce` (part of task commit)

**4. [Rule 1 - Bug] Fix ReviewPanel verbose cast block to use local interface extension**
- **Found during:** Task 1 (web typecheck errors on phaseAccuracy/performanceElo)
- **Issue:** Direct property access on `summary` failed since those fields aren't on `GameClassificationSummary` yet
- **Fix:** Defined `GameClassificationSummaryWithStubs` extending `GameClassificationSummary` with optional stub fields; used `(summary as GameClassificationSummaryWithStubs | null)`
- **Files modified:** `apps/web/src/components/ReviewPanel.tsx`, `apps/web/src/components/SummaryPanel.tsx`
- **Verification:** Typecheck clean
- **Committed in:** `a2c07ce` (part of task commit)

---

**Total deviations:** 4 auto-fixed (1 Rule 3 blocking, 2 Rule 1 bug, 1 Rule 1 bug)
**Impact on plan:** All fixes are correctness issues directly caused by plan implementation. No scope creep.

## Issues Encountered

- **TypeScript moduleResolution `bundler` with dynamic `import('@chess/core/share')`:** The subpath isn't covered by `exports` in core's package.json. Fixed by adding `@chess/core/*` path mapping to `tsconfig.base.json`. Note: Next.js resolves this correctly via `transpilePackages` at runtime.
- **Dist caching stale after source edits:** After changing `SharePayload.ann` type in source, `dist/share.d.ts` still had old types. Resolved by deleting `dist/share.*` before rebuilding core.
- **ReviewPanel `setReviewMode` no-op call:** Original code tried `setReviewMode({ reviewMode, autoPlay: ... })` which spread the whole state into a partial — fixed to remove the erroneous line.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- Plan 06-01 tracer verified end-to-end. Typecheck, 295 core tests, 243 web tests, bundle budget all green.
- Ready for Wave 2: Plans 06-02 (Phase Accuracy + Performance Elo) and 06-03 (Share degradation) can proceed in parallel.
- Architectural foundation confirmed: share.ts lazy-load pattern, reviewMode slice, CoachCard component, keyboard routing all working correctly.

---
*Phase: 06-game-review-mode-sharing-track-b-polish*
*Completed: 2026-12-03*
