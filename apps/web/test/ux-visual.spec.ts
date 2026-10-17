import { test, expect, Page } from '@playwright/test';

async function loadFenViaUI(page: Page, fen: string) {
  await page.click('[data-testid="tab-inputs"]');
  const fenInput = page.locator('[data-testid="fen-input"]');
  await fenInput.fill(fen);
  await page.click('[data-testid="load-fen-btn"]');
  await page.waitForTimeout(100);
}

test.describe('Part 4: Visual Checks with Screenshots (B4)', () => {
  test.skip(!!process.env.CI, 'Visual regression screenshots are local-only until Linux CI baselines are generated');

  // 1. Start position at 1366x768
  test('B4.1: Start position at 1366x768', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const board = page.locator('[data-testid="chess-board"]');
    await board.waitFor({ state: 'visible' });

    await expect(board).toHaveScreenshot('start-position-1366x768.png', {
      maxDiffPixelRatio: 0.01,
      animations: 'disabled',
    });
  });

  // 1b. Start position at 1024x768
  test('B4.2: Start position at 1024x768', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const board = page.locator('[data-testid="chess-board"]');
    await board.waitFor({ state: 'visible' });

    await expect(board).toHaveScreenshot('start-position-1024x768.png', {
      maxDiffPixelRatio: 0.01,
      animations: 'disabled',
    });
  });

  // 1c. Start position at 390x844
  test('B4.3: Start position at 390x844', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const board = page.locator('[data-testid="chess-board"]');
    await board.waitFor({ state: 'visible' });

    await expect(board).toHaveScreenshot('start-position-390x844.png', {
      maxDiffPixelRatio: 0.01,
      animations: 'disabled',
    });
  });

  // 2. Selected e2 pawn with dots
  test('B4.4: Selected e2 pawn with dots', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const board = page.locator('[data-testid="chess-board"]');
    await board.waitFor({ state: 'visible' });

    await page.click('[data-testid="square-e2"]');
    await expect(page.locator('[data-testid="target-dot"]')).toHaveCount(2);

    await expect(board).toHaveScreenshot('selected-e2-dots.png', {
      maxDiffPixelRatio: 0.001,
      animations: 'disabled',
    });
  });

  // 3. Selected e4 pawn after 1.e4 d5 with one dot and a ring
  test('B4.5: Selected e4 pawn after 1.e4 d5 with one dot and a ring', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const board = page.locator('[data-testid="chess-board"]');
    await board.waitFor({ state: 'visible' });

    // 1.e4
    await page.click('[data-testid="square-e2"]');
    await page.click('[data-testid="square-e4"]');
    // 1...d5
    await page.click('[data-testid="square-d7"]');
    await page.click('[data-testid="square-d5"]');

    // Click e4 pawn
    await page.click('[data-testid="square-e4"]');
    await expect(page.locator('[data-testid="target-dot"]')).toHaveCount(1); // e5
    await expect(page.locator('[data-testid="target-ring"]')).toHaveCount(1); // exd5

    await expect(board).toHaveScreenshot('selected-e4-dot-ring.png', {
      maxDiffPixelRatio: 0.01,
      animations: 'disabled',
    });
  });

  // 4. King in check with red glow
  test('B4.6: King in check with red glow', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const board = page.locator('[data-testid="chess-board"]');
    await board.waitFor({ state: 'visible' });

    // Fool's mate check position: White King on e1 is in check from Qh4
    await loadFenViaUI(page, 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3');
    await expect(page.locator('[data-testid="square-e1"]')).toHaveClass(/chess-king-check/);

    await expect(board).toHaveScreenshot('king-in-check-glow.png', {
      maxDiffPixelRatio: 0.01,
      animations: 'disabled',
    });
  });

  // 5. Castling destinations shown
  test('B4.7: Castling destinations shown', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const board = page.locator('[data-testid="chess-board"]');
    await board.waitFor({ state: 'visible' });

    // Position with white king and rooks unmoved, open ranks
    await loadFenViaUI(page, 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1');

    // Click White King on e1
    await page.click('[data-testid="square-e1"]');

    // Kingside castle destination g1 and Queenside castle destination c1 have target dots
    await expect(page.locator('[data-target-square="g1"][data-testid="target-dot"]')).toBeVisible();
    await expect(page.locator('[data-target-square="c1"][data-testid="target-dot"]')).toBeVisible();

    await expect(board).toHaveScreenshot('castling-destinations.png', {
      maxDiffPixelRatio: 0.01,
      animations: 'disabled',
    });
  });

  // 6. Promotion dialog
  test('B4.8: Promotion dialog', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const board = page.locator('[data-testid="chess-board"]');
    await board.waitFor({ state: 'visible' });

    // Position with pawn on e7 ready to promote
    await loadFenViaUI(page, '8/4P3/8/8/8/8/8/4K2k w - - 0 1');

    // Click e7 pawn, then click e8
    await page.click('[data-testid="square-e7"]');
    await page.click('[data-testid="square-e8"]');

    const promoDialog = page.locator('[data-testid="promotion-dialog"]');
    await expect(promoDialog).toBeVisible();

    await expect(board).toHaveScreenshot('promotion-dialog.png', {
      maxDiffPixelRatio: 0.01,
      animations: 'disabled',
    });
  });

  // 7. Last-move highlight
  test('B4.9: Last-move highlight', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const board = page.locator('[data-testid="chess-board"]');
    await board.waitFor({ state: 'visible' });

    // Play 1.e4
    await page.click('[data-testid="square-e2"]');
    await page.click('[data-testid="square-e4"]');

    await expect(page.locator('[data-testid="square-e2"]')).toHaveClass(/chess-square-last-move/);
    await expect(page.locator('[data-testid="square-e4"]')).toHaveClass(/chess-square-last-move/);

    await expect(board).toHaveScreenshot('last-move-highlight.png', {
      maxDiffPixelRatio: 0.01,
      animations: 'disabled',
    });
  });
});
