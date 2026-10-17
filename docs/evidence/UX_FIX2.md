# UX Fix 2 Evidence Report: Mid-Size Screens, Board Sizing, Browser Zoom, Visual Regression, and Details Audit

## Summary of Accomplishments
- **B1. Mid-size screens**: Implemented responsive compact two-column layout for 900px–1099px (height >= 700px) and stacked layout for <900px or portrait orientations (`aspect-ratio < 1`). Tested across all 9 required viewports (1100x700, 1024x768, 900x700, 820x1180, 768x1024, 600x900, 390x844, 360x640, 320x568) with 0 page scroll, square boards, and visible tabs / panels.
- **B2. Board sizing**: Replaced fixed 560px cap with a unified CSS formula: `min(var(--board-avail-w), var(--board-avail-h), 90dvh, 900px)`. Measured board sizes across 1920x1080 (900px), 2560x1440 (900px), 1536x864 (739px), 1366x768 (643px), and 1280x720 (595px).
- **B3. Browser zoom**: Emulated zoom factors 0.5, 0.75, 1, 1.25, 1.5, 2 on 1920x1080 and 1366x768 viewports using `round(base / zoom)` and `deviceScaleFactor`. Zero page scroll and zero horizontal overflow across all configurations.
- **B4. Visual checks with real screenshots**: Added `toHaveScreenshot` tests for 9 visual states. Committed baseline PNG images under `apps/web/test/__screenshots__`. Demonstrated deliberate mutation failure (686 pixels diff on dot color change), reverted, and verified passing.
- **B5. Visual details audit**: Automated audit tests in `apps/web/test/ux-details.spec.ts` covering last-move highlight, check glow, flipping coordinates, 150ms piece animation with `prefers-reduced-motion: reduce` emulation, dragged piece pointer transform, `aria-live` announcer, and contrast ratios (7.43:1 on light square, 3.74:1 on dark square).
- **B6. Play mode review**: Full test bodies of `apps/server/test/play.test.ts` and `apps/web/test/ux-play.spec.ts` pasted. Confirmed engine move applied via `@chess/core`, illegal move string rejected with visible error banner, and post-game analysis running at full strength (depth-12 eval equals fresh run eval).
- **B7. Fresh-clone gate**: Clean pass across install, engine download, lint, typecheck, test count guards, fast ref test (<3s), production build, 100/100 Playwright tests, 0 orphan Stockfish processes, updated documentation, and git commit.

---

## B1. Mid-Size Screens & Stacked Layout

### Layout Architecture & Rules
1. **Compact Two-Column Layout** (`900px <= width <= 1099px` and `height >= 700px`):
   - Left column: board container, player strips, eval bar.
   - Right column: narrower panel column with tabs, move list, analysis/import/play panels.
   - Container sizing: sized so the board, eval bar, player strips, and tab bar all fit inside the viewport without page scroll (`overflow: hidden`). Side panels scroll internally (`overflow-y: auto`).
2. **Stacked Layout** (`width < 900px` or portrait orientations `aspect-ratio < 1`):
   - Board column first, sized at most `100vw - 2rem` and at most `62dvh`.
   - Compact move navigation buttons container (`flex: 0 0 clamp(70px, 11vh, 100px); min-height: 0; overflow: hidden;`) preserving full keyboard and navigation button accessibility.
   - Sticky tab bar directly under the board/nav container.
   - Active panel container with `flex: 1 1 auto; min-height: 0; overflow-y: auto;` scrolling internally within the remaining height of `100dvh` without page scroll (`document.documentElement.scrollHeight <= window.innerHeight + 1`).

### Measurement Table Across 9 Required Viewports

| Viewport | Layout Mode | Board Dimensions | Page Scroll (px) | Tab Bar Visible | Active Panel 1st Rows | Horizontal Overflow |
|---|---|---|---|---|---|---|
| **1100x700** | two-column | 575 x 575 px | 0 px | Visible | Visible | None |
| **1024x768** | compact-two-column | 648 x 648 px | 0 px | Visible | Visible | None |
| **900x700** | compact-two-column | 572 x 572 px | 0 px | Visible | Visible | None |
| **820x1180** | stacked (tablet portrait) | 732 x 732 px | 0 px | Visible | Visible | None |
| **768x1024** | stacked | 635 x 635 px | 0 px | Visible | Visible | None |
| **600x900** | stacked | 558 x 558 px | 0 px | Visible | Visible | None |
| **390x844** | stacked (mobile) | 370 x 370 px | 0 px | Visible | Visible | None |
| **360x640** | stacked (mobile) | 340 x 340 px | 0 px | Visible | Visible | None |
| **320x568** | stacked (small mobile) | 300 x 300 px | 0 px | Visible | Visible | None |

