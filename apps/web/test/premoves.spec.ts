/**
 * Wave 2 Task 2 (11-02): Premove E2E — full happy-path coverage (NFR3-02b,
 * D-01, D-02, D-03, D-09, D-11): executes, Escape-cancel, right-click-cancel,
 * illegal-discard, in-check gate (two-viewport mocked loop) + one real-engine
 * smoke test (serial, no mocks).
 *
 * Follows patterns from accessibility.spec.ts D-15 engine-move mock and
 * ux-play.spec.ts play-panel testids.
 *
 * KEY: Premoves are queued WHILE the engine is thinking (out of turn), not
 * after the engine moves. The mocked tests use a delayed mock response to keep
 * isThinking=true long enough to queue the premove.
 * D-05: only the user's OWN pieces select during the premove window, so every
 * queued premove moves a piece of playMode.userColor (Black in the Black-user
 * tests, White in the White-user tests).
 */
import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';
import { startTestServer, stopTestServer } from './server-helper';

const VIEWPORTS = [
  { width: 1280, height: 720, label: '1280x720' },
  { width: 360, height: 640, label: '360x640' },
];

/**
 * Mocked engine replies for the Black-user tests (engine plays White).
 * Every entry is a legal WHITE move — the mock stands in for the engine, and
 * the store applies the SAN to the live tree, so a non-engine-side move would
 * desync the position.
 */
