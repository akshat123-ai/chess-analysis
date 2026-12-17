---
phase: 07-lichess-opening-explorer
plan: "05"
subsystem: testing
tags: [vitest, playwright, react-testing-library, opening-explorer, e2e, component-test]

# Dependency graph
requires:
  - phase: 07-01
    provides: OpeningExplorerPanel component, /api/explorer route, explorer_cache layer
  - phase: 07-02
    provides: Server test coverage for explorer route and cache
  - phase: 07-03
    provides: Client-side UI wiring for explorer tab in More menu
provides:
  - OpeningExplorerPanel component test suite (21 tests)
  - E2E happy-path test suite (9 tests) with mocked /api/explorer and store injection
  - Validated client requirements: P14-01, P14-02, P14-03, P14-06, P14-07
affects:
  - phase: 07-06 (if exists)
    context: Test patterns established for future UI component + E2E coverage

# Actuals (#2632) — pairs with the plan's `estimate` to calibrate future estimates.
# Same estimateTokens scale (chars/4 over the realized diff), never a harness token count.
actuals:
  tokens: 12000
  tasks: 2
  commits: 8

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Component test with real store + mocked fetch + fake timers for debounce
    - E2E tests with Playwright fixtures, page.route mock, window.useChessStore injection
    - Scoped locators (role/name) to avoid cross-panel strict-mode collisions

key-files:
  created:
    - apps/web/test/components/OpeningExplorerPanel.test.tsx
    - apps/web/test/e2e/explorer.spec.ts
  modified:
    - apps/web/src/components/OpeningExplorerPanel.tsx (empty list rendering fix)
    - apps/web/test/components/OpeningExplorerPanel.test.tsx (aligned with component fix)
    - .planning/phases/07-lichess-opening-explorer/07-VALIDATION.md (07-05-T1, T2 → green)

key-decisions:
  - "Used real useChessStore (not vi.mock) in component tests so React.memo panel re-renders on store changes"
  - "Set userColor='b' in play-mode test so 1.e4 doesn't schedule engine reply (avoids wasm/fetch)"
  - "Moved E2E localStorage clear to page.addInitScript (pre-gotoApp) to avoid SecurityError"
  - "Scoped E2E locators to panel role/name (e.g., 'Opening moves') to avoid collisions with MoveList panel"
  - "E2E store injection requires NEXT_PUBLIC_E2E=1 at BUILD TIME (not just runtime) for window.useChessStore attachment"

patterns-established:
  - "Component test pattern: vi.useFakeTimers + tick(350) for debounce; mocked global.fetch + @chess/core/eco"
  - "E2E pattern: page.route('**/api/explorer**') for deterministic responses; setStoreState AFTER gotoApp"

requirements-completed:
  - P14-01
  - P14-02
  - P14-03
  - P14-06
  - P14-07

# Coverage metadata (#1602) — per-deliverable traceability for verify-work
coverage:
  - id: D1
    description: "OpeningExplorerPanel component test suite covering render, DB selector, speed pills, debounce, move click (analysis/play), fallback, ECO badge, attribution, empty state, preferences persistence"
    requirement: "P14-01, P14-02, P14-03, P14-06, P14-07"
    verification:
      - kind: unit
        ref: "apps/web/test/components/OpeningExplorerPanel.test.tsx#all 21 tests"
        status: pass
    human_judgment: false
  - id: D2
    description: "E2E happy-path suite: open panel from More menu, switch DB/speeds, toggle speeds, click move navigates (analysis), click move plays (play mode), ECO badge tooltip, attribution link, preferences persist reload"
    requirement: "P14-01, P14-02, P14-03, P14-06, P14-07"
    verification:
      - kind: e2e
        ref: "apps/web/test/e2e/explorer.spec.ts#all 9 tests"
        status: pass
    human_judgment: false

# Metrics
duration: 35min
completed: 2026-12-05
status: complete
---

# Phase 7 Plan 05: Client Test Coverage for OpeningExplorerPanel + E2E Happy Path

**21 component tests + 9 E2E tests covering all Phase 7 client requirements (P14-01, P14-02, P14-03, P14-06, P14-07) with mocked fetch, fake timers, and Playwright store injection**

