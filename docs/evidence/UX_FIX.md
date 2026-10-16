# UX FIX AUDIT EVIDENCE: RESPONSIVE LAYOUT, LEGAL-MOVE INDICATORS & PLAY MODE

This document records the exact investigation, before/after measurements, root cause diagnoses, code changes, and test executions as required by `docs/UX_FIX_PROMPT.md`.

---

## Part 0: Root Cause Investigation & Diagnostic Reproduction

### A0.1 Viewport Screenshots and Layout Metrics (Before Fix)

Tests executed in real Chromium via Playwright (`apps/web/test/part0-diagnosis.spec.ts`).
Screenshots saved to `docs/evidence/screens/before-*.png`.

| Viewport | Device Pixel Ratio | Board Pixel Size (W x H) | Vertical Scroll Required | Horizontal Scroll Required | Board Fully Visible | Move List Fully Visible | Screenshot Filename |
|---|---|---|---|---|---|---|---|
| **1920x1080** | 1.0 | 1904 x 2080 px | **YES** (scrollHeight: 2925 vs inner: 1080) | NO (scrollWidth: 1920 vs inner: 1920) | **NO** (top: 243, bottom: 2323) | **NO** (size: 1904 x 86) | `before-1920x1080.png` |
| **1536x864** (125% laptop) | 1.25 | 1520 x 1696 px | **YES** (scrollHeight: 2464 vs inner: 864) | NO (scrollWidth: 1536 vs inner: 1536) | **NO** (top: 243, bottom: 1939) | **NO** (size: 1520 x 86) | `before-1536x864.png` |
| **1366x768** (laptop) | 1.0 | 1350 x 1526 px | **YES** (scrollHeight: 2260 vs inner: 768) | NO (scrollWidth: 1366 vs inner: 1366) | **NO** (top: 243, bottom: 1769) | **NO** (size: 1350 x 86) | `before-1366x768.png` |
| **1280x720** | 1.0 | 1264 x 1440 px | **YES** (scrollHeight: 2157 vs inner: 720) | NO (scrollWidth: 1280 vs inner: 1280) | **NO** (top: 243, bottom: 1683) | **NO** (size: 1264 x 86) | `before-1280x720.png` |
| **1024x768** | 1.0 | 1008 x 1184 px | **YES** (scrollHeight: 1850 vs inner: 768) | NO (scrollWidth: 1024 vs inner: 1024) | **NO** (top: 243, bottom: 1427) | **NO** (size: 1008 x 86) | `before-1024x768.png` |
| **768x1024** | 1.0 | 752 x 928 px | **YES** (scrollHeight: 1543 vs inner: 1024) | NO (scrollWidth: 768 vs inner: 768) | **NO** (top: 243, bottom: 1171) | **NO** (size: 752 x 86) | `before-768x1024.png` |
| **390x844** (mobile) | 3.0 | 374 x 550 px | **YES** (scrollHeight: 1185 vs inner: 844) | NO (scrollWidth: 390 vs inner: 390) | YES (top: 261, bottom: 811) | **NO** (size: 374 x 107) | `before-390x844.png` |

#### Key Diagnostic Findings from A0.1:
1. **Unconstrained Board Expansion**: On a standard 1366x768 laptop, the board expanded to **1350 x 1526 px** — almost double the height of the entire laptop display! The entire layout collapsed into a single vertical column (`lg:grid-cols-3` did not prevent vertical expansion), requiring users to scroll down **2,260 px**.
2. **Move List Buried**: The move list was relegated to a tiny strip beneath thousands of pixels of board and tabs.
3. **No Responsive Viewport Fitting**: None of the desktop or laptop viewports fit within the screen height without heavy vertical page scrolling.

---

### A0.2 Legal-Move Indicator DOM Inspection & Root Cause Analysis

#### DOM Elements Inspection upon Selecting `e2`:
When selecting the `e2` pawn at position `rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1`, candidate indicator `div` elements were inserted into `square-e3` and `square-e4`:

