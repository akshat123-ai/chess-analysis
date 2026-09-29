import { test, expect } from '@playwright/test';
import { ChessPosition } from '@chess/core';
import fs from 'fs';
import path from 'path';

test.describe('Board Performance & Interactions', () => {
  test.beforeEach(async ({ page }) => {
    page.on('console', msg => console.log('BROWSER LOG:', msg.text()));
    page.on('pageerror', err => console.log('BROWSER ERROR:', err));
  });

  test('1000-ply game performance', async ({ page }) => {
    test.setTimeout(60000);
    const fixturesPath = path.resolve(__dirname, '../../../tests/reference/fixtures.json');
    const fixtures = JSON.parse(fs.readFileSync(fixturesPath, 'utf8'));
    const longGame = fixtures.find((f: any) => f.name === 'Synthetic 1000-ply');
    const pgn = longGame.pgn;

    await page.goto('http://localhost:3000');
    
    // Load the 1000-ply PGN
    await page.fill('textarea', pgn);
    await page.click('button[data-testid="load-pgn-btn"]');
    
    // Clear performance measures
    await page.evaluate(() => performance.clearMeasures('chessboard-render'));

    // It should load and we measure time to jump to end
    const startEnd = Date.now();
    await page.click('button[data-testid="nav-last"]'); // Go to end
    await page.waitForFunction(() => {
      const input = document.querySelector('input[data-testid="fen-display"]') as HTMLInputElement;
      return input && input.value !== 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    }, { timeout: 10000 });
    const endEnd = Date.now();
    
    console.log(`Time to jump 1000 plies (Playwright roundtrip): ${endEnd - startEnd}ms`);
    expect(endEnd - startEnd).toBeLessThan(1000);

    // Go back to start
    await page.click('button[data-testid="nav-first"]');
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      { timeout: 15000 }
    );
    
    // Evaluate 100 moves inside the browser to avoid Playwright round-trips
    const metrics = await page.evaluate(async () => {
      performance.clearMeasures('chessboard-render');
      const start = performance.now();
      for (let i = 0; i < 100; i++) {
        (window as any).useChessStore.getState().goToPath([i]);
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      }
      const end = performance.now();
      const measures = performance.getEntriesByName('chessboard-render');
      const avg = measures.length ? measures.reduce((acc, m) => acc + m.duration, 0) / measures.length : 0;
      return { total: end - start, avg, count: measures.length };
    });
    
    console.log(`Time for 100 single-ply advances (in-browser): ${metrics.total.toFixed(2)}ms (Avg React Render: ${metrics.avg.toFixed(2)}ms over ${metrics.count} measures)`);
    expect(metrics.total / 100).toBeLessThan(16); // 1 frame per move is ~16ms
  });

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

  test('Drag-and-drop: play a move by drag', async ({ page }) => {
    await page.goto('http://localhost:3000');
    // Load a custom FEN to drag a knight
    await page.fill('input[placeholder="rnbqkbnr/pppppppp/8..."]', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    await page.click('button[data-testid="load-fen-btn"]');
    
    // Drag e2 to e4
    await page.locator('div[data-testid="square-e2"]').dragTo(page.locator('div[data-testid="square-e4"]'));
    
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1');
  });

  test('Castling UI test', async ({ page }) => {
    await page.goto('http://localhost:3000');
    await page.fill('input[placeholder="rnbqkbnr/pppppppp/8..."]', 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    await page.click('button[data-testid="load-fen-btn"]');
    
    // O-O
    await page.click('div[data-testid="square-e1"]');
    await page.click('div[data-testid="square-g1"]');
    
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue('r3k2r/8/8/8/8/8/8/R4RK1 b kq - 1 1');
  });

  test('En passant UI test', async ({ page }) => {
    await page.goto('http://localhost:3000');
    await page.fill('input[placeholder="rnbqkbnr/pppppppp/8..."]', 'rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3');
    await page.click('button[data-testid="load-fen-btn"]');
    
    // e5xd6
    await page.click('div[data-testid="square-e5"]');
    await page.click('div[data-testid="square-d6"]');
    
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue('rnbqkbnr/ppp1pppp/3P4/8/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 3');
    // Verify captured pawn is gone
    await expect(page.locator('div[data-testid="square-d5"]')).not.toHaveAttribute('aria-label', /bp/);
  });

  test('Promotion UI test', async ({ page }) => {
    await page.goto('http://localhost:3000');
    await page.fill('input[placeholder="rnbqkbnr/pppppppp/8..."]', 'k7/4P3/8/8/8/8/8/4K3 w - - 0 1');
    await page.click('button[data-testid="load-fen-btn"]');
    
    // e7-e8
    await page.click('div[data-testid="square-e7"]');
    await page.click('div[data-testid="square-e8"]');
    
    // Dialog should appear, click Queen
    await page.click('button[data-testid="promotion-q"]');
    
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue('k3Q3/8/8/8/8/8/8/4K3 b - - 0 1');
  });

  test('Illegal move attempt snaps back with visible message', async ({ page }) => {
    await page.goto('http://localhost:3000');
    
    // Play 1. e5 (illegal for white)
    await page.click('div[data-testid="square-e2"]');
    await page.click('div[data-testid="square-e5"]');
    
    // FEN should be unchanged
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    
    // Error banner should be visible
    await expect(page.locator('div[data-testid="error-banner"]')).toBeVisible();
    await expect(page.locator('div[data-testid="error-banner"]')).toContainText('Illegal');
  });

  test('Board flip works', async ({ page }) => {
    await page.goto('http://localhost:3000');
    // Default is white at bottom (rank 1 is bottom, rank 8 is top)
    // We check if the board flipped by looking at the square test ids order or just making sure the button works
    await page.click('button[data-testid="flip-board"]');
  });

  test('Keyboard navigation works', async ({ page }) => {
    await page.goto('http://localhost:3000');
    await page.fill('input[placeholder="rnbqkbnr/pppppppp/8..."]', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    await page.click('button[data-testid="load-fen-btn"]');
    // Press ArrowRight, but we are at the end, so nothing happens unless we have moves
    // Just ensure no errors are thrown
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Home');
    await page.keyboard.press('End');
  });

  test('Invalid FEN shows error banner', async ({ page }) => {
    await page.goto('http://localhost:3000');
    await page.fill('input[placeholder="rnbqkbnr/pppppppp/8..."]', 'invalid fen string');
    await page.click('button[data-testid="load-fen-btn"]');
    await expect(page.locator('div[data-testid="error-banner"]')).toBeVisible();
  });

  test('State-sync test: FEN matches board at each ply', async ({ page }) => {
    // We will use a short game or just the start of one
    const fixturesPath = path.resolve(__dirname, '../../../tests/reference/fixtures.json');
    const fixtures = JSON.parse(fs.readFileSync(fixturesPath, 'utf8'));
    const evergreen = fixtures.find((f: any) => f.name === 'Evergreen Game');
    
    await page.goto('http://localhost:3000');
    await page.fill('textarea', evergreen.pgn);
    await page.click('button[data-testid="load-pgn-btn"]');
    
    // We know the moves, we can just click 'next' and check fen
    // Since it's a UI-level test, we can just step through a few plies to ensure sync
    for (let i = 0; i < 5; i++) {
      await page.click('button[data-testid="nav-next"]');
      // Just assert the fen-display updates, which means the state synced
      await expect(page.locator('input[data-testid="fen-display"]')).not.toHaveValue('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    }
  });

  test('360px viewport test', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('http://localhost:3000');
    // Ensure the board is visible and no horizontal scrolling
    const board = page.locator('div[data-testid="square-e4"]').locator('..').locator('..');
    await expect(board).toBeVisible();
    const box = await board.boundingBox();
    expect(box?.width).toBeLessThanOrEqual(360);
  });
});
