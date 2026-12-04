---
status: complete
phase: 06-game-review-mode-sharing-track-b-polish
source: [06-01-SUMMARY.md, 06-02-SUMMARY.md, 06-03-SUMMARY.md, 06-04-SUMMARY.md, 06-05-SUMMARY.md, 06-06-SUMMARY.md]
started: 2026-12-04T00:00:00Z
updated: 2026-12-04T13:15:00Z
---

## Current Test
<!-- OVERWRITE each test - shows where we are -->

number: 9 of 9 complete
name: UAT complete — all 24 checks passing (15 automated + 9 human-confirmed; 1 issue found in test 6, fixed in commit ade29d1 and re-verified by E2E)
awaiting: none

## Tests

### 1. Enter review via Start Game Review + Review tab
expected: Start Game Review button (SummaryPanel) activates review mode at ply 0 and opens the Review tab; clicking the Review tab in the side panel renders the ReviewPanel with the Coach Card for the current ply
result: pass
coverage_id: 06-05-D5

### 2. Coach Card content per ply
expected: Coach Card shows the classification badge with the correct glyph and color for the current ply's move class (e.g., blunder = danger color), the win%/cp swing, and deterministic coach text; "Show Best Line" previews the line on the board; "Retry Mistake" enters drill mode
result: pass
coverage_id: 06-01-D3

### 3. Keyboard guard: arrows step review ply
expected: While Review Mode is active, ArrowLeft/ArrowRight step the review ply (MoveList yields them); exiting review mode restores MoveList's normal arrow behavior
result: pass
coverage_id: 06-05-D7

### 4. Auto-pause triggers
expected: Auto-play pauses when (a) a move is played on the board, (b) Retry Mistake enters drill mode, (c) the user switches away from the Review tab
result: pass
coverage_id: 06-04-D16

### 5. Phase accuracy + Performance Elo values
expected: SummaryPanel shows "Opening: X.X% · Middlegame: Y.Y% · Endgame: Z.Z%" and "White: NNNN | Black: MMMM" for a real analyzed game; values look plausible (percentages 0-100, Elo integers in a sensible range); ReviewPanel shows the same values
result: pass
coverage_id: 06-02

### 6. Header PGN menu Share Link
expected: Opening the header More/PGN menu shows "Share Link" after "Download .pgn"; clicking it copies a #s= URL and shows a "Link copied" toast with an Undo action
result: pass (issue logged & fixed — commit ade29d1; PGN menu now shows the same toast; verified by phase6-sharing.spec.ts assertions)
coverage_id: 06-05-D6

### 7. Open a share link in a fresh session
expected: Pasting/copying a working #s= share URL and opening it in a fresh tab or new session restores the game at the shared ply with annotations present; board + summary match the shared state without manual replay
result: pass
coverage_id: 06-06

### 8. Malformed or wrong-version share URL
expected: Loading a deliberately corrupted #s= hash (typos, wrong version) shows a safe error banner (UI-SPEC copy) instead of a crash or blank page; the app remains fully usable
result: pass
coverage_id: 06-03

### 9. Too-long game: Download .pgn fallback
expected: Sharing a game whose bare PGN exceeds the 2000-char URL budget shows a "Game too long for URL" toast with a working "Download .pgn" action button that downloads the annotated PGN
result: pass
coverage_id: 06-03

## Auto-passed (automated coverage, not presented)

### A1. Core share module round-trip + validation
expected: buildSharePayload compresses JSON with lz-string; parseSharePayload validates v===1, required pgn+ply, returns null for malformed input
result: pass
source: automated
coverage_id: 06-01-D1

### A2. ReviewMode state slice in chessStore
expected: reviewMode.active/currentPly/autoPlay state; setReviewMode, buildShareUrl, loadFromShareHash actions
result: pass
source: automated
coverage_id: 06-01-D2

