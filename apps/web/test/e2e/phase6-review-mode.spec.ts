/**
 * Phase 6 Review Mode E2E (real Chromium).
 *
 * Covers the R10 review-mode flows end to end:
 *   1. Entry: "Start Game Review" from SummaryPanel + the Review tab.
 *   2. Coach Card: classification badge + glyph, win%/cp swing, coach text,
 *      Show Best Line preview, Retry Mistake only on error classes.
 *   3. Navigation: ArrowLeft/ArrowRight + chevrons (with boundaries),
 *      m / ] next critical, Shift+M / [ previous critical, progress counters.
 *   4. Auto-play: Space toggle, 1x/1.5x/2x speed chips, timed advance,
 *      stop at end of game, auto-pause on board move / drill / tab switch.
 *   5. Phase accuracy + Performance Elo rows in both panels.
 *   6. Zero vertical page scroll at 1280x720, 1366x768, 1440x900, 360x640
 *      with the Review Panel open.
 *
 * The E2E environment has no engine server, so analysis results are injected
 * into the store through the same Zustand setState seam the Phase 5 specs use.
 */
import { test, expect } from '../fixtures';
import type { Page } from '@playwright/test';

const GAME_PGN = '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7';
const TOTAL_PLIES = 10;

interface StoreLike {
  getState: () => Record<string, unknown> & {
    setReviewMode: (patch: object) => void;
    goToPath: (path: number[]) => void;
    exitDrill: () => void;
    makeMove: (sanOrUci: string) => void;
  };
  setState: (patch: object) => void;
}

