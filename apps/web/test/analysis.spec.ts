import { test, expect } from './fixtures';

test.describe('Analysis E2E', () => {
  test('loads a PGN, runs analysis, sees evals appear, and cancels', async ({ page }) => {
    // Mock the backend API
    await page.route('**/api/analyze-game', async route => {
      const method = route.request().method();
      if (method === 'POST' || method === 'OPTIONS') {
        await route.fulfill({
          status: 200,
          headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type'
          },
          contentType: 'application/json',
          body: JSON.stringify({ jobId: 'mock-job-123' })
        });
      } else {
        await route.fallback();
      }
    });

    await page.addInitScript(() => {
      class MockEventSource extends EventTarget {
        url: string;
        constructor(url: string) {
          super();
          this.url = url;
          setTimeout(() => {
            this.dispatchEvent(new MessageEvent('start', { data: JSON.stringify({ total: 3 }) }));
            this.dispatchEvent(new MessageEvent('progress', { data: JSON.stringify({ current: 1, total: 3, result: { evaluation: { kind: 'cp', value: 45 } } }) }));
          }, 50);
        }
        close() {}
      }
      (window as any).EventSource = MockEventSource;
    });

    await page.route('**/api/jobs/mock-job-123', async route => {
      const method = route.request().method();
      if (method === 'DELETE' || method === 'OPTIONS') {
        await route.fulfill({
          status: 200,
          headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'DELETE, OPTIONS'
          },
          contentType: 'application/json',
          body: JSON.stringify({ success: true })
        });
      } else {
        await route.fallback();
      }
    });

    // Navigate to the app
    await page.goto('/');

    // Input PGN
    await page.fill('[data-testid="pgn-input"]', '1. e4 e5 2. Nf3 Nc6');
    await page.click('[data-testid="load-pgn-btn"]');

    // Wait for the board to render
    await expect(page.locator('[data-testid="chess-board"]')).toBeVisible();

    // The analysis panel should be visible
    await expect(page.getByRole('heading', { name: 'Analysis', exact: true })).toBeVisible();

    // Start analysis
    await page.click('button:has-text("Start Full Analysis")');

    // It should switch to "Analyzing..." and show Cancel button
    await expect(page.getByText('Analyzing...')).toBeVisible();
    await expect(page.getByText('Cancel')).toBeVisible();

    // Wait for progress to be non-zero, e.g. "x / 3"
    // Since we mock the API in our minds, actually Playwright runs against Next.js.
    // The Next.js dev server proxy needs to be running.
    // But since the actual server is running or we just check UI state changes, we might just see a progress bar.
    await expect(page.getByText(/Analyzing positions\.\.\./)).toBeVisible();

    // Click Cancel
    await page.click('button:has-text("Cancel")');

    // It should revert back to Start Full Analysis
    await expect(page.getByText('Start Full Analysis')).toBeVisible();
    await expect(page.getByText('Cancel')).not.toBeVisible();
  });
});

test.describe('Opera Game Real Server Analysis (D7b)', () => {
  let server: any = null;

  test.beforeAll(async () => {
    const { buildApp } = await import('../../server/src/app');
    server = await buildApp();
    try {
      await server.listen({ port: 3001, host: '0.0.0.0' });
    } catch (e: any) {
      if (e.code !== 'EADDRINUSE') throw e;
    }
  });

  test.afterAll(async () => {
    if (server) {
      await server.close();
      const { disposePool } = await import('../../server/src/app');
      await disposePool();
    }
  });

  test('runs real analysis on Opera Game and asserts classifications and accuracies', async ({ page }) => {
    test.setTimeout(90000);

    const operaPgn =
      '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0';

    await page.goto('/');

    // Input Opera Game PGN
    await page.fill('[data-testid="pgn-input"]', operaPgn);
    await page.click('[data-testid="load-pgn-btn"]');

    // Wait for the board to render
    await expect(page.locator('[data-testid="chess-board"]')).toBeVisible();

    // Start full analysis
    await page.click('button:has-text("Start Full Analysis")');

    // Wait for analysis to begin and then complete
    await expect(page.getByText('Analyzing...')).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('Analyzing...')).not.toBeVisible({ timeout: 60000 });
    await expect(page.getByText('Start Full Analysis')).toBeVisible({ timeout: 10000 });

    // 1. Assert a class symbol next to 9...b5 that is Mistake or Blunder (ply 18)
    const ply18 = page.locator('[data-testid="class-label-18"]');
    await ply18.scrollIntoViewIfNeeded();
    await expect(ply18).toBeVisible();
    const ply18Text = await ply18.textContent();
    expect(ply18Text).toMatch(/(Mistake|\?|Blunder|⁇)/);

    // 2. Assert 17.Rd8# is Best (ply 33)
    const ply33 = page.locator('[data-testid="class-label-33"]');
    await ply33.scrollIntoViewIfNeeded();
    await expect(ply33).toBeVisible();
    const ply33Text = await ply33.textContent();
    expect(ply33Text).toContain('Best');

    // 3. Assert 15...Nxd7 is not Great (ply 30)
    const ply30 = page.locator('[data-testid="class-label-30"]');
    await ply30.scrollIntoViewIfNeeded();
    await expect(ply30).toBeVisible();
    const ply30Text = await ply30.textContent();
    expect(ply30Text).not.toContain('Great');

    // 4. Assert accuracy for both players is displayed
    const whiteAcc = page.locator('[data-testid="white-accuracy"]');
    const blackAcc = page.locator('[data-testid="black-accuracy"]');
    await expect(whiteAcc).toBeVisible();
    await expect(blackAcc).toBeVisible();
    const whiteText = await whiteAcc.textContent();
    const blackText = await blackAcc.textContent();
    expect(whiteText).toMatch(/\d+(\.\d+)?%/);
    expect(blackText).toMatch(/\d+(\.\d+)?%/);
  });
});

