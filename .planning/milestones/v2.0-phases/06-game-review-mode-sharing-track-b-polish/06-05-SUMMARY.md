---
phase: 06-game-review-mode-sharing-track-b-polish
plan: 05
subsystem: ui
tags: [react, zustand, vitest, testing-library, share-url, review-mode, nextjs]

# Dependency graph
requires:
  - phase: 06-01
    provides: reviewMode store slice (active/currentPly/autoPlay), setReviewMode, ReviewPanel skeleton
  - phase: 06-02
    provides: calculatePhaseAccuracy/calculatePerformanceElo in @chess/core, wired into chessStore.setAnalysisResults
  - phase: 06-03
    provides: buildShareUrl with degradation ladder (TOO_LONG contract), Plan 03 toast pattern, MoveList ArrowLeft/ArrowRight guard, review tab + header Share Link scaffolding
provides:
  - SummaryPanel "Start Game Review" + "Share Link" entry points with full Plan 03 toast error handling
  - Phase accuracy row (X.X% precision, hidden when any phase null) in SummaryPanel
  - Performance Elo row (White/Black integers) in SummaryPanel
  - 14 unit tests locking SummaryPanel review/share/phase-accuracy/Elo contracts
  - Distinct List icon for the review tab (no longer duplicating Lines' GitBranch)
affects: [gsd-verify-work UAT for phase 06, e2e share/review specs]

# Actuals (#2632) — pairs with the plan's `estimate` to calibrate future estimates.
actuals:
  tokens: 4426
  tasks: 2
  commits: 5

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Plan 03 share toast pattern reused in SummaryPanel (Link copied / Clipboard blocked / TOO_LONG + Download .pgn action)"
    - "TDD RED→GREEN with ancestor-verified gate commits on a shared wave branch"

key-files:
  created:
    - apps/web/test/unit/summaryPanel.test.tsx
  modified:
    - apps/web/src/components/SummaryPanel.tsx
    - apps/web/src/app/page.tsx

key-decisions:
  - "Phase accuracy row hidden entirely when any phase is null (game too short) instead of rendering em-dash placeholders — matches plan behavior spec and UI-SPEC 'partial' state"
  - "Phase accuracy values rendered via toFixed(1) so whole-number accuracies still display X.X% per the must-have format"
  - "Share Link in SummaryPanel reuses the exact Plan 03 toast pattern from ReviewPanel (Link copied / Clipboard blocked / TOO_LONG + Download .pgn) instead of the previous silent-catch + immediate download"
  - "Review tab icon switched to lucide List so it no longer duplicates the Lines tab's GitBranch glyph"

patterns-established:
  - "Share toast: local toast state + 3s auto-dismiss with unmount cleanup, share-link-toast / share-link-toast-action testids"

requirements-completed: [R10, R11]

# Coverage metadata (#1602)
coverage:
  - id: D1
    description: "Start Game Review primary button in SummaryPanel (visible when summary exists, click sets reviewMode {active, currentPly:0} and opens review tab)"
    requirement: R10
    verification:
      - kind: unit
        ref: "apps/web/test/unit/summaryPanel.test.tsx#clicking Start Game Review activates review mode at ply 0 and opens the review tab"
        status: pass
      - kind: unit
        ref: "apps/web/test/unit/summaryPanel.test.tsx#does not render Start Game Review when no summary exists"
        status: pass
    human_judgment: false
  - id: D2
    description: "Share Link secondary button in SummaryPanel with Plan 03 toast handling (Link copied, Clipboard blocked, TOO_LONG + Download .pgn action)"
    requirement: R11
    verification:
      - kind: unit
        ref: "apps/web/test/unit/summaryPanel.test.tsx#clicking Share Link builds a share URL, copies it, and shows a Link copied toast"
        status: pass
      - kind: unit
        ref: "apps/web/test/unit/summaryPanel.test.tsx#shows the clipboard-blocked toast when the clipboard write fails"
        status: pass
      - kind: unit
        ref: "apps/web/test/unit/summaryPanel.test.tsx#shows the too-long toast with a Download .pgn action when the URL exceeds the limit"
        status: pass
    human_judgment: false
  - id: D3
    description: "Phase accuracy row 'Opening: X.X% | Middlegame: Y.Y% | Endgame: Z.Z%' with per-phase testids, semibold mono secondary styling, hidden when any phase is null"
    requirement: R10
    verification:
      - kind: unit
        ref: "apps/web/test/unit/summaryPanel.test.tsx#renders phase accuracies in \"Opening: X.X% | Middlegame: Y.Y% | Endgame: Z.Z%\" format"
        status: pass
      - kind: unit
        ref: "apps/web/test/unit/summaryPanel.test.tsx#hides the whole phase accuracy row when any phase is null (game too short)"
        status: pass
      - kind: unit
        ref: "apps/web/test/unit/summaryPanel.test.tsx#formats one-decimal precision even for whole-number accuracies"
        status: pass
    human_judgment: false
  - id: D4
    description: "Performance Elo row 'White: NNNN | Black: MMMM' with performance-elo-white/black testids, mono primary styling, hidden when absent"
    requirement: R10
    verification:
      - kind: unit
        ref: "apps/web/test/unit/summaryPanel.test.tsx#renders performance Elo as \"White: NNNN | Black: MMMM\" integers"
        status: pass
      - kind: unit
        ref: "apps/web/test/unit/summaryPanel.test.tsx#hides the performance Elo row when performanceElo is absent"
        status: pass
    human_judgment: false
  - id: D5
    description: "Review tab in PRIMARY_TABS (tab-review testid, 'Review' label, List icon) rendering ReviewPanel when active"
    requirement: R10
    verification:
      - kind: other
        ref: "source inspection: page.tsx PRIMARY_TABS/TAB_LABELS/TAB_ICONS include review; ReviewPanel rendered at activeTab==='review' (lines 83, 95-96, 107, 740-744); next build passes"
        status: pass
    human_judgment: true
    rationale: "Tab click → panel switch is browser-level interaction; no automated UI test exercises it in this plan's suite"
  - id: D6
    description: "Header More (PGN) menu offers Share Link after Download .pgn (pgn-menu-share-link testid, Share2 icon)"
    requirement: R11
    verification:
      - kind: other
        ref: "source inspection: page.tsx pgn-menu-share-link button at lines 446-487 with buildShareUrl + TOO_LONG download fallback; next build passes"
        status: pass
    human_judgment: true
    rationale: "Menu open/copy interaction is browser-level; clipboard behavior verified at unit level only in SummaryPanel"
  - id: D7
    description: "MoveList yields ArrowLeft/ArrowRight to ReviewPanel while Review Mode is active (D-13 keyboard guard)"
    requirement: R10
    verification:
      - kind: other
        ref: "source inspection: MoveList.tsx lines 1060-1062 guard at top of handleKeyDown reading reviewMode.active; full web unit suite 287/287 green"
        status: pass
    human_judgment: true
    rationale: "Cross-component keyboard routing (window keydown listeners) is browser-level behavior; guard pre-existed from 06-03 and was verified structurally per plan instruction"

# Metrics
commits: 5
plan_head_before: 41d2b15312260a13a6911f61e57e3720c957d0da
plan_head_after: f66c8ada76a78a99f7f3707308a59979b2e1b77c
duration: 34min
completed: 2026-12-03
status: complete
---

# Phase 6 Plan 5: SummaryPanel + Page Integration Summary

**SummaryPanel review/share entry points with Plan 03 toast handling, phase accuracy + Performance Elo displays, and TDD-locked contracts (14 unit tests) wired into the existing review tab, header Share Link menu, and MoveList keyboard guard**

## Performance

- **Duration:** 34 min
- **Started:** 2026-12-03T22:44:33+05:30
- **Completed:** 2026-12-03T23:18:19+05:30
- **Tasks:** 2
- **Files modified:** 3 (310 insertions, 44 deletions across SummaryPanel.tsx, page.tsx, summaryPanel.test.tsx; MoveList.tsx verified — its guard was already committed by 06-03)

## Accomplishments
- SummaryPanel now exposes both Review Mode entry points: primary "Start Game Review" button (activates reviewMode at ply 0 and opens the review tab) and secondary "Share Link" button with the full Plan 03 toast contract — Link copied (Undo), Clipboard blocked, and TOO_LONG with a Download .pgn action
- Phase accuracy row renders "Opening: X.X% · Middlegame: Y.Y% · Endgame: Z.Z%" with one-decimal precision and hides entirely when any phase is null (game too short); Performance Elo row renders "White: NNNN | Black: MMMM" integers below the accuracy cards
- All four new SummaryPanel elements carry their UI-SPEC Test ID Contract testids (summary-start-review-btn, summary-share-link-btn, phase-accuracy-*, performance-elo-*) plus share-link-toast / share-link-toast-action
- Verified the rest of the integration surface: review tab in PRIMARY_TABS/TAB_LABELS/KEYBOARD_NAV_ORDER with a distinct List icon, ReviewPanel rendering at activeTab==='review', header pgn-menu-share-link after Download .pgn, and the MoveList ArrowLeft/ArrowRight review-mode guard (D-13)
- Full web unit suite green: 287/287 tests across 32 files; typecheck and next build pass

## Task Commits

Each task was committed atomically (TDD task 1 produced RED + GREEN commits):

1. **Task 1 (RED): SummaryPanel failing tests** - `e0c8ba4` (test)
2. **Task 1 (GREEN): SummaryPanel share toast, phase accuracy X.X% + hidden-if-null** - `c63b098` (feat)
3. **Task 2: review tab icon distinct from Lines tab** - `f66c8ad` (feat)

**Plan metadata:** pending (docs commit after SUMMARY)

_Note: original RED commit 89d0545 and GREEN c733d29 were orphaned when the parallel 06-04 executor ran `git reset HEAD~1` on the shared wave branch (see Issues Encountered); both were re-committed as e0c8ba4/c63b098 preserving the RED→GREEN ancestry._

## Files Created/Modified
- `apps/web/test/unit/summaryPanel.test.tsx` (NEW) - 14 unit tests covering Start Game Review entry (D-02), Share Link toast contract (D-09), phase accuracy formatting/hiding (D-11), Performance Elo display (D-12)
- `apps/web/src/components/SummaryPanel.tsx` - Share toast state + Plan 03 error handling extracted into handleShare/triggerDownloadPgnFallback; phase accuracy row null-safe with toFixed(1) and per-span semibold mono styling; relative root for toast positioning
- `apps/web/src/app/page.tsx` - review tab icon changed from GitBranch to List (Tab 2)
- `apps/web/src/components/MoveList.tsx` - verified, no changes needed: ArrowLeft/ArrowRight review-mode guard already present at top of handleKeyDown (committed in 06-03's 74a7086, matching D-13)

## Decisions Made
- Phase accuracy row hides entirely when any phase is null rather than showing em-dashes — the plan behavior says "Hidden if any phase is null (game too short)" and the UI-SPEC partial state says the row is hidden when a phase has 0 moves
- Whole-number accuracies render "92.0%" via toFixed(1) — core returns Math.round(x*10)/10 which collapses 92.0 to 92, so display-level formatting is required to meet the "X.X%" must-have
- SummaryPanel Share Link was upgraded from silent-catch + immediate download to the Plan 03 toast pattern (identical copy and testids as ReviewPanel) — the plan behavior explicitly says "clipboard → toast (reuse Plan 03 error handling)"
- Review tab icon uses lucide `List` per the plan's TAB_ICONS instruction, removing the visual duplicate with the Lines tab

## Deviations from Plan

### Plan overlap resolved (no code deviation)
- **Found during:** Task 1 pre-execution inspection
- **Issue:** Commit 74a7086 (06-03) had already implemented the SummaryPanel buttons, page.tsx review tab + header Share Link, and the MoveList keyboard guard
- **Resolution:** Treated 06-03's work as the baseline; Task 1 focused on the missing behavior contract (toast, X.X% precision, hidden-if-null, semibold styling, tests) and Task 2 on verification + the specified List icon. No 06-04 files (ReviewPanel.tsx, CoachCard.tsx, layout.css) were touched.

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] Share Link lacked user-visible feedback and TOO_LONG action**
- **Found during:** Task 1 (RED evidence: 3 failing toast tests)
- **Issue:** SummaryPanel's Share Link silently swallowed clipboard failures and downloaded the .pgn without telling the user why — the plan behavior requires "clipboard → toast (reuse Plan 03 error handling)"
- **Fix:** Local shareToast state mirroring ReviewPanel's pattern; Link copied (Undo), Clipboard blocked message, TOO_LONG toast with Download .pgn action, non-TOO_LONG errors surface via the store error banner
- **Files modified:** apps/web/src/components/SummaryPanel.tsx
- **Verification:** 3 new unit tests pass (toast content + action testids)
- **Committed in:** c63b098 (Task 1 GREEN)

---

**Total deviations:** 1 auto-fixed (1 missing critical); plus 1 out-of-scope deferred (see below)
**Impact on plan:** All fixes required by the plan's own behavior spec. No scope creep; 06-04 files untouched.

## Issues Encountered
- **Shared wave branch interference:** the parallel 06-04 executor ran `git reset HEAD~1` (reflog HEAD@{3}) to unstage its own work while my RED commit (89d0545) was HEAD, knocking it off the branch and leaving my test file untracked. Resolved without touching 06-04's commits: soft-reset my GREEN commit, re-committed the test file as a new `test(06-05)` RED commit, then re-committed SummaryPanel as GREEN — verified `git merge-base --is-ancestor e0c8ba4 c63b098` (RED precedes GREEN). No working-tree content was discarded at any point.
- **Pre-existing lint error (out of scope, deferred):** `apps/web/src/store/chessStore.ts:578` — `@typescript-eslint/no-explicit-any` on `ann: ... as any`, present at base commit 41d2b15 (06-01/06-03 share work). chessStore.ts is outside 06-05's file set; logged to `deferred-items.md` in the phase directory. All 06-05 files are lint-clean.
- **gsd_run SDK unavailable in executor shell:** `gsd_run` verbs (tdd-red-evidence classifier, state/roadmap updates) are not exposed as CLI commands in this runtime. RED evidence persisted manually at `.gsd/tdd-evidence/06-05/red-run-raw.txt` (TAP format, 1..14, tests 5-11 failing on target assertions); STATE.md/ROADMAP.md updated manually to match prior plan conventions.

## User Setup Required

None - no external service configuration required.

## TDD Gate Compliance

- RED: `test(06-05)` commit `e0c8ba4` precedes GREEN `feat(06-05)` commit `c63b098` in ancestry (merge-base verified). RED evidence: `.gsd/tdd-evidence/06-05/red-run-raw.txt` — TAP `1..14`, 7 target tests failing on planned assertions (X.X% precision, hidden-if-null row, span styling, 3 toast tests); semantic assessment: target tests executed and failed on the planned assertions for the intended reasons (assertion failures, not load/fixture errors). The `gsd_run check tdd-red-evidence` classifier could not be invoked (SDK unavailable in executor shell) — raw TAP preserved for review.
- GREEN: all 14 tests pass after implementation; typecheck clean.
- REFACTOR: not needed — GREEN implementation was already minimal.

## Next Phase Readiness
- All Review Mode + Share entry points are in place: SummaryPanel buttons, review tab, header menu, MoveList keyboard guard — the phase's manual UAT (browser click-through per plan `<verification>`) is the remaining gate before phase completion
- Phase accuracy + Performance Elo display in both SummaryPanel and ReviewPanel (06-04's panel header renders the same store fields; its 39 reviewMode unit tests pass)
- Deferred: chessStore.ts:578 lint error (see deferred-items.md) should be picked up by a store-owning cleanup pass
- Note for the orchestrator: the commits metric measured from the plan ledger includes 2 interleaved 06-04 commits (31f0b50, f26c85b) that landed on the shared wave branch between 06-05's start and its RED commit; 06-05's own commits are e0c8ba4, c63b098, f66c8ad

---
*Phase: 06-game-review-mode-sharing-track-b-polish*
*Completed: 2026-12-03*

## Self-Check: PASSED
- Files verified on disk: summaryPanel.test.tsx, SummaryPanel.tsx, page.tsx, MoveList.tsx, 06-05-SUMMARY.md, RED evidence (.gsd/tdd-evidence/06-05/red-run-raw.txt)
- Commits verified as ancestors of HEAD: e0c8ba4 (RED), c63b098 (GREEN), f66c8ad (Task 2)
- RED→GREEN ancestry verified via merge-base (e0c8ba4 precedes c63b098)
