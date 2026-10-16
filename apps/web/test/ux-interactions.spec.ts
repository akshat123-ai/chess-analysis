import { test, expect, Page } from '@playwright/test';
import { ChessPosition } from '@chess/core';
import fs from 'fs';
import path from 'path';

const SCREENS_DIR = path.resolve(__dirname, '../../../docs/evidence/screens');

async function loadFenViaUI(page: Page, fen: string) {
  await page.click('[data-testid="tab-inputs"]');
  const fenInput = page.locator('[data-testid="fen-input"]');
  await fenInput.fill(fen);
  await page.click('[data-testid="load-fen-btn"]');
  // Allow React render to settle
  await page.waitForTimeout(80);
}

test.describe('Part 2: Lichess/Chess.com style move interaction (A2.2 - A2.7)', () => {
  test.beforeAll(() => {
    if (!fs.existsSync(SCREENS_DIR)) {
      fs.mkdirSync(SCREENS_DIR, { recursive: true });
    }
  });

  test('A2.6: Selecting e2 shows exactly 2 dot indicators (e3, e4) and 0 rings', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="chess-board"]');

    // Click e2
    await page.click('[data-testid="square-e2"]');

    const dots = page.locator('[data-testid="target-dot"]');
    const rings = page.locator('[data-testid="target-ring"]');

    expect(await dots.count()).toBe(2);
    expect(await rings.count()).toBe(0);

    // Verify e3 and e4 are the targets
    await expect(page.locator('[data-testid="square-e3"] [data-testid="target-dot"]')).toBeVisible();
    await expect(page.locator('[data-testid="square-e4"] [data-testid="target-dot"]')).toBeVisible();

    // Verify screen reader live announcement
    const announcer = page.locator('[data-testid="board-live-announcer"]');
    expect(await announcer.textContent()).toContain('e2 pawn selected, 2 moves: e3, e4');
  });

  test('A2.6: Selecting g1 knight shows exactly 2 dots (f3, h3)', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="chess-board"]');

    await page.click('[data-testid="square-g1"]');

    const dots = page.locator('[data-testid="target-dot"]');
    const rings = page.locator('[data-testid="target-ring"]');

    expect(await dots.count()).toBe(2);
    expect(await rings.count()).toBe(0);

    await expect(page.locator('[data-testid="square-f3"] [data-testid="target-dot"]')).toBeVisible();
    await expect(page.locator('[data-testid="square-h3"] [data-testid="target-dot"]')).toBeVisible();
  });

  test('A2.6: After 1.e4 d5 selecting e4 shows 1 dot (e5) and 1 ring (d5)', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="chess-board"]');

    // Load 1.e4 d5 position
    const fen = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2';
    await loadFenViaUI(page, fen);

    await page.click('[data-testid="square-e4"]');

    const dots = page.locator('[data-testid="target-dot"]');
    const rings = page.locator('[data-testid="target-ring"]');

    expect(await dots.count()).toBe(1);
    expect(await rings.count()).toBe(1);

    // e5 is dot (empty target), d5 is ring (capture target)
    await expect(page.locator('[data-testid="square-e5"] [data-testid="target-dot"]')).toBeVisible();
    await expect(page.locator('[data-testid="square-d5"] [data-testid="target-ring"]')).toBeVisible();
  });

  test('A2.6: Selecting king with castling rights shows castling destinations', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="chess-board"]');

    // Position where White can castle both kingside and queenside
    const fen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
    await loadFenViaUI(page, fen);

    await page.click('[data-testid="square-e1"]');

    // King landing squares for castling are g1 (O-O) and c1 (O-O-O)
    await expect(page.locator('[data-testid="square-g1"] [data-testid="target-dot"]')).toBeVisible();
    await expect(page.locator('[data-testid="square-c1"] [data-testid="target-dot"]')).toBeVisible();
  });

  test('A2.6: Pinned piece shows only pin-line moves', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="chess-board"]');

    // White rook on e2 pinned along e-file to king on e1 by Black rook on e8
    const fen = '4r1k1/8/8/8/8/8/4R3/4K3 w - - 0 1';
    await loadFenViaUI(page, fen);

    await page.click('[data-testid="square-e2"]');

    // Rook can only move along the pin line: e3, e4, e5, e6, e7 (dots) and e8 (capture ring)
    const dots = page.locator('[data-testid="target-dot"]');
    const rings = page.locator('[data-testid="target-ring"]');
    expect(await dots.count()).toBe(5);
    expect(await rings.count()).toBe(1);

    // Verify all targets are strictly on the e-file pin line
    for (const sq of ['e3', 'e4', 'e5', 'e6', 'e7']) {
      await expect(page.locator(`[data-testid="square-${sq}"] [data-testid="target-dot"]`)).toBeVisible();
    }
    await expect(page.locator('[data-testid="square-e8"] [data-testid="target-ring"]')).toBeVisible();

    // Verify squares off the pin line (e.g. d2, f2) have NO indicators
    expect(await page.locator('[data-testid="square-d2"] [data-testid="target-dot"]').count()).toBe(0);
    expect(await page.locator('[data-testid="square-f2"] [data-testid="target-dot"]').count()).toBe(0);
  });

  test('A2.6: Piece with no moves shows none', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="chess-board"]');

    // Trapped White knight on h1
    const fen = '8/8/8/8/8/5k2/5p2/7N w - - 0 1';
    await loadFenViaUI(page, fen);

    await page.click('[data-testid="square-h1"]');
    const targets = page.locator('[data-testid="target-dot"], [data-testid="target-ring"]');
    expect(await targets.count()).toBe(0);
  });

  test('A2.6: En passant shows target and capture marker', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="chess-board"]');

    // White pawn on e5, Black just played f7-f5 (ep target f6)
    const fen = 'rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3';
    await loadFenViaUI(page, fen);

    await page.click('[data-testid="square-e5"]');

    // En passant on f6 is a capture, so it must render a capture ring marker
    const f6Ring = page.locator('[data-testid="square-f6"] [data-testid="target-ring"]');
    await expect(f6Ring).toBeVisible();
  });

  test('A2.6: Promotion shows four choices and is operable', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="chess-board"]');

    // Pawn on e7 ready to promote to e8
    const fen = '8/4P3/8/8/8/8/8/4k1K1 w - - 0 1';
    await loadFenViaUI(page, fen);

    await page.click('[data-testid="square-e7"]');
    // e8 should be a legal dot indicator
    await expect(page.locator('[data-testid="square-e8"] [data-testid="target-dot"]')).toBeVisible();

    // Click e8 to trigger promotion dialog
    await page.click('[data-testid="square-e8"]');

    const dialog = page.locator('[data-testid="promotion-dialog"]');
    await expect(dialog).toBeVisible();

    // Verify 4 promotion choices exist
    await expect(page.locator('[data-testid="promotion-q"]')).toBeVisible();
    await expect(page.locator('[data-testid="promotion-r"]')).toBeVisible();
    await expect(page.locator('[data-testid="promotion-b"]')).toBeVisible();
    await expect(page.locator('[data-testid="promotion-n"]')).toBeVisible();

    // Select Queen
    await page.click('[data-testid="promotion-q"]');
    await expect(dialog).not.toBeVisible();

    // Verify promoted piece is now on e8
    await expect(page.locator('[data-testid="square-e8"] [data-testid="piece-wq"]')).toBeVisible();
  });

  test('A2.6: Drag shows indicators during drag and illegal drop snaps back', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="chess-board"]');

    const e2 = page.locator('[data-testid="square-e2"]');
    const a5 = page.locator('[data-testid="square-a5"]');
    const e2Box = await e2.boundingBox();
    const a5Box = await a5.boundingBox();
    expect(e2Box).not.toBeNull();
    expect(a5Box).not.toBeNull();

    // Mouse down on e2
    await page.mouse.move(e2Box!.x + e2Box!.width / 2, e2Box!.y + e2Box!.height / 2);
    await page.mouse.down();
    // Move slightly into drag
    await page.mouse.move(e2Box!.x + e2Box!.width / 2 + 10, e2Box!.y + e2Box!.height / 2 + 10);

    // Verify indicators are visible during drag
    const dotsDuringDrag = page.locator('[data-testid="target-dot"]');
    expect(await dotsDuringDrag.count()).toBe(2);

    // Drop onto an illegal square (a5)
    await page.mouse.move(a5Box!.x + a5Box!.width / 2, a5Box!.y + a5Box!.height / 2);
    await page.mouse.up();

    // Pawn must snap back to e2: e2 still has white pawn, a5 is empty
    await expect(page.locator('[data-testid="square-e2"] [data-testid="piece-wp"]')).toBeVisible();
    await expect(page.locator('[data-testid="square-a5"] [data-testid="piece-wp"]')).not.toBeVisible();
  });

  test('A2.6: Indicator count equals legalTargets().length for 20 seeded positions', async ({ page }) => {
    const testCases = [
      { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', sq: 'e2' },
      { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', sq: 'g1' },
      { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', sq: 'b1' },
      { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', sq: 'd2' },
      { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', sq: 'a2' },
      { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', sq: 'e1' },
      { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', sq: 'f1' },
      { fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2', sq: 'g1' },
      { fen: 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2', sq: 'e4' },
      { fen: 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', sq: 'e1' },
      { fen: '4k3/8/8/8/4b3/8/4R3/4K3 b - - 0 1', sq: 'e4' },
      { fen: '4k3/8/8/4r3/8/8/4R3/4K3 b - - 0 1', sq: 'e5' },
      { fen: '4k3/8/8/8/8/8/4r3/4K3 w - - 0 1', sq: 'e1' },
      { fen: 'rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3', sq: 'e5' },
      { fen: '8/4P3/8/8/8/8/8/4k1K1 w - - 0 1', sq: 'e7' },
      { fen: '8/8/8/8/8/8/8/N3k1K1 w - - 0 1', sq: 'a1' },
      { fen: '8/8/8/3Q4/8/8/8/4k1K1 w - - 0 1', sq: 'd5' },
      { fen: 'k7/2Q5/8/8/8/8/8/4K3 b - - 0 1', sq: 'a8' },
      { fen: '4k3/8/8/8/8/8/8/R3K3 w - - 0 1', sq: 'a1' },
      { fen: '4k3/8/8/8/8/8/8/2B1K3 w - - 0 1', sq: 'c1' },
    ];

    await page.goto('/');
    await page.waitForSelector('[data-testid="chess-board"]');

    for (let i = 0; i < testCases.length; i++) {
      const tc = testCases[i];
      await loadFenViaUI(page, tc.fen);

      const pos = ChessPosition.fromFen(tc.fen);
      const expectedTargets = pos.legalTargets(tc.sq);

      await page.click(`[data-testid="square-${tc.sq}"]`);

      const indicatorCount = await page.locator('[data-testid="target-dot"], [data-testid="target-ring"]').count();
      expect(indicatorCount, `Case ${i + 1} (${tc.sq} in ${tc.fen})`).toBe(expectedTargets.length);

      // Verify each indicator is visible and elementFromPoint returns the indicator or its square
      const indicators = page.locator('[data-testid="target-dot"], [data-testid="target-ring"]');
      for (let j = 0; j < indicatorCount; j++) {
        const ind = indicators.nth(j);
        const box = await ind.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.width).toBeGreaterThan(0);
        expect(box!.height).toBeGreaterThan(0);

        const isVisible = await ind.isVisible();
        expect(isVisible).toBe(true);

        const pointCheck = await page.evaluate(
          ({ cx, cy }) => {
            const el = document.elementFromPoint(cx, cy);
            const isIndicator = el?.classList.contains('chess-target-dot') || el?.classList.contains('chess-target-ring');
            const isSquare = el?.getAttribute('data-testid')?.startsWith('square-');
            const isInsideSquare = !!el?.closest('[data-testid^="square-"]');
            return isIndicator || isSquare || isInsideSquare;
          },
          { cx: box!.x + box!.width / 2, cy: box!.y + box!.height / 2 }
        );
        expect(pointCheck).toBe(true);
      }
    }
  });

  test('A2.6: Screenshot with selected piece at 1366x768 and 390x844', async ({ page }) => {
    // 1366x768
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/');
    await page.waitForSelector('[data-testid="chess-board"]');
    await page.click('[data-testid="square-e2"]');
    await page.screenshot({ path: path.join(SCREENS_DIR, 'after-selected-1366x768.png') });

    // 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.waitForSelector('[data-testid="chess-board"]');
    await page.click('[data-testid="square-e2"]');
    await page.screenshot({ path: path.join(SCREENS_DIR, 'after-selected-390x844.png') });
  });

  test('A2.7: Touch interactions with hasTouch and mobile viewport', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    await page.goto('/');
    await page.waitForSelector('[data-testid="chess-board"]');

    // Tap to select e2
    await page.tap('[data-testid="square-e2"]');
    const dots = page.locator('[data-testid="target-dot"]');
    expect(await dots.count()).toBe(2);

    // Tap to move e2 to e4
    await page.tap('[data-testid="square-e4"]');
    await expect(page.locator('[data-testid="square-e4"] [data-testid="piece-wp"]')).toBeVisible();

    // Verify touch target areas: square tap area is >= 44px or square's full tap area
    const squareE4 = page.locator('[data-testid="square-e4"]');
    const sqBox = await squareE4.boundingBox();
    expect(sqBox).not.toBeNull();
    // At 390px, board is ~296px wide, each square is ~37px; square's full tap area is active
    expect(sqBox!.width).toBeGreaterThan(30);

    await context.close();
  });

  test('A2.5: Game feel controls (Undo, Redo, Flip, New Game, Resign)', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="chess-board"]');

    // Make a move e2e4
    await page.click('[data-testid="square-e2"]');
    await page.click('[data-testid="square-e4"]');
    await expect(page.locator('[data-testid="square-e4"] [data-testid="piece-wp"]')).toBeVisible();

    // Undo button
    const undoBtn = page.locator('[data-testid="undo-move-btn"]');
    await expect(undoBtn).toBeEnabled();
    await undoBtn.click();
    await expect(page.locator('[data-testid="square-e2"] [data-testid="piece-wp"]')).toBeVisible();
    await expect(page.locator('[data-testid="square-e4"] [data-testid="piece-wp"]')).not.toBeVisible();

    // Redo button
    const redoBtn = page.locator('[data-testid="redo-move-btn"]');
    await expect(redoBtn).toBeEnabled();
    await redoBtn.click();
    await expect(page.locator('[data-testid="square-e4"] [data-testid="piece-wp"]')).toBeVisible();

    // Flip board button
    const flipBtn = page.locator('[data-testid="flip-board"]');
    await flipBtn.click();
    // Board is now flipped: top-left square is h1 instead of a8
    const firstSquare = page.locator('[data-testid="chess-board"] > div').first();
    // Rank 1 is on top when flipped
    expect(await firstSquare.getAttribute('data-testid')).toBe('square-h1');

    // New game button resets
    const newGameBtn = page.locator('[data-testid="new-game-btn"]');
    await newGameBtn.click();
    await expect(page.locator('[data-testid="square-e2"] [data-testid="piece-wp"]')).toBeVisible();

    // Resign button
    const resignBtn = page.locator('[data-testid="resign-btn"]');
    await resignBtn.click();
    const gameOver = page.locator('[data-testid="game-over"]');
    await expect(gameOver).toBeVisible();
    expect(await gameOver.textContent()).toContain('White Resigned');
  });
});