function useStore(page: Page) {
  return (
    window as unknown as { useChessStore: StoreLike }
  ).useChessStore;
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

/**
 * Inject a completed analysis: 10 classified plies with critical moments at
 * plies 2 (Inaccuracy), 4 (Blunder) and 5 (Mistake), plus phase accuracy and
 * Performance Elo rows. Classification ply N = the (N+1)-th mainline move.
 */
async function injectAnalysis(page: Page) {
  await page.evaluate(() => {
    const store = (
      window as unknown as {
        useChessStore: {
          setState: (patch: object) => void;
        };
      }
    ).useChessStore;

    const flags = {
      forced: false,
      onlyMove: false,
      mateCreated: false,
      mateLost: false,
      mateDelayed: false,
      needsDeeperAnalysis: false,
      decidedPosition: false,
      evalDisagreement: false,
    };

    // ply, color, playedUci, class, winPctLoss, cpLoss, winPctBefore, bestUci
    const rows: Array<[number, 'w' | 'b', string, string, number, number, number, string]> = [
      [0, 'w', 'e2e4', 'Best', 0, 0, 50, 'e2e4'],
      [1, 'b', 'e7e5', 'Good', 2, 15, 50, 'e7e5'],
      [2, 'w', 'g1f3', 'Inaccuracy', 6, 45, 52, 'b1c3'],
      [3, 'b', 'b8c6', 'Best', 0, 0, 46, 'b8c6'],
      [4, 'w', 'f1b5', 'Blunder', 35, 320, 55, 'b1c3'],
      [5, 'b', 'a7a6', 'Mistake', 12, 90, 20, 'g8f6'],
      [6, 'w', 'b5a4', 'Best', 0, 0, 8, 'b5a4'],
      [7, 'b', 'g8f6', 'Good', 3, 25, 8, 'g8f6'],
      [8, 'w', 'e1g1', 'Best', 0, 0, 5, 'e1g1'],
      [9, 'b', 'f8e7', 'Excellent', 1, 8, 5, 'f8e7'],
    ];

    const classification = rows.map(([ply, color, playedUci, cls, winPctLoss, cpLoss, winPctBefore, bestUci]) => ({
      ply,
      color,
      playedUci,
      class: cls,
      winPctBefore,
      winPctAfter: winPctBefore - winPctLoss,
      winPctLoss,
      accuracy: 100 - winPctLoss,
      cpLoss,
      flags,
      reliability: 'high',
      bestUci,
    }));

    const summary = {
      white: { accuracy: 85.2, acpl: 25, counts: {} },
      black: { accuracy: 80.4, acpl: 30, counts: {} },
      criticalMoments: [
        { ply: 4, color: 'w', playedUci: 'f1b5', bestUci: 'b1c3', class: 'Blunder', winPctLoss: 35, winPctBefore: 55, winPctAfter: 20 },
        { ply: 5, color: 'b', playedUci: 'a7a6', bestUci: 'g8f6', class: 'Mistake', winPctLoss: 12, winPctBefore: 20, winPctAfter: 8 },
        { ply: 2, color: 'w', playedUci: 'g1f3', bestUci: 'b1c3', class: 'Inaccuracy', winPctLoss: 6, winPctBefore: 52, winPctAfter: 46 },
      ],
      classifications: classification,
      phaseAccuracy: { opening: 92.3, middlegame: 87.1, endgame: 95.8 },
      performanceElo: { white: 2150, black: 1980 },
    };

    store.setState({ classification, summary });
  });
}

/** Load game + inject analysis, then enter Review Mode via the SummaryPanel button. */
async function startReview(page: Page) {
  await gotoApp(page);
  await loadPgn(page, GAME_PGN);
  await injectAnalysis(page);
  await page.locator('[data-testid="tab-summary"]').click();
  await page.locator('[data-testid="summary-start-review-btn"]').click();
  await expect(page.locator('[data-testid="review-panel"]')).toBeVisible();
}

/** Jump the review ply directly through the store. */
async function setReviewPly(page: Page, ply: number) {
  await page.evaluate((p: number) => {
    const store = (window as unknown as { useChessStore: StoreLike }).useChessStore;
    store.getState().setReviewMode({ currentPly: p });
    store.getState().goToPath(Array(p).fill(0));
  }, ply);
  await expect(page.locator('[data-testid="review-ply-counter"]')).toHaveText(`Ply ${ply} / ${TOTAL_PLIES}`);
}

/** Toggle auto-play from the panel (focus panel first so Space is not a button click). */
async function pressSpaceOnPanel(page: Page) {
  await page.locator('[data-testid="review-panel-header"]').click();
  await page.keyboard.press(' ');
}

test.describe('Phase 6 review mode: entry', () => {
  test('start review from SummaryPanel opens ReviewPanel at ply 0', async ({ page }) => {
    await gotoApp(page);
    await loadPgn(page, GAME_PGN);
    await injectAnalysis(page);
    await page.locator('[data-testid="tab-summary"]').click();

    const startBtn = page.locator('[data-testid="summary-start-review-btn"]');
    await expect(startBtn).toBeVisible();
    await startBtn.click();

    await expect(page.locator('[data-testid="review-panel"]')).toBeVisible();
    await expect(page.locator('[data-testid="review-ply-counter"]')).toHaveText('Ply 0 / 10');
    await expect(page.locator('[data-testid="coach-card"]')).toBeVisible();

    const store = await page.evaluate(() =>
      (
        (window as unknown as { useChessStore: StoreLike }).useChessStore.getState() as unknown as {
          activeTab: string;
          reviewMode: { active: boolean; currentPly: number };
        }
      )
    );
    expect(store.activeTab).toBe('review');
    expect(store.reviewMode.active).toBe(true);
    expect(store.reviewMode.currentPly).toBe(0);
  });

  test('review tab click opens the review panel', async ({ page }) => {
    await gotoApp(page);
    await loadPgn(page, GAME_PGN);
    await injectAnalysis(page);

    await page.locator('[data-testid="tab-review"]').click();
    await expect(page.locator('[data-testid="review-panel"]')).toBeVisible();
    await expect(page.locator('[data-testid="review-panel-header"]')).toContainText('Game Review');
  });
});

test.describe('Phase 6 review mode: coach card', () => {
  test('shows badge, glyph, swing, coach text and actions for a blunder', async ({ page }) => {
    await startReview(page);
    await setReviewPly(page, 4);

    // Classification badge: ⁇ glyph + class name
    await expect(page.locator('[data-testid="coach-card-class-badge"]')).toContainText('Blunder');
    await expect(page.locator('[data-testid="coach-card-class-badge"]')).toContainText('⁇');

    // Win% swing + cp loss
    await expect(page.locator('[data-testid="coach-card-swing"]')).toHaveText('-35.0% win chance · 320 cp');

    // Deterministic coach explanation from getCoachAdvice (cpLoss 320 > 300 → blunder rule)
    await expect(page.locator('[data-testid="coach-card-text"]')).toContainText('Blunder');
    await expect(page.locator('[data-testid="coach-card-text"]')).toContainText('b1c3');

    // Action buttons
    await expect(page.locator('[data-testid="coach-card-show-best"]')).toBeVisible();
    await expect(page.locator('[data-testid="coach-card-retry"]')).toBeVisible();
  });

  test('retry button is hidden on a Best move', async ({ page }) => {
    await startReview(page);
    await setReviewPly(page, 0);

    await expect(page.locator('[data-testid="coach-card-class-badge"]')).toContainText('Best');
    await expect(page.locator('[data-testid="coach-card-class-badge"]')).toContainText('★');
    await expect(page.locator('[data-testid="coach-card-retry"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="coach-card-show-best"]')).toBeVisible();
  });

  test('show best line opens the preview', async ({ page }) => {
    await startReview(page);
    await setReviewPly(page, 4);
    await page.locator('[data-testid="coach-card-show-best"]').click();

    const previewPath = await page.evaluate(() =>
      (
        (window as unknown as { useChessStore: StoreLike }).useChessStore.getState() as unknown as {
          previewPath: string[] | null;
        }
      ).previewPath
    );
    expect(previewPath).toEqual(['b1c3']);
  });
});

test.describe('Phase 6 review mode: navigation', () => {
  test('arrow keys and chevrons step review ply with boundary disabling', async ({ page }) => {
    await startReview(page);

    const counter = page.locator('[data-testid="review-ply-counter"]');
    const next = page.locator('[data-testid="review-next-ply"]');
    const prev = page.locator('[data-testid="review-prev-ply"]');

    await expect(prev).toBeDisabled();
    await expect(next).toBeEnabled();

    // ArrowRight steps the ply and the board follows
    await page.keyboard.press('ArrowRight');
    await expect(counter).toHaveText('Ply 1 / 10');
    const pathLen = await page.evaluate(() =>
      (
        (window as unknown as { useChessStore: StoreLike }).useChessStore.getState() as unknown as {
          currentPath: number[];
        }
      ).currentPath.length
    );
    expect(pathLen).toBe(1);
    await page.keyboard.press('ArrowRight');
    await expect(counter).toHaveText('Ply 2 / 10');
    await page.keyboard.press('ArrowLeft');
    await expect(counter).toHaveText('Ply 1 / 10');

    // Chevron buttons step too
    await next.click();
    await expect(counter).toHaveText('Ply 2 / 10');
    await prev.click();
    await expect(counter).toHaveText('Ply 1 / 10');

    // Boundary at max ply
    await setReviewPly(page, TOTAL_PLIES);
    await expect(next).toBeDisabled();
    await expect(prev).toBeEnabled();
  });

  test('m and ] jump to the next critical moment with progress counter', async ({ page }) => {
    await startReview(page);

    const counter = page.locator('[data-testid="review-ply-counter"]');
    const critical = page.locator('[data-testid="review-critical-counter"]');

    // At ply 0 the next critical is #1 (ply 2)
    await expect(critical).toHaveText('Critical Moment 1 of 3');

    await page.keyboard.press('m');
    await expect(counter).toHaveText('Ply 2 / 10');
    await expect(critical).toHaveText('Critical Moment 1 of 3');
    await expect(page.locator('[data-testid="coach-card-class-badge"]')).toContainText('Inaccuracy');

    // ']' is the alternate next-critical key (D-13)
    await page.keyboard.press(']');
    await expect(counter).toHaveText('Ply 4 / 10');
    await expect(critical).toHaveText('Critical Moment 2 of 3');
    await expect(page.locator('[data-testid="coach-card-class-badge"]')).toContainText('Blunder');

    await page.keyboard.press('m');
    await expect(counter).toHaveText('Ply 5 / 10');
    await expect(critical).toHaveText('Critical Moment 3 of 3');
    await expect(page.locator('[data-testid="coach-card-class-badge"]')).toContainText('Mistake');
  });

  test('Shift+M and [ jump to the previous critical moment', async ({ page }) => {
    await startReview(page);
    await setReviewPly(page, 5);

    const counter = page.locator('[data-testid="review-ply-counter"]');
    const critical = page.locator('[data-testid="review-critical-counter"]');

    await page.keyboard.press('[');
    await expect(counter).toHaveText('Ply 4 / 10');
    await expect(critical).toHaveText('Critical Moment 2 of 3');

    // Playwright's CDP key injection delivers key 'm' (not 'M') for Shift+m,
    // so the real-keyboard Shift+M event (key 'M' + shiftKey) is dispatched
    // synthetically — a faithful simulation of the user keypress.
    await page.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'M', shiftKey: true }));
    });
    await expect(counter).toHaveText('Ply 2 / 10');
    await expect(critical).toHaveText('Critical Moment 1 of 3');
  });
});

