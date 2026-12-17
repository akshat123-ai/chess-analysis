/**
 * Phase 5 full-flow E2E (real Chromium).
 *
 * Covers the five Phase 5 flows end to end:
 *   1. Per-FEN annotation shapes: ring â†” square conversion, toggle off, and
 *      hide/restore while navigating between positions.
 *   2. Variation editing: promote to mainline, promote up one level, delete
 *      variation with confirm popover + undo toast.
 *   3. Move comments and NAG chips (!, ??) reflected in the move list.
 *   4. Annotated PGN round-trip: [%cal]/[%csl] arrows+highlights, $1..$6 NAGs
 *      and comments survive Copy/Download followed by a reload.
 *   5. Show Threat toggle renders the threat arrow from pv[1].
 */
import { test, expect } from '../fixtures';
import type { Page } from '@playwright/test';
import fs from 'fs';

type Path = number[];

const SIMPLE_PGN = '1. e4 e5 2. Nf3 Nc6';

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

async function goToPath(page: Page, path: Path) {
  await page.evaluate((p: Path) => {
    (window as unknown as { useChessStore: { getState: () => { goToPath: (p: Path) => void } } })
      .useChessStore.getState().goToPath(p);
  }, path);
  await expect(page.locator('[data-testid="current-ply"]')).toHaveText(String(path.length));
}

/** Returns { san, childSans } for the node at `path` (children in order). */
async function nodeAt(page: Page, path: Path) {
  return page.evaluate((p: Path) => {
    const store = (window as unknown as {
      useChessStore: { getState: () => { tree: { root: TreeLike } } };
    }).useChessStore.getState();
    interface TreeLike { children: TreeLike[]; san?: string }
    let node: TreeLike = store.tree.root;
    for (const i of p) node = node.children[i];
    return { san: node.san ?? null, childSans: node.children.map((c) => c.san ?? '') };
  }, path);
}

