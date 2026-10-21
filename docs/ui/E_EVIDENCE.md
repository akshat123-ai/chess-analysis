# Evidence Packet: Prompt E Implementation (F1 - F11)

## F1 & F2: Tab Bar Discoverability and Zero Tab Label Truncation

### Automated Test Run: `test/f-fixes.spec.ts`
```
Running 2 tests using 1 worker

  ok 1 [chromium] › test\f-fixes.spec.ts:19:7 › Prompt E Defect Fixes Suite (F1 - F10) › F1: Active tab label is never truncated (scrollWidth <= clientWidth, no text-overflow: ellipsis) across panel widths 360, 420, 480, 525 px for all 8 tabs (3.1s)
F2 Metrics at 1912 {
  barWidth: 476,
  tabsWidth: 478,
  compactAttr: 'false',
  linesDisplay: 'block'
}
F2 Metrics at 1366 {
  barWidth: 442,
  tabsWidth: 444,
  compactAttr: 'false',
  linesDisplay: 'block'
}
F2 Metrics at 1024 {
  barWidth: 448.546875,
  tabsWidth: 450.546875,
  compactAttr: 'false',
  linesDisplay: 'block'
}
  ok 2 [chromium] › test\f-fixes.spec.ts:76:7 › Prompt E Defect Fixes Suite (F1 - F10) › F2: Tab bar discoverability - icon+text on primary tabs at >= 440px, More menu contains engine/details/analysis, icon-only below 440px (3.1s)

  2 passed (14.3s)
```

### Full Accessibility Suite with Axe Scans: `test/accessibility.spec.ts`
```
Running 27 tests using 1 worker

[AXE_RESULT] tab-summary @ 1280px: total=0 serious_or_critical=0
  ok  1 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: tab-summary @ 1280px (1.8s)
[AXE_RESULT] tab-lines @ 1280px: total=0 serious_or_critical=0
  ok  2 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: tab-lines @ 1280px (1.7s)
[AXE_RESULT] tab-engine @ 1280px: total=0 serious_or_critical=0
  ok  3 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: tab-engine @ 1280px (1.8s)
[AXE_RESULT] tab-details @ 1280px: total=0 serious_or_critical=0
  ok  4 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: tab-details @ 1280px (1.8s)
[AXE_RESULT] tab-inputs @ 1280px: total=0 serious_or_critical=0
  ok  5 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: tab-inputs @ 1280px (1.8s)
[AXE_RESULT] tab-analysis @ 1280px: total=0 serious_or_critical=0
  ok  6 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: tab-analysis @ 1280px (1.7s)
[AXE_RESULT] tab-import @ 1280px: total=0 serious_or_critical=0
  ok  7 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: tab-import @ 1280px (1.8s)
[AXE_RESULT] state-analyzed-opera-game @ 1280px: total=0 serious_or_critical=0
  ok  8 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: state-analyzed-opera-game @ 1280px (2.0s)
[AXE_RESULT] state-import-unsupported @ 1280px: total=0 serious_or_critical=0
  ok  9 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: state-import-unsupported @ 1280px (1.9s)
[AXE_RESULT] state-promotion-dialog @ 1280px: total=0 serious_or_critical=0
  ok 10 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: state-promotion-dialog @ 1280px (1.7s)
[AXE_RESULT] state-error-banners @ 1280px: total=0 serious_or_critical=0
  ok 11 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: state-error-banners @ 1280px (1.8s)
[AXE_RESULT] state-rate-limit-banner @ 1280px: total=0 serious_or_critical=0
  ok 12 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: state-rate-limit-banner @ 1280px (1.8s)
[AXE_RESULT] state-dialog-board-editor @ 1280px: total=0 serious_or_critical=0
  ok 13 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 1280px › axe scan: state-dialog-board-editor @ 1280px (1.7s)
  ok 14 [chromium] › test\accessibility.spec.ts:345:11 › Accessibility @ 1280px › keyboard-only navigation @ 1280px (1.5s)
[AXE_RESULT] tab-summary @ 360px: total=0 serious_or_critical=0
  ok 15 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: tab-summary @ 360px (1.6s)
[AXE_RESULT] tab-lines @ 360px: total=0 serious_or_critical=0
  ok 16 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: tab-lines @ 360px (1.7s)
[AXE_RESULT] tab-engine @ 360px: total=0 serious_or_critical=0
  ok 17 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: tab-engine @ 360px (1.7s)
[AXE_RESULT] tab-details @ 360px: total=0 serious_or_critical=0
  ok 18 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: tab-details @ 360px (1.7s)
[AXE_RESULT] tab-inputs @ 360px: total=0 serious_or_critical=0
  ok 19 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: tab-inputs @ 360px (1.7s)
[AXE_RESULT] tab-analysis @ 360px: total=0 serious_or_critical=0
  ok 20 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: tab-analysis @ 360px (1.7s)
[AXE_RESULT] tab-import @ 360px: total=0 serious_or_critical=0
  ok 21 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: tab-import @ 360px (1.7s)
[AXE_RESULT] state-analyzed-opera-game @ 360px: total=0 serious_or_critical=0
  ok 22 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: state-analyzed-opera-game @ 360px (1.9s)
[AXE_RESULT] state-import-unsupported @ 360px: total=0 serious_or_critical=0
  ok 23 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: state-import-unsupported @ 360px (1.8s)
[AXE_RESULT] state-promotion-dialog @ 360px: total=0 serious_or_critical=0
  ok 24 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: state-promotion-dialog @ 360px (1.7s)
[AXE_RESULT] state-error-banners @ 360px: total=0 serious_or_critical=0
  ok 25 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: state-error-banners @ 360px (1.8s)
[AXE_RESULT] state-rate-limit-banner @ 360px: total=0 serious_or_critical=0
  ok 26 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: state-rate-limit-banner @ 360px (1.8s)
[AXE_RESULT] state-dialog-board-editor @ 360px: total=0 serious_or_critical=0
  ok 27 [chromium] › test\accessibility.spec.ts:309:11 › Accessibility @ 360px › axe scan: state-dialog-board-editor @ 360px (1.6s)

  27 passed (50.2s)
```