test.describe('Phase 6 review mode: auto-play', () => {
  test('space toggles auto-play and speed chips store the speed', async ({ page }) => {
    await startReview(page);

    const toggle = page.locator('[data-testid="review-autoplay-toggle"]');
    const chip2x = page.locator('[data-testid="review-speed-2x"]');
    const chip15x = page.locator('[data-testid="review-speed-1-5x"]');

    await expect(toggle).toHaveText('▶');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');

    await pressSpaceOnPanel(page);
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(toggle).toHaveText('⏸');

    const readAutoPlay = () =>
      page.evaluate(() =>
        (
          (window as unknown as { useChessStore: StoreLike }).useChessStore.getState() as unknown as {
            reviewMode: { autoPlay: { speed: number; active: boolean } };
          }
        ).reviewMode.autoPlay
      );

    await chip2x.click();
    await expect(chip2x).toHaveAttribute('aria-checked', 'true');
    await expect(chip15x).toHaveAttribute('aria-checked', 'false');
    let autoPlay = await readAutoPlay();
    expect(autoPlay.speed).toBe(2);
    expect(autoPlay.active).toBe(true);

    await chip15x.click();
    await expect(chip15x).toHaveAttribute('aria-checked', 'true');
    autoPlay = await readAutoPlay();
    expect(autoPlay.speed).toBe(1.5);

    await pressSpaceOnPanel(page);
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  });

  test('auto-play advances the ply over time at the selected speed', async ({ page }) => {
    await startReview(page);
    await page.locator('[data-testid="review-speed-2x"]').click();
    await pressSpaceOnPanel(page);

    // 2x = 1000 ms per ply: reaching ply 2 must take ~2s (allow up to 6s)
    const counter = page.locator('[data-testid="review-ply-counter"]');
    await expect(counter).toHaveText('Ply 2 / 10', { timeout: 6000 });

    const state = await page.evaluate(() =>
      (
        (window as unknown as { useChessStore: StoreLike }).useChessStore.getState() as unknown as {
          reviewMode: { autoPlay: { active: boolean }; currentPly: number };
        }
      ).reviewMode
    );
    expect(state.autoPlay.active).toBe(true);
    expect(state.currentPly).toBeGreaterThanOrEqual(2);
  });

  test('auto-play stops at the end of the game', async ({ page }) => {
    await startReview(page);
    await setReviewPly(page, TOTAL_PLIES - 1);
    await page.locator('[data-testid="review-speed-2x"]').click();
    await pressSpaceOnPanel(page);

    const toggle = page.locator('[data-testid="review-autoplay-toggle"]');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false', { timeout: 6000 });
    await expect(page.locator('[data-testid="review-ply-counter"]')).toHaveText('Ply 10 / 10');

    const state = await page.evaluate(() =>
      (
        (window as unknown as { useChessStore: StoreLike }).useChessStore.getState() as unknown as {
          reviewMode: { autoPlay: { active: boolean }; currentPly: number };
        }
      ).reviewMode
    );
    expect(state.autoPlay.active).toBe(false);
    expect(state.currentPly).toBe(TOTAL_PLIES);
  });

  test('auto-play pauses when the user makes a board move', async ({ page }) => {
    await startReview(page);
    await pressSpaceOnPanel(page);

    const toggle = page.locator('[data-testid="review-autoplay-toggle"]');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true', { timeout: 3000 });

    // User makes a board move (d2d4 — a new variation from the start position,
    // default 1x speed gives a 2s window before the first auto-advance).
    // Exercises the store's D-16 auto-pause on makeMove.
    await page.evaluate(() => {
      (window as unknown as { useChessStore: StoreLike }).useChessStore.getState().makeMove('d2d4');
    });

    await expect(toggle).toHaveAttribute('aria-pressed', 'false', { timeout: 5000 });
    const active = await page.evaluate(() =>
      (
        (window as unknown as { useChessStore: StoreLike }).useChessStore.getState() as unknown as {
          reviewMode: { autoPlay: { active: boolean } };
        }
      ).reviewMode.autoPlay.active
    );
    expect(active).toBe(false);
  });

  test('retry mistake enters the drill and pauses auto-play', async ({ page }) => {
    await startReview(page);
    await setReviewPly(page, 4);
    await pressSpaceOnPanel(page);

    const toggle = page.locator('[data-testid="review-autoplay-toggle"]');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true', { timeout: 3000 });

    await page.locator('[data-testid="coach-card-retry"]').click();
    await expect(page.locator('[data-testid="drill-mode"]')).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');

    const state = await page.evaluate(() => {
      const s = (
        window as unknown as { useChessStore: StoreLike }
      ).useChessStore.getState() as unknown as {
        drill: { active: boolean };
        reviewMode: { autoPlay: { active: boolean } };
      };
      return { drillActive: s.drill.active, autoPlayActive: s.reviewMode.autoPlay.active };
    });
    expect(state.drillActive).toBe(true);
    expect(state.autoPlayActive).toBe(false);

    // Clean up the drill overlay
    await page.evaluate(() => {
      (window as unknown as { useChessStore: StoreLike }).useChessStore.getState().exitDrill();
    });
  });

  test('switching tab away pauses auto-play and it stays paused on return', async ({ page }) => {
    await startReview(page);
    await pressSpaceOnPanel(page);

    const toggle = page.locator('[data-testid="review-autoplay-toggle"]');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true', { timeout: 3000 });

    await page.locator('[data-testid="tab-summary"]').click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');

    await page.locator('[data-testid="tab-review"]').click();
    await expect(page.locator('[data-testid="review-panel"]')).toBeVisible();

    const active = await page.evaluate(() =>
      (
        (window as unknown as { useChessStore: StoreLike }).useChessStore.getState() as unknown as {
          reviewMode: { autoPlay: { active: boolean } };
        }
      ).reviewMode.autoPlay.active
    );
    expect(active).toBe(false);
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  });
});

