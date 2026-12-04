/**
 * Phase 6 Sharing E2E (real Chromium).
 *
 * Covers the R11 shareable-analysis-URL flows end to end:
 *   1. Entry points: ReviewPanel "Share Link", SummaryPanel share button and
 *      the PGN menu item all put a #s= URL on the clipboard and show the
 *      "Link copied" toast.
 *   2. Loading a shared URL in a fresh session restores the shared ply and
 *      the annotations (mount wiring calls loadFromShareHash).
 *   3. Malformed and wrong-version hashes surface the error banner with the
 *      UI-SPEC copy.
 *   4. Games whose PGN+ply payload still exceeds the 2000-char budget degrade
 *      to a "Download .pgn" toast action that triggers a real download.
 *   5. Share URLs for a typical annotated game stay under 2000 chars.
 *
 * The E2E environment has no engine server; analysis state is not needed for
 * sharing (annotations live in the store). The long PGN is generated with a
 * seeded random-walk through @chess/core so compression stays realistic.
 */
import { test, expect } from '../fixtures';
import { compressToEncodedURIComponent } from 'lz-string';
import { ChessPosition } from '@chess/core';
import type { Page } from '@playwright/test';

const GAME_PGN = '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7';
const UNSUPPORTED_COPY = 'Unsupported share format. The link may be from an older version.';

interface StoreLike {
  getState: () => Record<string, unknown> & {
    goToPath: (path: number[]) => void;
    addArrow: (arrow: { from: string; to: string; color: string }) => void;
    buildShareUrl: () => Promise<string>;
    loadFromShareHash: (hash: string) => Promise<void>;
    currentPath: number[];
  };
  setState: (patch: object) => void;
}

/**
 * Minimal analysis summary so SummaryPanel renders its summary card (and the
 * summary-share-link-btn action row, which is gated on summary presence).
 */
async function injectMinimalSummary(page: Page) {
  await page.evaluate(() => {
    const store = (window as unknown as { useChessStore: StoreLike }).useChessStore;
    store.setState({
      summary: {
        white: { accuracy: 90, acpl: 20, counts: {} },
        black: { accuracy: 85, acpl: 25, counts: {} },
        criticalMoments: [],
        classifications: [],
      },
    });
  });
}

async function grantClipboard(page: Page) {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
}

async function gotoApp(page: Page) {
  await page.goto('/');
  await page.waitForSelector('[data-testid="chessboard"]', { state: 'visible' });
  await page.waitForFunction(
    () => Boolean((window as unknown as { useChessStore?: unknown }).useChessStore),
    null,
    { timeout: 15000 }
  );
}

async function loadPgn(page: Page, pgn: string) {
  const tabInputs = page.locator('[data-testid="tab-inputs"]');
  await tabInputs.waitFor({ state: 'visible', timeout: 10000 });
  await tabInputs.click();
  await page.locator('[data-testid="pgn-input"]').fill(pgn);
  await page.click('[data-testid="load-pgn-btn"]');
  await page.waitForFunction(() => {
    const store = (
      window as unknown as { useChessStore?: { getState: () => { tree: { root: { children: unknown[] } } } } }
    ).useChessStore;
    return Boolean(store && store.getState().tree.root.children.length > 0);
  }, null, { timeout: 15000 });
}

async function readClipboard(page: Page): Promise<string> {
  return page.evaluate(() => navigator.clipboard.readText());
}

/**
 * Seeded random-walk game. Moves are chosen pseudo-randomly from the legal
 * move list so the SAN text does not compress like a repetitive shuffle;
 * generation continues until the compressed payload alone would exceed the
 * URL budget (so even the pgn+ply degradation stage is too long).
 */
