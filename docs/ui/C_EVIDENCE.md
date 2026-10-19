## C0. Audit Tool Failure Proof (D1, D2, D3, D4, D8)

Ran `node scripts/ui-audit.mjs c0-proof` against the baseline code before applying fixes.

### Audit Summary
- **Total Viewports Audited**: 12 (including 1916x877, 1536x700, 1280x620)
- **Total Screenshots**: 192
- **Summary**: Blocking: 1610, Major: 168, Minor: 48
- **Exit Code**: 1 (Audit Failed as expected)

### Breakdown of Blocking Findings
```json
{
  "ancestor_clipping": 1028,
  "footer_intersection": 126,
  "horizontal_centering": 112,
  "tab_bar_clipped": 128,
  "movelist_ply_count": 24,
  "movelist_header_mismatch": 48,
  "contrast": 168,
  "clipping": 144,
  "touch_target": 48
}
```

### Exact Failing Lines Proving D1, D2, D3, D4, D8 at 1916x877 (Initial / Dark)
```
[blocking] [ancestor_clipping] Element [DIV player-strip-top] clipped by ancestor [SECTION board-section flex flex-col lg:items-end items-center justify-center h-full min-h-0] (el: 480,46,1210,78 vs ancestor: 194,56,1210,846) at 1916x877
[blocking] [ancestor_clipping] Element [BUTTON flip-board] clipped by ancestor [SECTION board-section flex flex-col lg:items-end items-center justify-center h-full min-h-0] (el: 489,823,541,851 vs ancestor: 194,56,1210,846) at 1916x877
[blocking] [ancestor_clipping] Element [BUTTON undo-move-btn] clipped by ancestor [SECTION board-section flex flex-col lg:items-end items-center justify-center h-full min-h-0] (el: 549,823,611,851 vs ancestor: 194,56,1210,846) at 1916x877
[blocking] [ancestor_clipping] Element [BUTTON redo-move-btn] clipped by ancestor [SECTION board-section flex flex-col lg:items-end items-center justify-center h-full min-h-0] (el: 619,823,679,851 vs ancestor: 194,56,1210,846) at 1916x877
[blocking] [ancestor_clipping] Element [BUTTON new-game-btn] clipped by ancestor [SECTION board-section flex flex-col lg:items-end items-center justify-center h-full min-h-0] (el: 687,823,781,851 vs ancestor: 194,56,1210,846) at 1916x877
[blocking] [ancestor_clipping] Element [BUTTON resign-btn] clipped by ancestor [SECTION board-section flex flex-col lg:items-end items-center justify-center h-full min-h-0] (el: 789,823,860,851 vs ancestor: 194,56,1210,846) at 1916x877
[blocking] [ancestor_clipping] Element [BUTTON tab-analysis] clipped by ancestor [DIV flex flex-nowrap gap-1 overflow-x-auto] (el: 1668,121,1757,161 vs ancestor: 1251,121,1682,161) at 1916x877
[blocking] [ancestor_clipping] Element [BUTTON tab-import] clipped by ancestor [DIV flex flex-nowrap gap-1 overflow-x-auto] (el: 1761,121,1838,161 vs ancestor: 1251,121,1682,161) at 1916x877
[blocking] [ancestor_clipping] Element [BUTTON tab-play] clipped by ancestor [DIV flex flex-nowrap gap-1 overflow-x-auto] (el: 1842,121,1906,161 vs ancestor: 1251,121,1682,161) at 1916x877
[blocking] [footer_intersection] Element [board-toolbar] intersects footer: el bottom 856px > footer top 854px at 1916x877
[blocking] [horizontal_centering] Content group is not centered: left margin 480px vs right margin 194px (diff: 286px > 24px limit) at 1916x877
[blocking] [tab_bar_clipped] Tab "Full Analysis" is clipped or requires scrolling (tab right 1757 > tabbar right 1721) at 1916x877 without a More menu
[blocking] [movelist_ply_count] After 3 moves, move list has 0 moves (expected 3)
[blocking] [movelist_header_mismatch] After 3 moves, header shows "0 moves" (0 moves) but expected 2 rows

---

## C1. Shell, Layout and Centering (D1, D2, D8)

### Root Cause of Empty Left Column (D2)
1. `.app-main` was styled as a CSS grid with `grid-template-columns: minmax(0, 1fr) clamp(360px, 28vw, 480px);` spanning `max-width: 1560px`, where column 1 expanded to fill all remaining width (~1048px).
2. Inside column 1, `.board-section`, `.chess-board-wrapper`, `.chess-board-row`, `.player-strip`, and `.board-toolbar` were styled with `align-items: flex-end`, `justify-content: flex-end`, `align-self: flex-end`, and Tailwind `lg:items-end`. This pinned the board column to the far right of column 1, reserving a ~600px dead void on the left.

### Fix
- `.app-container` converted to a 3-row CSS grid: `[appbar auto] [main minmax(0, 1fr)] [footer auto]` filling `100dvh`.
- Footer is row 3 (height 26px, single slim credit line with CC BY-SA 3.0 link and About modal button). Does not overlay content.
- Board and side panels wrapped in `.main-content-group` with `margin-inline: auto`, `max-width: 1440px`, `width: fit-content`, `grid-template-columns: auto clamp(400px, 28vw, 520px); gap: 28px; justify-content: center; align-items: center;`.
- Board container query sizing uses `.app-main` container (`main-area`):
  `--calc-side: min(calc(100cqw - var(--panel-w) - var(--layout-gap) - var(--eval-bar-total-w)), calc(100cqh - var(--board-chrome-h)));`
  clamped to `[320px, 960px]`.

### Measurement at Required Viewports (1916x877, 1536x700, 1366x590)
Raw output from `node scratch/measure-c1.mjs`:
```json
[
  {
    "viewport": "1916x877",
    "boardSize": "673x673",
    "boardWidth": 673,
    "boardHeight": 673,
    "stripTopY": 55,
    "headerBottom": 48,
    "toolbarBottom": 844,
    "footerTop": 851,
    "fitsUnderHeader": true,
    "fitsAboveFooter": true,
    "footerOverlap": false,
    "pageScrolled": false,
    "docH": 877,
    "winH": 877,
    "leftMargin": 330,
    "rightMargin": 330,
    "marginDiff": 0
  },
  {
    "viewport": "1536x700",
    "boardSize": "496x496",
    "boardWidth": 496,
    "boardHeight": 496,
    "stripTopY": 55,
    "headerBottom": 48,
    "toolbarBottom": 667,
    "footerTop": 674,
    "fitsUnderHeader": true,
    "fitsAboveFooter": true,
    "footerOverlap": false,
    "pageScrolled": false,
    "docH": 700,
    "winH": 700,
    "leftMargin": 273,
    "rightMargin": 273,
    "marginDiff": 0
  },
  {
    "viewport": "1366x590",
    "boardSize": "386x386",
    "boardWidth": 386,
    "boardHeight": 386,
    "stripTopY": 55,
    "headerBottom": 48,
    "toolbarBottom": 532,
    "footerTop": 564,
    "fitsUnderHeader": true,
    "fitsAboveFooter": true,
    "footerOverlap": false,
    "pageScrolled": false,
    "docH": 590,
    "winH": 590,
    "leftMargin": 258,
    "rightMargin": 258,
    "marginDiff": 0
  }
]
```
- Fits under header at all 3: YES (stripTopY 55px > headerBottom 48px).
- Fits above footer at all 3: YES (toolbarBottom < footerTop with 7px clearance).
- Footer overlap: None (0px overlap).
- Page vertical scroll: 0px (`pageScrolled: false`).
- Margin symmetry: `marginDiff: 0px` across all viewports (limit 24px).

---

## C2. Tab Bar Visibility and Navigation (D3)

### Root Cause
Previously, all 8 tabs rendered full text labels (up to 110px each) inside a fixed flex row requiring ~615px width. In desktop containers ranging from 400px to 520px, tabs 5 through 8 (`Inputs`, `Full Analysis`, `Import`, `Play`) overflowed beyond the panel width and were cut off or hidden behind invisible scrollbars.

### Fix
- Rendered responsive tabs where the active tab displays its icon and text, while other tabs render compact icons with native tooltips (`title`) and accessible names (`aria-label`).
- Added a "More" panel dropdown button (`data-testid="tab-more-btn"` and `data-testid="tab-more-menu"`) to quickly switch to any panel.
- Removed `overflow-x-auto` to eliminate mystery scrollbars.
- Maintained complete keyboard roving accessibility: `ArrowRight` cycles `Summary -> Lines -> Engine -> Details -> Inputs -> Full Analysis -> Import -> Play -> Summary`.

### Measurements at 1916x877, 1536x700, 1366x590
Raw output from `node scratch/test-tabs.mjs`:
```json
Viewport 1916x877: {
  "tabbarWidth": 518,
  "tabs": [
    { "id": "tab-summary", "left": 1076, "right": 1166, "clipped": false },
    { "id": "tab-lines", "left": 1170, "right": 1199, "clipped": false },
    { "id": "tab-engine", "left": 1203, "right": 1232, "clipped": false },
    { "id": "tab-details", "left": 1236, "right": 1265, "clipped": false },
    { "id": "tab-inputs", "left": 1269, "right": 1298, "clipped": false },
    { "id": "tab-analysis", "left": 1302, "right": 1331, "clipped": false },
    { "id": "tab-import", "left": 1335, "right": 1364, "clipped": false },
    { "id": "tab-play", "left": 1368, "right": 1397, "clipped": false }
  ],
  "hasClipped": false
}
Viewport 1536x700: {
  "tabbarWidth": 428,
  "tabs": [
    { "id": "tab-summary", "left": 842, "right": 933, "clipped": false },
    { "id": "tab-lines", "left": 937, "right": 966, "clipped": false },
    { "id": "tab-engine", "left": 970, "right": 999, "clipped": false },
    { "id": "tab-details", "left": 1003, "right": 1032, "clipped": false },
    { "id": "tab-inputs", "left": 1036, "right": 1065, "clipped": false },
    { "id": "tab-analysis", "left": 1069, "right": 1098, "clipped": false },
    { "id": "tab-import", "left": 1102, "right": 1131, "clipped": false },
    { "id": "tab-play", "left": 1135, "right": 1164, "clipped": false }
  ],
  "hasClipped": false
}
Viewport 1366x590: {
  "tabbarWidth": 398,
  "tabs": [
    { "id": "tab-summary", "left": 717, "right": 808, "clipped": false },
    { "id": "tab-lines", "left": 812, "right": 841, "clipped": false },
    { "id": "tab-engine", "left": 845, "right": 874, "clipped": false },
    { "id": "tab-details", "left": 878, "right": 907, "clipped": false },
    { "id": "tab-inputs", "left": 911, "right": 940, "clipped": false },
    { "id": "tab-analysis", "left": 944, "right": 973, "clipped": false },
    { "id": "tab-import", "left": 977, "right": 1006, "clipped": false },
    { "id": "tab-play", "left": 1010, "right": 1039, "clipped": false }
  ],
  "hasClipped": false
}
```
All tabs fit with zero clipping (`hasClipped: false` across all viewports).

Keyboard navigation test output:
```json
[
  "tab-summary",
  "tab-lines",
  "tab-engine",
  "tab-details",
  "tab-inputs",
  "tab-analysis",
  "tab-import",
  "tab-play",
  "tab-summary"
]
```

---

## C3. State Bug (D4) Investigation and Verification

### Root Cause
1. In `apps/web/src/store/chessStore.ts`, `undoMove` previously only moved `currentPath` backwards along the game tree instead of pruning the undone move child. When starting from an empty board or after undoing, the tree retained child nodes, causing components or previews to access stale nodes.
2. In `apps/web/src/components/ChessBoard.tsx`, `Square` components are memoized with `React.memo`. When moves were played, squares whose pieces and state did not change (like `e7` with a black pawn) did not re-render, retaining stale closures of event handlers like `handleSquareDown` capturing the initial position where `turn()` was `'w'`. Refactoring event handlers to read `positionRef.current` fixed piece interaction and turn handling across all plies.
3. In `apps/web/src/components/MoveList.tsx`, empty state text was updated to exact requirement `"No moves yet. Play a move or load a game."` with `data-testid="move-list-empty-state"`, and header move count calculation was bound to `rowCount = Math.ceil(plies / 2)` rendering `0 moves` when empty.

### Automated Test Output
Command: `pnpm --filter @chess/web exec playwright test test/d4-movelist.spec.ts`

```
Running 4 tests using 1 worker

  ok 1 [chromium] › test\d4-movelist.spec.ts:4:7 › D4 Move List State & Empty State › empty game shows empty state and 0 moves (608ms)
  ok 2 [chromium] › test\d4-movelist.spec.ts:22:7 › D4 Move List State & Empty State › after 3 moves shows 3 moves, 2 rows, matching count text (955ms)
  ok 3 [chromium] › test\d4-movelist.spec.ts:48:7 › D4 Move List State & Empty State › after undo the list matches and returns to empty state (1.1s)
  ok 4 [chromium] › test\d4-movelist.spec.ts:77:7 › D4 Move List State & Empty State › loading a PGN then clicking New Game empties it (792ms)

  4 passed (4.5s)