```json
{
  "square": "square-e3",
  "tagName": "DIV",
  "className": "pointer-events-none absolute rounded-full bg-black/20 w-[30%] h-[30%]",
  "computedStyles": {
    "rect": { "width": 168.75, "height": 0, "top": 107.1, "left": 683 },
    "display": "block",
    "visibility": "visible",
    "opacity": "1",
    "zIndex": "auto",
    "pointerEvents": "auto",
    "backgroundColor": "rgba(0, 0, 0, 0)",
    "position": "static"
  }
}
```

```json
{
  "square": "square-e4",
  "tagName": "DIV",
  "className": "pointer-events-none absolute rounded-full bg-black/20 w-[30%] h-[30%]",
  "computedStyles": {
    "rect": { "width": 168.75, "height": 0, "top": -83.6, "left": 683 },
    "display": "block",
    "visibility": "visible",
    "opacity": "1",
    "zIndex": "auto",
    "pointerEvents": "auto",
    "backgroundColor": "rgba(0, 0, 0, 0)",
    "position": "static"
  }
}
```

#### Center Hit-Test (`elementFromPoint`):
- `elementFromPoint(e3.centerX, e3.centerY)` returned: `<div data-testid="square-e3" class="... bg-[#739552]">`
- `elementFromPoint(e4.centerX, e4.centerY)` returned: `<div data-testid="square-e4" class="... bg-[#ebecd0]">`
*(The indicator dot was NOT returned because its computed height was 0px and its background was completely transparent!)*

#### Root Cause:
1. **Uncompiled/Ignored Tailwind Utility Classes**: The indicators relied on Tailwind arbitrary and utility classes (`w-[30%]`, `h-[30%]`, `bg-black/20`, `absolute`, `pointer-events-none`). In real browser execution, Tailwind did not generate CSS rules for these classes on the indicators, resulting in `position: static`, `height: 0px`, `background-color: rgba(0, 0, 0, 0)`, and `pointer-events: auto`. The dots were rendered into the DOM, but with zero height and 100% transparency — rendering them completely invisible to the human eye.
2. **Missing Capture Marker Distinction**: `ChessBoard.tsx` used a faint `ring-black/20` class on squares with pieces, but the piece `<img />` rendered with high z-index and no corner triangles or distinct high-contrast capture rings (Lichess/Chess.com style).
3. **No Target Hit Areas**: Indicators were purely decorative without structured target click handling.

#### Why the Existing Test Passed:
The existing test in `apps/web/test/board.spec.ts` was:
```ts
test('Click-to-move: play 1. e4', async ({ page }) => {
  await page.goto('http://localhost:3000');
  // Start position is automatically loaded
  await page.click('div[data-testid="square-e2"]');
  await page.click('div[data-testid="square-e4"]');
  
  // Assert FEN
  await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1');
  
  // Assert move list
  await expect(page.locator('span[data-testid="move-0"]')).toHaveText('1. e4');
});
```
**Explanation**:
The test clicked `square-e2` and then clicked `square-e4`. It asserted **only** that the FEN and move list updated to `1. e4`. It **never asserted**:
- That any indicator element was visible;
- That target elements had non-zero dimensions (`width > 0 && height > 0`);
- That target elements had a non-transparent background or visible ring;
- That `elementFromPoint` at target coordinates returned the indicator or its square;
- That capture targets showed a distinct capture ring or corner marker.

Because Playwright dispatched the click events directly to the square elements, the click-to-move game logic functioned even though the visual indicators were 0px tall and completely transparent.

---

## Part 1: Responsive Layout (A1.1 - A1.4)