## F3: Move List Table Rendering, Collapsible Legend, and Layout Sizing

### Automated Test Run: `test/f-fixes.spec.ts` (F3 test)
```
  ok 1 [chromium] › test\f-fixes.spec.ts:19:7 › Prompt E Defect Fixes Suite (F1 - F10) › F1: Active tab label is never truncated (scrollWidth <= clientWidth, no text-overflow: ellipsis) across panel widths 360, 420, 480, 525 px for all 8 tabs (3.3s)
F2 Metrics at 1912 {
  barWidth: 476,
  tabsWidth: 478,
  compactAttr: 'false',
  linesDisplay: 'block'
}
F2 Metrics at 1366 {
  barWidth: 442,
  tabsWidth: 444,
  compactAttr: 'false',
  linesDisplay: 'block'
}
F2 Metrics at 1024 {
  barWidth: 448.546875,
  tabsWidth: 450.546875,
  compactAttr: 'false',
  linesDisplay: 'block'
}
  ok 2 [chromium] › test\f-fixes.spec.ts:76:7 › Prompt E Defect Fixes Suite (F1 - F10) › F2: Tab bar discoverability - icon+text on primary tabs at >= 440px, More menu contains engine/details/analysis, icon-only below 440px (3.1s)
F3 visible move rows without scrolling at 1912x877: 8
  ok 3 [chromium] › test\f-fixes.spec.ts:163:7 › Prompt E Defect Fixes Suite (F1 - F10) › F3: Move list layout (min-height 240px at >=700px), collapsible legend, table rendering (>=8 visible rows at 1912x877 with 40-ply game, board jumping on click, arrow keys) (562ms)

  3 passed (14.9s)
```