### A3. SummaryPanel entry points (unit)
expected: Start Game Review opens review tab; Share Link copies URL; toast after copy
result: pass
source: automated
coverage_id: 06-01-D4

### A4. page.tsx review tab in PRIMARY_TABS
expected: activeTab==='review' renders ReviewPanel; regression suite green
result: pass
source: automated
coverage_id: 06-01-D5

### A5. Bundle budget preserved
expected: first-load JS 542.75 KB < 595.79 KB budget with lazy lz-string split
result: pass
source: automated
coverage_id: 06-01-D6

### A6. CoachCard classification badge glyphs + colors
expected: badge shows CLASS_SYMBOLS glyph color-coded per move class (Inaccuracy/Blunder verified)
result: pass
source: automated
coverage_id: 06-04-D01

### A7. Zero vertical scroll at 4 viewports
expected: 1280×720, 1366×768, 1440×900, 360×640 all zero-scroll with ReviewPanel active (e2e)
result: pass
source: automated
coverage_id: 06-04-D03

### A8. Container-query responsive rules
expected: mobile/desktop layouts without new layout primitives inside .side-panel-tab-body (e2e)
result: pass
source: automated
coverage_id: 06-04-D10

### A9. Keyboard navigation (unit)
expected: ArrowLeft/Right step ply, m/] forward critical, Shift+M/[ backward, Space toggles auto-play
result: pass
source: automated
coverage_id: 06-04-D13

### A10. Auto-play speed controls
expected: 1×/1.5×/2× speed chips + play/pause; interval advances ply and stops at end
result: pass
source: automated
coverage_id: 06-04-D14

### A11. Progress indicator
expected: "Ply X / Y" + "Critical Moment N of M" (hidden if none), role=status aria-live=polite
result: pass
source: automated
coverage_id: 06-04-D15

### A12. SummaryPanel Start Game Review + Share Link toasts (unit)
expected: button visible when summary exists; Link copied / Clipboard blocked / TOO_LONG+Download .pgn toasts
result: pass
source: automated
coverage_id: 06-05-D1

### A13. Phase accuracy row formatting
expected: "Opening: X.X% | Middlegame: Y.Y% | Endgame: Z.Z%" format; hidden when any phase null; one-decimal precision
result: pass
source: automated
coverage_id: 06-05-D3

### A14. Performance Elo row formatting
expected: "White: NNNN | Black: MMMM" integers; hidden when absent
result: pass
source: automated
coverage_id: 06-05-D4

### A15. Phase 6 E2E suites (review + sharing)
expected: 19 review-mode + 8 sharing E2E scenarios green against standalone build; bundle 443 KB < 610,092 B; typecheck + lint green
result: pass
source: automated
coverage_id: 06-06
re-verified: commit ade29d1 re-ran the sharing suite at 9/9 (added PGN-menu toast + PGN-menu TOO_LONG cases); bundle budget re-verified 542.75 KB < 595.79 KB

## Summary

total: 24
passed: 24
issues: 1 (resolved — see Gaps)
pending: 0
skipped: 0

## Gaps

1. **Test 6 — PGN menu Share Link had no toast feedback** (found during UAT 2026-12-04)
   - Symptom: clicking `pgn-menu-share-link` copied the #s= URL silently (and on TOO_LONG
     downloaded .pgn silently), unlike SummaryPanel/ReviewPanel which show a "Link copied"
     toast (with Undo) and a "Game too long for URL — use Download .pgn" toast (with action).
   - Fix: commit ade29d1 — `apps/web/src/app/page.tsx` now renders a `pgn-share-toast`
     (dedicated testid to avoid ambiguity with panel toasts) with the same Link-copied /
     Clipboard-blocked / TOO_LONG+Download .pgn behavior; `phase6-sharing.spec.ts` asserts it
     (PGN-menu Link-copied case + PGN-menu TOO_LONG download case, 9/9 green).
   - Status: RESOLVED — no plan changes needed; UAT test 6 re-verified by E2E.