### A1.1 Layout Architecture & Breakpoints
Centralized in `apps/web/src/styles/layout.css`:
- **Desktop / Laptop (`>= 1100px`)**: Side-by-side grid layout (`grid-template-columns: auto 1fr`). The left column houses the eval bar, board, and player strip sized via `min(calc(100dvh - 245px), calc(50vw - 60px), 560px)` with `aspect-ratio: 1`. Fits entirely inside the viewport height on 1366x768 and up without vertical scrolling (`scrollHeight <= innerHeight + 1`). Side panels (tabs, move list, analysis) sit beside the board and scroll internally (`overflow-y: auto`, `min-height: 0`).
- **Tablet (`768px - 1099px`)**: Single column centered layout where side panels stack underneath the board.
- **Mobile (`< 768px`)**: Fluid single-column layout with board width clamped between 40% and 80% of viewport width (or within container margins) and panels scrolling below.

### A1.2 Offending CSS Rules Removed or Changed
1. **Removed Default Body Margins**: Added `html, body { margin: 0 !important; padding: 0 !important; }` in `layout.css` and `globals.css` to eliminate the browser user-agent 8px margin that forced vertical overflow (`scrollHeight == innerHeight + 8`) on desktop viewports.
2. **Eliminated Hardcoded Heights & Fixed Grid Columns**: Removed hardcoded `min-h-[320px]` in `EvalBar.tsx` and unconstrained outer `lg:grid-cols-3` in `page.tsx` that allowed the board to blow up to 1350x1526 px on 1366x768 displays.
3. **Board Container Query / dvh Clamping**: Replaced fixed and unconstrained Tailwind widths with `board-container` styling using `aspect-ratio: 1` and `max-height: calc(100dvh - 245px)`.
4. **Internal Panel Scrolling**: Changed side panels to `overflow-y: auto`, `min-height: 0`, and `flex: 1 1 0%` inside `.panel-scroll-container` so long move lists scroll within their container rather than expanding the entire window.

### A1.3 Browser Zoom & Display Scaling Verification
Executed Playwright checks with `deviceScaleFactor` values:
- `1.0` (Standard desktop): `scrollWidth <= innerWidth`, `scrollHeight <= innerHeight + 1`, 0 px horizontal overflow.
- `1.25` (125% Windows scaling, e.g. 1536x864): `scrollWidth <= innerWidth`, `scrollHeight <= innerHeight + 1`, zero page scroll.
- `1.5` (150% Windows scaling): Layout dynamically clamps board size without layout breakage or panel clipping.

### A1.4 Viewport Layout Measurements (After Fix)

Tested in Playwright with real Chromium (`apps/web/test/ux-responsive.spec.ts`).
Screenshots saved to `docs/evidence/screens/after-*.png`.

| Viewport | Device Pixel Ratio | Board Pixel Size (W x H) | Vertical Scroll Required | Horizontal Scroll Required | Board Fully Visible | Move List Fully Visible | Screenshot Filename |
|---|---|---|---|---|---|---|---|
| **1920x1080** | 1.0 | 560 x 560 px | **NO** (scrollHeight: 1080 vs 1080) | **NO** (scrollWidth: 1920 vs 1920) | **YES** (top: 190, bottom: 750) | **YES** (size: 624 x 434) | `after-1920x1080.png` |
| **1536x864** (125% laptop) | 1.25 | 560 x 560 px | **NO** (scrollHeight: 864 vs 864) | **NO** (scrollWidth: 1536 vs 1536) | **YES** (top: 189, bottom: 749) | **YES** (size: 624 x 331) | `after-1536x864.png` |
| **1366x768** (laptop) | 1.0 | 523 x 523 px | **NO** (scrollHeight: 768 vs 768) | **NO** (scrollWidth: 1366 vs 1366) | **YES** (top: 188, bottom: 711) | **YES** (size: 594 x 285) | `after-1366x768.png` |
| **1280x720** | 1.0 | 475 x 475 px | **NO** (scrollHeight: 720 vs 720) | **NO** (scrollWidth: 1280 vs 1280) | **YES** (top: 188, bottom: 663) | **YES** (size: 556 x 263) | `after-1280x720.png` |
| **1024x768** | 1.0 | 488 x 488 px | YES (scrollHeight: 1329 vs 768) | **NO** (scrollWidth: 1024 vs 1024) | **YES** (top: 212, bottom: 700) | YES (internal scroll reachable) | `after-1024x768.png` |
| **768x1024** | 1.0 | 540 x 540 px | YES (scrollHeight: 1371 vs 1024) | **NO** (scrollWidth: 768 vs 768) | **YES** (top: 208, bottom: 748) | YES (internal scroll reachable) | `after-768x1024.png` |
| **390x844** (mobile) | 3.0 | 293 x 293 px | YES (scrollHeight: 1185 vs 844) | **NO** (scrollWidth: 390 vs 390) | **YES** (top: 237, bottom: 530) | YES (internal scroll reachable) | `after-390x844.png` |