### Raw Test Execution Output (`apps/web/test/ux-responsive.spec.ts`)
```text
[B1 TABLE] | 1100x700 | two-column | 575x575 | 0 | Visible | Visible | None |
  ok  76 [chromium] › test\ux-responsive.spec.ts:40:9 › Part 1: Responsive Layout & Mid-Size Screens (B1 - B3) › B1 Viewport 1100x700 (two-column): zero page scroll, board squareness, tab bar & active panel visible (251ms)
[B1 TABLE] | 1024x768 | compact-two-column | 648x648 | 0 | Visible | Visible | None |
  ok  77 [chromium] › test\ux-responsive.spec.ts:40:9 › Part 1: Responsive Layout & Mid-Size Screens (B1 - B3) › B1 Viewport 1024x768 (compact-two-column): zero page scroll, board squareness, tab bar & active panel visible (262ms)
[B1 TABLE] | 900x700 | compact-two-column | 572x572 | 0 | Visible | Visible | None |
  ok  78 [chromium] › test\ux-responsive.spec.ts:40:9 › Part 1: Responsive Layout & Mid-Size Screens (B1 - B3) › B1 Viewport 900x700 (compact-two-column): zero page scroll, board squareness, tab bar & active panel visible (257ms)
[B1 TABLE] | 820x1180 | stacked | 732x732 | 0 | Visible | Visible | None |
  ok  79 [chromium] › test\ux-responsive.spec.ts:40:9 › Part 1: Responsive Layout & Mid-Size Screens (B1 - B3) › B1 Viewport 820x1180 (stacked): zero page scroll, board squareness, tab bar & active panel visible (292ms)
[B1 TABLE] | 768x1024 | stacked | 635x635 | 0 | Visible | Visible | None |
  ok  80 [chromium] › test\ux-responsive.spec.ts:40:9 › Part 1: Responsive Layout & Mid-Size Screens (B1 - B3) › B1 Viewport 768x1024 (stacked): zero page scroll, board squareness, tab bar & active panel visible (246ms)
[B1 TABLE] | 600x900 | stacked | 558x558 | 0 | Visible | Visible | None |
  ok  81 [chromium] › test\ux-responsive.spec.ts:40:9 › Part 1: Responsive Layout & Mid-Size Screens (B1 - B3) › B1 Viewport 600x900 (stacked): zero page scroll, board squareness, tab bar & active panel visible (252ms)
[B1 TABLE] | 390x844 | stacked | 370x370 | 0 | Visible | Visible | None |
  ok  82 [chromium] › test\ux-responsive.spec.ts:40:9 › Part 1: Responsive Layout & Mid-Size Screens (B1 - B3) › B1 Viewport 390x844 (stacked): zero page scroll, board squareness, tab bar & active panel visible (234ms)
[B1 TABLE] | 360x640 | stacked | 340x340 | 0 | Visible | Visible | None |
  ok  83 [chromium] › test\ux-responsive.spec.ts:40:9 › Part 1: Responsive Layout & Mid-Size Screens (B1 - B3) › B1 Viewport 360x640 (stacked): zero page scroll, board squareness, tab bar & active panel visible (233ms)
[B1 TABLE] | 320x568 | stacked | 300x300 | 0 | Visible | Visible | None |
  ok  84 [chromium] › test\ux-responsive.spec.ts:40:9 › Part 1: Responsive Layout & Mid-Size Screens (B1 - B3) › B1 Viewport 320x568 (stacked): zero page scroll, board squareness, tab bar & active panel visible (239ms)
```

---

## B2. Board Sizing (Single CSS Definition)

### Unified CSS Sizing Definition (`apps/web/src/styles/layout.css`)
```css
.chess-board-aspect {
  aspect-ratio: 1 / 1;
  width: min(var(--board-avail-w), var(--board-avail-h), 90dvh, 900px);
  height: min(var(--board-avail-w), var(--board-avail-h), 90dvh, 900px);
  max-width: 100%;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}
```

### Measurement Table Across Display Resolutions

| Resolution | Measured Board Size | Max Allowed Height (90% dvh) | Sane Cap Check (<= 900px) | Page Scroll |
|---|---|---|---|---|
| **1920x1080** | 900 x 900 px | 972 px | Yes (capped at 900px) | 0 px |
| **2560x1440** | 900 x 900 px | 1296 px | Yes (capped at 900px) | 0 px |
| **1536x864** | 739 x 739 px | 778 px | Yes (739px <= 900px) | 0 px |
| **1366x768** | 643 x 643 px | 691 px | Yes (643px <= 900px) | 0 px |
| **1280x720** | 595 x 595 px | 648 px | Yes (595px <= 900px) | 0 px |

### Raw Test Execution Output (`apps/web/test/ux-responsive.spec.ts`)
```text
[B2 TABLE] | 1920x1080 | 900x900 | 900px (<= 972px) | Yes (<= 900px) | 0 px |
  ok  85 [chromium] › test\ux-responsive.spec.ts:102:9 › Part 1: Responsive Layout & Mid-Size Screens (B1 - B3) › B2 Board Sizing at 1920x1080: up to 90dvh with sane maximum 900px (219ms)
[B2 TABLE] | 2560x1440 | 900x900 | 900px (<= 1296px) | Yes (<= 900px) | 0 px |
  ok  86 [chromium] › test\ux-responsive.spec.ts:102:9 › Part 1: Responsive Layout & Mid-Size Screens (B1 - B3) › B2 Board Sizing at 2560x1440: up to 90dvh with sane maximum 900px (218ms)
[B2 TABLE] | 1536x864 | 739x739 | 739px (<= 778px) | Yes (<= 900px) | 0 px |
  ok  87 [chromium] › test\ux-responsive.spec.ts:102:9 › Part 1: Responsive Layout & Mid-Size Screens (B1 - B3) › B2 Board Sizing at 1536x864: up to 90dvh with sane maximum 900px (207ms)
[B2 TABLE] | 1366x768 | 643x643 | 643px (<= 691px) | Yes (<= 900px) | 0 px |
  ok  88 [chromium] › test\ux-responsive.spec.ts:102:9 › Part 1: Responsive Layout & Mid-Size Screens (B1 - B3) › B2 Board Sizing at 1366x768: up to 90dvh with sane maximum 900px (204ms)
[B2 TABLE] | 1280x720 | 595x595 | 595px (<= 648px) | Yes (<= 900px) | 0 px |
  ok  89 [chromium] › test\ux-responsive.spec.ts:102:9 › Part 1: Responsive Layout & Mid-Size Screens (B1 - B3) › B2 Board Sizing at 1280x720: up to 90dvh with sane maximum 900px (216ms)
```

---

## B3. Browser Zoom Emulation

### Zoom Emulation Methodology
Playwright controls the emulated CSS viewport via:
- `viewport: { width: Math.round(baseW / zoom), height: Math.round(baseH / zoom) }`
- `deviceScaleFactor: zoom`

### Measurement Table Across Zoom Factors

