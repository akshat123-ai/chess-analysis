import { test, expect } from '@playwright/test';

test.describe('D4 Move List State & Empty State', () => {
  test('empty game shows empty state and 0 moves', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="chess-board"]');

    // 1. Empty game shows exact empty state message
    const emptyState = page.locator('[data-testid="move-list-empty-state"]');
    await expect(emptyState).toBeVisible();
    await expect(emptyState).toHaveText('No moves yet. Play a move or load a game.');

    // 2. Count text equals 0 moves (0 rows)
    const headerCount = page.locator('.side-panel-movelist h2 + span');
    await expect(headerCount).toHaveText('0 moves');

    // 3. Move list has 0 moves
    const moveSpans = page.locator('[data-testid="move-list"] span[data-testid^="move-"]');
    expect(await moveSpans.count()).toBe(0);
  });

  test('after 3 moves shows 3 moves, 2 rows, matching count text', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="chess-board"]');

    // Play 3 moves: e2e4, e7e5, g1f3
    await page.click('[data-testid="square-e2"]');
    await page.click('[data-testid="square-e4"]');
    await page.waitForSelector('[data-testid="square-e4"] [data-testid="piece-wp"]');

    await page.click('[data-testid="square-e7"]');
    await page.click('[data-testid="square-e5"]');
    await page.waitForSelector('[data-testid="square-e5"] [data-testid="piece-bp"]');

    await page.click('[data-testid="square-g1"]');
    await page.click('[data-testid="square-f3"]');
    await page.waitForSelector('[data-testid="square-f3"] [data-testid="piece-wn"]');

    // Move list has 3 plies
    const moveSpans = page.locator('[data-testid="move-list"] span[data-testid^="move-"]');
    expect(await moveSpans.count()).toBe(3);

    // Header count text equals number of rows (3 plies = 2 rows: 1. e4 e5 / 2. Nf3)
    const headerCount = page.locator('.side-panel-movelist h2 + span');
    await expect(headerCount).toHaveText('2 moves');
  });

  test('after undo the list matches and returns to empty state', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="chess-board"]');

    // Play 3 moves
    await page.click('[data-testid="square-e2"]');
    await page.click('[data-testid="square-e4"]');
    await page.click('[data-testid="square-e7"]');
    await page.click('[data-testid="square-e5"]');
    await page.click('[data-testid="square-g1"]');
    await page.click('[data-testid="square-f3"]');

    // Undo 1 move -> 2 plies, 1 row
    await page.click('[data-testid="undo-move-btn"]');
    const moveSpansAfter1Undo = page.locator('[data-testid="move-list"] span[data-testid^="move-"]');
    expect(await moveSpansAfter1Undo.count()).toBe(2);
    await expect(page.locator('.side-panel-movelist h2 + span')).toHaveText('1 move');

    // Undo 2 more moves -> 0 plies, empty state, 0 moves
    await page.click('[data-testid="undo-move-btn"]');
    await page.click('[data-testid="undo-move-btn"]');

    const emptyState = page.locator('[data-testid="move-list-empty-state"]');
    await expect(emptyState).toBeVisible();
    await expect(emptyState).toHaveText('No moves yet. Play a move or load a game.');
    await expect(page.locator('.side-panel-movelist h2 + span')).toHaveText('0 moves');
    expect(await page.locator('[data-testid="move-list"] span[data-testid^="move-"]').count()).toBe(0);
  });

  test('loading a PGN then clicking New Game empties it', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="chess-board"]');

    // Switch to inputs tab and load Opera Game PGN
    await page.click('[data-testid="tab-inputs"]');
    const pgn = '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8#';
    await page.fill('[data-testid="pgn-input"]', pgn);
    await page.click('[data-testid="load-pgn-btn"]');

    // Move list has 33 plies, header shows 17 moves
    const moveSpans = page.locator('[data-testid="move-list"] span[data-testid^="move-"]');
    expect(await moveSpans.count()).toBe(33);
    await expect(page.locator('.side-panel-movelist h2 + span')).toHaveText('17 moves');

    // Click New Game
    await page.click('[data-testid="new-game-btn"]');

    // Empties move list, shows empty state and 0 moves
    const emptyState = page.locator('[data-testid="move-list-empty-state"]');
    await expect(emptyState).toBeVisible();
    await expect(emptyState).toHaveText('No moves yet. Play a move or load a game.');
    await expect(page.locator('.side-panel-movelist h2 + span')).toHaveText('0 moves');
    expect(await page.locator('[data-testid="move-list"] span[data-testid^="move-"]').count()).toBe(0);
  });
});