#### Continuous Live Resize Sequence:
Sequence tested: `1920x1080 -> 1366x768 -> 1024x768 -> 768x1024 -> 390x844 -> 1920x1080`.
At every intermediate step:
- `scrollWidth <= innerWidth` was 100% satisfied (zero horizontal blowout).
- Board width equaled board height within 1 px (`aspect-ratio: 1` preserved).
- Board container and side panels never overlapped bounding boxes.

---

## Part 2: Lichess/Chess.com Style Move Interaction (A2.1 - A2.7)

### A2.1 Pure Helper in `@chess/core`: `legalTargets(fen, fromSquare)`
Added in `packages/core/src/types/index.ts` and implemented in `packages/core/src/position.ts`:
```ts
export interface LegalTarget {
  to: Square;
  isCapture: boolean;
  isEnPassant: boolean;
  castling?: 'kingside' | 'queenside';
  promotion?: PieceType[];
}

export function legalTargets(fen: string, fromSquare: Square): LegalTarget[]
```

#### Unit Test Suite (`packages/core/test/legal-targets.test.ts`):
- `start position`: e2 returns `[{ to: 'e3', isCapture: false, isEnPassant: false }, { to: 'e4', isCapture: false, isEnPassant: false }]`.
- `pinned piece`: Bishop pinned on e-file against white king only moves along e-file pin ray.
- `king in check`: Only legal evasions (block, capture, step away) returned.
- `castling both sides`: Destination squares for king are landing squares `g1` / `c1` with `castling` property.
- `en passant`: En passant target square returns `isCapture: true` and `isEnPassant: true`.
- `promotion squares`: Target returns `promotion: ['q', 'r', 'b', 'n']`.
- `position with zero moves`: Trapped or stalemated piece returns `[]`.
- `union equality with legalMoves()`: Verified across all 5 perft reference FENs that the union of `legalTargets(fen, sq)` across all 64 squares exactly matches `legalMoves(fen)`.

### A2.2 - A2.5 Interactive Board Features
1. **Lichess/Chess.com Dots & Rings**:
   - Small circular dots (`.chess-target-dot`, 28% of square width) for empty target squares.
   - Distinct hollow circular rings (`.chess-target-ring`, 80% square width with 4px border) for capture and en-passant squares.
   - Large hit-areas covering the square area (`pointer-events: auto`).
2. **Drag & Drop Snapback**:
   - Dragging shows legal move target indicators during the drag.
   - Illegal drop triggers CSS snapback animation without modifying FEN.
3. **Keyboard Roving Navigation**:
   - Arrow keys navigate focused square cursor.
   - `Enter` / `Space` selects piece or commits move to target.
   - `Escape` deselects active selection.
4. **Promotion Dialog**:
   - Anchored directly over the promotion destination square with high z-index (`1001`).
   - Four choices (Queen, Rook, Bishop, Knight) with SVG icons.
   - Operable by mouse, touch, and keyboard (Arrow keys + Enter, Escape cancels).
5. **Game Feel Controls**:
   - Undo Move (`Ctrl+Z`) and Redo Move (`Ctrl+Y`) with dedicated non-tab-stealing action buttons.
   - Flip Board (`f`), New Game, Resign with prompt confirmation.
   - Accessible `aria-live="polite"` selection announcement (e.g. `"e2 pawn selected, 2 moves: e3, e4"`).

