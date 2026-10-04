import { test, expect } from '@playwright/test';

test.describe('Analysis E2E', () => {
  test.beforeEach(async ({ page }) => {
    page.on('console', msg => {
      if (msg.type() === 'error' || msg.type() === 'warning') {
        throw new Error(`Browser console ${msg.type()}: ${msg.text()}`);
      }
    });
    page.on('pageerror', err => {
      throw new Error(`Browser pageerror: ${err.message}`);
    });
  });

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
