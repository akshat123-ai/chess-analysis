# Prompt E2 Evidence: Legend Toggle Keyboard Accessibility Fix (G1)

## 1. Problem Description & Root Cause
In Prompt E defect fix F3, the classification legend was collapsed behind a disclosure toggle button (`[data-testid="toggle-legend-btn"]`). During subsequent audit passes, `tabIndex={-1}` was mistakenly added to this button under the assumption that intercepting sequential Tab order before the move table was an issue. This created an accessibility regression preventing keyboard-only users from opening the legend.

## 2. Solution Implemented
1. **Restored Focusability**:
   - Set `tabIndex={0}` on `[data-testid="toggle-legend-btn"]` in `apps/web/src/components/MoveList.tsx`.
   - Maintained `aria-expanded={showLegend}` and `aria-controls="classification-legend"`.
   - Added explicit visible focus styles (`focus:outline-2 focus:outline-[var(--accent)] focus:outline-offset-1 focus-visible:ring-2 focus-visible:ring-[var(--accent)]`).

2. **Escape Key Handling & Focus Restoration**:
   - Added an event listener in `MoveList.tsx` that catches `Escape` when the legend is open (`showLegend === true`).
   - Pressing `Escape` closes the disclosure region (`setShowLegend(false)`) and immediately restores keyboard focus to `legendBtnRef.current?.focus()`.

3. **Zero Keyboard Trap**:
   - ArrowLeft, ArrowRight, Home, and End keys on the page navigate plies globally without requiring the move table itself to be focused. When focus is on `[data-testid="toggle-legend-btn"]`, pressing ArrowLeft/ArrowRight continues to navigate plies seamlessly without trapping focus.
   - Refactored keydown listener in `MoveList.tsx` using refs to mount once, eliminating re-registration overhead on every ply change.

4. **Test Updates & New Playwright Specification**:
   - Updated sequential keyboard navigation in `apps/web/test/accessibility.spec.ts` (lines 477-492) to include `toggle-legend-btn` in the natural DOM tab order between `picker-preset-select` and `move-list`.
   - Added new end-to-end test in `apps/web/test/accessibility.spec.ts`:
     `keyboard navigation: legend toggle disclosure, escape restore focus, arrow navigation without trap @ 1280px`
     Verifies:
     - Tabs sequentially to `toggle-legend-btn`.
     - Opens legend with `Enter` (`aria-expanded="true"`, region visible).
     - Confirms textual names for all classifications (★ Best, ! Great, ✓ Excellent, + Good, ⁈ Inaccuracy, ? Mistake, ⁇ Blunder, ✕ Missed Win).
     - Closes legend with `Escape` (`aria-expanded="false"`, region hidden, focus restored to toggle button).
     - Navigates plies using `ArrowRight`, `ArrowLeft`, and `Home` while focus remains on the button.
   - Raised `@chess/web-e2e` baseline in `test-baseline.json` from 148 to 149 tests.

---

## 3. Automated Verification Results