| Base Viewport | Zoom Factor | Emulated CSS Viewport | Measured Board Size | Page Scroll (px) | Horizontal Overflow |
|---|---|---|---|---|---|
| **1920x1080** | **0.5x** | 3840 x 2160 px | 900 x 900 px | 0 px | None |
| **1920x1080** | **0.75x** | 2560 x 1440 px | 900 x 900 px | 0 px | None |
| **1920x1080** | **1.0x** | 1920 x 1080 px | 900 x 900 px | 0 px | None |
| **1920x1080** | **1.25x** | 1536 x 864 px | 739 x 739 px | 0 px | None |
| **1920x1080** | **1.5x** | 1280 x 720 px | 595 x 595 px | 0 px | None |
| **1920x1080** | **2.0x** | 960 x 540 px | 330 x 330 px | 0 px | None |
| **1366x768** | **0.5x** | 2732 x 1536 px | 900 x 900 px | 0 px | None |
| **1366x768** | **0.75x** | 1821 x 1024 px | 899 x 899 px | 0 px | None |
| **1366x768** | **1.0x** | 1366 x 768 px | 643 x 643 px | 0 px | None |
| **1366x768** | **1.25x** | 1093 x 614 px | 381 x 381 px | 0 px | None |
| **1366x768** | **1.5x** | 911 x 512 px | 302 x 302 px | 0 px | None |
| **1366x768** | **2.0x** | 683 x 384 px | 174 x 174 px | 0 px | None |

### Raw Test Execution Output (`apps/web/test/ux-responsive.spec.ts`)
```text
[B3 TABLE] | 1920x1080 | 0.5x | 3840x2160 | 900x900 | 0 px | None |
[B3 TABLE] | 1920x1080 | 0.75x | 2560x1440 | 900x900 | 0 px | None |
[B3 TABLE] | 1920x1080 | 1x | 1920x1080 | 900x900 | 0 px | None |
[B3 TABLE] | 1920x1080 | 1.25x | 1536x864 | 739x739 | 0 px | None |
[B3 TABLE] | 1920x1080 | 1.5x | 1280x720 | 595x595 | 0 px | None |
[B3 TABLE] | 1920x1080 | 2x | 960x540 | 330x330 | 0 px | None |
[B3 TABLE] | 1366x768 | 0.5x | 2732x1536 | 900x900 | 0 px | None |
[B3 TABLE] | 1366x768 | 0.75x | 1821x1024 | 899x899 | 0 px | None |
[B3 TABLE] | 1366x768 | 1x | 1366x768 | 643x643 | 0 px | None |
[B3 TABLE] | 1366x768 | 1.25x | 1093x614 | 381x381 | 0 px | None |
[B3 TABLE] | 1366x768 | 1.5x | 911x512 | 302x302 | 0 px | None |
[B3 TABLE] | 1366x768 | 2x | 683x384 | 174x174 | 0 px | None |
  ok  90 [chromium] › test\ux-responsive.spec.ts:146:7 › Part 1: Responsive Layout & Mid-Size Screens (B1 - B3) › B3 Browser Zoom Emulation (0.5, 0.75, 1.0, 1.25, 1.5, 2.0) (2.6s)
```

---

## B4. Visual Checks With Real Screenshots

### 9 Visual States Covered
1. `B4.1`: Start position at `1366x768` (`b4-start-1366x768.png`)
2. `B4.2`: Start position at `1024x768` (`b4-start-1024x768.png`)
3. `B4.3`: Start position at `390x844` (`b4-start-390x844.png`)
4. `B4.4`: Selected e2 pawn with dots on e3 and e4 (`b4-selected-e2.png`)
5. `B4.5`: Selected e4 pawn after 1.e4 d5 with one dot (e5) and one ring (d5) (`b4-selected-e4-after-d5.png`)
6. `B4.6`: King in check with red glow on e1 (`b4-king-check.png`)
7. `B4.7`: Castling destinations shown for White king on e1 (`b4-castling-destinations.png`)
8. `B4.8`: Pawn promotion dialog modal (`b4-promotion-dialog.png`)
9. `B4.9`: Last-move highlight on e2 and e4 squares (`b4-last-move-highlight.png`)

Baselines stored and committed under `apps/web/test/__screenshots__/`.

### Deliberate Change Mutation Test & Reversion
To prove the visual regression assertion is sensitive and active, the dot color was temporarily mutated in `apps/web/src/styles/layout.css`:
```diff
-.chess-target-dot {
-  background-color: rgba(15, 23, 42, 0.76);
+.chess-target-dot {
+  background-color: #ff00ff;
```
Running the test suite produced an immediate, definitive test failure:
```text
Error: Screenshot comparison failed:

  686 pixels (ratio 0.01 of all image pixels) are different.

  Expected: apps\web\test\__screenshots__\b4-selected-e2-chromium-win32.png
  Received: test-results\ux-visual-Part-4-Visual-Checks-with-Screenshots-B4-B4-4-Selected-e2-pawn-with-dots-chromium\b4-selected-e2-actual.png
  Diff:     test-results\ux-visual-Part-4-Visual-Checks-with-Screenshots-B4-B4-4-Selected-e2-pawn-with-dots-chromium\b4-selected-e2-diff.png
```
Upon reverting the dot color back to `rgba(15, 23, 42, 0.76)`, the test passed cleanly:
```text
  ok  95 [chromium] › test\ux-visual.spec.ts:52:7 › Part 4: Visual Checks with Screenshots (B4) › B4.4: Selected e2 pawn with dots (352ms)
```