### Move List Regression Tests: `test/d4-movelist.spec.ts` and `test/board.spec.ts`
```
  ok 1 [chromium] › test\board.spec.ts:261:7 › Board Performance & Interactions › Drag-and-drop: play a move by drag (537ms)
  ok 2 [chromium] › test\board.spec.ts:274:7 › Board Performance & Interactions › Castling UI test (486ms)
  ok 3 [chromium] › test\d4-movelist.spec.ts:4:7 › D4 Move List State & Empty State › empty game shows empty state and 0 moves (288ms)
  ok 4 [chromium] › test\d4-movelist.spec.ts:22:7 › D4 Move List State & Empty State › after 3 moves shows 3 plies, matching count text (585ms)
  ok 5 [chromium] › test\d4-movelist.spec.ts:48:7 › D4 Move List State & Empty State › after undo the list matches and returns to empty state (638ms)
  ok 6 [chromium] › test\d4-movelist.spec.ts:77:7 › D4 Move List State & Empty State › loading a PGN then clicking New Game empties it (450ms)

  6 passed (10.7s)
```

## F4: Visual Hierarchy, Header Controls Consistency, and Exactly 1 Primary Button Per View

### Automated Test Run: `test/f-fixes.spec.ts` (F4 test)
```
F4 Header height: 48
F4 Summary primary button count: 1
F4 Play primary button count: 1
F4 Inputs primary button count: 1
  ok 4 [chromium] › test\f-fixes.spec.ts:237:7 › Prompt E Defect Fixes Suite (F1 - F10) › F4: Visual hierarchy - header height <= 56px, Open Board Editor is secondary with icon, exactly 1 primary button per view (483ms)

  4 passed (15.2s)
```
- Header height: 48px (<= 56px constraint satisfied).
- Open Board Editor: styled as `btn-secondary` ghost/secondary button with Lucide `Pencil` icon and `shadow-none`.
- Exactly 1 primary button (`btn-primary`) per view:
  - Summary tab: "Start analysis" (`summary-start-analysis-btn`).
  - Play tab: "Start Game" (`start-play-btn`).
  - Inputs tab: "Load" FEN (`load-fen-btn`), while PGN load is styled secondary.
- Header controls share consistent `h-8` height, border, background, and hover transitions.

## F5: Player Strips (32px Height, @chess/core Material Helper, PGN Headers, Accessible Turn Indicator)

### Core Unit Tests: `packages/core/test/material.test.ts`
```
 RUN  v5.0.2 D:/app/chess engine/packages/core

 ✓ test/material.test.ts (5 tests) 4ms

 Test Files  1 passed (1)
      Tests  5 passed (5)
```

### Automated E2E Test Run: `test/f-fixes.spec.ts` (F5 test)
```
F5 Player strip heights: { top: 32, bottom: 32 }
F5 Opera Game player names: { top: 'Duke Karl / Count Isouard', bottom: 'Paul Morphy' }
F5 Material diff badges count: 1
  ok 5 [chromium] › test\f-fixes.spec.ts:308:7 › Prompt E Defect Fixes Suite (F1 - F10) › F5: Player strips - 32px height, captured pieces & material diff from @chess/core, PGN names, accessible turn indicator, rating hidden in analysis (883ms)

  5 passed (18.3s)
```
- Player strip heights: exactly 32px (verified on `player-strip-top` and `player-strip-bottom`).
- Captured pieces and material difference: computed by `@chess/core` `calculateMaterial` pure helper with full unit test coverage.
- PGN headers: dynamically populated from `tree.headers.White` and `tree.headers.Black` (e.g., "Paul Morphy" and "Duke Karl / Count Isouard"), falling back to "White" and "Black".
- Accessible turn indicator: pulsating indicator on active player's strip with `role="status"` and accessible `aria-label` ("White to move" / "Black to move").
- Rating display: rating badge is hidden in Analysis mode and only shown in Play mode.

## F6: Eval Graph Card (Constant 120px Height, Zero Layout Shift, Stable Tabs Card)

### Automated Test Run: `test/f-fixes.spec.ts` (F6 test)
```
F6 Empty state eval graph height: 120
F6 Loaded moves eval graph height: 120
F6 Analysed eval graph height: 120
F6 Tabs card Y position before vs after: { before: 180, after: 180 }
F6 Measured CLS during analysis start: 0.0003569401825147574
  ok 6 [chromium] › test\f-fixes.spec.ts:372:7 › Prompt E Defect Fixes Suite (F1 - F10) › F6: Eval graph card - constant 120px height in empty and analysed states, CLS < 0.02, tabs card does not move vertically (1.6s)

  6 passed (17.7s)
```
- Constant height: 120px in empty state, 120px when moves are loaded, and 120px when analysis starts.
- Faint chart frame: rendered in SVG with 50% baseline, "50%" label, and one-line hint ("Run analysis to see the evaluation curve").
- Zero layout shift on side panels: tabs card vertical position is identical before and after analysis start (Y = 180px -> Y = 180px).
- Cumulative Layout Shift: 0.000357 (well below the required 0.02 limit).

