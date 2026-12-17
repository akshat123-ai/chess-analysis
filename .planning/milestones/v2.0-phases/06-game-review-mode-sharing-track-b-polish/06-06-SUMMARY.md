---
phase: 06-game-review-mode-sharing-track-b-polish
plan: 06
subsystem: testing
tags: [e2e, review-mode, sharing, playwright, bundle-budget, zero-scroll]

requires:
  - phase: 06-game-review-mode-sharing-track-b-polish
    provides: [ReviewPanel, CoachCard, share.ts, buildShareUrlWithDegradation, loadFromShareHash, SummaryPanel phase accuracy/Performance Elo, page.tsx review tab + share entry points, move-list keyboard guard]
provides:
  - Comprehensive E2E test suite for Review Mode (R10): entry, Coach Card, ply stepping, critical moments, auto-play with speed control, auto-pause triggers, phase accuracy/Performance Elo, zero-scroll at 4 viewports
  - Comprehensive E2E test suite for Sharing (R11): 3 entry points (ReviewPanel, SummaryPanel, PGN menu), load-from-share restores ply + annotations, malformed/wrong-version hash shows safe banner, too-long game offers Download .pgn fallback, URL budget < 2000 chars
  - Bundle budget gate: first-load JS 443 KB < 610,092 bytes; lz-string code-split out of main chunk
  - Full verification suite green: unit (core + web), E2E (27 new tests), typecheck, lint
affects: [phase-verification, release-gate]

actuals:
  tokens: 9100
  tasks: 2
  commits: 3
plan_head_before: b22ae92
plan_head_after: f7c5b6c

tech-stack:
  added: []
  patterns:
    - E2E injection of analysis state via Zustand setState (no engine server required)
    - Share hash mount wiring with error-banner fallback
    - PGN-menu click-away backdrop z-index below header stacking context
    - Seeded random-walk PGN generator for compression-stress testing
    - Synthetic Shift+M key dispatch for CDP-compatible test automation

key-files:
  created:
    - apps/web/test/e2e/phase6-review-mode.spec.ts (19 tests, 6 describes, 4-viewport zero-scroll)
    - apps/web/test/e2e/phase6-sharing.spec.ts (8 tests: entry, load, malformed, too-long)
  modified:
    - apps/web/src/components/ReviewPanel.tsx (D-13: ']' as next-critical key; critical counter fix: last-critical-at-or-before-current-ply)
    - apps/web/src/app/page.tsx (R11 mount wiring for #s= hash; PGN-menu backdrop z-20 fix)
    - apps/web/src/store/chessStore.ts (removed pre-existing 'as any' lint blocker)

key-decisions:
  - E2E specs inject analysis via store.setState() rather than awaiting real engine (reuses Phase 5 pattern; avoids engine server dependency)
  - Load-from-share uses mount effect in page.tsx (not a separate component) to avoid SSR/IndexedDB race with initializeFromStore
  - ']' key added to ReviewPanel (SummaryPanel had it but was hidden-mounted — CDP Shift+m delivers 'm'+shiftKey:true, never 'M' → synthetic dispatch used)
  - Critical counter rewritten: clamping logic changed from findIndex(p > currentPly)-1 to last-critical-at-or-before-current-ply (fixes "Y of Y" on final critical + no wrap after)
  - PGN-menu click-away backdrop lowered from z-40 to z-20 (header z-30 stacking context trapped clicks on menu items — real user bug)
  - Pre-existing lint error chessStore.ts:578 'as any' removed (structural type match); deferred from 06-05, fixed here because it blocked this plan's lint gate

patterns-established:
  - "Mount wiring for share hash" — client-only effect in page.tsx checks window.location.hash before initializeFromStore, calls loadFromShareHash, catches → error banner with UI-SPEC copy
  - "Critical moment counter with semantic index" — shows "N of Y" where N = last critical moment ≤ current ply; handles boundaries correctly
  - "Seeded compression-stress PGN" — random-walk SAN game generated until compressed payload ≥ 1990 chars (covers degradation ladder stages)
  - "Synthetic key events for CDP Shift combos" — Playwright press('Shift+m') delivers 'm'+shiftKey; real 'M'+shiftKey dispatched via window.dispatchEvent

---

## Task Commits

Each task was committed atomically:

1. **Task 1: add Phase 6 review-mode E2E suite (19 scenarios)** - `743106b` (test)
2. **Task 2: add Phase 6 sharing E2E + hash-load wiring + PGN-menu z-index fix** - `f7c5b6c` (feat)
3. **Plan metadata** - `tbd` (docs: complete plan)

## Files Created/Modified

- `apps/web/test/e2e/phase6-review-mode.spec.ts` — 19 review-mode E2E scenarios across entry, Coach Card, navigation, auto-play, analysis displays, zero-scroll
- `apps/web/test/e2e/phase6-sharing.spec.ts` — 8 sharing E2E scenarios across 3 entry points, load-from-share, malformed/version banners, too-long download
- `apps/web/src/components/ReviewPanel.tsx` — ']' key for next-critical; critical counter fix (last-critical-at-or-before)
- `apps/web/src/app/page.tsx` — mount effect for #s= hash load + error banner; PGN-menu backdrop z-20 fix
- `apps/web/src/store/chessStore.ts` — removed 'as any' cast (lint blocker)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] ']' key missing from ReviewPanel (D-13)**
- **Found during:** Task 1 RED run — "m and ] jump to the next critical moment" test failed: `]` no-op, stayed at Ply 2
- **Issue:** D-13 specifies "m / ] for next critical moment"; ReviewPanel only handled 'm'
- **Fix:** Added `|| e.key === ']'` branch to the 'm' handler
- **Files modified:** `apps/web/src/components/ReviewPanel.tsx`
- **Verification:** test green in GREEN run
- **Committed in:** `743106b` (part of Task 1 commit)