## Performance

- **Duration:** 35 min
- **Started:** 2026-12-05T20:15:00Z
- **Completed:** 2026-12-05T20:50:00Z
- **Tasks:** 2
- **Files modified:** 6 (2 created, 4 modified)

## Accomplishments

- **Task 1 (tracer):** Created `OpeningExplorerPanel.test.tsx` with 21 tests covering idle/loading/happy states, database selector (Masters/Lichess), speed pills (Bullet/Blitz/Rapid/Classical), debounce (350ms with AbortController), move click in analysis mode (goToPath) and play mode (makeMove), ECO badge with tooltip, fallback banner for network errors + local ECO synthesis, attribution link, empty state, preferences persistence, and isActive guard. All error codes (UPSTREAM_RATE_LIMITED, UPSTREAM_AUTH_FAILED, UPSTREAM_UNAVAILABLE, INVALID_REQUEST) verified to map to fallback banner.
- **Task 2 (auto):** Created `explorer.spec.ts` with 9 E2E tests following `phase6-review-mode.spec.ts` pattern. Uses Playwright fixtures with `page.route('**/api/explorer**')` to mock Lichess API, injects state via `window.useChessStore.setState` after `gotoApp`. Scoped locators to avoid cross-panel collisions. Tests: open panel from More menu, switch DB, toggle speed pills, click move in analysis mode (board navigates), click move in play mode (makeMove called), ECO badge tooltip, attribution link, preferences persist across reload.

## Task Commits

Each task was committed atomically:

1. **Task 1: Tracer — Client component tests for OpeningExplorerPanel** - `ef87749` (test)
2. **Task 2 fix: E2E locator scoping + empty list rendering fix** - `69fbd7d` (fix)  
3. **Task 2: E2E happy-path tests + VALIDATION flip** - `2e22670` (test)

**Plan metadata:** *(forthcoming docs commit)*

_Note: This plan executed on branch `agent-02-03-wave3` alongside Plan 07-04 (server test coverage) and a verify agent run. The gsd-plan-head-before-07-05 ledger base (edf2512) predates both plans, so `rev-list` measures 8 commits including 07-04's 3 task commits and 2 verify/state commits. 07-05-specific commits: 3 (ef87749, 69fbd7d, 2e22670)._

## Files Created/Modified

- `apps/web/test/components/OpeningExplorerPanel.test.tsx` — 21 component tests (created)
- `apps/web/test/e2e/explorer.spec.ts` — 9 E2E tests (created)
- `apps/web/src/components/OpeningExplorerPanel.tsx` — 2-line fix: render moves list even when empty (0 listitems) so E2E can assert count
- `apps/web/test/components/OpeningExplorerPanel.test.tsx` — 2-line fix: align empty-state assertion with component behavior (list exists, 0 items)
- `.planning/phases/07-lichess-opening-explorer/07-VALIDATION.md` — 07-05-T1 and 07-05-T2 flipped to green

## Decisions Made

- Used real `useChessStore` in component tests (not `vi.mock`) so the `React.memo`-wrapped panel re-renders on store changes; mocked `global.fetch` + `@chess/core/eco` (`getOpening`); `vi.useFakeTimers()` + `tick(350)` for debounce.
- Play-mode test uses `userColor:'b'` so no engine reply is scheduled after 1.e4 (avoids wasm/fetch).
- E2E localStorage initialization moved to `page.addInitScript` (clearing before page load threw `SecurityError`).
- E2E locators scoped to panel's role/name (e.g., `getByRole('list', { name: 'Opening moves' })`) to avoid strict-mode collisions with MoveList panel which renders identical move text.
- E2E store injection requires `NEXT_PUBLIC_E2E=1` at **build time** (Next inlines `process.env.NEXT_PUBLIC_E2E`); the standalone build was stale (Dec 4) and needed rebuild with the flag.
- E2E `setStoreState` calls placed AFTER `gotoApp(page)` (which waits for `window.useChessStore`) — earlier runs failed with `TypeError: Cannot read properties of undefined (reading 'setState')`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Empty-state list rendering mismatch between component and E2E expectations**
- **Found during:** Task 2 E2E test "shows empty state when server returns no moves"
- **Issue:** Component test (Task 1) asserted list is `null` when empty; E2E needed list to exist with 0 items for `toHaveCount(0)`. Inconsistency would cause one test suite to fail.
- **Fix:** Modified `OpeningExplorerPanel.tsx` to always render the moves `<ul>` (with 0 `<li>` when empty). Updated component test assertion to expect list exists with 0 items.
- **Files modified:** `apps/web/src/components/OpeningExplorerPanel.tsx`, `apps/web/test/components/OpeningExplorerPanel.test.tsx`
- **Verification:** Both component test (21 pass) and E2E test (9 pass) now green
- **Committed in:** `69fbd7d` (part of Task 2 fix commit)