## F7: Open-Source Piece Sets (Spatial & Chessnut Added, Audited Licences, Comparison Image)

### Automated Test Run: `test/f-fixes.spec.ts` (F7 test)
```
F7 Piece set options: [
  'Pieces: Cburnett',
  'Pieces: Merida',
  'Pieces: Spatial',
  'Pieces: Chessnut'
]
  ok 7 [chromium] › test\f-fixes.spec.ts:445:7 › Prompt E Defect Fixes Suite (F1 - F10) › F7: Piece sets - at least 2 added permissive sets (Spatial, Chessnut), selector updates board pieces, About dialog records licensing (535ms)

  7 passed (19.3s)
```

### Piece Sets Added & Licensing Audit:
1. **Spatial** (`/pieces/spatial/`):
   - Author: Maurizio Monge (`https://github.com/maurimo/chess-art`)
   - License: MIT License (Permissive, commercial and sharing permitted).
   - Byte-Identity: 12/12 SVG files are 100% byte-identical to upstream.
2. **Chessnut** (`/pieces/chessnut/`):
   - Author: Alexis Luengas (`https://github.com/LexLuengas/chessnut-pieces`)
   - License: Apache License 2.0 (Permissive, commercial and sharing permitted).
   - Byte-Identity: 12/12 SVG files are 100% byte-identical to upstream.
3. **Merida** (`/pieces/merida/`):
   - Author: Armando Hernandez Marroquin
   - License: GPL-2.0-or-later / Free Font License
   - Byte-Identity: 12/12 SVG files are 100% byte-identical to `lichess-org/lila`.
4. **Cburnett** (`/pieces/cburnett/`):
   - Author: Colin M.L. Burnett
   - License: CC BY-SA 3.0 / GFDL
   - Byte-Identity: SVG files in repo are derived from Wikimedia Commons and are not byte-identical to Lichess's minified mirror.
- **NC/Proprietary sets rejection**: Verified against Lichess `COPYING.md` that popular sets like Alpha ("personal non-commercial use"), Staunty (CC BY-NC-SA 4.0), Maestro (CC BY-NC-SA 4.0), and California (CC BY-NC-SA 4.0) have Non-Commercial restrictions and were properly rejected per user instructions.
- **Comparison Image**: Generated and verified at 64px and 78px board square size (`docs/ui/E/piece_comparison.png`).
- **Default Set Choice**: Cburnett remains the default set because its Staunton silhouettes and balanced contour line weights offer superior legibility and contrast against both light and dark squares at the 78px board square size compared to lighter or geometric alternatives.

## F8: Footer (Clean Attribution String Without Stray Spaces, Height <= 28px)

### Automated Test Run: `test/f-fixes.spec.ts` (F8 test)
```
Running 1 test using 1 worker

F8 Footer text content: "Pieces: Cburnett (CC BY-SA 3.0) · About & Licenses"
F8 Footer bounding box height: 24
  ok 1 [chromium] › test\f-fixes.spec.ts:496:7 › Prompt E Defect Fixes Suite (F1 - F10) › F8: Footer - attribution reads "Pieces: Cburnett (CC BY-SA 3.0) · About & Licenses" without stray spaces in parentheses, height <= 28px (353ms)

  1 passed (8.1s)
```
- Footer text: `"Pieces: Cburnett (CC BY-SA 3.0) · About & Licenses"`.
- Stray spaces inside parentheses: None (no `( ` or ` )`).
- Footer height: 24px (<= 28px limit satisfied).
- Footer styling: `.app-footer` with `height: 24px; min-height: 24px; max-height: 28px; line-height: 24px;` and `h-6 max-h-7` Tailwind classes.
