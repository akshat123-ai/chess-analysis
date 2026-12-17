/**
 * Wave 1 Scaffold: Opening Explorer E2E with mocked Lichess proxy (NFR3-02c, D-01, D-02, D-03, D-09)
 *
 * Follows exact patterns from apps/web/test/e2e/explorer.spec.ts (Phase 7).
 * Root-level spec uses ./fixtures import (not ../fixtures like e2e/).
 */
import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';

const VIEWPORTS = [
  { width: 1280, height: 720, label: '1280x720' },
  { width: 360, height: 640, label: '360x640' },
];

// Canned explorer responses (copied from explorer.spec.ts)
const EXPLORER_RESPONSE_MASTERS = {
  white: 50,
  draws: 10,
  black: 40,
  moves: [
    { uci: 'd2d4', san: 'd4', white: 20, draws: 10, black: 30, averageRating: 2100, opening: { eco: 'D00', name: "Queen's Pawn" } },
    { uci: 'e2e4', san: 'e4', white: 40, draws: 15, black: 45, averageRating: 2200, opening: { eco: 'C00', name: 'French Defense' } },
  ],
};

const EXPLORER_RESPONSE_LICHESS = {
  white: 55,
  draws: 8,
  black: 37,
  moves: [
    { uci: 'e2e4', san: 'e4', white: 42, draws: 10, black: 48, averageRating: 2250, opening: { eco: 'C00', name: 'French Defense' } },
    { uci: 'g1f3', san: 'Nf3', white: 35, draws: 12, black: 53, averageRating: 2180, opening: { eco: 'A00', name: "Zukertort Opening" } },
  ],
};

const EXPLORER_EMPTY = {
  white: 0,
  draws: 0,
  black: 0,
  moves: [],
};

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

interface StoreLike {
  getState: () => Record<string, unknown> & {
    tree: { root: { children: Array<{ uci: string; san: string }> } };
    currentPath: number[];
    setReviewMode: (patch: object) => void;
    goToPath: (path: number[]) => void;
    exitDrill: () => void;
    makeMove: (sanOrUci: string) => void;
    playMode: { active: boolean; userColor: 'w' | 'b' };
  };
  setState: (patch: object) => void;
}

async function gotoApp(page: Page) {
  await page.goto('/');
  await page.waitForSelector('[data-testid="chessboard"]', { state: 'visible' });
  // Wait for the E2E store hook to be attached (NEXT_PUBLIC_E2E=1)
  await page.waitForFunction(
    () => Boolean((window as unknown as { useChessStore?: unknown }).useChessStore),
    null,
    { timeout: 15000 }
  );
}

async function openExplorerPanel(page: Page) {
  // Click More button
  await page.locator('[data-testid="tab-more-btn"]').click();
  // Wait for menu and click Explorer
  await page.locator('[data-testid="tab-more-menu"]').waitFor({ state: 'visible' });
  await page.locator('[data-testid="tab-explorer"]').click();
  // Wait for panel to mount — detect via the database radiogroup
  await page.locator('[role="radiogroup"][aria-label="Database"]').waitFor({ state: 'visible', timeout: 10000 });
}

async function routeExplorer(page: Page, response: unknown) {
  await page.route('**/api/explorer**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(response) });
  });
}

async function setStoreState(page: Page, patch: object) {
  await page.evaluate((p) => {
    (window as unknown as { useChessStore: StoreLike }).useChessStore.setState(p);
  }, patch);
}

/** Waits for the live announcer to contain the expected text. */
async function waitForAnnouncer(
  page: Page,
  testId: 'central-live-announcer' | 'game-result-announcer',
  expectedText: string | RegExp,
  timeout = 5000
): Promise<void> {
  await expect(page.locator(`[data-testid="${testId}"]`)).toHaveText(expectedText, { timeout });
}

test.describe.configure({ retries: 0 });