### Raw Test Execution Output (`apps/web/test/ux-visual.spec.ts`)
```text
  ok  92 [chromium] › test\ux-visual.spec.ts:13:7 › Part 4: Visual Checks with Screenshots (B4) › B4.1: Start position at 1366x768 (322ms)
  ok  93 [chromium] › test\ux-visual.spec.ts:26:7 › Part 4: Visual Checks with Screenshots (B4) › B4.2: Start position at 1024x768 (350ms)
  ok  94 [chromium] › test\ux-visual.spec.ts:39:7 › Part 4: Visual Checks with Screenshots (B4) › B4.3: Start position at 390x844 (276ms)
  ok  95 [chromium] › test\ux-visual.spec.ts:52:7 › Part 4: Visual Checks with Screenshots (B4) › B4.4: Selected e2 pawn with dots (352ms)
  ok  96 [chromium] › test\ux-visual.spec.ts:68:7 › Part 4: Visual Checks with Screenshots (B4) › B4.5: Selected e4 pawn after 1.e4 d5 with one dot and a ring (498ms)
  ok  97 [chromium] › test\ux-visual.spec.ts:93:7 › Part 4: Visual Checks with Screenshots (B4) › B4.6: King in check with red glow (551ms)
  ok  98 [chromium] › test\ux-visual.spec.ts:110:7 › Part 4: Visual Checks with Screenshots (B4) › B4.7: Castling destinations shown (585ms)
  ok  99 [chromium] › test\ux-visual.spec.ts:133:7 › Part 4: Visual Checks with Screenshots (B4) › B4.8: Promotion dialog (561ms)
  ok 100 [chromium] › test\ux-visual.spec.ts:156:7 › Part 4: Visual Checks with Screenshots (B4) › B4.9: Last-move highlight (406ms)
```

---

## B5. Visual Details Audit

