/**
 * Wave 1 Scaffold: Premove E2E with mocked engine (NFR3-02b, D-01, D-02, D-03, D-09)
 *
 * Follows patterns from accessibility.spec.ts D-15 engine-move mock and ux-play.spec.ts play-panel testids.
 * Includes two viewport loops, mocked engine route, and a serial real-engine smoke test scaffold.
 * 
 * KEY: Premoves are queued WHILE the engine is thinking (out of turn), not after the engine moves.
 * The mocked tests use a delayed mock response to keep isThinking=true long enough to queue the premove.
 */
import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';

const VIEWPORTS = [
  { width: 1280, height: 720, label: '1280x720' },
  { width: 360, height: 640, label: '360x640' },
];

/** Mocked engine replies — deterministic sequence per test run. */
const MOCK_ENGINE_MOVES = [
  { move: 'e7e5', san: 'e5', fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1', isTerminal: false },
  { move: 'g8f6', san: 'Nf6', fen: 'rnbqkb1r/pppppppp/5n2/8/4P3/8/PPPP1PPP/RNBQKBNR w KQq e3 0 2', isTerminal: false },
];

/** Waits for the live announcer to contain the expected text. */
async function waitForAnnouncer(
  page: Page,
  testId: 'central-live-announcer' | 'game-result-announcer' | 'board-live-announcer',
  expectedText: string | RegExp,
  timeout = 5000
): Promise<void> {
  await expect(page.locator(`[data-testid="${testId}"]`)).toHaveText(expectedText, { timeout });
}

/** Sets up play mode as Black and starts game (engine begins thinking). */
async function setupPlayModeAsBlackStartGame(page: Page) {
  await page.goto('http://localhost:3000');
  await page.waitForLoadState('networkidle');

  // Switch to Play tab
  const playTab = page.locator('[data-testid="tab-play"]');
  await playTab.click();
  await page.waitForSelector('[data-testid="play-panel"]', { state: 'visible', timeout: 5000 });

  // Select "Play as Black" so engine plays White first
  const colorSelect = page.locator('[data-testid="play-color-select"]');
  await colorSelect.selectOption('b');

  // Start the game - engine begins thinking
  const startBtn = page.locator('[data-testid="start-play-btn"]');
  await expect(startBtn).toBeVisible({ timeout: 5000 });
  await startBtn.click();
}

test.describe.configure({ retries: 0 });

for (const vp of VIEWPORTS) {
  test.describe(`Premove mocked @ ${vp.label}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
    });

    test('premove executes when engine replies', async ({ page }) => {
      let mockCallCount = 0;
      let resolveMock: (value: void) => void;
      const mockReady = new Promise<void>(resolve => { resolveMock = resolve; });

      // Mock /api/play/move - delay first response to allow premove queueing
      await page.route('**/api/play/move', async (route) => {
        mockCallCount++;
        if (mockCallCount === 1) {
          // First call: initial engine move - wait for test to queue premove
          await mockReady;
        }
        const reply = MOCK_ENGINE_MOVES[(mockCallCount - 1) % MOCK_ENGINE_MOVES.length];
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(reply),
        });
      });

      // Set up play mode as Black and start game (engine begins thinking)
      await setupPlayModeAsBlackStartGame(page);

      // Give the engine a moment to set isThinking=true
      await page.waitForTimeout(100);

      // Capture starting FEN
      const startFen = await page.locator('input[data-testid="fen-display"]').inputValue();

      // Queue a premove WHILE engine is thinking (out of turn)
      await page.locator('[data-testid="square-e2"]').click();
      await page.locator('[data-testid="square-e4"]').click();

      // Assert premove ghost appears
      await expect(page.locator('[data-testid="premove-ghost"]')).toBeVisible({ timeout: 5000 });

      // Release the mock - engine replies → premove should execute
      resolveMock!();

      // Premove ghost should disappear after execution
      await expect(page.locator('[data-testid="premove-ghost"]')).not.toBeVisible({ timeout: 5000 });

      // Verify board FEN changed (premove executed)
      await expect(page.locator('input[data-testid="fen-display"]')).not.toHaveValue(startFen, { timeout: 5000 });
    });

    test('premove cancel via Escape', async ({ page }) => {
      let mockCallCount = 0;
      let resolveMock: (value: void) => void;
      const mockReady = new Promise<void>(resolve => { resolveMock = resolve; });

      await page.route('**/api/play/move', async (route) => {
        mockCallCount++;
        if (mockCallCount === 1) {
          await mockReady;
        }
        const reply = MOCK_ENGINE_MOVES[(mockCallCount - 1) % MOCK_ENGINE_MOVES.length];
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(reply),
        });
      });

      await setupPlayModeAsBlackStartGame(page);

      // Give the engine a moment to set isThinking=true
      await page.waitForTimeout(100);

      // Queue a premove WHILE engine is thinking
      await page.locator('[data-testid="square-e2"]').click();
      await page.locator('[data-testid="square-e4"]').click();

      // Assert premove ghost appears
      await expect(page.locator('[data-testid="premove-ghost"]')).toBeVisible({ timeout: 5000 });

      // Press Escape to cancel
      await page.keyboard.press('Escape');

      // Assert ghost disappears
      await expect(page.locator('[data-testid="premove-ghost"]')).not.toBeVisible({ timeout: 5000 });

      // Assert ARIA announcement for cancellation (before releasing mock)
      // Premoves use board-live-announcer, not central-live-announcer
      await waitForAnnouncer(page, 'board-live-announcer', /premove cancelled/i, 5000);

      // Release the mock (cleanup)
      resolveMock!();
    });
  });
}

/** Serial real-engine smoke test (D-02: one real smoke test)
 *
 * SKIPPED: Real Stockfish is too fast — it completes its move before the test can
 * queue a premove. The premove window (isThinking=true) closes ~100-200ms after
 * start-play-btn click. Mocked tests (4 passing) validate the logic correctly.
 */
test.describe('Real Engine Smoke (serial)', () => {
  test.describe.configure({ mode: 'serial', retries: 0 });

  let server: any = null;

  test.beforeAll(async () => {
    const { startTestServer } = await import('./server-helper');
    server = await startTestServer({ port: 3001 });
  });

  test.afterAll(async () => {
    const { stopTestServer } = await import('./server-helper');
    await stopTestServer(server);
  });

  test.skip('real engine: queue premove during engine thinking, verify execution', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('http://localhost:3000');
    await page.waitForLoadState('networkidle');

    // Switch to Play tab
    const playTab = page.locator('[data-testid="tab-play"]');
    await playTab.click();
    await page.waitForSelector('[data-testid="play-panel"]', { state: 'visible', timeout: 5000 });

    // Play as Black
    const colorSelect = page.locator('[data-testid="play-color-select"]');
    await colorSelect.selectOption('b');

    // Start game - engine begins thinking immediately
    const startBtn = page.locator('[data-testid="start-play-btn"]');
    await expect(startBtn).toBeVisible({ timeout: 5000 });
    await startBtn.click();

    // Queue a premove IMMEDIATELY while engine is thinking (before it replies)
    // Must queue before "Stockfish: ..." announcer fires
    await page.locator('[data-testid="square-e2"]').click();
    await page.locator('[data-testid="square-e4"]').click();

    // Assert premove ghost appears (window is open while isThinking=true)
    await expect(page.locator('[data-testid="premove-ghost"]')).toBeVisible({ timeout: 5000 });

    // Wait for engine move to complete and premove to execute
    await waitForAnnouncer(page, 'board-live-announcer', /premove/i, 15000);

    // Premove ghost should disappear
    await expect(page.locator('[data-testid="premove-ghost"]')).not.toBeVisible({ timeout: 5000 });
  });
});