test.describe('Phase 6 review mode: analysis displays', () => {
  test('phase accuracy and performance Elo render in both panels', async ({ page }) => {
    await gotoApp(page);
    await loadPgn(page, GAME_PGN);
    await injectAnalysis(page);
    await page.locator('[data-testid="tab-summary"]').click();

    // SummaryPanel rows (scoped — ReviewPanel renders the same testids while
    // mounted-but-hidden, so unscoped locators would match two elements)
    const summaryPanel = page.locator('[data-testid="summary-panel"]');
    await expect(summaryPanel.locator('[data-testid="phase-accuracy-opening"]')).toHaveText('Opening: 92.3%');
    await expect(summaryPanel.locator('[data-testid="phase-accuracy-middlegame"]')).toHaveText('Middlegame: 87.1%');
    await expect(summaryPanel.locator('[data-testid="phase-accuracy-endgame"]')).toHaveText('Endgame: 95.8%');
    await expect(summaryPanel.locator('[data-testid="performance-elo-white"]')).toHaveText('White: 2150');
    await expect(summaryPanel.locator('[data-testid="performance-elo-black"]')).toHaveText('Black: 1980');

    // Same values inside the Review Panel header
    await page.locator('[data-testid="summary-start-review-btn"]').click();
    await expect(page.locator('[data-testid="review-panel"]')).toBeVisible();
    await expect(page.locator('[data-testid="review-panel"] [data-testid="phase-accuracy-opening"]')).toHaveText('Opening: 92.3%');
    await expect(page.locator('[data-testid="review-panel"] [data-testid="phase-accuracy-middlegame"]')).toHaveText('Middlegame: 87.1%');
    await expect(page.locator('[data-testid="review-panel"] [data-testid="phase-accuracy-endgame"]')).toHaveText('Endgame: 95.8%');
    await expect(page.locator('[data-testid="review-panel"] [data-testid="performance-elo-white"]')).toHaveText('White: 2150');
    await expect(page.locator('[data-testid="review-panel"] [data-testid="performance-elo-black"]')).toHaveText('Black: 1980');
  });
});

test.describe('Phase 6 review mode: zero-scroll', () => {
  for (const viewport of [
    { name: '1280x720', width: 1280, height: 720 },
    { name: '1366x768', width: 1366, height: 768 },
    { name: '1440x900', width: 1440, height: 900 },
    { name: '360x640', width: 360, height: 640 },
  ]) {
    test(`no vertical page scroll at ${viewport.name} with review panel open`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await gotoApp(page);
      await loadPgn(page, GAME_PGN);
      await injectAnalysis(page);

      await page.locator('[data-testid="tab-review"]').click();
      await expect(page.locator('[data-testid="review-panel"]')).toBeVisible();

      const hasVerticalScroll = () =>
        page.evaluate(() =>
          document.documentElement.scrollHeight > document.documentElement.clientHeight
        );

      expect(await hasVerticalScroll()).toBe(false);

      // Review panel open at a critical ply...
      await setReviewPly(page, 4);
      expect(await hasVerticalScroll()).toBe(false);

      // ...and at the last ply
      await setReviewPly(page, TOTAL_PLIES);
      expect(await hasVerticalScroll()).toBe(false);
    });
  }
});
