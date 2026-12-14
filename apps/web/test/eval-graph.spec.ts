/**
 * Wave 1 Tracer: EvalGraph E2E happy path (NFR3-02a, D-01, D-02, D-03, D-09)
 *
 * One complete end-to-end test: click graph point → board FEN updates → ARIA announces.
 * Plus tooltip hover test. Follows exact patterns from accessibility.spec.ts.
 *
 * Deletes the Wave 0 stub: e2e/eval-graph-tooltip.spec.ts
 */
import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';

const VIEWPORTS = [
  { width: 1280, height: 720, label: '1280x720' },
  { width: 360, height: 640, label: '360x640' },
];

const OPERA_PGN = `[Event "Paris"]
[Site "Paris FRA"]
[Date "1858.??.??"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;

const SAMPLE_CLASSIFICATIONS = [
  { ply: 1, moveNumber: 1, color: 'w', san: 'e4', playedUci: 'e2e4', bestUci: 'e2e4', class: 'Best', winPctBefore: 50, winPctAfter: 50, winPctLoss: 0, cpLoss: 0, rank: 1, pv: ['e2e4'] },
  { ply: 2, moveNumber: 1, color: 'b', san: 'e5', playedUci: 'e7e5', bestUci: 'e7e5', class: 'Best', winPctBefore: 50, winPctAfter: 50, winPctLoss: 0, cpLoss: 0, rank: 1, pv: ['e7e5'] },
  { ply: 3, moveNumber: 2, color: 'w', san: 'Nf3', playedUci: 'g1f3', bestUci: 'g1f3', class: 'Excellent', winPctBefore: 50, winPctAfter: 50, winPctLoss: 0, cpLoss: 0, rank: 1, pv: ['g1f3'] },
  { ply: 4, moveNumber: 2, color: 'b', san: 'd6', playedUci: 'd7d6', bestUci: 'b8c6', class: 'Inaccuracy', winPctBefore: 50, winPctAfter: 45, winPctLoss: 5, cpLoss: 30, rank: 2, pv: ['b8c6'] },
  { ply: 5, moveNumber: 3, color: 'w', san: 'd4', playedUci: 'd2d4', bestUci: 'd2d4', class: 'Best', winPctBefore: 55, winPctAfter: 55, winPctLoss: 0, cpLoss: 0, rank: 1, pv: ['d2d4'] },
  { ply: 6, moveNumber: 3, color: 'b', san: 'Bg4', playedUci: 'c8g4', bestUci: 'e5d4', class: 'Mistake', winPctBefore: 55, winPctAfter: 35, winPctLoss: 20, cpLoss: 120, rank: 3, pv: ['e5d4'] },
];

const SAMPLE_SUMMARY = {
  white: { accuracy: 96.5, acpl: 12, counts: { Best: 2, Excellent: 1, Good: 0, Inaccuracy: 0, Mistake: 0, Blunder: 0, 'Missed Win': 0, Brilliant: 0, Great: 0, Forced: 0, Book: 0 } },
  black: { accuracy: 72.1, acpl: 45, counts: { Best: 1, Excellent: 0, Good: 0, Inaccuracy: 1, Mistake: 1, Blunder: 0, 'Missed Win': 0, Brilliant: 0, Great: 0, Forced: 0, Book: 0 } },
  criticalMoments: [
    { ply: 4, color: 'b', playedUci: 'd7d6', bestUci: 'b8c6', class: 'Inaccuracy', winPctLoss: 5, winPctBefore: 50, winPctAfter: 45 },
    { ply: 6, color: 'b', playedUci: 'c8g4', bestUci: 'e5d4', class: 'Mistake', winPctLoss: 20, winPctBefore: 55, winPctAfter: 35 },
  ],
  classifications: SAMPLE_CLASSIFICATIONS,
};

const SAMPLE_EVALS_BY_PLY: Record<number, any> = {
  1: { evaluation: { kind: 'cp', value: 20, depth: 14, pv: ['e2e4'] }, variations: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: 20 }, pv: ['e2e4'] }] },
  2: { evaluation: { kind: 'cp', value: 25, depth: 14, pv: ['e7e5'] }, variations: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: 25 }, pv: ['e7e5'] }] },
  3: { evaluation: { kind: 'cp', value: 30, depth: 14, pv: ['g1f3'] }, variations: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: 30 }, pv: ['g1f3'] }] },
  4: { evaluation: { kind: 'cp', value: 60, depth: 14, pv: ['b8c6'] }, variations: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: 60 }, pv: ['b8c6'] }] },
  5: { evaluation: { kind: 'cp', value: 70, depth: 14, pv: ['d2d4'] }, variations: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: 70 }, pv: ['d2d4'] }] },
  6: { evaluation: { kind: 'cp', value: 180, depth: 14, pv: ['e5d4'] }, variations: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: 180 }, pv: ['e5d4'] }] },
};

/** Injects a known v3.0 game state (Opera game) into the Zustand store. */
async function setupV30State(page: Page) {
  await page.goto('http://localhost:3000');
  await page.waitForLoadState('networkidle');
  await page.evaluate(({ pgn, classifications, summary, evals }) => {
    const store = (window as any).useChessStore?.getState();
    if (store) {
      store.loadPgn(pgn);
      store.setAnalysisResults(classifications, summary);
      (window as any).useChessStore.setState({ evaluationsByPly: evals });
      store.goToPath([0, 0, 0, 0, 0]);
    }
  }, {
    pgn: OPERA_PGN,
    classifications: SAMPLE_CLASSIFICATIONS,
    summary: SAMPLE_SUMMARY,
    evals: SAMPLE_EVALS_BY_PLY,
  });
  await page.waitForSelector('[data-testid="eval-graph"]', { state: 'visible', timeout: 5000 });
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
  test.describe(`EvalGraph tracer @ ${vp.label}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
    });

    test('click graph point navigates board and announces (tracer)', async ({ page }) => {
      await setupV30State(page);

      // Capture starting FEN
      const startFen = await page.locator('input[data-testid="fen-display"]').inputValue();

      // Click graph point at ply 3 (Nf3 in the sample game)
      await page.locator('[data-testid="graph-point-3"]').click();

      // Assert board FEN updated (navigation occurred)
      await expect(page.locator('input[data-testid="fen-display"]')).not.toHaveValue(startFen);

      // Assert ARIA announcement - ply 3 is "Nf3" (move 2 for white)
      await waitForAnnouncer(page, 'central-live-announcer', /Jumped to move 2, Nf3/, 5000);
    });

    test('tooltip displays on hover with SAN and eval', async ({ page }) => {
      await setupV30State(page);

      // Hover over graph point at ply 3
      await page.locator('[data-testid="graph-point-3"]').hover();

      // Assert tooltip appears with expected content (id="eval-graph-tooltip" per EvalGraphTooltip.tsx)
      const tooltip = page.locator('#eval-graph-tooltip');
      await expect(tooltip).toBeVisible({ timeout: 5000 });
      await expect(tooltip).toContainText('Nf3');
    });
  });
}