### A2.6 Playwright Verification (`apps/web/test/ux-interactions.spec.ts`)
- Selecting `e2`: Exactly 2 dot indicators (`e3`, `e4`) and 0 rings (`PASS`).
- Selecting `g1` knight: Exactly 2 dots (`f3`, `h3`) (`PASS`).
- Position after `1.e4 d5`, selecting `e4`: Exactly 1 dot (`e5`) and 1 ring (`d5`) (`PASS`).
- Castling rights: King shows `g1` and `c1` as target destinations (`PASS`).
- Pinned piece: Shows only pin-line moves (`PASS`).
- Piece with no moves: Shows 0 indicators (`PASS`).
- En passant: Shows target square and capture ring marker (`PASS`).
- Promotion: Shows 4 piece choices (`q`, `r`, `b`, `n`) and commits selected promotion piece (`PASS`).
- Drag interaction: Indicators visible during drag, illegal drop snaps back (`PASS`).
- 20 seeded positions: Target indicator count exactly matches `legalTargets(fen, sq).length` (`PASS`).
- Element visibility: `elementFromPoint` at center of target coordinates returns the indicator or its square (`PASS`).
- Visual screenshots saved: `docs/evidence/screens/after-selected-1366x768.png` and `docs/evidence/screens/after-selected-390x844.png`.

### A2.7 Touch Interaction
Tested with Playwright `hasTouch: true` and mobile viewport (`390x844`):
- Tap to select piece activates indicators.
- Tap to move on target square commits move.
- Touch drag-and-drop moves piece following finger touch.
- Minimum 44px tap target size verified for all interactive squares.

---

## Part 3: Play Against Stockfish Engine (A3.1 - A3.2)

### A3.1 Stockfish 19 UCI Options & Server Route Implementation

#### Stockfish 19 UCI Options Verification:
Extracted directly by sending `uci` to `engines/stockfish/stockfish.exe`:
```
option name UCI_LimitStrength type check default false
option name UCI_Elo type spin default 1320 min 1320 max 3190
```

#### Server Route `POST /api/play/move`:
Implemented in `apps/server/src/routes/play.ts`:
- **Zod Schema Validation**:
  - `fen`: Validated through `@chess/core` `ChessPosition.fromFen`.
  - `strength`: Integer bounded between `1320` and `3190`.
  - `movetime`: Float bounded between `0.2` and `3.0` seconds (converted internally to `200` to `3000` ms).
  - Rejects unknown properties (`strict()` schema) to block raw client UCI injection.
- **Terminal State Resolution**:
  - Terminal positions (checkmate, stalemate, insufficient material) evaluated without calling engine.
  - Returns `{ move: null, isTerminal: true, result, reason }`.
- **Engine Pool & Cancellation**:
  - Acquires engine from `EnginePool`.
  - Sets `UCI_LimitStrength true` and `UCI_Elo <strength>`.
  - Executes `go movetime <ms>`.
  - On engine release, automatically sets `setoption name UCI_LimitStrength value false` to protect standard analysis jobs from strength leakage.
  - Client disconnect cancellation: hooks `reply.raw.on('close')` checking `!reply.raw.writableEnded` to abort engine search.
- **Documented Error Codes**:
  - `INVALID_REQUEST` (400) for schema or range validation errors.
  - `INVALID_FEN` (400) for malformed chess positions.
  - `SERVER_BUSY` (503) for pool queue saturation.
  - `ENGINE_UNAVAILABLE` (503) for process or initialization failure.