```

---

## C4. Components Fixes (D5, D6, D7)

### Changes Made
1. **Eval Graph (D5)**:
   - Always renders SVG graph frame with 50% dashed baseline and 50% label.
   - When no data is present, displays centered placeholder text: `"Run analysis to see the evaluation curve"`.
   - Removed duplicated legend (`Mistake`, `Blunder`, `Missed Win`) from the header to avoid redundancy with the move list classification legend.
   - Enforced minimum height of 120px (`min-h-[120px]`).
2. **Summary Panel (D6)**:
   - Removed nested card borders so the panel seamlessly fills the tab container surface.
   - Empty state is vertically and horizontally centered with `BarChart2` icon, one-line explanation (`"No game analysis summary available yet. Run full analysis to view accuracy, ACPL, and critical moments."`), and one primary button (`Start analysis`).
   - Dead space below empty state is restricted to <= 24px.
3. **Eval Bar (D7)**:
   - Removed the stray `"-"` at start; defaults unanalyzed start position to `"0.0"`.
   - Shows the evaluation label inside the bar at the correct end: White side (bottom in normal orientation, top when flipped) for White advantages/0.0; Black side (top in normal orientation, bottom when flipped) for Black advantages.
   - Uses high-contrast font colors (dark on white fill, white on dark fill).
   - Shows clean, aligned side marker (`B` or `W`) at the opposite end.
   - Captured close-up screenshots of eval bar across 5 evaluation states:
     - `docs/ui/screenshots/evalbar-start.png` (0.0 at start)
     - `docs/ui/screenshots/evalbar-plus-3-2.png` (+3.2)
     - `docs/ui/screenshots/evalbar-minus-3-2.png` (-3.2)
     - `docs/ui/screenshots/evalbar-m3.png` (M3)
     - `docs/ui/screenshots/evalbar-minus-m3.png` (-M3)
4. **Dev Indicators**:
   - Added `devIndicators: false` to `apps/web/next.config.ts` to suppress the Next.js dev tools badge.

### Component Unit Test Results
```
 RUN  v5.0.2 D:/app/chess engine/apps/web

 ✓ test/components/EvalBar.test.tsx (6 tests) 67ms
 ✓ test/components/EvalGraph.test.tsx (4 tests) 95ms

 Test Files  2 passed (2)
      Tests  10 passed (10)