async function squareCenter(page: Page, sq: string) {
  const box = await page.locator(`[data-testid="square-${sq}"]`).boundingBox();
  if (!box) throw new Error(`Square ${sq} is not visible`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Plain right-click adds a ring, Shift+right-click a filled square. */
async function rightClickSquare(page: Page, sq: string, opts: { shift?: boolean } = {}) {
  const { x, y } = await squareCenter(page, sq);
  await page.mouse.move(x, y);
  if (opts.shift) await page.keyboard.down('Shift');
  await page.mouse.down({ button: 'right' });
  await page.mouse.up({ button: 'right' });
  if (opts.shift) await page.keyboard.up('Shift');
}

/** Right-drag between two squares draws an arrow (distance must exceed 10px). */
async function rightDragArrow(page: Page, from: string, to: string) {
  const a = await squareCenter(page, from);
  const b = await squareCenter(page, to);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up({ button: 'right' });
}

const highlights = (page: Page) =>
  page.locator('[data-testid^="annotation-highlight-"]');
const arrows = (page: Page) =>
  page.locator('[data-testid^="annotation-arrow-"]');

test.describe('Phase 5: per-FEN annotations', () => {
  test('ringâ†”square conversion, toggle off, and hide/restore on navigation', async ({ page }) => {
    await gotoApp(page);
    await loadPgn(page, SIMPLE_PGN);
    await goToPath(page, []);

    // Plain right-click on e4 â†’ ring highlight
    await rightClickSquare(page, 'e4');
    await expect(highlights(page)).toHaveCount(1);
    await expect(highlights(page).first()).toHaveAttribute('data-square', 'e4');
    await expect(highlights(page).first()).toHaveAttribute('data-shape', 'ring');

    // Shift+right-click on the same square converts ring â†’ square
    await rightClickSquare(page, 'e4', { shift: true });
    await expect(highlights(page)).toHaveCount(1);
    await expect(highlights(page).first()).toHaveAttribute('data-shape', 'square');

    // Right-click on a different square adds a second shape
    await rightClickSquare(page, 'd5');
    await expect(highlights(page)).toHaveCount(2);
    await expect(highlights(page).nth(1)).toHaveAttribute('data-square', 'd5');
    await expect(highlights(page).nth(1)).toHaveAttribute('data-shape', 'ring');

    // Navigating away hides the annotations of the previous positionâ€¦
    await goToPath(page, [0]);
    await expect(highlights(page)).toHaveCount(0);
    await goToPath(page, [0, 0]);
    await expect(highlights(page)).toHaveCount(0);

    // â€¦and navigating back restores them (with the converted shape intact)
    await goToPath(page, []);
    await expect(highlights(page)).toHaveCount(2);
    await expect(highlights(page).first()).toHaveAttribute('data-square', 'e4');
    await expect(highlights(page).first()).toHaveAttribute('data-shape', 'square');

    // Same shape + same square toggles the highlight off
    await rightClickSquare(page, 'e4', { shift: true });
    await expect(highlights(page)).toHaveCount(1);
    await expect(highlights(page).first()).toHaveAttribute('data-square', 'd5');
  });

  test('right-drag draws an arrow persisted for its FEN', async ({ page }) => {
    await gotoApp(page);
    await loadPgn(page, SIMPLE_PGN);
    await goToPath(page, []);

    await rightDragArrow(page, 'e2', 'e4');
    await expect(arrows(page)).toHaveCount(1);
    await expect(arrows(page).first()).toHaveAttribute('data-from', 'e2');
    await expect(arrows(page).first()).toHaveAttribute('data-to', 'e4');

    await goToPath(page, [0]);
    await expect(arrows(page)).toHaveCount(0);
    await goToPath(page, []);
    await expect(arrows(page)).toHaveCount(1);
  });
});

test.describe('Phase 5: variation editing', () => {
  test('promote to mainline, promote up, delete with confirm + undo toast', async ({ page }) => {
    await gotoApp(page);
    await loadPgn(page, SIMPLE_PGN);

    // Build a variation: after 1.e4, play 1... c5 as an alternative to e5.
    await goToPath(page, [0]);
    await page.locator('[data-testid="square-c7"]').click();
    await page.locator('[data-testid="square-c5"]').click();
    await expect(page.locator('[data-testid="move-0-1"]')).toContainText('c5');
    expect((await nodeAt(page, [0])).childSans).toEqual(['e5', 'c5']);

    // Promote to mainline: c5 becomes the first child of e4.
    await page.locator('[data-testid="move-0-1"]').click();
    await page.locator('[data-testid="move-kebab"]').click();
    await page.locator('[data-testid="menu-promote-mainline"]').click();
    await expect(page.locator('[data-testid="move-0-0"]')).toContainText('c5');
    expect((await nodeAt(page, [0])).childSans).toEqual(['c5', 'e5']);

    // Promote up one level: 1... d5 becomes a sibling of 1. e4 at the root.
    await goToPath(page, [0]);
    await page.locator('[data-testid="square-d7"]').click();
    await page.locator('[data-testid="square-d5"]').click();
    await expect(page.locator('[data-testid="move-0-2"]')).toContainText('d5');
    await page.locator('[data-testid="move-0-2"]').click();
    await page.locator('[data-testid="move-kebab"]').click();
    await page.locator('[data-testid="menu-promote-up"]').click();
    await expect(page.locator('[data-testid="move-1"]')).toContainText('d5');
    expect((await nodeAt(page, [])).childSans).toEqual(['e4', 'd5']);

    // Delete the d5 variation: kebab â†’ Delete â†’ confirm popover â†’ toast â†’ undo.
    await page.locator('[data-testid="move-1"]').click();
    await page.locator('[data-testid="move-kebab"]').click();
    await page.locator('[data-testid="menu-delete-variation"]').click();
    await expect(page.locator('[data-testid="move-confirm-popover"]')).toBeVisible();
    await page.locator('[data-testid="move-confirm-accept"]').click();
    await expect(page.locator('[data-testid="move-1"]')).toHaveCount(0);
    expect((await nodeAt(page, [])).childSans).toEqual(['e4']);

    await expect(page.locator('[data-testid="undo-toast"]')).toBeVisible();
    await page.locator('[data-testid="undo-toast-action"]').click();
    await expect(page.locator('[data-testid="move-1"]')).toContainText('d5');
    expect((await nodeAt(page, [])).childSans).toEqual(['e4', 'd5']);
  });
});

test.describe('Phase 5: comments and NAG chips', () => {
  test('comment editor and ! / ?? chips are reflected in the move list', async ({ page }) => {
    await gotoApp(page);
    await loadPgn(page, SIMPLE_PGN);

    // Select 1. e4 and write a comment.
    await page.locator('[data-testid="move-0"]').click();
    await page.locator('[data-testid="move-inspector-comment-btn"]').click();
    const textarea = page.locator('[data-testid="move-inspector-textarea"]');
    await textarea.fill('King pawn thrust');
    await page.locator('[data-testid="move-inspector-done"]').click();

    // Comment indicator dot shows on the move span.
    await expect(
      page.locator('[data-testid="move-0"] span[style*="width: 4px"]')
    ).toHaveCount(1);
    expect(await page.evaluate(() => {
      const s = (window as unknown as {
        useChessStore: { getState: () => { tree: { root: { children: { comment?: string }[] } } } };
      }).useChessStore.getState();
      return s.tree.root.children[0].comment;
    })).toBe('King pawn thrust');

    // NAG chip ! is pressed and rendered after the SAN.
    const chipGood = page.locator('[data-testid="nag-chip-1"]');
    await chipGood.click();
    await expect(chipGood).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-testid="move-0"]')).toContainText('!');

    // Switching to ?? replaces ! (max one NAG per move).
    const chipBlunder = page.locator('[data-testid="nag-chip-4"]');
    await chipBlunder.click();
    await expect(chipBlunder).toHaveAttribute('aria-pressed', 'true');
    await expect(chipGood).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('[data-testid="move-0"]')).toContainText('??');
    await expect(page.locator('[data-testid="move-0"]')).not.toContainText('!');
  });
});