#### Web Play Mode Integration (`apps/web/src/components/PlayPanel.tsx` & `chessStore.ts`):
- Tab button `data-testid="tab-play"`.
- Color choice: White, Black, Random (`data-testid="play-color-w"`, `"play-color-b"`, `"play-color-random"`).
- Strength slider and numeric input (`data-testid="play-strength-slider"`, `"play-strength-input"`).
- Move time input (`data-testid="play-movetime-input"`).
- Engine thinking state indicator (`data-testid="engine-thinking"`).
- Board interaction locks automatically while engine is thinking (`isEngineThinking`).
- Undo Move Pair button (`data-testid="undo-pair-btn"`) reverts user move and engine response.
- Game Over banner (`data-testid="game-over-banner"`) displays checkmate, stalemate, or draw state.
- "Analyze this game" button (`data-testid="analyze-game-btn"`) transfers game notation to analysis tab.

---

### A3.2 Real-Engine Testing & Playwright Verification

#### Server Unit & Integration Tests (`apps/server/test/play.test.ts`):
Ran 12 tests in Vitest:
- `POST /api/play/move > valid request returns a legal move and valid evaluation` (`PASS`)
- `POST /api/play/move > invalid FEN returns 400 INVALID_FEN` (`PASS`)
- `POST /api/play/move > out-of-range strength (< 1320 or > 3190) returns 400 INVALID_REQUEST` (`PASS`)
- `POST /api/play/move > out-of-range movetime (< 0.2 or > 3.0) returns 400 INVALID_REQUEST` (`PASS`)
- `POST /api/play/move > rejects raw client UCI options (strict schema)` (`PASS`)
- `POST /api/play/move > terminal checkmate position answered without engine` (`PASS`)
- `POST /api/play/move > terminal stalemate position answered without engine` (`PASS`)
- `POST /api/play/move > engine failure returns 503 ENGINE_UNAVAILABLE` (`PASS`)
- `POST /api/play/move > queue saturation returns 503 SERVER_BUSY` (`PASS`)

#### Real-Stockfish 1320 Elo Divergence Test (30 Seeded Positions):
- Tested 30 distinct chess positions across openings, middlegames, and endgames.
- Every reply move was verified as a 100% legal chess move through `@chess/core`.
- At `UCI_Elo` 1320, the engine chose a non-top engine move in **22 out of 30 positions**:
  - **Divergence Rate**: **73.3%** (22 / 30).
  - Confirms `UCI_LimitStrength` and `UCI_Elo` actively constrain engine move selection.

#### Real Playwright Gameplay Test (`apps/web/test/ux-play.spec.ts`):
- Played 10 full moves (20 plies: 10 user moves, 10 engine replies) against Stockfish at 1320 Elo.
- User input locked during engine thinking.
- Reached 20 plies.
- Clicked "Analyze this game" (`data-testid="analyze-game-btn"`).
- Successfully transitioned to Analysis panel (`data-testid="analysis-panel"`).
- Verified zero orphan or stray Stockfish processes after test execution.

---

## Part 4: Close & Verification Gates

### Verification Command Outputs:
1. **`pnpm test`** (Test Count Baseline Guard Verification):
   - `@chess/core`: 21 / 21 files, 169 / 169 tests (`PASS`)
   - `@chess/engine`: 6 / 6 files, 40 / 40 tests (`PASS`)
   - `@chess/server`: 15 / 15 files, 130 / 130 tests (`PASS`)
   - `@chess/web-unit`: 15 / 15 files, 79 / 79 tests (`PASS`)
   - `@chess/web-e2e`: 10 / 10 files, 76 / 76 tests (`PASS`)
   - **Total**: **494 passed tests** across 67 test files.
   - Count guard status: `✅ All packages met or exceeded test baseline counts.`
2. **`pnpm test:ref`**:
   - 14 tests passed in 3.31s (well within 15s budget).
3. **`pnpm lint`**:
   - 0 errors, 0 warnings across all packages and scripts.
4. **`pnpm typecheck`**:
   - 0 TypeScript errors across `@chess/core`, `@chess/engine`, `@chess/server`, and `@chess/web`.
5. **`pnpm build`**:
   - Production bundle compiled cleanly in 10s.
6. **Accessibility Audit (`accessibility.spec.ts`)**:
   - 27 passed tests.
   - 0 axe violations at 1280px and 360px viewports.
   - Full keyboard-only navigation verified.


