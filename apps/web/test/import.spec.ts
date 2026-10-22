import { test, expect } from './fixtures';
import http from 'http';
import { buildApp, disposePool } from '../../server/src/app';
import { resetDefaultRegistry } from '../../server/src/importers';
import fixtures from '../../../tests/reference/fixtures.json';

const FAKE_UPSTREAM_PORT = 3099;
const SERVER_PORT = 3001;

interface UpstreamRequest {
  url: string;
  method: string;
  headers: http.IncomingHttpHeaders;
}

let fakeUpstreamServer: http.Server | null = null;
let backendServer: any = null;
const upstreamRequests: UpstreamRequest[] = [];

test.describe('Import Tab & Platform Ingestion E2E', () => {
  test.beforeAll(async () => {
    upstreamRequests.length = 0;

    // 1. Start fake upstream HTTP server
    fakeUpstreamServer = http.createServer((req, res) => {
      upstreamRequests.push({
        url: req.url || '/',
        method: req.method || 'GET',
        headers: req.headers,
      });

      const url = new URL(req.url || '/', `http://127.0.0.1:${FAKE_UPSTREAM_PORT}`);

      if (url.pathname.includes('rate_limited_user')) {
        res.writeHead(429, {
          'Content-Type': 'text/plain',
          'Retry-After': '5',
        });
        res.end('Rate limit exceeded. Please wait.');
        return;
      }

      if (url.pathname.startsWith('/api/games/user/')) {
        // Return 2 games: Game 1 normal, Game 2 Chess960
        const pgnData = `[Event "Live Chess 1"]
[Site "lichess.org"]
[Date "2025.01.01"]
[White "Alice"]
[Black "Bob"]
[Result "1-0"]
[TimeControl "300+0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 1-0

[Event "Chess960 Match"]
[Site "lichess.org"]
[Date "2025.01.02"]
[White "Charlie"]
[Black "Dave"]
[Result "1/2-1/2"]
[Variant "Chess960"]
[TimeControl "180+2"]

1. e4 e5 1/2-1/2
`;
        res.writeHead(200, { 'Content-Type': 'application/x-chess-pgn' });
        res.end(pgnData);
        return;
      }

      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
    });

    await new Promise<void>((resolve, reject) => {
      fakeUpstreamServer?.listen(FAKE_UPSTREAM_PORT, '127.0.0.1', () => resolve());
      fakeUpstreamServer?.on('error', reject);
    });

    // 2. Point server importer config to fake upstream
    process.env.LICHESS_BASE_URL = `http://127.0.0.1:${FAKE_UPSTREAM_PORT}`;
    process.env.CHESSCOM_BASE_URL = `http://127.0.0.1:${FAKE_UPSTREAM_PORT}`;
    process.env.IMPORT_TIMEOUT_MS = '5000';
    resetDefaultRegistry();

    // 3. Start backend Fastify app (fail clearly on EADDRINUSE, do not swallow)
    backendServer = await buildApp();
    try {
      await backendServer.listen({ port: SERVER_PORT, host: '0.0.0.0' });
    } catch (e: any) {
      if (e.code === 'EADDRINUSE') {
        throw new Error(`Port ${SERVER_PORT} is already in use (EADDRINUSE). Ensure no existing server instance is running before launching E2E tests.`, { cause: e });
      }
      throw e;
    }
  });

  test.afterAll(async () => {
    if (backendServer) {
      await backendServer.close();
      await disposePool();
    }
    if (fakeUpstreamServer) {
      await new Promise<void>(resolve => fakeUpstreamServer?.close(() => resolve()));
    }
  });

  test('imports games, verifies FEN on normal game, checks variant badge, triggers rate-limit, and uses fallback upload', async ({ page }) => {
    test.setTimeout(90000);

    await page.goto('/');

    // 1. Open Import tab
    const importTabBtn = page.locator('[data-testid="tab-import"]');
    await expect(importTabBtn).toBeVisible();
    await importTabBtn.click();

    // Verify fallback panel is visible immediately
    await expect(page.locator('[data-testid="import-fallback-panel"]')).toBeVisible();

    // 2. Fetch games for user 'alice'
    await page.fill('[data-testid="import-username-input"]', 'alice');
    await page.click('[data-testid="fetch-games-btn"]');

    // Wait for games table to appear
    await expect(page.getByText('Found 2 games:')).toBeVisible();

    // 3. Verify Chess960 game has unsupported variant badge and no Load button
    await expect(page.locator('[data-testid="badge-unsupported"]')).toBeVisible();
    await expect(page.locator('[data-testid="load-game-lichess-alice-2"]')).not.toBeVisible();

    // 4. Load the normal game and check board FEN through visible fen-display input
    const loadGame1Btn = page.locator('button[data-testid^="load-game-"]').first();
    await expect(loadGame1Btn).toBeVisible();
    await loadGame1Btn.click();

    // Navigate to the end of the game
    await page.keyboard.press('End');

    // Verify board FEN through the visible [data-testid="fen-display"] input (not through the store)
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(
      'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4'
    );

    // 5. Analyze it and see evals arrive from real Stockfish
    await importTabBtn.click();
    const analyzeGame1Btn = page.locator('button[data-testid^="analyze-game-"]').first();
    await expect(analyzeGame1Btn).toBeVisible();

    // Click Analyze
    await analyzeGame1Btn.click();

    // Switch to Engine tab to observe live server evaluation
    const engineTabBtn = page.locator('[data-testid="tab-engine"]');
    if (await engineTabBtn.isVisible()) {
      await engineTabBtn.click();
    } else {
      await page.locator('[data-testid="tab-more-btn"], [aria-haspopup="menu"]').click();
      await page.click('[data-testid="tab-engine"]');
    }

    // Expect status line to show analysis running or done
    await expect(page.locator('[data-testid="engine-status-line"]')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('[data-testid="engine-status-line"]')).toHaveText(
      /(quick pass|deep pass|done)/,
      { timeout: 30000 }
    );

    // Assert evals arrived via UI elements (the eval bar label and at least one analysis row), not evaluationsByFen
    await expect(page.locator('[data-testid="eval-bar-label"]')).not.toHaveText('0.0', { timeout: 30000 });
    await expect(page.locator('[data-testid="eval-bar-label"]')).toHaveText(/^[+-]?[0-9]/, { timeout: 30000 });

    const analysisTabBtn = page.locator('[data-testid="tab-analysis"]');
    if (await analysisTabBtn.isVisible()) {
      await analysisTabBtn.click();
    } else {
      await page.locator('[data-testid="tab-more-btn"], [aria-haspopup="menu"]').click();
      await page.click('[data-testid="tab-analysis"]');
    }
    await expect(page.locator('[data-testid="analysis-row-1"]')).toBeVisible({ timeout: 15000 });

    // 6. Trigger rate-limit state and see the countdown
    await importTabBtn.click();
    await page.fill('[data-testid="import-username-input"]', 'rate_limited_user');
    await page.click('[data-testid="fetch-games-btn"]');

    // Expect rate-limit alert and countdown
    await expect(page.locator('[data-testid="rate-limit-banner"]')).toBeVisible();
    await expect(page.locator('[data-testid="rate-limit-countdown"]')).toBeVisible();
    const countdownText = await page.locator('[data-testid="rate-limit-countdown"]').innerText();
    expect(countdownText).toMatch(/^[1-5]s$/);

    // 7. Use the fallback upload with fixture PGN (assert Opera fixture exists, no || fixtures[0] fallback)
    const operaFixture = (fixtures as any[]).find((f: any) => f.name && f.name.includes('Opera'));
    expect(operaFixture).toBeDefined();
    expect(operaFixture?.pgn).toBeDefined();
    const pgnContent = operaFixture!.pgn;

    await page.setInputFiles('[data-testid="fallback-file-input"]', {
      name: 'opera.pgn',
      mimeType: 'text/plain',
      buffer: Buffer.from(pgnContent),
    });

    // Wait for table to update with uploaded game
    await expect(page.getByText('Found 1 game:')).toBeVisible();
    await expect(page.locator('[data-testid="badge-valid"]')).toBeVisible();

    // 8. Assert fake upstream received expected requests (count > 0, expected path, User-Agent set)
    expect(upstreamRequests.length).toBeGreaterThan(0);
    const userGamesReq = upstreamRequests.find(r => r.url.includes('/api/games/user/alice'));
    expect(userGamesReq).toBeDefined();
    expect(userGamesReq?.headers['user-agent']).toBeDefined();
    expect(userGamesReq?.headers['user-agent']).toContain('ChessAnalysisApp');
  });
});