**2. [Rule 1 - Bug] Critical counter showed "1 of 3" when standing on final critical moment (ply 5)**
- **Found during:** Task 1 RED run — "m and ] jump" test expected "Critical Moment 3 of 3" at ply 5, got "1 of 3"
- **Issue:** `findIndex(p > currentPly) - 1` returns -1 at/after last critical, clamped to 0
- **Fix:** Rewrote to `useMemo` computing last critical ≤ current ply (semantic index)
- **Files modified:** `apps/web/src/components/ReviewPanel.tsx`
- **Verification:** test green in GREEN run
- **Committed in:** `743106b` (part of Task 1 commit)

**3. [Rule 1 - Bug] PGN menu Copy/Download/Share items unclickable (backdrop z-index)**
- **Found during:** Task 2 RED run — "PGN menu share item copies a #s= URL" test timed out clicking menu item; backdrop `fixed inset-0 z-40` intercepted clicks
- **Issue:** `<header className="z-30">` creates stacking context; menu's `z-50` trapped at layer 30; click-away backdrop at root `z-40` covered menu items
- **Fix:** Lowered backdrop to `z-20` (below header)
- **Files modified:** `apps/web/src/app/page.tsx`
- **Verification:** PGN menu share test + all 3 entry-point tests green
- **Committed in:** `f7c5b6c` (part of Task 2 commit)

**4. [Rule 2 - Missing Critical] loadFromShareHash existed but never called on mount**
- **Found during:** Task 2 spec design — share payload loader existed in store but no UI wired to call it for `#s=` hashes; "open link in fresh session → land on shared ply with annotations restored" could not pass
- **Fix:** Added mount effect in page.tsx: reads `window.location.hash`, if `#s=` calls `loadFromShareHash`, catches → error banner with UI-SPEC copy; skips `initializeFromStore` when hash present
- **Files modified:** `apps/web/src/app/page.tsx`
- **Verification:** "load from shared URL" test + malformed/wrong-version banner tests green
- **Committed in:** `f7c5b6c` (part of Task 2 commit)

**5. [Rule 3 - Blocking] Pre-existing lint error `chessStore.ts:578` (`as any`)**
- **Found during:** Task 2 lint gate (`pnpm lint` failed on this line)
- **Issue:** Deferred from 06-05 (not in 06-05 file set); `SharePayload.ann` structurally identical to `annotationsByFen` → cast unnecessary
- **Fix:** Removed `as any` cast
- **Files modified:** `apps/web/src/store/chessStore.ts`
- **Verification:** `pnpm lint` fully green (all 4 packages + scripts)
- **Committed in:** `f7c5b6c` (part of Task 2 commit)

---

**Total deviations:** 5 auto-fixed (2 bugs, 1 missing-critical, 1 blocking lint, 1 UI bug)  
**Impact on plan:** All auto-fixes necessary for correctness/security/usability. No scope creep.

## Auth Gates

None — no authentication required for this plan's execution.

## Stub Tracking

None — no stubs introduced. All UI-SPEC copy/contracts implemented and verified.

## Threat Flags

None — no new network endpoints, auth paths, file access, or trust-boundary schema changes introduced. All sharing logic uses existing `buildShareUrl`/`loadFromShareHash` with established compression/degradation ladder.

## Self-Check: PASSED

All created files exist:
- FOUND: apps/web/test/e2e/phase6-review-mode.spec.ts
- FOUND: apps/web/test/e2e/phase6-sharing.spec.ts
- FOUND: apps/web/src/components/ReviewPanel.tsx
- FOUND: apps/web/src/app/page.tsx
- FOUND: apps/web/src/store/chessStore.ts

All commits exist:
- FOUND: 743106b
- FOUND: f7c5b6c