### Accessibility Test Suite (`accessibility.spec.ts` - 28/28 passed)
```
Running 28 tests using 1 worker

[AXE_RESULT] tab-summary @ 1280px: total=0 serious_or_critical=0
  ok  1 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: tab-summary @ 1280px
[AXE_RESULT] tab-lines @ 1280px: total=0 serious_or_critical=0
  ok  2 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: tab-lines @ 1280px
[AXE_RESULT] tab-engine @ 1280px: total=0 serious_or_critical=0
  ok  3 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: tab-engine @ 1280px
[AXE_RESULT] tab-details @ 1280px: total=0 serious_or_critical=0
  ok  4 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: tab-details @ 1280px
[AXE_RESULT] tab-inputs @ 1280px: total=0 serious_or_critical=0
  ok  5 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: tab-inputs @ 1280px
[AXE_RESULT] tab-analysis @ 1280px: total=0 serious_or_critical=0
  ok  6 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: tab-analysis @ 1280px
[AXE_RESULT] tab-import @ 1280px: total=0 serious_or_critical=0
  ok  7 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: tab-import @ 1280px
[AXE_RESULT] state-analyzed-opera-game @ 1280px: total=0 serious_or_critical=0
  ok  8 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: state-analyzed-opera-game @ 1280px
[AXE_RESULT] state-import-unsupported @ 1280px: total=0 serious_or_critical=0
  ok  9 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: state-import-unsupported @ 1280px
[AXE_RESULT] state-promotion-dialog @ 1280px: total=0 serious_or_critical=0
  ok 10 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: state-promotion-dialog @ 1280px
[AXE_RESULT] state-error-banners @ 1280px: total=0 serious_or_critical=0
  ok 11 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: state-error-banners @ 1280px
[AXE_RESULT] state-rate-limit-banner @ 1280px: total=0 serious_or_critical=0
  ok 12 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: state-rate-limit-banner @ 1280px
[AXE_RESULT] state-dialog-board-editor @ 1280px: total=0 serious_or_critical=0
  ok 13 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: state-dialog-board-editor @ 1280px
  ok 14 [chromium] › test\accessibility.spec.ts:345:11 › Accessibility @ 1280px › keyboard-only navigation @ 1280px
  ok 15 [chromium] › test\accessibility.spec.ts:555:11 › Accessibility @ 1280px › keyboard navigation: legend toggle disclosure, escape restore focus, arrow navigation without trap @ 1280px
[AXE_RESULT] tab-summary @ 360px: total=0 serious_or_critical=0
  ok 16 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: tab-summary @ 360px
[AXE_RESULT] tab-lines @ 360px: total=0 serious_or_critical=0
  ok 17 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: tab-lines @ 360px
[AXE_RESULT] tab-engine @ 360px: total=0 serious_or_critical=0
  ok 18 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: tab-engine @ 360px
[AXE_RESULT] tab-details @ 360px: total=0 serious_or_critical=0
  ok 19 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: tab-details @ 360px
[AXE_RESULT] tab-inputs @ 360px: total=0 serious_or_critical=0
  ok 20 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: tab-inputs @ 360px
[AXE_RESULT] tab-analysis @ 360px: total=0 serious_or_critical=0
  ok 21 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: tab-analysis @ 360px
[AXE_RESULT] tab-import @ 360px: total=0 serious_or_critical=0
  ok 22 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: tab-import @ 360px
[AXE_RESULT] state-analyzed-opera-game @ 360px: total=0 serious_or_critical=0
  ok 23 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: state-analyzed-opera-game @ 360px
[AXE_RESULT] state-import-unsupported @ 360px: total=0 serious_or_critical=0
  ok 24 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: state-import-unsupported @ 360px
[AXE_RESULT] state-promotion-dialog @ 360px: total=0 serious_or_critical=0
  ok 25 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: state-promotion-dialog @ 360px
[AXE_RESULT] state-error-banners @ 360px: total=0 serious_or_critical=0
  ok 26 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: state-error-banners @ 360px
[AXE_RESULT] state-rate-limit-banner @ 360px: total=0 serious_or_critical=0
  ok 27 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: state-rate-limit-banner @ 360px
[AXE_RESULT] state-dialog-board-editor @ 360px: total=0 serious_or_critical=0
  ok 28 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: state-dialog-board-editor @ 360px

  28 passed (1.0m)
```

### Full Workspace Gate & Test Counts (`pnpm test`)
```
=== Test Count Verification Against Baseline ===

┌─────────┬───────────────────┬───────────┬─────────────┬────────┐
│ (index) │ package           │ files     │ passed      │ status │
├─────────┼───────────────────┼───────────┼─────────────┼────────┤
│ 0       │ '@chess/core'     │ '22 / 22' │ '174 / 174' │ 'PASS' │
│ 1       │ '@chess/engine'   │ '6 / 6'   │ '40 / 40'   │ 'PASS' │
│ 2       │ '@chess/server'   │ '15 / 15' │ '131 / 131' │ 'PASS' │
│ 3       │ '@chess/web-unit' │ '15 / 15' │ '79 / 79'   │ 'PASS' │
│ 4       │ '@chess/web-e2e'  │ '17 / 17' │ '149 / 149' │ 'PASS' │
└─────────┴───────────────────┴───────────┴─────────────┴────────┘

✅ All packages met or exceeded test baseline counts. (Total: 573 tests passed)
```

### Reference Engine Tests (`pnpm test:ref`)
```
Test Files  2 passed (2)
Tests       14 passed (14)
- test/ref.test.ts: 13 passed
- test/perft.test.ts: 1 passed (Perft correctness depths 1-4)
```

### Static Analysis & Type Checking
- `pnpm lint`: Zero warnings, zero errors across all workspaces and scripts.
- `pnpm typecheck`: Zero TypeScript compiler errors across all packages.

### Process Cleanup Verification
`Get-Process node, *stockfish* -ErrorAction SilentlyContinue`: Confirmed 0 running processes.

---

## 4. Git Status & Log

### Git Status
```
On branch master
nothing to commit, working tree clean
```

### Git Log (`git log --oneline -3`)
```
b990db1 fix(a11y): legend toggle keyboard access
c2192c0 ui: F9-F11 audit, evidence and gate
3b5f054 ui: F8 footer
```