const MOCK_ENGINE_MOVES = [
  { move: 'e2e4', san: 'e4', fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1', isTerminal: false },
  { move: 'f1c4', san: 'Bc4', fen: 'rnbqkbnr/pppp1ppp/8/2B1P3/8/8/PPPP1PPP/RNBQKB1R b KQkq e3 1 1', isTerminal: false },
];

/** Mocked engine replies for the White-user check-gate test (engine plays Black). */
const CHECK_GATE_ENGINE_MOVES = [
  { move: 'f7f6', san: 'f6', fen: 'rnbqkbnr/ppppp1pp/8/5p2/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', isTerminal: false },
  { move: 'g8f6', san: 'Nf6', fen: 'rnbqkb1r/ppppp2p/5n2/8/4P3/7Q/PPPP1PPP/RNB1KBNR w KQkq - 1 2', isTerminal: false },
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

/** Sets up play mode as Black and starts the game (engine begins thinking). */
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

/** Sets up play mode as White and starts the game (user moves first). */
async function setupPlayModeAsWhiteStartGame(page: Page) {
  await page.goto('http://localhost:3000');
  await page.waitForLoadState('networkidle');

  // Switch to Play tab
  const playTab = page.locator('[data-testid="tab-play"]');
  await playTab.click();
  await page.waitForSelector('[data-testid="play-panel"]', { state: 'visible', timeout: 5000 });

  // Select "Play as White" so the user moves first
  const colorSelect = page.locator('[data-testid="play-color-select"]');
  await colorSelect.selectOption('w');

  // Start the game - user moves first (no engine first-move request)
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
      let resolveGate1: (value: void) => void;
      let resolveGate2: (value: void) => void;
      const gate1 = new Promise<void>(resolve => { resolveGate1 = resolve; });
      const gate2 = new Promise<void>(resolve => { resolveGate2 = resolve; });

      // Mock /api/play/move. Gate1 holds the engine's move-1 request so the
      // premove can be queued while isThinking=true; gate2 holds the chained
      // move-2 request so the FEN stays stable (e4+e5, no Bc4) while we assert.
      await page.route('**/api/play/move', async (route) => {
        mockCallCount++;
        if (mockCallCount === 1) await gate1;
        else await gate2;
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

      // Queue the user's OWN premove WHILE engine is thinking (out of turn,
      // D-05): user is Black, so a Black piece — e7 pawn -> e5.
      await page.locator('[data-testid="square-e7"]').click();
      await page.locator('[data-testid="square-e5"]').click();

      // Assert premove ghost appears on the target square
      await expect(page.locator('[data-testid="premove-ghost"]')).toBeVisible({ timeout: 5000 });

      // Release gate1 — engine replies e4; the queued e7e5 premove is legal
      // and executes automatically.
      resolveGate1!();

      // 'Premove executed' is a TRANSIENT ARIA announcement: makeMove's 30ms
      // tick chains the next engine request, and that request's start clears
      // premoveNotice (chessStore.requestEnginePlayMove). Start the ARIA
      // poller BEFORE the ~30ms window opens; the FEN check below is the
      // deterministic proof of execution.
      const announcerPromise = expect(
        page.locator('[data-testid="board-live-announcer"]'),
      ).toHaveText(/premove executed/i, { timeout: 10000 });

      // Premove ghost should disappear after execution
      await expect(page.locator('[data-testid="premove-ghost"]')).not.toBeVisible({ timeout: 5000 });

      // FEN reflects BOTH the engine reply (e4, White pawn on rank 4) and the
      // executed premove (e5, Black pawn on rank 5) — stable because the
      // chained move-2 request (Bc4) is still held on gate2.
      const fenAfter = await page.locator('input[data-testid="fen-display"]').inputValue();
      expect(fenAfter).not.toBe(startFen);
      expect(fenAfter).toContain('4P3'); // White pawn on e4
      expect(fenAfter).toContain('4p3'); // Black pawn on e5

      await announcerPromise;

      // Release gate2 — an executed premove chains the next engine turn
      // (D-08): the move-2 request fired and is now fulfilled.
      resolveGate2!();
      await page.waitForTimeout(300);
      expect(mockCallCount).toBe(2);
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

      // Queue the user's OWN premove (Black e7 pawn -> e5) WHILE engine is
      // thinking (out of turn, D-05)
      await page.locator('[data-testid="square-e7"]').click();
      await page.locator('[data-testid="square-e5"]').click();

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

    test('premove cancel via right-click on board', async ({ page }) => {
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

      // Queue the user's OWN premove (Black e7 pawn -> e5) WHILE engine is
      // thinking (out of turn, D-05)
      await page.locator('[data-testid="square-e7"]').click();
      await page.locator('[data-testid="square-e5"]').click();

      // Assert premove ghost appears on the target square
      await expect(page.locator('[data-testid="premove-ghost"]')).toBeVisible({ timeout: 5000 });

      // The persistent "queued" banner shows while the premove is pending
      // (executed/cancelled are ARIA-only and never render a banner)
      const queuedBanner = page.locator('[data-testid="play-premove-notice"][data-notice-kind="queued"]');
      await expect(queuedBanner).toBeVisible({ timeout: 5000 });
      await expect(queuedBanner).toContainText(/Premove queued/i);

      // Right-click a PLAIN square to cancel (D-06). The premove target square
      // carries a dot/ghost overlay that swallows pointerdown via
      // stopPropagation, so use a neutral empty square (a6).
      await page.locator('[data-testid="square-a6"]').click({ button: 'right' });

      // Assert ghost disappears
      await expect(page.locator('[data-testid="premove-ghost"]')).not.toBeVisible({ timeout: 5000 });

      // Assert ARIA announcement for cancellation (premove status lives in
      // board-live-announcer; 'cancelled' is ARIA-only and never auto-dismisses)
      await waitForAnnouncer(page, 'board-live-announcer', /premove cancelled/i, 5000);

      // Release the mock (cleanup)
      resolveMock!();
    });

    test('illegal premove discarded with notice', async ({ page }) => {
      let mockCallCount = 0;
      let resolveMock: (value: void) => void;
      const mockReady = new Promise<void>(resolve => { resolveMock = resolve; });

      // Mocked engine replies are LEGAL WHITE moves (engine plays White,
      // user is Black): the store applies the SAN to the live tree, so a
      // non-engine-side move would desync the position.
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

      // Capture the starting FEN
      const startFen = await page.locator('input[data-testid="fen-display"]').inputValue();

      // Queue a pawn CAPTURE premove onto an EMPTY square (e7xd6): D-10
      // pseudo-legal premove geometry treats the diagonal as an "anticipated
      // capture" (premoveTargets allows empty-or-enemy diagonals), so it
      // queues — but real legality is re-checked after the engine reply
      // (D-08 step 3).
      await page.locator('[data-testid="square-e7"]').click();
      await page.locator('[data-testid="square-d6"]').click();

      // Assert premove ghost appears
      await expect(page.locator('[data-testid="premove-ghost"]')).toBeVisible({ timeout: 5000 });

      // Release the mock — the engine replies with a LEGAL White move (e4).
      // The queued e7xd6 capture is now real-illegal: d6 holds no piece, so
      // the only legal e7 targets are the pushes e6/e5. The premove is
      // discarded, NOT executed: notice 'illegal', user's turn restored,
      // no engine chain.
      resolveMock!();

      // Premove ghost should disappear (discarded)
      await expect(page.locator('[data-testid="premove-ghost"]')).not.toBeVisible({ timeout: 5000 });

      // Transient 'illegal' banner (auto-dismisses after 3s — assert quickly)
      const notice = page.locator('[data-testid="play-premove-notice"][data-notice-kind="illegal"]');
      await expect(notice).toBeVisible({ timeout: 5000 });
      await expect(notice).toContainText(/illegal/i);

      // ARIA announcement: 'Queued premove was illegal and cancelled'
      await waitForAnnouncer(page, 'board-live-announcer', /illegal/i, 5000);

      // Game continues from a consistent state: FEN advanced only by the
      // engine reply (White pawn on e4) and the user's (Black's) turn is
      // restored — the premove was NOT played, so no Black piece has moved.
      const fenAfter = await page.locator('input[data-testid="fen-display"]').inputValue();
      expect(fenAfter).not.toBe(startFen);
      expect(fenAfter).toContain('4P3'); // White pawn on e4 (engine reply)
      expect(fenAfter).not.toContain('4p3'); // no Black pawn on e5 (discarded)
      expect(fenAfter).toContain(' b '); // side to move = user

      // No engine chain after an illegal discard: exactly one request fired
      // (the user's turn is restored, so requestEnginePlayMove early-returns).
      await page.waitForTimeout(500);
      expect(mockCallCount).toBe(1);
    });

    test('premove blocked while in check (D-11 gate)', async ({ page }) => {
      // D-11: queueing a premove is disabled while the side to move is in
      // check (premoveGated = premoveBase && !position.isCheck()).
      //
      // Flow (user is WHITE, engine is Black): 1. e4 (user, real), engine
      // reply f6 (held in mock), then the queued premove Qh5+ executes
      // automatically — it is legal BECAUSE f6 freed f7. The engine now
      // thinks its reply to Qh5+ (request 2 held): isThinking=true and the
      // Black king is in check, so premoveGated=false and any left-click is
      // rejected with a check-blocked notice.
      let mockCallCount = 0;
      let resolveReply1: (value: void) => void;
      let resolveReply2: (value: void) => void;
      const ready1 = new Promise<void>(resolve => { resolveReply1 = resolve; });
      const ready2 = new Promise<void>(resolve => { resolveReply2 = resolve; });

      await page.route('**/api/play/move', async (route) => {
        mockCallCount++;
        if (mockCallCount === 1) await ready1;
        if (mockCallCount === 2) await ready2;
        const reply = CHECK_GATE_ENGINE_MOVES[mockCallCount - 1] ?? CHECK_GATE_ENGINE_MOVES[1];
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(reply),
        });
      });

      await setupPlayModeAsWhiteStartGame(page);

      // Let the panel settle after start
      await page.waitForTimeout(100);

      // User's move 1: e2-e4 (White's OWN pawn — user's turn, normal move)
      await page.locator('[data-testid="square-e2"]').click();
      await page.locator('[data-testid="square-e4"]').click();

      // Engine begins thinking its reply (mock request 1 held)
      await expect(page.locator('[data-testid="engine-thinking"]')).toBeVisible({ timeout: 5000 });

      // Queue the premove Qh5 (d1 -> h5) while the engine thinks
      await page.locator('[data-testid="square-d1"]').click();
      await page.locator('[data-testid="square-h5"]').click();
      await expect(page.locator('[data-testid="premove-ghost"]')).toBeVisible({ timeout: 5000 });

      // Release the engine reply (f6): Qh5 is now legal (f7 freed) and
      // executes automatically -> 2. Qh5+ (real check, Black must respond)
      resolveReply1!();
      await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(/7Q/, { timeout: 5000 });

      // The 30ms makeMove tick then starts engine request 2 (held). Give the
      // isThinking window a moment to establish before the gate click.
      await page.waitForTimeout(300);

      // Left-click a White piece (g1) during the check window: the D-11 gate
      // rejects the queue attempt — NO premove-ghost may appear.
      await page.locator('[data-testid="square-g1"]').click();

      await expect(page.locator('[data-testid="premove-ghost"]')).not.toBeVisible({ timeout: 2000 });

      // Transient 'check-blocked' banner (auto-dismisses after 3s — assert fast)
      const notice = page.locator('[data-testid="play-premove-notice"][data-notice-kind="check-blocked"]');
      await expect(notice).toBeVisible({ timeout: 5000 });
      await expect(notice).toContainText(/in check/i);

      // ARIA: 'Premove unavailable — you are in check'
      await waitForAnnouncer(page, 'board-live-announcer', /unavailable/i, 5000);

      // Release the engine reply (cleanup: Nf6 resolves the check; no premove
      // was queued, so nothing chains)
      resolveReply2!();
    });
  });
}

