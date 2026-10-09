import { test, expect } from './fixtures';
import http from 'http';
import { buildApp, disposePool } from '../../server/src/app';
import { resetDefaultRegistry } from '../../server/src/importers';
import fixtures from '../../../tests/reference/fixtures.json';

const FAKE_UPSTREAM_PORT = 3099;
const SERVER_PORT = 3001;

let fakeUpstreamServer: http.Server | null = null;
let backendServer: any = null;

test.describe('Import Tab & Platform Ingestion E2E', () => {
  test.beforeAll(async () => {
    // 1. Start fake upstream HTTP server
    fakeUpstreamServer = http.createServer((req, res) => {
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

    // 3. Start backend Fastify app
    backendServer = await buildApp();
    try {
      await backendServer.listen({ port: SERVER_PORT, host: '0.0.0.0' });
    } catch (e: any) {
      if (e.code !== 'EADDRINUSE') throw e;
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

    // 4. Load the normal game and check board FEN after the last move
    const loadGame1Btn = page.locator('button[data-testid^="load-game-"]').first();
    await expect(loadGame1Btn).toBeVisible();
    await loadGame1Btn.click();

    // Navigate to the end of the game
    await page.keyboard.press('End');

    // Verify FEN on the board
    const fen = await page.evaluate(() => {
      const store = (window as any).useChessStore?.getState();
      if (!store || !store.tree) return null;
      let cur = store.tree.root;
      for (const idx of store.currentPath || []) {
        if (cur.children && cur.children[idx]) {
          cur = cur.children[idx];
        }
      }
      return cur.fenAfter || cur.fenBefore;
    });
    // Expected position after 1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5:
    // r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4
    expect(fen).toBe('r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4');

    // 5. Analyze it and see evals arrive from real Stockfish
    await importTabBtn.click();
    const analyzeGame1Btn = page.locator('button[data-testid^="analyze-game-"]').first();
    await expect(analyzeGame1Btn).toBeVisible();

    // Click Analyze
    await analyzeGame1Btn.click();

    // Switch to Engine tab to observe live server evaluation
    await page.click('[data-testid="tab-engine"]');

    // Expect status line to show analysis running or done
    await expect(page.locator('[data-testid="engine-status-line"]')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('[data-testid="engine-status-line"]')).toHaveText(
      /(quick pass|deep pass|done)/,
      { timeout: 30000 }
    );

    // Wait for evaluations to arrive in store
    await expect
      .poll(
        async () => {
          return await page.evaluate(() => {
            const evals = (window as any).useChessStore?.getState().evaluationsByFen;
            return evals && Object.keys(evals).length > 0;
          });
        },
        { timeout: 30000 }
      )
      .toBe(true);

    // 6. Trigger rate-limit state and see the countdown
    await importTabBtn.click();
    await page.fill('[data-testid="import-username-input"]', 'rate_limited_user');
    await page.click('[data-testid="fetch-games-btn"]');

    // Expect rate-limit alert and countdown
    await expect(page.locator('[data-testid="rate-limit-banner"]')).toBeVisible();
    await expect(page.locator('[data-testid="rate-limit-countdown"]')).toBeVisible();
    const countdownText = await page.locator('[data-testid="rate-limit-countdown"]').innerText();
    expect(countdownText).toMatch(/^[1-5]s$/);

    // 7. Use the fallback upload with fixture PGN
    const operaFixture = fixtures.find((f: any) => f.name.includes('Opera')) || fixtures[0];
    const pgnContent = (operaFixture as any).pgn || '1. e4 e5 2. Nf3 Nc6 1-0';

    await page.setInputFiles('[data-testid="fallback-file-input"]', {
      name: 'opera.pgn',
      mimeType: 'text/plain',
      buffer: Buffer.from(pgnContent),
    });

    // Wait for table to update with uploaded game
    await expect(page.getByText('Found 1 game:')).toBeVisible();
    await expect(page.locator('[data-testid="badge-valid"]')).toBeVisible();
  });
});