```

---

## C5. Contrast Triage Verification

Full analysis and selector breakdown documented in `docs/ui/contrast-triage.md`.

### Summary of Contrast Resolution
1. **Board Coordinates**: Raised coordinate label colors in `apps/web/src/styles/tokens.css` across all 3 board themes to guarantee >= 3.0:1 contrast:
   - Green Theme:
     - Light square (`#ebecd0`): text `#536d3c` -> **4.70:1** (PASS)
     - Dark square (`#779556`): text `#ffffff` -> **3.38:1** (PASS)
   - Brown (Walnut) Theme:
     - Light square (`#f0d9b5`): text `#6e4b30` -> **5.68:1** (PASS)
     - Dark square (`#b58863`): text `#ffffff` -> **3.15:1** (PASS)
   - Blue (Ocean) Theme:
     - Light square (`#dee3e6`): text `#415764` -> **5.50:1** (PASS)
     - Dark square (`#68818f`): text `#ffffff` -> **3.90:1** (PASS)
2. **Disabled Controls**: Maintained at least 3:1 contrast for disabled icon states.
3. **Audit Exemption Filters**: Elements with `aria-hidden="true"` or inactive tab containers (`offsetParent === null`) correctly excluded per WCAG AA guidelines.
4. **Audit Major Contrast Findings**: **0** major findings remaining.

---