/**
 * Serial real-engine smoke test (D-02: one real smoke test, no mocks).
 *
 * Plays as White (user moves first, no engine first-move race) with a 2s
 * movetime so the premove window is wide enough to click into — the default
 * 0.5s was too fast to catch, which is why this test was originally
 * test.skip-ed. The real Stockfish reply executes the queued Nf3 premove.
 * The backend Fastify server (started in-process) provides /api/play/move
 * on port 3001.
 */
test.describe('Real Engine Smoke (serial)', () => {
  // T-11-05 justification: the native Stockfish process intermittently hangs on
  // its FIRST `go` after spawn (Windows process-init issue; pool.init() spawns
  // but does not warm up the engine). This is an engine-platform failure, not a
  // test-logic failure. retries: 1 lets the retry use the pool's second engine,
  // which is fresh and not affected by the first engine's stuck process. All
  // mocked premove tests above run with retries: 0.
  test.describe.configure({ mode: 'serial', retries: 1 });

  let backendServer: Awaited<ReturnType<typeof startTestServer>> | null = null;

  test.beforeAll(async () => {
    backendServer = await startTestServer({ port: 3001 });
  });

  test.afterAll(async () => {
    await stopTestServer(backendServer);
    backendServer = null;
  });

  test('real engine: queue premove during engine thinking, verify execution', async ({ page }) => {
    // Real Stockfish WASM first-load can exceed 30s under full-suite load
    // (plan Part E: "increase timeout if needed (10s for first load)").
    test.setTimeout(90000);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('http://localhost:3000');
    await page.waitForLoadState('networkidle');

    // Switch to Play tab
    const playTab = page.locator('[data-testid="tab-play"]');
    await playTab.click();
    await page.waitForSelector('[data-testid="play-panel"]', { state: 'visible', timeout: 5000 });

    // Play as White so the user moves first (no engine first-move race)
    const colorSelect = page.locator('[data-testid="play-color-select"]');
    await colorSelect.selectOption('w');

    // 0.5s thinking time (default): faster engine reply reduces hang probability.
    // Polling approach doesn't need a wide window — it catches the thinking window
    // regardless of movetime.
    const movetimeInput = page.locator('[data-testid="play-movetime-input"]');
    await movetimeInput.fill('0.5');

    // Start the game
    const startBtn = page.locator('[data-testid="start-play-btn"]');
    await expect(startBtn).toBeVisible({ timeout: 5000 });
    await startBtn.click();
    await expect(page.locator('[data-testid="square-e2"] [data-testid="piece-wp"]')).toBeVisible({ timeout: 5000 });

    // Install a MutationObserver before moving so transient 'Premove executed'
    // announcements (~30ms window before the next engine request clears it)
    // can never be missed between Playwright poll frames.
    await page.evaluate(() => {
      const w = window as unknown as { __premoveAnnouncements: string[] };
      w.__premoveAnnouncements = [];
      const el = document.querySelector('[data-testid="board-live-announcer"]');
      if (!el) return;
      const record = () => {
        const text = (el.textContent || '').trim();
        if (text) w.__premoveAnnouncements.push(text);
      };
      record();
      const observer = new MutationObserver(record);
      observer.observe(el, { childList: true, characterData: true, subtree: true });
    });

    // User's move 1: e2-e4
    await page.locator('[data-testid="square-e2"]').click();
    await page.locator('[data-testid="square-e4"]').click();

    // Poll for the premove window: immediately after e4, repeatedly try to queue
    // the premove (two clicks g1->f3 with noWaitAfter) until the ghost appears.
    // The window only opens when isThinking=true (engine's turn). This catches
    // the window before the engine replies, unlike waiting for engine-thinking
    // then acting (gap race). Use noWaitAfter on first click to minimize gap.
    let ghostVisible = false;
    for (let attempt = 0; attempt < 30; attempt++) {
      await page.locator('[data-testid="square-g1"]').click({ noWaitAfter: true });
      await page.locator('[data-testid="square-f3"]').click();
      ghostVisible = await page.locator('[data-testid="premove-ghost"]').isVisible().catch(() => false);
      if (ghostVisible) break;
      await page.waitForTimeout(100);
    }
    expect(ghostVisible).toBe(true);

    // Wait for the premoved knight to arrive on f3 (rank 3: '5N2').
    await expect(
      page.locator('input[data-testid="fen-display"]'),
    ).toHaveValue(/5N2/, { timeout: 60000 });

    // Confirm the transient 'Premove executed' announcement was emitted
    // (either already recorded by the observer or arriving shortly after).
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const w = window as unknown as { __premoveAnnouncements?: string[] };
            return (w.__premoveAnnouncements || []).some((t) => /premove executed/i.test(t));
          }),
        { timeout: 10000 },
      )
      .toBe(true);

    // Premove executed: ghost gone and knight remains on f3.
    // (Do NOT assert '4P3' — Stockfish may legally capture on e4 with ...dxe4.)
    await expect(page.locator('[data-testid="premove-ghost"]')).not.toBeVisible({ timeout: 5000 });
    const fenAfter = await page.locator('input[data-testid="fen-display"]').inputValue();
    expect(fenAfter).toContain('5N2'); // White knight on f3 (premoved)
  });
});