function generateTooLongPgn(minCompressedChars = 1990): string {
  for (let attempt = 0; attempt < 8; attempt++) {
    let seed = 1337 + attempt * 7919;
    const rand = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % n;
    };
    let pos = ChessPosition.fromFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    const sans: string[] = [];
    let compressed = '';
    while (true) {
      const moves = pos.legalMovesVerbose();
      if (moves.length === 0) break; // game ended (rare in random play) — retry with a new seed
      const picked = moves[rand(moves.length)];
      const step = pos.applyMove(picked);
      pos = step.position;
      sans.push(step.san);
      if (sans.length % 24 === 0) {
        compressed = compressToEncodedURIComponent(sans.join(' '));
        if (compressed.length >= minCompressedChars) break;
      }
    }
    if (compressed.length < minCompressedChars) continue; // game ended too early — retry
    let pgn = '';
    for (let i = 0; i < sans.length; i++) {
      if (i % 2 === 0) pgn += `${i / 2 + 1}. `;
      pgn += `${sans[i]} `;
    }
    return pgn.trim();
  }
  throw new Error('could not generate a sufficiently long PGN');
}

test.describe('Phase 6 sharing: entry points', () => {
  test('ReviewPanel Share Link copies a #s= URL and shows the toast', async ({ page }) => {
    await grantClipboard(page);
    await gotoApp(page);
    await loadPgn(page, GAME_PGN);
    await page.locator('[data-testid="tab-review"]').click();
    await expect(page.locator('[data-testid="review-panel"]')).toBeVisible();

    await page.locator('[data-testid="share-link-btn"]').click();

    await expect(page.locator('[data-testid="share-link-toast"]')).toContainText('Link copied');
    const url = await readClipboard(page);
    expect(url).toContain('#s=');
    expect(url.startsWith('http://localhost:3000/')).toBe(true);
  });

  test('SummaryPanel share button copies a #s= URL and shows the toast', async ({ page }) => {
    await grantClipboard(page);
    await gotoApp(page);
    await loadPgn(page, GAME_PGN);
    await injectMinimalSummary(page);
    await page.locator('[data-testid="tab-summary"]').click();

    await page.locator('[data-testid="summary-share-link-btn"]').click();

    await expect(page.locator('[data-testid="share-link-toast"]')).toContainText('Link copied');
    const url = await readClipboard(page);
    expect(url).toContain('#s=');
  });

  test('PGN menu share item copies a #s= URL and shows the Link-copied toast', async ({ page }) => {
    await grantClipboard(page);
    await gotoApp(page);
    await loadPgn(page, GAME_PGN);

    await page.locator('[data-testid="header-more-btn"]').click();
    await expect(page.locator('[data-testid="pgn-menu"]')).toBeVisible();
    await page.locator('[data-testid="pgn-menu-share-link"]').click();

    // The PGN menu now shows the same toast feedback as the panel entry points.
    await expect(page.locator('[data-testid="pgn-share-toast"]')).toContainText('Link copied');
    const url = await readClipboard(page);
    expect(url).toContain('#s=');
  });

  test('share URL for a typical annotated game stays under 2000 chars', async ({ page }) => {
    await grantClipboard(page);
    await gotoApp(page);
    await loadPgn(page, GAME_PGN);
    await page.evaluate(() => {
      const store = (window as unknown as { useChessStore: StoreLike }).useChessStore;
      store.getState().addArrow({ from: 'g1', to: 'f3', color: '--accent' });
    });
    await page.locator('[data-testid="tab-review"]').click();
    await expect(page.locator('[data-testid="review-panel"]')).toBeVisible();
    await page.locator('[data-testid="share-link-btn"]').click();
    await expect(page.locator('[data-testid="share-link-toast"]')).toContainText('Link copied');

    const url = await readClipboard(page);
    expect(url.length).toBeLessThan(2000);
    expect(url).toContain('#s=');
  });
});