test.describe('Phase 5: annotated PGN round-trip', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('copy + download export [%cal]/[%csl], NAGs and comments; reload restores them', async ({ page }) => {
    await gotoApp(page);
    await loadPgn(page, SIMPLE_PGN);

    // Root position: arrow e2â†’e4 and highlight d5.
    await goToPath(page, []);
    await rightDragArrow(page, 'e2', 'e4');
    await rightClickSquare(page, 'd5');
    await expect(arrows(page)).toHaveCount(1);
    await expect(highlights(page)).toHaveCount(1);

    // 1. e4 gets comment + $1; 1... e5 gets $4.
    await page.locator('[data-testid="move-0"]').click();
    await page.locator('[data-testid="nag-chip-1"]').click();
    await page.locator('[data-testid="move-inspector-comment-btn"]').click();
    await page.locator('[data-testid="move-inspector-textarea"]').fill('Round trip');
    await page.locator('[data-testid="move-inspector-done"]').click();

    await page.locator('[data-testid="move-0-0"]').click();
    await page.locator('[data-testid="nag-chip-4"]').click();

    // Copy to clipboard.
    await page.click('[data-testid="copy-pgn-btn"]');
    const exported = await page.evaluate(() => navigator.clipboard.readText());
    expect(exported).toContain('[%cal Be2e4]');
    expect(exported).toContain('[%csl Bd5]');
    expect(exported).toContain('$1');
    expect(exported).toContain('$4');
    expect(exported).toContain('Round trip');

    // Download writes the same annotated PGN to a file.
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('[data-testid="download-pgn-btn"]'),
    ]);
    const filePath = await download.path();
    expect(filePath).toBeTruthy();
    const filePgn = fs.readFileSync(filePath!, 'utf8');
    expect(filePgn).toContain('[%cal Be2e4]');
    expect(filePgn).toContain('[%csl Bd5]');

    // Fresh start (localStorage cleared): re-import the exported PGN.
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await loadPgn(page, exported);

    await expect(highlights(page)).toHaveCount(1);
    await expect(highlights(page).first()).toHaveAttribute('data-square', 'd5');
    await expect(arrows(page)).toHaveCount(1);
    await expect(arrows(page).first()).toHaveAttribute('data-from', 'e2');
    await expect(arrows(page).first()).toHaveAttribute('data-to', 'e4');

    await expect(page.locator('[data-testid="move-0"]')).toContainText('!');
    await expect(
      page.locator('[data-testid="move-0"] span[style*="width: 4px"]')
    ).toHaveCount(1);
    await expect(page.locator('[data-testid="move-0-0"]')).toContainText('??');
    expect(await page.evaluate(() => {
      const s = (window as unknown as {
        useChessStore: { getState: () => { tree: { root: { children: { comment?: string }[] } } } };
      }).useChessStore.getState();
      return s.tree.root.children[0].comment;
    })).toBe('Round trip');
  });
});

test.describe('Phase 5: show threat', () => {
  test('threat toggle renders the red arrow from pv[1]', async ({ page }) => {
    await gotoApp(page);
    await loadPgn(page, SIMPLE_PGN);
    await goToPath(page, [0]); // after 1. e4 â€” black to move

    // Inject a position-scoped evaluation whose PV continues b8c6.
    await page.evaluate(() => {
      const store = (window as unknown as {
        useChessStore: {
          getState: () => { tree: { root: { children: { fenAfter?: string }[] } } };
          setState: (s: object) => void;
        };
      }).useChessStore;
      const fen = store.getState().tree.root.children[0].fenAfter!;
      const fenKey = fen.trim().split(/\s+/).slice(0, 4).join(' ');
      store.setState({
        evaluationsByFen: {
          [fenKey]: {
            evaluation: { kind: 'cp', value: 30, depth: 10, pv: ['e7e5', 'b8c6'], multipv: 1 },
          },
        },
      });
    });

    // Toggle is off by default â†’ no threat arrow yet.
    const toggle = page.locator('[data-testid="toggle-threat-arrow"]');
    await expect(toggle).toBeVisible();
    await expect(page.locator('[data-testid="threat-arrow"]')).toHaveCount(0);

    await toggle.click();
    await expect(page.locator('[data-testid="threat-arrow"]')).toHaveCount(1);
    await expect(page.locator('[data-testid="threat-arrow"]')).toHaveAttribute('data-from', 'b8');
    await expect(page.locator('[data-testid="threat-arrow"]')).toHaveAttribute('data-to', 'c6');

    // Toggling again hides it.
    await toggle.click();
    await expect(page.locator('[data-testid="threat-arrow"]')).toHaveCount(0);
  });
});