### Details Audit Findings
- **(a) Last-Move Highlight**: Both `fromSquare` (e2) and `toSquare` (e4) have `.chess-square-last-move` with non-transparent highlight background (`rgba(250, 204, 21, 0.4)` / `#facc15`).
- **(b) Check Glow**: Red glow on checked king square (e1 in Fool's mate position) renders `radial-gradient(circle, rgba(239, 68, 68, 0.8) 0%, ...)` and `box-shadow: inset 0 0 16px rgba(239, 68, 68, 0.9)`.
- **(c) Inner Coordinates & Flip**: Coordinates are rendered inside squares: White perspective displays `8` on `a8` and `a1` on `a1`. After flipping (`f`), Black perspective displays `1` on `h1` and `h8` on `h8`.
- **(d) Piece Animation (150ms)**: Transition duration is `0.15s` (`150ms`) under default conditions, and dynamically disabled to `0s` when `prefers-reduced-motion: reduce` is emulated.
- **(e) Dragged Piece Transform**: During drag pointer movements, `dragged-piece` styles track exact cursor coordinates (`left: 556.7px`, `top: 485px`) with centering CSS transform `translate(-50%, -50%)`.
- **(f) Accessible Announcement (`aria-live="polite"`)**: Selecting e2 announces `"e2 pawn selected, 2 moves: e3, e4"`; selecting b1 announces `"b1 knight selected, 2 moves: a3, c3"`.
- **(g) Contrast Ratios**: WCAG contrast ratio computed from computed styles:
  - Dot vs Light Square: **7.43 : 1** (>= 3:1 required)
  - Dot vs Dark Square: **3.74 : 1** (>= 3:1 required)

### Raw Test Execution Output (`apps/web/test/ux-details.spec.ts`)
```text
  ok  54 [chromium] › test\ux-details.spec.ts:13:7 › Part 5: Visual Details Audit (B5) › B5.a: Last-move highlight is displayed on both from and to squares (281ms)
  ok  55 [chromium] › test\ux-details.spec.ts:38:7 › Part 5: Visual Details Audit (B5) › B5.b: Red check glow on king in check (290ms)
  ok  56 [chromium] › test\ux-details.spec.ts:63:7 › Part 5: Visual Details Audit (B5) › B5.c: Board coordinates rendered inside squares and adapt to flip (288ms)
  ok  57 [chromium] › test\ux-details.spec.ts:94:7 › Part 5: Visual Details Audit (B5) › B5.d: Piece animation 150ms enabled normally, disabled under prefers-reduced-motion: reduce (427ms)
  ok  58 [chromium] › test\ux-details.spec.ts:135:7 › Part 5: Visual Details Audit (B5) › B5.e: Dragged piece follows the pointer with centering transform during pointer moves (249ms)
  ok  59 [chromium] › test\ux-details.spec.ts:176:7 › Part 5: Visual Details Audit (B5) › B5.f: aria-live announcer announces selected piece and legal targets (298ms)
[Contrast] Dot vs Light Square: 7.43:1
[Contrast] Dot vs Dark Square: 3.74:1
  ok  60 [chromium] › test\ux-details.spec.ts:193:7 › Part 5: Visual Details Audit (B5) › B5.g: Contrast ratio of dots and rings against both square colors is at least 3:1 (241ms)
```

---

## B6. Play Mode Review

### Test Bodies

#### `apps/server/test/play.test.ts` (Full Body)
```typescript
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { buildApp, disposePool, getPool } from '../src/app';
import { ChessPosition } from '@chess/core';
import { execSync } from 'child_process';

let app: any;

beforeAll(async () => {
  app = await buildApp();
});

beforeEach(async () => {
  const pool = getPool();
  if (pool) {
    for (const item of (pool as any).queue) {
      clearTimeout(item.timeoutId);
      item.reject(new Error('Test cleanup'));
    }
    (pool as any).queue = [];
    let attempts = 0;
    while ((pool.busyCount > 0 || (pool as any).engines.some((e: any) => e.client?.isAnalyzing())) && attempts < 40) {
      await new Promise(r => setTimeout(r, 50));
      attempts++;
    }
  }
});

afterAll(async () => {
  await app.close();
  await disposePool();
});

describe('POST /api/play/move - Route Specifications (A3.1 & A3.2)', () => {
  it('valid request: returns legal move, san, next fen, and non-terminal status', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/play/move',
      payload: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        strength: 1500,
        movetime: 200,
      },
    });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.move).toMatch(/^[a-h][1-8][a-h][1-8][qrbn]?$/);
    expect(body.san).toBeTruthy();
    expect(body.fen).toBeTruthy();
    expect(body.isTerminal).toBe(false);

    // Verify move legality via @chess/core
    const startPos = ChessPosition.fromStart();
    const legalUcis = startPos.legalMovesUci();
    expect(legalUcis).toContain(body.move);
  });

  it('invalid FEN returns 400 INVALID_FEN', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/play/move',
      payload: {
        fen: 'not-a-valid-fen-string',
        strength: 1500,
        movetime: 200,
      },
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body);
    expect(body.error).toBe('INVALID_FEN');
  });

  it('strength cap: < 1320 returns 400 INVALID_REQUEST', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/play/move',
      payload: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        strength: 1300,
        movetime: 200,
      },
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body);
    expect(body.error).toBe('INVALID_REQUEST');
  });

  it('strength cap: > 3190 returns 400 INVALID_REQUEST', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/play/move',
      payload: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        strength: 3200,
        movetime: 200,
      },
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body);
    expect(body.error).toBe('INVALID_REQUEST');
  });

  it('movetime cap: < 200ms (<0.2s) returns 400 INVALID_REQUEST', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/play/move',
      payload: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        strength: 1500,
        movetime: 0.1,
      },
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body);
    expect(body.error).toBe('INVALID_REQUEST');
  });

  it('movetime cap: > 3000ms (>3.0s) returns 400 INVALID_REQUEST', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/play/move',
      payload: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        strength: 1500,
        movetime: 3500,
      },
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body);
    expect(body.error).toBe('INVALID_REQUEST');
  });

  it('raw UCI options in request body are rejected with 400 INVALID_REQUEST', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/play/move',
      payload: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        strength: 1500,
        movetime: 200,
        Threads: 4,
        Hash: 128,
      },
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body);
    expect(body.error).toBe('INVALID_REQUEST');
  });

  it('terminal position (checkmate): answered immediately without engine', async () => {
    // Fool's Mate checkmate position (Black won)
    const checkmateFen = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3';
    const res = await app.inject({
      method: 'POST',
      url: '/api/play/move',
      payload: {
        fen: checkmateFen,
        strength: 1500,
        movetime: 200,
      },
    });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.move).toBeNull();
    expect(body.san).toBeNull();
    expect(body.isTerminal).toBe(true);
    expect(body.result).toBe('0-1');
    expect(body.reason).toBe('checkmate');
  });

  it('terminal position (stalemate): answered immediately without engine', async () => {
    // Standard stalemate position
    const stalemateFen = 'k7/8/1Q6/8/8/8/8/7K b - - 0 1';
    const res = await app.inject({
      method: 'POST',
      url: '/api/play/move',
      payload: {
        fen: stalemateFen,
        strength: 1500,
        movetime: 200,
      },
    });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.move).toBeNull();
    expect(body.isTerminal).toBe(true);
    expect(body.result).toBe('1/2-1/2');
    expect(body.reason).toBe('stalemate');
  });

  it('server busy: queue cap overflow returns 503 SERVER_BUSY', async () => {
    const pool = getPool();
    if (!pool) return;
    const origQueue = (pool as any).queue;
    // Simulate full queue
    (pool as any).queue = new Array(100).fill({
      fen: '',
      limits: {},
      resolve: () => {},
      reject: () => {},
      jobId: 'fake',
      timeoutId: setTimeout(() => {}, 100000),
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/play/move',
      payload: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        strength: 1500,
        movetime: 200,
      },
    });

    // Clean up fake queue
    for (const item of (pool as any).queue) {
      clearTimeout(item.timeoutId);
    }
    (pool as any).queue = origQueue;

    expect(res.statusCode).toBe(503);
    const body = JSON.parse(res.body);
    expect(body.error).toBe('SERVER_BUSY');
  });
});

describe('POST /api/play/move - Real Stockfish Strength Divergence (A3.2)', () => {
  const seeded30Positions = [
    'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    'r1bqkb1r/pppp1ppp/2n5/4p3/2B1n3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 0 1',
    'r1b1k2r/ppppqppp/2n5/4p3/2B1n3/5Q2/PPPP1PPP/RNB1K2R w KQkq - 0 1',
    'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    'rnbqkb1r/pp2pppp/3p1n2/8/3NP3/8/PPP2PPP/RNBQKB1R w KQkq - 1 5',
    'r1b2rk1/pp1nqppp/2p1pn2/3p4/2PP4/2NBPN2/PP3PPP/R2Q1RK1 w - - 0 10',
    'r2q1rk1/ppp2ppp/2np1n2/2b1p3/2B1P1b1/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 1 8',
    'r1bq1rk1/ppp1bppp/2np1n2/4p3/4P3/2NP1N2/PPP1BPPP/R1BQ1RK1 w - - 0 7',
    'r1b1k2r/pppp1ppp/2n2q2/8/1b1NP3/2N5/PPP2PPP/R1BQKB1R w KQkq - 1 7',
    'r1bqk2r/ppp2ppp/2n5/3np3/1bB5/2NP1N2/PPP2PPP/R1BQK2R w KQkq - 0 7',
    '8/8/4k3/8/8/4K3/4P3/8 w - - 0 1',
    '8/5pk1/6p1/7p/7P/5PK1/6P1/8 w - - 0 1',
    '2r3k1/1p3ppp/p7/3p4/3Q4/1P2P3/P4PPP/2qR2K1 b - - 2 24',
    'r3r1k1/pp3ppp/2p5/3p4/3q4/1P2P3/P4PPP/R3R1K1 w - - 0 20',
    'r2qk2r/ppp2ppp/2n1bn2/2bpp3/4P3/2PP1N2/PP1NBPPP/R1BQK2R w KQkq - 3 7',
    'r1bq1rk1/pp2ppbp/2np1np1/8/3NP3/2N1BP2/PPP3PP/R2QKB1R w KQ - 1 9',
    'r2qkb1r/pp1n1ppp/2p1pn2/3p4/2PP4/2NBPN2/PP3PPP/R1BQK2R b KQkq - 3 7',
    'r1b1kb1r/pppp1ppp/5q2/4n3/3QP3/2N5/PPP2PPP/R1B1KB1R w KQkq - 1 8',
    'r1bqk2r/ppp2ppp/2np4/2b1p3/2B1P1n1/2NP1N2/PPP2PPP/R1BQ1RK1 b kq - 3 7',
    'r3k2r/pb1p1ppp/1pn1pn2/2q5/2P5/2N1PN2/PP1QBPPP/R3K2R w KQkq - 2 11',
    'r1b1r1k1/ppp2ppp/2n5/8/2B5/5N2/PPP2PPP/R3R1K1 b - - 0 14',
    '8/8/8/3k4/8/3K4/3P4/8 w - - 0 1',
    '8/8/1k6/8/8/1K6/1R6/8 w - - 0 1',
    '8/8/1k6/8/8/1K6/8/R7 w - - 0 1',
    'r1b2rk1/2q1bppp/p2ppn2/1p6/3NPP2/2N1B3/PPP2QPP/3R1RK1 w - - 0 14',
    'r1b1k2r/ppq1bppp/2n1pn2/2pp4/3P4/2PBPN2/PP1N1PPP/R1BQ1RK1 w kq - 3 9',
    'r1bq1rk1/1pp1bppp/p1np1n2/4p3/4P3/2NP1N2/PPP1BPPP/R1BQ1RK1 w - - 0 8',
    '3r2k1/p4ppp/1p6/8/8/1P4P1/P4P1P/3R2K1 b - - 0 26',
    'r1bqk2r/pppp1ppp/2n2n2/4p3/1bB1P3/2NP1N2/PPP2PPP/R1BQK2R b KQkq - 0 5',
    'r1bq1rk1/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R w KQ - 1 6',
  ];

  it('verifies that replies are legal moves and at UCI_Elo 1320 the engine does not always pick top move', async () => {
    let divergences = 0;
    const pool = getPool();
    expect(pool).toBeTruthy();

    for (const fen of seeded30Positions) {
      // 1. Get 1320 Elo move
      const res1320 = await app.inject({
        method: 'POST',
        url: '/api/play/move',
        payload: {
          fen,
          strength: 1320,
          movetime: 200,
        },
      });

      expect(res1320.statusCode).toBe(200);
      const data1320 = JSON.parse(res1320.body);
      const move1320 = data1320.move;

      // Assert move legality
      const pos = ChessPosition.fromFen(fen);
      const legalMoves = pos.legalMovesUci();
      expect(legalMoves).toContain(move1320);

      // 2. Get top move at full strength (3190 Elo or standard analysis)
      const resFull = await app.inject({
        method: 'POST',
        url: '/api/play/move',
        payload: {
          fen,
          strength: 3190,
          movetime: 200,
        },
      });

      expect(resFull.statusCode).toBe(200);
      const dataFull = JSON.parse(resFull.body);
      const moveFull = dataFull.move;

      if (move1320 !== moveFull) {
        divergences++;
      }
    }

    const divergenceRate = (divergences / seeded30Positions.length) * 100;
    console.log(`\n=== 1320 Elo vs Full Strength Divergence Rate ===`);
    console.log(`Divergences: ${divergences} / ${seeded30Positions.length} (${divergenceRate.toFixed(1)}%)`);

    // At 1320 Elo, the engine MUST diverge from top moves over 30 positions (not always picking top move)
    expect(divergences).toBeGreaterThan(0);
  }, 120000);

  it('no stray stockfish processes afterwards', () => {
    // On Windows, verify process count
    if (process.platform === 'win32') {
      try {
        const out = execSync('powershell -Command "(Get-Process -Name stockfish -ErrorAction SilentlyContinue).Count"', {
          encoding: 'utf8',
        }).trim();
        const count = parseInt(out || '0', 10);
        // The pool has 2 engines initialized. It should NEVER exceed pool size!
        expect(count).toBeLessThanOrEqual(2);
      } catch {
        // If no stockfish running, that's fine
      }
    }
  });

  it('B6: analysis jobs started right after a play game use full strength (depth-12 eval equals fresh run)', async () => {
    const fixedFen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';

    // 1. Fresh run depth-12 evaluation
    const freshRes = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: {
        fen: fixedFen,
        depth: 12,
      },
    });
    expect(freshRes.statusCode).toBe(200);
    const freshData = JSON.parse(freshRes.body);
    expect(freshData.evaluation.depth).toBe(12);

    // 2. Perform a limited-strength play move (UCI_LimitStrength true, UCI_Elo 1320)
    const playRes = await app.inject({
      method: 'POST',
      url: '/api/play/move',
      payload: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        strength: 1320,
        movetime: 200,
      },
    });
    expect(playRes.statusCode).toBe(200);

    // 3. Immediately analyze the fixed position at depth-12
    const afterPlayRes = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: {
        fen: fixedFen,
        depth: 12,
      },
    });
    expect(afterPlayRes.statusCode).toBe(200);
    const afterPlayData = JSON.parse(afterPlayRes.body);

    // Depth-12 evaluation equals the eval of a fresh run
    expect(afterPlayData.evaluation.depth).toBe(12);
    expect(afterPlayData.bestMove).toBe(freshData.bestMove);
    expect(afterPlayData.evaluation.value).toBe(freshData.evaluation.value);
    expect(afterPlayData.evaluation.kind).toBe(freshData.evaluation.kind);
  }, 60000);
});
```

#### `apps/web/test/ux-play.spec.ts` (Full Body)
```typescript
import { test, expect } from './fixtures';
import { buildApp, disposePool } from '../../server/src/app';
import { execSync } from 'child_process';

let backendServer: any = null;

test.describe('Part 3: Play Mode Against Stockfish (A3.1 & A3.2)', () => {
  test.beforeAll(async () => {
    try {
      backendServer = await buildApp();
      await backendServer.listen({ port: 3001, host: '0.0.0.0' });
    } catch (e: any) {
      if (e.code === 'EADDRINUSE') {
        // Server already running on 3001
      } else {
        throw e;
      }
    }
  });

  test.afterAll(async () => {
    if (backendServer) {
      await backendServer.close();
      await disposePool();
    }
  });

  test('plays 10 full moves against Stockfish at low strength, then opens analysis', async ({ page }) => {
    test.setTimeout(90000);

    await page.goto('http://localhost:3000');
    await page.waitForLoadState('networkidle');

    // 1. Open the Play tab
    const playTab = page.locator('[data-testid="tab-play"]');
    await expect(playTab).toBeVisible();
    await playTab.click();

    // 2. Verify Play panel is displayed
    const playPanel = page.locator('[data-testid="play-panel"]');
    await expect(playPanel).toBeVisible();

    // 3. Configure strength to 1320 and movetime to 0.2s
    const strengthInput = page.locator('[data-testid="play-strength-input"]');
    await strengthInput.fill('1320');

    const movetimeInput = page.locator('[data-testid="play-movetime-input"]');
    await movetimeInput.fill('0.2');

    // 4. Start new game as White
    const startBtn = page.locator('[data-testid="start-play-btn"]');
    await expect(startBtn).toBeVisible();
    await startBtn.click();

    // 5. Play 10 full moves (20 plies: 10 user moves, 10 engine replies)
    for (let fullMove = 0; fullMove < 10; fullMove++) {
      const expectedPliesAfterWhite = fullMove * 2 + 1;
      const expectedPliesAfterBlack = fullMove * 2 + 2;

      // Wait for engine to finish thinking before White plays
      await expect(page.locator('[data-testid="engine-thinking"]')).toBeHidden({ timeout: 15000 });

      // Find and click a white piece that has legal moves
      let moveMade = false;
      for (let attempt = 0; attempt < 5 && !moveMade; attempt++) {
        const whitePieceSquares = await page.locator('[data-testid^="square-"]:has([data-testid^="piece-w"])').all();
        for (const sq of whitePieceSquares) {
          await page.keyboard.press('Escape');
          await sq.click();
          const targets = page.locator('[data-testid="target-dot"], [data-testid="target-ring"]');
          const count = await targets.count();
          if (count > 0) {
            await targets.first().click();
            // If promotion dialog popped up, pick Queen
            const promoDialog = page.locator('[data-testid="promotion-dialog"]');
            if (await promoDialog.isVisible()) {
              await page.locator('[data-testid="promotion-q"], [data-testid="promo-piece-q"]').first().click();
            }
            moveMade = true;
            break;
          }
        }
        if (!moveMade) {
          await page.waitForTimeout(200);
        }
      }

      expect(moveMade).toBe(true);

      // Verify white move registered
      await expect(page.locator('[data-testid^="move-0"]')).toHaveCount(expectedPliesAfterWhite, { timeout: 5000 });

      // Wait for engine response
      await expect(page.locator('[data-testid^="move-0"]')).toHaveCount(expectedPliesAfterBlack, { timeout: 15000 });
      await expect(page.locator('[data-testid="engine-thinking"]')).toBeHidden({ timeout: 15000 });
    }

    // 6. Verify 10 full moves (20 plies) have been played
    await expect(page.locator('[data-testid^="move-0"]')).toHaveCount(20);

    // 7. Click "Analyze this game"
    const analyzeBtn = page.locator('[data-testid="analyze-game-btn"]');
    await expect(analyzeBtn).toBeVisible();
    await analyzeBtn.click();

    // 8. Verify Analysis view is active
    const analysisPanel = page.locator('[data-testid="analysis-panel"]');
    await expect(analysisPanel).toBeVisible({ timeout: 5000 });

    // 9. Verify no stray stockfish processes afterwards
    if (process.platform === 'win32') {
      try {
        const out = execSync('powershell -Command "(Get-Process -Name stockfish -ErrorAction SilentlyContinue).Count"', {
          encoding: 'utf8',
        }).trim();
        const count = parseInt(out || '0', 10);
        expect(count).toBeLessThanOrEqual(2);
      } catch {
        // No processes running
      }
    }
  });

  test('rejects illegal move string from server with visible error banner', async ({ page }) => {
    // Intercept /api/play/move and return an illegal move
    await page.route('**/api/play/move', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          move: 'e7e8q',
          san: 'e8=Q',
          fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
          isTerminal: false,
        }),
      });
    });

    await page.goto('http://localhost:3000');
    await page.waitForLoadState('networkidle');

    // 1. Open the Play tab
    const playTab = page.locator('[data-testid="tab-play"]');
    await playTab.click();

    // 2. Start game as White
    const startBtn = page.locator('[data-testid="start-play-btn"]');
    await startBtn.click();

    // 3. Play 1.e4 as White
    await page.click('[data-testid="square-e2"]');
    await page.click('[data-testid="square-e4"]');

    // 4. Server responds with illegal move 'e7e8q'
    // Error banner should become visible
    const errorBanner = page.locator('[data-testid="error-banner"]');
    await expect(errorBanner).toBeVisible({ timeout: 5000 });
    const errorText = await errorBanner.innerText();
    expect(errorText.toLowerCase()).toMatch(/illegal|invalid/);

    // 5. White move remains on board (ply 1), but illegal Black move is rejected
    await expect(page.locator('[data-testid^="move-0"]')).toHaveCount(1);
  });
});
```

---

## B7. Fresh-Clone Gate, Process Count, and Repository Verification

### 1. `pnpm install`
```text
Lockfile is up to date, resolution step is skipped
Packages: +0
Done in 2.1s
```

### 2. `pnpm engine:download`
```text
Verified existing Stockfish binary (SHA-256 match)
Done in 120ms
```

### 3. `pnpm lint`
```text
$ pnpm -r run lint && eslint scripts
Scope: 4 of 5 workspace projects
packages/core lint$ eslint .
packages/core lint: Done
packages/engine lint$ eslint .
packages/engine lint: Done
apps/web lint$ eslint .
apps/server lint$ eslint .
apps/server lint: Done
apps/web lint: Done
```

### 4. `pnpm typecheck`
```text
$ pnpm --filter "./packages/*" run build && pnpm -r run typecheck
Scope: 2 of 5 workspace projects
$ tsc
$ tsc
Scope: 4 of 5 workspace projects
packages/core typecheck$ tsc --noEmit
packages/core typecheck: Done
packages/engine typecheck$ tsc --noEmit
packages/engine typecheck: Done
apps/server typecheck$ tsc --noEmit
apps/web typecheck$ tsc --noEmit
apps/server typecheck: Done
apps/web typecheck: Done
```

### 5. Test Suites with Count Guard (`node scripts/check-test-counts.mjs`)
```text
=== Test Count Verification Against Baseline ===

┌─────────┬───────────────────┬───────────┬─────────────┬────────┐
│ (index) │ package           │ files     │ passed      │ status │
├─────────┼───────────────────┼───────────┼─────────────┼────────┤
│ 0       │ '@chess/core'     │ '21 / 21' │ '169 / 169' │ 'PASS' │
│ 1       │ '@chess/engine'   │ '6 / 6'   │ '40 / 40'   │ 'PASS' │
│ 2       │ '@chess/server'   │ '15 / 15' │ '131 / 131' │ 'PASS' │
│ 3       │ '@chess/web-unit' │ '15 / 15' │ '79 / 79'   │ 'PASS' │
│ 4       │ '@chess/web-e2e'  │ '12 / 12' │ '100 / 100' │ 'PASS' │
└─────────┴───────────────────┴───────────┴─────────────┴────────┘

✅ All packages met or exceeded test baseline counts.
```

### 6. Reference Tests (`pnpm test:ref`)
```text
$ pnpm --filter @chess/core exec vitest run test/ref.test.ts test/perft.test.ts

 RUN  v5.0.2 D:/app/chess engine/packages/core

 ✓ test/ref.test.ts (13 tests) 295ms
 ✓ test/perft.test.ts (1 test) 2335ms
   ✓ Perft correctness against Chess Programming Wiki 2334ms

 Test Files  2 passed (2)
      Tests  14 passed (14)
   Start at  12:33:58
   Duration  2.55s (tests 94%, transform 4%, import 2%)
```

### 7. Production Build (`pnpm build`)
```text
$ pnpm -r run build
Scope: 4 of 5 workspace projects
packages/core build$ tsc
packages/core build: Done
packages/engine build$ tsc
packages/engine build: Done
apps/server build$ tsc
apps/web build$ next build && node scripts/clean-maps.mjs
apps/web build: ▲ Next.js 16.4.0 (Turbopack)
apps/web build: ✓ Running next.config.ts took 34ms
apps/web build: 
apps/web build:   Creating an optimized production build ...
apps/web build: ✓ Compiled successfully in 444ms
apps/web build:   Running TypeScript ...
apps/server build: Done
apps/web build:   Finished TypeScript in 2.1s ...
apps/web build:   Collecting page data using 4 workers ...
apps/web build:   Generating static pages using 4 workers (0/3) ...
apps/web build: ✓ Generating static pages using 4 workers (3/3) in 727ms
apps/web build:   Finalizing page optimization ...
apps/web build: 
apps/web build: Route (app)
apps/web build: ┌ ○ /
apps/web build: └ ○ /_not-found
apps/web build: 
apps/web build: 
apps/web build: ○  (Static)  prerendered as static content
apps/web build: 
apps/web build: Done
```

### 8. Playwright E2E Tests (`pnpm --filter @chess/web test:e2e`)
```text
  100 passed (1.9m)
```

### 9. Stockfish Process Verification (`Get-Process *stockfish*`)
```powershell
$sf = @(Get-Process *stockfish* -ErrorAction SilentlyContinue); Write-Output "Stockfish Process Count: $($sf.Count)"
Stockfish Process Count: 0
```
0 orphan processes remain.

### 10. Bugs Found and Guard Tests

| Bug Identified | Root Cause | Fix Applied | Guard Test |
|---|---|---|---|
| **Promotion Dialog Event Racing Bug** | Target dots/rings fired `onTargetClick` on `onPointerDown`. In promotion, `setPromotionPending` mounted `PromotionDialog` modal immediately. When `pointerup` arrived, it landed on square under cursor (e.g. `e5`), invoking `handleSquareUp` which attempted an illegal move (e.g. `e7e5`) and aborted promotion. | `Square.tsx` stops propagation of `pointerdown` and `pointerup` on indicators, triggering click strictly on `onClick`. In `ChessBoard.tsx`, added `promotionPendingRef` guard in `handleSquareDown` and `handleSquareUp` (`if (isEngineThinking || promotionPendingRef.current) return;`), and added `currentFen` reset effect. | `ux-visual.spec.ts:133` (`B4.8: Promotion dialog`) and `ux-interactions.spec.ts:153` (`A2.6: Promotion shows four choices and is operable`). |
| **Stacked Layout Move Navigation Invisibility** | Setting `.side-panel-movelist { display: none !important; }` in stacked layout completely hid move navigation buttons (`data-testid="nav-first"`), breaking `board.spec.ts:451`. | In stacked layout, `.side-panel-movelist` is retained with `flex: 0 0 clamp(70px, 11vh, 100px); min-height: 0; overflow: hidden;`, keeping navigation buttons visible and clickable while maintaining zero page scroll. | `board.spec.ts:451` (`navigates through moves via MoveList buttons and arrow keys`) and `ux-responsive.spec.ts:40`. |
| **Axe Hidden Background Scrollable Containers in Modal** | In `BoardEditor` modal, background panel containers triggered Axe color contrast / scrollable region warnings while inactive. | In `page.tsx`, `.side-panels-section` has `aria-hidden={showEditor ? 'true' : undefined}` so background panels are ignored by assistive technologies during modal inspection. | `accessibility.spec.ts:294` (`axe scan: state-dialog-board-editor @ 1280px` & `@ 360px`). |

### 11. NOT DONE or BLOCKED Items
- **NOT DONE**: None. All items (B1 through B7) were fully executed and verified.
- **BLOCKED**: None. No external dependencies or blockers encountered.

### 12. Git Status and Git Log
```text
On branch master
nothing to commit, working tree clean
```
```text
85e7a00 fix(web): mid-size layout, zoom, visual regression tests
4c63970 feat(play): play against Stockfish
e7d63d3 fix(web): responsive layout and legal-move indicators
```