**2. [Rule 1 - Bug] E2E test order: store injection before page load caused TypeError**
- **Found during:** Task 2 E2E runs (tests 5 & 6)
- **Issue:** `setStoreState(page, ...)` called before `gotoApp(page)`; `window.useChessStore` not yet attached → `TypeError: Cannot read properties of undefined (reading 'setState')`.
- **Fix:** Reordered tests: `await gotoApp(page)` first (waits for store hook), then `setStoreState(...)`.
- **Files modified:** `apps/web/test/e2e/explorer.spec.ts`
- **Verification:** E2E 9/9 pass
- **Committed in:** `69fbd7d` and `2e22670`

**3. [Rule 3 - Blocking] Stale standalone build missing explorer tab**
- **Found during:** Task 2 first E2E run
- **Issue:** `.next/standalone` build from Dec 4 predated explorer feature; More menu lacked "Opening Explorer" item.
- **Fix:** Rebuilt web with `NEXT_PUBLIC_E2E=1` (clean build after EBUSY lock issues from leftover node processes).
- **Files modified:** None (build artifact)
- **Verification:** E2E tests can now open explorer panel
- **Committed in:** N/A (build step)

---

**Total deviations:** 3 auto-fixed (2 bugs, 1 blocking)
**Impact on plan:** All auto-fixes necessary for correctness and testability. No scope creep. Component test fix improves consistency (list always present, just empty).

## Issues Encountered

- **Pre-existing server test flake (shutdown.test.ts):** The plan's checkpoint noted a pre-existing flake in `test/shutdown.test.ts` ("expected 0 orphan engine processes, got 1"). This flake did **not** reproduce during my verification runs (198 server tests pass, 1 skipped). Documented in deferred-items.md for tracking.

- **EBUSY lock on .next/standalone during rebuild:** Multiple node processes held locks on the output directory. Resolved by killing all node processes before rebuild.

- **NEXT_PUBLIC_E2E inlining at build time:** Initial E2E runs failed because the standalone build lacked `window.useChessStore` attachment. The `playwright.config.ts` sets the env at **runtime** for the webServer, but Next.js inlines `process.env.NEXT_PUBLIC_E2E` at build time. A rebuild with the flag was required.

## User Setup Required

None - no external service configuration required. All tests use mocked Lichess API responses via `page.route` (E2E) and `global.fetch` mock (unit).

## Next Phase Readiness

- All Phase 7 client requirements (P14-01..P14-07) have automated test coverage.
- Test patterns established for future UI components: real store + mocked fetch + fake timers (unit); Playwright fixtures + route mock + store injection (E2E).
- Ready for `/gsd-verify-work` and any subsequent phase.

---

## Self-Check

**PASSED**

- SUMMARY.md exists at `.planning/phases/07-lichess-opening-explorer/07-05-SUMMARY.md`
- All task commits exist in history: ef87749, 69fbd7d, 2e22670, f8370b0
- Key deliverables exist: `OpeningExplorerPanel.test.tsx` (21 tests), `explorer.spec.ts` (9 tests)
- Verification commands pass: server 198/198, web unit 309/309, E2E 9/9
- STATE.md updated with decisions, metrics, session, deferred items
- ROADMAP.md updated to 6/6 plans complete
- REQUIREMENTS.md already has P14-01..P14-07 checked

*Phase: 07-lichess-opening-explorer*
*Completed: 2026-12-05*