for (const vp of VIEWPORTS) {
  test.describe(`Opening Explorer @ ${vp.label}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      // Default route mock
      await routeExplorer(page, EXPLORER_RESPONSE_MASTERS);
    });

    test('explorer panel opens and shows Masters data', async ({ page }) => {
      await gotoApp(page);
      await openExplorerPanel(page);

      // Panel is mounted (detected via radiogroup)
      await expect(page.locator('[role="radiogroup"][aria-label="Database"]')).toBeVisible();

      // Moves table renders with masters data
      await expect(page.getByRole('list', { name: 'Opening moves' })).toBeVisible();
      await expect(page.getByText('d4')).toBeVisible();
      await expect(page.getByText('e4')).toBeVisible();
      // Win% bar distribution
      await expect(page.getByRole('img', { name: 'White 20, Draw 10, Black 30' })).toBeVisible();
      // ECO badge
      await expect(page.getByText('D00')).toBeVisible();
    });

    test('switch to Lichess Online database', async ({ page }) => {
      await gotoApp(page);
      await openExplorerPanel(page);

      // Default is Masters (localStorage cleared in beforeEach)
      await expect(page.locator('[role="radiogroup"][aria-label="Database"]')).toContainText('Masters');

      // Switch to Lichess Online using testid
      await page.locator('[data-testid="explorer-db-lichess"]').click();

      // Update route mock for Lichess response
      await routeExplorer(page, EXPLORER_RESPONSE_LICHESS);
      // Trigger a refetch by waiting for the debounce (350ms) + re-render
      await page.waitForTimeout(500);

      await expect(page.getByText('e4')).toBeVisible();
      await expect(page.getByText('Nf3')).toBeVisible();
      await expect(page.getByRole('img', { name: 'White 42, Draw 10, Black 48' })).toBeVisible();
    });

    test('click explorer move navigates board (analysis mode)', async ({ page }) => {
      // Set up a tree where the root children order differs from explorer move order
      // so the click must match by UCI, not by position
      await gotoApp(page);

      await setStoreState(page, {
        tree: {
          headers: {},
          root: {
            san: '',
            uci: '',
            fenBefore: START_FEN,
            fenAfter: START_FEN,
            moveNumber: 1,
            color: 'w',
            isTerminal: false,
            terminalState: 'none',
            claimableDraw: null,
            children: [
              { san: 'e4', uci: 'e2e4', fenBefore: START_FEN, fenAfter: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', moveNumber: 1, color: 'w', isTerminal: false, terminalState: 'none', claimableDraw: null, children: [] },
              { san: 'd4', uci: 'd2d4', fenBefore: START_FEN, fenAfter: 'rnbqkbnr/pppppppp/8/8/3P4/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', moveNumber: 1, color: 'w', isTerminal: false, terminalState: 'none', claimableDraw: null, children: [] },
            ],
          },
        },
        currentPath: [],
        previewFen: null,
        previewPath: null,
        playMode: { active: false, userColor: 'w', strength: 1500, movetime: 0.5, isThinking: false, gameResult: null },
      });

      await openExplorerPanel(page);
      await page.waitForTimeout(500); // wait for fetch + render

      // Click d4 (explorer uci d2d4) — should navigate to child index 1
      // Scope to explorer's moves list to avoid strict-mode collision with the MoveList panel
      await page.getByRole('list', { name: 'Opening moves' }).getByRole('listitem', { name: /^d4,/ }).click();

      // Verify goToPath was called with [1] (board navigates)
      const path = await page.evaluate(() =>
        (window as unknown as { useChessStore: StoreLike }).useChessStore.getState().currentPath
      );
      expect(path).toEqual([1]);
    });

    test('click explorer move plays move in play mode', async ({ page }) => {
      // Play mode active, userColor 'b' so after 1.e4 it's still user's turn (no engine reply)
      await gotoApp(page);
      await setStoreState(page, {
        tree: {
          headers: {},
          root: {
            san: '', uci: '', fenBefore: START_FEN, fenAfter: START_FEN,
            moveNumber: 1, color: 'w', isTerminal: false, terminalState: 'none', claimableDraw: null,
            children: [
              { san: 'e4', uci: 'e2e4', fenBefore: START_FEN, fenAfter: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', moveNumber: 1, color: 'w', isTerminal: false, terminalState: 'none', claimableDraw: null, children: [] },
            ],
          },
        },
        currentPath: [],
        previewFen: null,
        previewPath: null,
        playMode: { active: true, userColor: 'b', strength: 1500, movetime: 0.5, isThinking: false, gameResult: null },
      });

      await openExplorerPanel(page);
      await page.waitForTimeout(500);

      // Click e4 — handleMoveClick routes to makeMove('e2e4') in play mode
      // Scope to explorer's moves list to avoid strict-mode collision with the MoveList panel
      await page.getByRole('list', { name: 'Opening moves' }).getByRole('listitem', { name: /^e4,/ }).click();

      // Board advanced to the played move (makeMove path)
      const state = await page.evaluate(() => {
        const s = (window as unknown as { useChessStore: StoreLike }).useChessStore.getState();
        return { currentPath: s.currentPath, tree: { root: { children: s.tree.root.children } } };
      }) as { currentPath: number[]; tree: { root: { children: Array<{ uci: string }> } } };
      expect(state.currentPath).toEqual([0]);
      expect(state.tree.root.children[0].uci).toBe('e2e4');

      // Board FEN shows the e4 position (played move applied)
      await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(/4P3/);
    });

    test('speed filter updates explorer move rows', async ({ page }) => {
      // Capture the speeds query param sent on each explorer fetch (in-test route
      // wins over the beforeEach default because it is registered last)
      let lastSpeeds: string | null = null;
      await page.route('**/api/explorer**', async (route) => {
        lastSpeeds = new URL(route.request().url()).searchParams.get('speeds');
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(EXPLORER_RESPONSE_LICHESS) });
      });

      await gotoApp(page);
      await openExplorerPanel(page);

      // Switch to Lichess — default speeds are blitz, rapid, classical
      await page.locator('[data-testid="explorer-db-lichess"]').click();
      await page.waitForTimeout(500);
      expect(lastSpeeds).toContain('blitz');

      // All speed pills visible for Lichess; blitz starts pressed
      await expect(page.locator('[data-testid="explorer-speed-blitz"]')).toBeVisible();
      await expect(page.locator('[data-testid="explorer-speed-blitz"]')).toHaveAttribute('aria-pressed', 'true');

      // Remove blitz → speeds=[rapid, classical] → refetch with updated param
      await page.locator('[data-testid="explorer-speed-blitz"]').click();
      await page.waitForTimeout(500);

      expect(lastSpeeds).toBe('rapid,classical');
      await expect(page.locator('[data-testid="explorer-speed-blitz"]')).toHaveAttribute('aria-pressed', 'false');

      // Rows re-render from the (mock) response
      await expect(page.getByText('e4')).toBeVisible();
      await expect(page.getByText('Nf3')).toBeVisible();
    });

    test('explorer shows graceful empty state when no moves returned', async ({ page }) => {
      // In-test route wins over beforeEach default (registered last)
      await routeExplorer(page, EXPLORER_EMPTY);
      await gotoApp(page);
      await openExplorerPanel(page);
      await page.waitForTimeout(500);

      await expect(page.getByText('No opening data available')).toBeVisible();
      await expect(page.getByText('Try a different position or database')).toBeVisible();
      // Moves list NOT rendered when moves array is empty (component guard)
      await expect(page.getByRole('list', { name: 'Opening moves' })).toHaveCount(0);
    });

    test('lichess attribution link displayed', async ({ page }) => {
      await gotoApp(page);
      await openExplorerPanel(page);

      const link = page.locator('a[href="https://lichess.org/opening"]');
      await expect(link).toBeVisible();
      await expect(link).toHaveText('Opening stats via Lichess Explorer');
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    });
  });
}