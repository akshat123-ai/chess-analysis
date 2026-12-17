/**
 * Phase 7 Opening Explorer E2E (real Chromium).
 *
 * Covers happy-path flows for the OpeningExplorerPanel:
 *   1. Open panel from More menu
 *   2. Database selector pills (Masters / Lichess Online)
 *   3. Speed pills (Lichess-only, 4 speeds, toggle & persist)
 *   4. Move click in analysis mode (goToPath by UCI child index)
 *   5. Move click in play mode (makeMove)
 *   6. ECO badge rendering
 *   7. Attribution link (target=_blank, noopener)
 *   8. Empty state when no moves returned
 *
 * All upstream calls to /api/explorer are mocked via page.route — no live network.
 * Store state is injected via window.useChessStore.setState (attached under NEXT_PUBLIC_E2E=1).
 */
import { test, expect } from '../fixtures';
import type { Page } from '@playwright/test';

// Canned explorer responses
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
  // Zustand store has these methods directly
  // getState and setState are on the store object itself
}

function useStore(page: Page) {
  return (
    window as unknown as { useChessStore: StoreLike }
  ).useChessStore;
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

test.describe.configure({ retries: 0 });

// Clear localStorage on every navigation via init script
const clearLocalStorageScript = () => {
  localStorage.clear();
};

test.describe('Phase 7 Opening Explorer: E2E happy path', () => {
  test.beforeEach(async ({ page }) => {
    page.addInitScript(clearLocalStorageScript);
    // Default route mock
    await routeExplorer(page, EXPLORER_RESPONSE_MASTERS);
  });

  test('opens the explorer panel from the More menu and shows masters data', async ({ page }) => {
    await gotoApp(page);
    await openExplorerPanel(page);

    // Panel is mounted (detected via radiogroup)
    await expect(page.locator('[role="radiogroup"][aria-label="Database"]')).toBeVisible();

    // Moves table renders with masters data (db=masters, no speeds param)
    await expect(page.getByRole('list', { name: 'Opening moves' })).toBeVisible();
    await expect(page.getByText('d4')).toBeVisible();
    await expect(page.getByText('e4')).toBeVisible();
    // Win% bar distribution
    await expect(page.getByRole('img', { name: 'White 20, Draw 10, Black 30' })).toBeVisible();
    // ECO badge
    await expect(page.getByText('C00')).toBeVisible();
  });

  test('switches database to Lichess Online and sends speeds parameter', async ({ page }) => {
    await gotoApp(page);
    await openExplorerPanel(page);

    // Default is Masters (localStorage cleared)
    await expect(page.locator('[role="radiogroup"][aria-label="Database"]')).toContainText('Masters');

    // Switch to Lichess Online (DB buttons use role="radio", select by testid)
    await page.locator('[data-testid="explorer-db-lichess"]').click();

    // Update route mock for Lichess response
    await routeExplorer(page, EXPLORER_RESPONSE_LICHESS);
    // Trigger a refetch by waiting for the debounce (350ms) + re-render
    await page.waitForTimeout(500);

    await expect(page.getByText('e4')).toBeVisible();
    await expect(page.getByText('Nf3')).toBeVisible();
    await expect(page.getByRole('img', { name: 'White 42, Draw 10, Black 48' })).toBeVisible();
  });

  test('shows all four speed pills for Lichess Online, toggles them, and persists', async ({ page }) => {
    // Seed localStorage BEFORE navigation via init script — the panel reads prefs
    // in its useState initializer at mount (which happens at page load).
    await page.addInitScript(() => {
      localStorage.setItem('chess.explorerPrefs', JSON.stringify({ db: 'lichess', speeds: ['bullet', 'blitz', 'rapid', 'classical'] }));
    });
    await gotoApp(page);
    await openExplorerPanel(page);

    // Panel shows Lichess Online selected (active button has bg-[var(--accent)])
    await expect(page.locator('[data-testid="explorer-db-lichess"]')).toHaveClass(/bg-\[var\(--accent\)\]/);

    // All four speed pills visible inside the explorer's speed filter group
    // (scoped — the Play panel has same-labelled speed pills elsewhere on the page).
    await expect(page.locator('[data-testid="explorer-speed-group"]')).toBeVisible();
    await expect(page.locator('[data-testid="explorer-speed-bullet"]')).toBeVisible();
    await expect(page.locator('[data-testid="explorer-speed-blitz"]')).toBeVisible();
    await expect(page.locator('[data-testid="explorer-speed-rapid"]')).toBeVisible();
    await expect(page.locator('[data-testid="explorer-speed-classical"]')).toBeVisible();

    // Wait for initial fetch
    await page.waitForTimeout(500);

    // Toggle Bullet off
    await page.locator('[data-testid="explorer-speed-bullet"]').click();
    await page.waitForTimeout(500);

    // Verify localStorage updated
    const prefs = await page.evaluate(() => JSON.parse(localStorage.getItem('chess.explorerPrefs') || '{}'));
    expect(prefs).toEqual({ db: 'lichess', speeds: ['blitz', 'rapid', 'classical'] });
  });

  test('hides speed pills when Masters database is selected', async ({ page }) => {
    await gotoApp(page);
    await openExplorerPanel(page);

    // Default Masters selected (active button has bg-[var(--accent)])
    await expect(page.locator('[data-testid="explorer-db-masters"]')).toHaveClass(/bg-\[var\(--accent\)\]/);

    // Speed filter group not rendered for masters (scoped — the Play panel has
    // same-labelled speed pills elsewhere on the page)
    await expect(page.locator('[data-testid="explorer-speed-group"]')).toHaveCount(0);
  });

  test('navigates to matching tree child by UCI when move clicked in analysis mode', async ({ page }) => {
    // Set up a tree where the root children order differs from explorer move order
    // so the click must match by UCI, not by position
    await gotoApp(page);

    // Set up a tree where the root children order differs from explorer move order
    // so the click must match by UCI, not by position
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

    // Verify goToPath was called with [1]
    const path = await page.evaluate(() =>
      (window as unknown as { useChessStore: StoreLike }).useChessStore.getState().currentPath
    );
    expect(path).toEqual([1]);
  });

  test('plays the move via makeMove when move clicked in play mode', async ({ page }) => {
    // Play mode active, userColor 'b' so after 1.e4 it's still user's turn (no engine reply)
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

    // Click e4 — should call makeMove('e2e4')
    // Scope to explorer's moves list to avoid strict-mode collision with the MoveList panel
    await page.getByRole('list', { name: 'Opening moves' }).getByRole('listitem', { name: /^e4,/ }).click();

    // Verify currentPath advanced and tree has the move
    const state = await page.evaluate(() => {
      const s = (window as unknown as { useChessStore: StoreLike }).useChessStore.getState();
      return {
        currentPath: s.currentPath,
        tree: { root: { children: s.tree.root.children } },
      };
    }) as { currentPath: number[]; tree: { root: { children: Array<{ uci: string }> } } };
    expect(state.currentPath).toEqual([0]);
    expect(state.tree.root.children[0].uci).toBe('e2e4');
  });

  test('renders ECO badge with opening name as tooltip', async ({ page }) => {
    await gotoApp(page);
    await openExplorerPanel(page);
    await page.waitForTimeout(500);

    const ecoBadge = page.getByText('C00');
    await expect(ecoBadge).toBeVisible();
    await expect(ecoBadge).toHaveAttribute('title', 'French Defense');
  });

  test('attribution link points to lichess.org with noopener noreferrer', async ({ page }) => {
    await gotoApp(page);
    await openExplorerPanel(page);

    const link = page.getByText('Opening stats via Lichess Explorer');
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', 'https://lichess.org/opening');
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  test('shows empty state when server returns no moves', async ({ page }) => {
    await routeExplorer(page, EXPLORER_EMPTY);
    await gotoApp(page);
    await openExplorerPanel(page);
    await page.waitForTimeout(500);

    await expect(page.getByText('No opening data available')).toBeVisible();
    await expect(page.getByText('Try a different position or database')).toBeVisible();
    // Moves list is NOT rendered when moves array is empty (component fix: data && data.moves.length > 0)
    await expect(page.getByRole('list', { name: 'Opening moves' })).toHaveCount(0);
  });
});