test.describe('Phase 6 sharing: load from shared URL', () => {
  test('opening a shared URL in a fresh session restores the shared ply and annotations', async ({ page }) => {
    await grantClipboard(page);
    await gotoApp(page);
    await loadPgn(page, GAME_PGN);

    // Annotate the start position (e2->e4 arrow) and move to ply 4, then share
    // via the ReviewPanel entry (available without analysis summary).
    await page.evaluate(() => {
      const store = (window as unknown as { useChessStore: StoreLike }).useChessStore;
      store.getState().addArrow({ from: 'e2', to: 'e4', color: '--accent' });
      store.getState().goToPath([0, 0, 0, 0]);
    });
    await page.locator('[data-testid="tab-review"]').click();
    await expect(page.locator('[data-testid="review-panel"]')).toBeVisible();
    await page.locator('[data-testid="share-link-btn"]').click();
    await expect(page.locator('[data-testid="share-link-toast"]')).toContainText('Link copied');
    const url = await readClipboard(page);
    expect(url).toContain('#s=');

    // Fresh session: open the shared URL directly.
    await page.goto(url);
    await page.waitForSelector('[data-testid="chessboard"]', { state: 'visible' });
    await page.waitForFunction(
      () => {
        const store = (window as unknown as { useChessStore?: StoreLike }).useChessStore;
        return Boolean(store && store.getState().currentPath.length > 0);
      },
      null,
      { timeout: 15000 }
    );

    const restored = await page.evaluate(() => {
      const store = (window as unknown as { useChessStore: StoreLike }).useChessStore;
      const s = store.getState() as unknown as {
        currentPath: number[];
        annotations: { annotationsByFen: Record<string, { arrows: { from: string; to: string }[] }> };
        error: string | null;
      };
      const hasSharedArrow = Object.values(s.annotations.annotationsByFen).some(ann =>
        ann.arrows.some(a => a.from === 'e2' && a.to === 'e4')
      );
      return { pathLen: s.currentPath.length, hasSharedArrow, error: s.error };
    });

    expect(restored.pathLen).toBe(4);
    expect(restored.hasSharedArrow).toBe(true);
    expect(restored.error).toBeNull();
  });

  test('malformed share hash shows the unsupported-format banner', async ({ page }) => {
    await page.goto('/#s=definitely-not-a-valid-payload');
    await page.waitForSelector('[data-testid="chessboard"]', { state: 'visible' });

    await expect(page.locator('[data-testid="error-banner"]')).toContainText(UNSUPPORTED_COPY);
  });

  test('wrong share payload version shows the unsupported-format banner', async ({ page }) => {
    const futureVersionPayload = compressToEncodedURIComponent(
      JSON.stringify({ v: 2, pgn: GAME_PGN, ply: 0 })
    );
    await page.goto(`/#s=${futureVersionPayload}`);
    await page.waitForSelector('[data-testid="chessboard"]', { state: 'visible' });

    await expect(page.locator('[data-testid="error-banner"]')).toContainText(UNSUPPORTED_COPY);
  });
});

test.describe('Phase 6 sharing: too-long game', () => {
  test('over-budget game offers Download .pgn from the review toast and downloads', async ({ page }) => {
    await gotoApp(page);
    const longPgn = generateTooLongPgn();
    // Sanity: the compressed pgn+ply payload alone must bust the budget.
    expect(compressToEncodedURIComponent(longPgn).length).toBeGreaterThan(1950);
    await loadPgn(page, longPgn);

    await page.locator('[data-testid="tab-review"]').click();
    await expect(page.locator('[data-testid="review-panel"]')).toBeVisible();
    await page.locator('[data-testid="share-link-btn"]').click();

    const toast = page.locator('[data-testid="share-link-toast"]');
    await expect(toast).toContainText('Game too long for URL — use Download .pgn');

    const downloadPromise = page.waitForEvent('download');
    await page.locator('[data-testid="share-link-toast-action"]').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.pgn$/);
  });

  test('over-budget game offers Download .pgn from the PGN-menu toast and downloads', async ({ page }) => {
    await gotoApp(page);
    const longPgn = generateTooLongPgn();
    await loadPgn(page, longPgn);

    await page.locator('[data-testid="header-more-btn"]').click();
    await expect(page.locator('[data-testid="pgn-menu"]')).toBeVisible();
    await page.locator('[data-testid="pgn-menu-share-link"]').click();

    const toast = page.locator('[data-testid="pgn-share-toast"]');
    await expect(toast).toContainText('Game too long for URL — use Download .pgn');

    const downloadPromise = page.waitForEvent('download');
    await page.locator('[data-testid="pgn-share-toast-action"]').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.pgn$/);
  });
});
