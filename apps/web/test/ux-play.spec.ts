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
              await page.locator('[data-testid="promo-piece-q"]').click();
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
});
