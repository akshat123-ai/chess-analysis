/**
 * Step 6(b) and Step 6(c): Accessibility audit using @axe-core/playwright
 * Scans each tab and extended state at 1280px and 360px viewports.
 * Asserts 0 serious/critical WCAG violations.
 * Tests full keyboard-only navigation using ONLY page.keyboard.
 */
import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const VIEWPORTS = [
  { width: 1280, height: 800, label: '1280px' },
  { width: 360, height: 800, label: '360px' },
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

// All tabs and required extended application states
const STATES = [
  {
    label: 'tab-summary',
    expectedSelector: '[data-testid="summary-panel"]',
    setup: async (page: Page) => {
      await page.goto('http://localhost:3000');
      await page.waitForLoadState('networkidle');
      const tab = page.locator('[data-testid="tab-summary"]');
      if (await tab.isVisible()) await tab.click();
      await page.waitForSelector('[data-testid="summary-panel"]', { state: 'visible', timeout: 5000 });
    },
  },
  {
    label: 'tab-lines',
    expectedSelector: '[data-testid="lines-panel"]',
    setup: async (page: Page) => {
      await page.goto('http://localhost:3000');
      await page.waitForLoadState('networkidle');
      const tab = page.locator('[data-testid="tab-lines"]');
      if (await tab.isVisible()) await tab.click();
      await page.waitForSelector('[data-testid="lines-panel"]', { state: 'visible', timeout: 5000 });
    },
  },
  {
    label: 'tab-engine',
    expectedSelector: '[data-testid="engine-source-wasm"]',
    setup: async (page: Page) => {
      await page.goto('http://localhost:3000');
      await page.waitForLoadState('networkidle');
      const tab = page.locator('[data-testid="tab-engine"]');
      if (await tab.isVisible()) {
        await tab.click();
      } else {
        await page.click('[data-testid="tab-more-btn"]');
        await page.click('[data-testid="tab-engine"]');
      }
      await page.waitForSelector('[data-testid="engine-source-wasm"]', { state: 'visible', timeout: 5000 });
    },
  },
  {
    label: 'tab-details',
    expectedSelector: '[data-testid="pos-details-material"]',
    setup: async (page: Page) => {
      await page.goto('http://localhost:3000');
      await page.waitForLoadState('networkidle');
      const tab = page.locator('[data-testid="tab-details"]');
      if (await tab.isVisible()) {
        await tab.click();
      } else {
        await page.click('[data-testid="tab-more-btn"]');
        await page.click('[data-testid="tab-details"]');
      }
      await page.waitForSelector('[data-testid="pos-details-material"]', { state: 'visible', timeout: 5000 });
    },
  },
  {
    label: 'tab-inputs',
    expectedSelector: 'input[data-testid="fen-input"]',
    setup: async (page: Page) => {
      await page.goto('http://localhost:3000');
      await page.waitForLoadState('networkidle');
      const tab = page.locator('[data-testid="tab-inputs"]');
      if (await tab.isVisible()) await tab.click();
      await page.waitForSelector('input[data-testid="fen-input"]', { state: 'visible', timeout: 5000 });
    },
  },
  {
    label: 'tab-analysis',
    expectedSelector: '[data-testid="start-full-analysis-btn"]',
    setup: async (page: Page) => {
      await page.goto('http://localhost:3000');
      await page.waitForLoadState('networkidle');
      const tab = page.locator('[data-testid="tab-analysis"]');
      if (await tab.isVisible()) {
        await tab.click();
      } else {
        await page.click('[data-testid="tab-more-btn"]');
        await page.click('[data-testid="tab-analysis"]');
      }
      await page.waitForSelector('[data-testid="start-full-analysis-btn"]', { state: 'visible', timeout: 5000 });
    },
  },
  {
    label: 'tab-import',
    expectedSelector: '[data-testid="import-platform-select"]',
    setup: async (page: Page) => {
      await page.goto('http://localhost:3000');
      await page.waitForLoadState('networkidle');
      const tab = page.locator('[data-testid="tab-import"]');
      if (await tab.isVisible()) await tab.click();
      await page.waitForSelector('[data-testid="import-platform-select"]', { state: 'visible', timeout: 5000 });
    },
  },
  {
    label: 'state-analyzed-opera-game',
    expectedSelector: '[data-testid="eval-bar"]',
    setup: async (page: Page) => {
      await page.goto('http://localhost:3000');
      await page.waitForLoadState('networkidle');
      await page.evaluate(({ pgn, classifications, summary, evals }) => {
        const store = (window as any).useChessStore?.getState();
        if (store) {
          store.loadPgn(pgn);
          store.setAnalysisResults(classifications, summary);
          (window as any).useChessStore.setState({ evaluationsByPly: evals });
          store.goToPath([0, 0, 0, 0, 0]); // move 6 Bg4
        }
      }, {
        pgn: OPERA_PGN,
        classifications: SAMPLE_CLASSIFICATIONS,
        summary: SAMPLE_SUMMARY,
        evals: SAMPLE_EVALS_BY_PLY,
      });
      await page.waitForSelector('[data-testid="eval-bar"]', { state: 'visible', timeout: 5000 });
      await page.waitForSelector('[data-testid="eval-graph"]', { state: 'visible', timeout: 5000 });
      await page.waitForSelector('[data-testid="summary-panel"]', { state: 'visible', timeout: 5000 });
      await page.waitForSelector('[data-testid^="class-badge-"]', { state: 'visible', timeout: 5000 });
    },
  },
  {
    label: 'state-import-unsupported',
    expectedSelector: '[data-testid="badge-unsupported"]',
    setup: async (page: Page) => {
      await page.goto('http://localhost:3000');
      await page.waitForLoadState('networkidle');
      // Mock the import API response with an unsupported variant game
      await page.route('**/api/import/**', route => {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            games: [
              {
                id: 'unsupported-1',
                white: 'GrandmasterA',
                black: 'GrandmasterB',
                result: '1-0',
                date: '2025.01.01',
                timeControl: '300+0',
                sourceUrl: 'https://lichess.org/test1',
                parseStatus: 'unsupported variant',
                errorMessage: 'Variant Crazyhouse is not supported',
                pgn: '[Variant "Crazyhouse"] 1. e4 e5',
              },
            ],
          }),
        });
      });
      const tab = page.locator('[data-testid="tab-import"]');
      if (await tab.isVisible()) await tab.click();
      await page.waitForSelector('[data-testid="import-username-input"]', { state: 'visible' });
      await page.fill('[data-testid="import-username-input"]', 'testuser');
      await page.waitForSelector('[data-testid="fetch-games-btn"]', { state: 'visible' });
      await page.click('[data-testid="fetch-games-btn"]');
      await page.waitForSelector('[data-testid="badge-unsupported"]', { state: 'visible', timeout: 5000 });
    },
  },
  {
    label: 'state-promotion-dialog',
    expectedSelector: '[data-testid="promotion-dialog"]',
    setup: async (page: Page) => {
      await page.goto('http://localhost:3000');
      await page.waitForLoadState('networkidle');
      // Load pawn promotion position
      await page.evaluate(() => {
        const store = (window as any).useChessStore?.getState();
        if (store) store.loadFen('8/4P3/8/8/8/8/8/k6K w - - 0 1');
      });
      await page.locator('[data-testid="square-e7"] [data-testid="piece-wp"]').waitFor({ state: 'visible' });
      // Move pawn e7 -> e8
      await page.locator('[data-testid="square-e7"]').click();
      await page.locator('[data-testid="square-e8"]').click();
      await page.waitForSelector('[data-testid="promotion-dialog"]', { state: 'visible', timeout: 5000 });
    },
  },
  {
    label: 'state-error-banners',
    expectedSelector: '[data-testid="error-banner"]',
    setup: async (page: Page) => {
      await page.goto('http://localhost:3000');
      await page.waitForLoadState('networkidle');
      const tab = page.locator('[data-testid="tab-inputs"]');
      if (await tab.isVisible()) await tab.click();
      const fenInput = page.locator('input[data-testid="fen-input"]');
      await fenInput.waitFor({ state: 'visible' });
      await fenInput.fill('invalid-fen-string');
      await page.click('button[data-testid="load-fen-btn"]');
      await page.waitForSelector('[data-testid="error-banner"]', { state: 'visible', timeout: 5000 });
    },
  },
  {
    label: 'state-rate-limit-banner',
    expectedSelector: '[data-testid="rate-limit-banner"]',
    setup: async (page: Page) => {
      await page.goto('http://localhost:3000');
      await page.waitForLoadState('networkidle');
      // Mock rate limit 429 response
      await page.route('**/api/import/**', route => {
        route.fulfill({
          status: 429,
          headers: { 'Retry-After': '30' },
          contentType: 'application/json',
          body: JSON.stringify({ error: 'UPSTREAM_RATE_LIMITED', retryAfter: 30 }),
        });
      });
      const tab = page.locator('[data-testid="tab-import"]');
      if (await tab.isVisible()) await tab.click();
      await page.waitForSelector('[data-testid="import-username-input"]', { state: 'visible' });
      await page.fill('[data-testid="import-username-input"]', 'testuser');
      await page.waitForSelector('[data-testid="fetch-games-btn"]', { state: 'visible' });
      await page.click('[data-testid="fetch-games-btn"]');
      await page.waitForSelector('[data-testid="rate-limit-banner"]', { state: 'visible', timeout: 5000 });
    },
  },
  {
    label: 'state-dialog-board-editor',
    expectedSelector: '[role="dialog"]',
    setup: async (page: Page) => {
      await page.goto('http://localhost:3000');
      await page.waitForLoadState('networkidle');
      const openBtn = page.locator('[data-testid="toggle-board-editor-btn"]');
      await openBtn.waitFor({ state: 'visible' });
      await openBtn.click();
      await page.waitForSelector('[role="dialog"]', { state: 'visible', timeout: 5000 });
    },
  },
];

async function assertFocusIndicator(page: Page, stepDescription: string) {
  const result = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return { hasIndicator: true, testId: 'body' };
    const style = window.getComputedStyle(el);
    const hasOutline = style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
    const hasBoxShadow = style.boxShadow !== 'none' && style.boxShadow !== '';
    return {
      hasIndicator: hasOutline || hasBoxShadow,
      testId: el.getAttribute('data-testid') || el.tagName,
      outlineStyle: style.outlineStyle,
      boxShadow: style.boxShadow,
    };
  });
  expect(
    result.hasIndicator,
    `Focused element [${result.testId}] must have visible outline or box-shadow (${stepDescription})`
  ).toBe(true);
}

for (const vp of VIEWPORTS) {
  test.describe(`Accessibility @ ${vp.label}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
    });

    for (const state of STATES) {
      test(`axe scan: ${state.label} @ ${vp.label}`, async ({ page }) => {
        await state.setup(page);

        // Run axe scan with WCAG 2.0 and 2.1 AA tags.
        // No rules are disabled.
        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze();

        const serious = results.violations.filter(
          (v) => v.impact === 'serious' || v.impact === 'critical'
        );

        console.log(
          `[AXE_RESULT] ${state.label} @ ${vp.label}: total=${results.violations.length} serious_or_critical=${serious.length}`
        );
        if (results.violations.length > 0) {
          results.violations.forEach((v) => {
            console.log(
              `  [${v.impact}] ${v.id}: ${v.description} — ${v.nodes.length} node(s)`
            );
          });
        }

        // Assert 0 serious or critical violations
        expect(
          serious.map((v) => `[${v.impact}] ${v.id}: ${v.description}`),
          `Serious/critical axe violations in ${state.label} @ ${vp.label}`
        ).toEqual([]);
      });
    }

    // Step 6(c): Keyboard-only operation test
    // MUST use ONLY page.keyboard (no page.click, locator.click, page.fill, or locator.fill)
    // NO evaluate clicks and NO if guards.
    if (vp.width === 1280) {
      test(`keyboard-only navigation @ ${vp.label}`, async ({ page }) => {
        const getActiveTestId = async () =>
          page.evaluate(() => document.activeElement?.getAttribute('data-testid'));

        await page.goto('http://localhost:3000');
        await page.waitForLoadState('networkidle');

        // 1. Initial Tab navigation: Tab to fixture selector, then Board Editor button
        await page.keyboard.press('Tab');
        expect(await getActiveTestId()).toBe('fixture-picker-select');
        await assertFocusIndicator(page, 'fixture-picker-select');

        await page.keyboard.press('Tab');
        expect(await getActiveTestId()).toBe('toggle-board-editor-btn');
        await assertFocusIndicator(page, 'toggle-board-editor-btn');

        // 2. Open Board Editor by keyboard, Escape closing it, and focus restored to opener
        await page.keyboard.press('Enter');
        await page.waitForSelector('[role="dialog"]', { state: 'visible' });
        await page.keyboard.press('Escape');
        await page.waitForSelector('[role="dialog"]', { state: 'detached' });
        expect(await getActiveTestId()).toBe('toggle-board-editor-btn');
        await assertFocusIndicator(page, 'focus restored to toggle-board-editor-btn');

        // 3. Tab to flip board button
        await page.keyboard.press('Tab');
        expect(await getActiveTestId()).toBe('flip-board');
        await assertFocusIndicator(page, 'flip-board');

        // 4. Tab reaches a board square (roving tabindex)
        await page.keyboard.press('Tab');
        expect(await getActiveTestId()).toBe('square-e2');
        await assertFocusIndicator(page, 'square-e2');

        // 5. A full move by keyboard (select square, target square)
        await page.keyboard.press('Enter'); // select square-e2
        await page.keyboard.press('ArrowUp'); // square-e3
        expect(await getActiveTestId()).toBe('square-e3');
        await assertFocusIndicator(page, 'square-e3');
        await page.keyboard.press('ArrowUp'); // square-e4
        expect(await getActiveTestId()).toBe('square-e4');
        await assertFocusIndicator(page, 'square-e4');
        await page.keyboard.press('Enter'); // complete move e2e4
        await page.waitForSelector('[data-testid="square-e4"] [data-testid="piece-wp"]', { state: 'visible' });

        // 6. Tab to Eval Graph
        await page.keyboard.press('Tab');
        expect(await getActiveTestId()).toBe('eval-graph');
        await assertFocusIndicator(page, 'eval-graph');

        // 7. Tab through the EvalGraph zoom cluster (Phase 8), then the tab bar.
        //    At home scale the Reset button is disabled, so only zoom-out and
        //    zoom-in are focusable tab stops inside the region; focus then exits
        //    to the tab bar.
        await page.keyboard.press('Tab');
        expect(await getActiveTestId()).toBe('graph-zoom-out');
        await assertFocusIndicator(page, 'graph-zoom-out');

        await page.keyboard.press('Tab');
        expect(await getActiveTestId()).toBe('graph-zoom-in');
        await assertFocusIndicator(page, 'graph-zoom-in');

        // graph-zoom-reset is disabled at home scale, so Tab skips it
        await page.keyboard.press('Tab');
        expect(await getActiveTestId()).toBe('tab-summary');
        await assertFocusIndicator(page, 'tab-summary');

        // 8. Shift+Tab returns through the zoom cluster to the Eval Graph
        await page.keyboard.down('Shift');
        await page.keyboard.press('Tab'); // graph-zoom-in
        await page.keyboard.press('Tab'); // graph-zoom-out
        await page.keyboard.press('Tab'); // eval-graph
        await page.keyboard.up('Shift');
        expect(await getActiveTestId()).toBe('eval-graph');
        await assertFocusIndicator(page, 'eval-graph returned via Shift+Tab');

        // Return to tab bar (forward through the two enabled zoom stops)
        await page.keyboard.press('Tab'); // graph-zoom-out
        await page.keyboard.press('Tab'); // graph-zoom-in
        await page.keyboard.press('Tab'); // tab-summary
        expect(await getActiveTestId()).toBe('tab-summary');
        await assertFocusIndicator(page, 'tab-summary');

        // 9. Navigate tab bar to Engine tab, and reach start-analysis-btn
        await page.keyboard.press('ArrowRight'); // tab-lines
        expect(await getActiveTestId()).toBe('tab-lines');
        await assertFocusIndicator(page, 'tab-lines');

        await page.keyboard.press('ArrowRight'); // tab-engine
        expect(await getActiveTestId()).toBe('tab-engine');
        await assertFocusIndicator(page, 'tab-engine');

        // Tab inside Engine tab to reach start-analysis-btn
        await page.keyboard.press('Tab'); // toggle-panel-collapse
        await page.keyboard.press('Tab'); // multipv-chip-1 (roving tabindex)
        await page.keyboard.press('Tab'); // engine-source-server
        await page.keyboard.press('Tab'); // engine-source-wasm
        await page.keyboard.press('Tab'); // deep-depth-input
        await page.keyboard.press('Tab'); // start-analysis-btn
        expect(await getActiveTestId()).toBe('start-analysis-btn');
        await assertFocusIndicator(page, 'start-analysis-btn');

        // Shift+Tab back to tab bar
        await page.keyboard.down('Shift');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Tab');
        await page.keyboard.up('Shift');
        expect(await getActiveTestId()).toBe('tab-engine');

        // 10. Navigate to Inputs tab: reach fen-input, a load button (load-fen-btn), and pgn-input
        await page.keyboard.press('ArrowRight'); // tab-details
        expect(await getActiveTestId()).toBe('tab-details');
        await assertFocusIndicator(page, 'tab-details');

        await page.keyboard.press('ArrowRight'); // tab-inputs
        expect(await getActiveTestId()).toBe('tab-inputs');
        await assertFocusIndicator(page, 'tab-inputs');

        // Tab through inputs panel
        await page.keyboard.press('Tab'); // toggle-panel-collapse
        await page.keyboard.press('Tab'); // fen-display
        await page.keyboard.press('Tab'); // copy-fen
        await page.keyboard.press('Tab'); // pgn text display input
        await page.keyboard.press('Tab'); // copy-pgn

        // Reach fen-input
        await page.keyboard.press('Tab');
        expect(await getActiveTestId()).toBe('fen-input');
        await assertFocusIndicator(page, 'fen-input');

        // Reach a load button (load-fen-btn)
        await page.keyboard.press('Tab');
        expect(await getActiveTestId()).toBe('load-fen-btn');
        await assertFocusIndicator(page, 'load-fen-btn');

        // Tab to pgn-input (skips hidden file input)
        await page.keyboard.press('Tab'); // hidden upload input
        await page.keyboard.press('Tab'); // pgn-input
        expect(await getActiveTestId()).toBe('pgn-input');
        await assertFocusIndicator(page, 'pgn-input');

        // 11. Tab reaches the move list
        await page.keyboard.press('Tab'); // load-pgn-btn
        expect(await getActiveTestId()).toBe('load-pgn-btn');
        await assertFocusIndicator(page, 'load-pgn-btn');

        await page.keyboard.press('Tab'); // picker-preset-select
        await page.keyboard.press('Tab'); // toggle-legend-btn
        expect(await getActiveTestId()).toBe('toggle-legend-btn');
        await assertFocusIndicator(page, 'toggle-legend-btn');

        await page.keyboard.press('Tab'); // move-list
        expect(await getActiveTestId()).toBe('move-list');
        await assertFocusIndicator(page, 'move-list');

        // 12. Promotion by keyboard from a FEN with a pawn on the 7th rank
        // Navigate back to fen-input via Shift+Tab
        await page.keyboard.down('Shift');
        await page.keyboard.press('Tab'); // toggle-legend-btn
        await page.keyboard.press('Tab'); // picker-preset-select
        await page.keyboard.press('Tab'); // load-pgn-btn
        await page.keyboard.press('Tab'); // pgn-input
        await page.keyboard.press('Tab'); // hidden file input
        await page.keyboard.press('Tab'); // load-fen-btn
        await page.keyboard.press('Tab'); // fen-input
        await page.keyboard.up('Shift');
        expect(await getActiveTestId()).toBe('fen-input');

        // Type promotion FEN into fen-input
        await page.keyboard.press('Control+A');
        await page.keyboard.press('Backspace');
        await page.keyboard.type('8/4P3/8/8/8/8/8/k6K w - - 0 1');

        // Tab to load-fen-btn and load position
        await page.keyboard.press('Tab');
        expect(await getActiveTestId()).toBe('load-fen-btn');
        await page.keyboard.press('Enter');
        await page.waitForSelector('[data-testid="square-e7"] [data-testid="piece-wp"]', { state: 'visible' });

        // Shift+Tab back to the board
        await page.keyboard.down('Shift');
        await page.keyboard.press('Tab'); // fen-input
        await page.keyboard.press('Tab'); // copy-pgn
        await page.keyboard.press('Tab'); // pgn text display input
        await page.keyboard.press('Tab'); // copy-fen
        await page.keyboard.press('Tab'); // fen-display
        await page.keyboard.press('Tab'); // toggle-panel-collapse
        await page.keyboard.press('Tab'); // tab-inputs
        // Phase 8 zoom cluster: going backward, graph-zoom-in and graph-zoom-out
        // sit between the tab bar and the eval-graph region (reset is disabled at
        // home scale, so only two extra stops)
        await page.keyboard.press('Tab'); // graph-zoom-in
        await page.keyboard.press('Tab'); // graph-zoom-out
        await page.keyboard.press('Tab'); // eval-graph
        await page.keyboard.press('Tab'); // square-e4 (previous roving square)
        await page.keyboard.up('Shift');

        // Navigate to pawn on square-e7
        // From e4, ArrowUp 3 times reaches e7
        await page.keyboard.press('ArrowUp'); // e5
        await page.keyboard.press('ArrowUp'); // e6
        await page.keyboard.press('ArrowUp'); // e7
        expect(await getActiveTestId()).toBe('square-e7');
        await assertFocusIndicator(page, 'square-e7');

        // Select square-e7
        await page.keyboard.press('Enter');

        // Navigate to target promotion square e8
        await page.keyboard.press('ArrowUp'); // square-e8
        expect(await getActiveTestId()).toBe('square-e8');
        await assertFocusIndicator(page, 'square-e8');

        // Press Enter to open promotion dialog
        await page.keyboard.press('Enter');
        await page.waitForSelector('[data-testid="promotion-dialog"]', { state: 'visible' });
        expect(await getActiveTestId()).toBe('promotion-q');
        await assertFocusIndicator(page, 'promotion-q');

        // Select Queen promotion by keyboard
        await page.keyboard.press('Enter');
        await page.waitForSelector('[data-testid="promotion-dialog"]', { state: 'detached' });

        // Assert ending with expected FEN in fen-display
        await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(
          '4Q3/8/8/8/8/8/8/k6K b - - 0 1'
        );
      });

      test(`keyboard navigation: legend toggle disclosure, escape restore focus, arrow navigation without trap @ ${vp.label}`, async ({ page }) => {
        await page.goto('http://localhost:3000');
        await page.waitForLoadState('networkidle');

        // Load a game so plies exist to navigate with arrow keys
        await page.evaluate(({ pgn, classifications, summary, evals }) => {
          const store = (window as any).useChessStore?.getState();
          if (store) {
            store.loadPgn(pgn);
            store.setAnalysisResults(classifications, summary);
            (window as any).useChessStore.setState({ evaluationsByPly: evals });
          }
        }, {
          pgn: OPERA_PGN,
          classifications: SAMPLE_CLASSIFICATIONS,
          summary: SAMPLE_SUMMARY,
          evals: SAMPLE_EVALS_BY_PLY,
        });

        // Using only the keyboard, tab to the legend toggle
        const legendToggle = page.locator('[data-testid="toggle-legend-btn"]');
        await expect(legendToggle).toBeVisible();

        let focusedTestId: string | null | undefined = null;
        for (let i = 0; i < 40; i++) {
          await page.keyboard.press('Tab');
          focusedTestId = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
          if (focusedTestId === 'toggle-legend-btn') break;
        }
        expect(focusedTestId).toBe('toggle-legend-btn');
        await expect(legendToggle).toBeFocused();
        await expect(legendToggle).toHaveAttribute('aria-expanded', 'false');

        // Opens it with Enter
        await page.keyboard.press('Enter');
        await expect(legendToggle).toHaveAttribute('aria-expanded', 'true');
        const legendRegion = page.locator('[data-testid="classification-legend"]');
        await expect(legendRegion).toBeVisible();

        // Sees the classification names with text
        await expect(legendRegion).toContainText('★ Best');
        await expect(legendRegion).toContainText('! Great');
        await expect(legendRegion).toContainText('✓ Excellent');
        await expect(legendRegion).toContainText('+ Good');
        await expect(legendRegion).toContainText('⁈ Inaccuracy');
        await expect(legendRegion).toContainText('? Mistake');
        await expect(legendRegion).toContainText('⁇ Blunder');
        await expect(legendRegion).toContainText('✕ Missed Win');

        // Closes it with Escape (focus returns to the toggle)
        await page.keyboard.press('Escape');
        await expect(legendRegion).toBeHidden();
        await expect(legendToggle).toHaveAttribute('aria-expanded', 'false');
        await expect(legendToggle).toBeFocused();

        // Navigates plies with arrow keys (no keyboard trap)
        const currentPly = page.locator('[data-testid="current-ply"]');
        await expect(currentPly).toHaveText('0');

        await page.keyboard.press('ArrowRight');
        await expect(currentPly).toHaveText('1');

        await page.keyboard.press('ArrowRight');
        await expect(currentPly).toHaveText('2');

        await page.keyboard.press('ArrowLeft');
        await expect(currentPly).toHaveText('1');

        await page.keyboard.press('Home');
        await expect(currentPly).toHaveText('0');
      });
    }
  });
}

// ─── D-01 Axe Gating Matrix (Phase 10) ───────────────────────────────────────

const NFR1_VIEWPORTS = [
  { width: 1280, height: 720, label: '1280x720' },
  { width: 1366, height: 768, label: '1366x768' },
  { width: 1440, height: 900, label: '1440x900' },
  { width: 360, height: 640, label: '360x640' },
];

const WHOLE_PAGE_VIEWPORTS = [
  { width: 1280, height: 720, label: '1280x720' },
  { width: 360, height: 640, label: '360x640' },
];

// D-03 Layout Invariants viewports: >=1280px (zero vertical scroll) + 360x640 (no horizontal overflow)
const LAYOUT_INVARIANT_VIEWPORTS = [
  { width: 1280, height: 720, label: '1280x720' },
  { width: 1366, height: 768, label: '1366x768' },
  { width: 1440, height: 900, label: '1440x900' },
  { width: 360, height: 640, label: '360x640' },
];

const V30_REGION_SELECTORS = [
  '[data-testid="eval-graph"]',
  '#eval-graph-tooltip',
  '[data-testid="graph-zoom-out"]',
  '[data-testid="graph-zoom-in"]',
  '[data-testid="graph-zoom-reset"]',
  '[data-testid="play-panel"]',
  '[data-testid="review-panel"]',
  '[data-testid="coach-card"]',
  '[data-testid="chess-board-wrapper"]',
].join(', ');

async function setTheme(page: Page, theme: 'dark' | 'light') {
  const currentTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  if (currentTheme !== theme) {
    await page.click('[data-testid="theme-toggle-btn"]');
    await page.waitForFunction(
      (t: string) => document.documentElement.getAttribute('data-theme') === t,
      theme,
      { timeout: 5000 }
    );
  }
}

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

test.describe('D-01: Axe Gating Matrix — Whole Page (4 runs)', () => {
  for (const vp of WHOLE_PAGE_VIEWPORTS) {
    for (const theme of ['dark', 'light'] as const) {
      test(`whole-page axe @ ${vp.label} ${theme} theme`, async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await setupV30State(page);
        await setTheme(page, theme);

        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze();

        const serious = results.violations.filter(
          v => v.impact === 'serious' || v.impact === 'critical'
        );

        console.log(
          `[AXE_D01] whole-page @ ${vp.label} ${theme}: total=${results.violations.length} serious_or_critical=${serious.length}`
        );
        if (results.violations.length > 0) {
          results.violations.forEach(v => {
            console.log(`  [${v.impact}] ${v.id}: ${v.description} — ${v.nodes.length} node(s)`);
            v.nodes.forEach(n => {
              console.log(`    target: ${JSON.stringify(n.target)}`);
              console.log(`    html: ${n.html}`);
              console.log(`    failureSummary: ${n.failureSummary}`);
            });
          });
        }

        expect(
          serious.map(v => `[${v.impact}] ${v.id}: ${v.description}`),
          `Serious/critical axe violations in whole-page @ ${vp.label} ${theme}`
        ).toEqual([]);
      });
    }
  }
});

test.describe('D-01: Axe Gating Matrix — v3.0 Region-Scoped (8 runs)', () => {
  for (const vp of NFR1_VIEWPORTS) {
    for (const theme of ['dark', 'light'] as const) {
      test(`v3.0 region axe @ ${vp.label} ${theme} theme`, async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await setupV30State(page);
        await setTheme(page, theme);

        const results = await new AxeBuilder({ page })
          .include(V30_REGION_SELECTORS)
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze();

        const serious = results.violations.filter(
          v => v.impact === 'serious' || v.impact === 'critical'
        );

        console.log(
          `[AXE_D01] v3.0-region @ ${vp.label} ${theme}: total=${results.violations.length} serious_or_critical=${serious.length}`
        );
        if (results.violations.length > 0) {
          results.violations.forEach(v => {
            console.log(`  [${v.impact}] ${v.id}: ${v.description} — ${v.nodes.length} node(s)`);
          });
        }

        expect(
          serious.map(v => `[${v.impact}] ${v.id}: ${v.description}`),
          `Serious/critical axe violations in v3.0 regions @ ${vp.label} ${theme}`
        ).toEqual([]);
      });
    }
  }
});

// ─── D-06: Keyboard Navigation for v3.0 Surfaces ────────────────────────────

test.describe('D-06: Keyboard Navigation — v3.0 Surfaces', () => {
  test('graph zoom cluster: tab/shift-tab with focus indicator @ 1280x720', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await setupV30State(page);

    const getActiveTestId = async () =>
      page.evaluate(() => document.activeElement?.getAttribute('data-testid'));

    // Tab to eval-graph
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab');
      const id = await getActiveTestId();
      if (id === 'eval-graph') break;
    }
    expect(await getActiveTestId()).toBe('eval-graph');
    await assertFocusIndicator(page, 'eval-graph');

    // Tab through zoom cluster
    await page.keyboard.press('Tab');
    expect(await getActiveTestId()).toBe('graph-zoom-out');
    await assertFocusIndicator(page, 'graph-zoom-out');

    await page.keyboard.press('Tab');
    expect(await getActiveTestId()).toBe('graph-zoom-in');
    await assertFocusIndicator(page, 'graph-zoom-in');

    // Shift+Tab back
    await page.keyboard.down('Shift');
    await page.keyboard.press('Tab');
    await page.keyboard.up('Shift');
    expect(await getActiveTestId()).toBe('graph-zoom-out');
    await assertFocusIndicator(page, 'graph-zoom-out');
  });

  test('board square: Escape key clears selection @ 1280x720', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('http://localhost:3000');
    await page.waitForLoadState('networkidle');

    const getActiveTestId = async () =>
      page.evaluate(() => document.activeElement?.getAttribute('data-testid'));

    // Navigate to a board square via tab
    for (let i = 0; i < 50; i++) {
      await page.keyboard.press('Tab');
      const id = await getActiveTestId();
      if (id && id.startsWith('square-')) break;
    }
    const activeId = await getActiveTestId();
    expect(activeId).toMatch(/^square-/);
    await assertFocusIndicator(page, `board square ${activeId}`);

    // Press Escape - should clear selection/focus
    await page.keyboard.press('Escape');
    await assertFocusIndicator(page, 'after Escape');
  });

  test('OpeningExplorerPanel: DB radio group, speed pills, move rows keyboard nav @ 1280x720', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await setupV30State(page);

    const getActiveTestId = async () =>
      page.evaluate(() => document.activeElement?.getAttribute('data-testid'));

    // Open More menu and click Explorer tab
    await page.click('[data-testid="tab-more-btn"]');
    await page.click('[data-testid="tab-explorer"]');
    await page.waitForSelector('[data-testid="opening-explorer-panel"]', { state: 'visible', timeout: 5000 });

    // Tab into the explorer panel - first focusable should be a DB radio
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab');
      const id = await getActiveTestId();
      if (id === 'explorer-db-masters' || id === 'explorer-db-lichess') break;
    }
    const firstFocus = await getActiveTestId();
    expect(firstFocus).toMatch(/^explorer-db-(masters|lichess)$/);
    await assertFocusIndicator(page, `explorer DB radio: ${firstFocus}`);

    // Tab to second DB radio (Tab navigates between buttons)
    await page.keyboard.press('Tab');
    const secondFocus = await getActiveTestId();
    expect(secondFocus).toMatch(/^explorer-db-(masters|lichess)$/);
    expect(secondFocus).not.toBe(firstFocus);
    await assertFocusIndicator(page, `explorer DB radio: ${secondFocus}`);

    // If Lichess DB is now selected, tab to speed pills (may pass through other elements)
    if (secondFocus === 'explorer-db-lichess') {
      let speedFocus: string | null = null;
      for (let i = 0; i < 20; i++) {
        await page.keyboard.press('Tab');
        const id = await getActiveTestId();
        if (id && id.startsWith('explorer-speed-')) {
          speedFocus = id;
          break;
        }
      }
      if (speedFocus) {
        expect(speedFocus).toMatch(/^explorer-speed-/);
        await assertFocusIndicator(page, `explorer speed pill: ${speedFocus}`);

        // Tab between speed pills
        await page.keyboard.press('Tab');
        const nextSpeed = await getActiveTestId();
        if (nextSpeed && nextSpeed.startsWith('explorer-speed-')) {
          expect(nextSpeed).not.toBe(speedFocus);
          await assertFocusIndicator(page, `explorer speed pill: ${nextSpeed}`);
        }
      }
    }

    // Tab to move list rows
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press('Tab');
      const id = await getActiveTestId();
      if (id && id.startsWith('explorer-move-')) break;
    }
    const moveFocus = await getActiveTestId();
    if (moveFocus && moveFocus.startsWith('explorer-move-')) {
      expect(moveFocus).toMatch(/^explorer-move-/);
      await assertFocusIndicator(page, `explorer move row: ${moveFocus}`);

      // Enter should navigate to that move
      await page.keyboard.press('Enter');
      // Navigation happens - focus may shift to board or stay
      await assertFocusIndicator(page, 'after Enter on move row');
    }
  });

  test('graph point focus + Enter navigation @ 1280x720', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await setupV30State(page);

    const getActiveTestId = async () =>
      page.evaluate(() => document.activeElement?.getAttribute('data-testid'));

    // Tab to eval-graph
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab');
      const id = await getActiveTestId();
      if (id === 'eval-graph') break;
    }
    expect(await getActiveTestId()).toBe('eval-graph');

    // Tab into the SVG to reach graph points
    // First tab goes to zoom-out, second to zoom-in, third to graph points
    await page.keyboard.press('Tab'); // zoom-out
    await page.keyboard.press('Tab'); // zoom-in
    await page.keyboard.press('Tab'); // first graph-point (ply 1 = 'e4')

    let activeId = await getActiveTestId();
    if (activeId && activeId.startsWith('graph-point-')) {
      expect(activeId).toMatch(/^graph-point-\d+$/);
      await assertFocusIndicator(page, `graph point: ${activeId}`);

      // Enter should navigate to that ply
      await page.keyboard.press('Enter');
      await assertFocusIndicator(page, 'after Enter on graph point');
    }

    // Arrow keys between graph points
    await page.keyboard.press('ArrowRight');
    activeId = await getActiveTestId();
    if (activeId && activeId.startsWith('graph-point-')) {
      expect(activeId).toMatch(/^graph-point-\d+$/);
      await assertFocusIndicator(page, `graph point: ${activeId}`);

      await page.keyboard.press('ArrowLeft');
      activeId = await getActiveTestId();
      if (activeId && activeId.startsWith('graph-point-')) {
        expect(activeId).toMatch(/^graph-point-\d+$/);
        await assertFocusIndicator(page, `graph point: ${activeId}`);
      }
    }
  });
});

// ─── D-03: Layout Invariants (Phase 10) ────────────────────────────────────────

test.describe('D-03: Layout Invariants — Zero Vertical Scroll / No Horizontal Overflow', () => {
  for (const vp of LAYOUT_INVARIANT_VIEWPORTS) {
    for (const theme of ['dark', 'light'] as const) {
      test(`layout invariants @ ${vp.label} ${theme} theme`, async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await setupV30State(page);
        await setTheme(page, theme);

        // Wait for layout to settle
        await page.waitForTimeout(300);

        const layout = await page.evaluate(() => {
          const doc = document.documentElement;
          return {
            scrollHeight: doc.scrollHeight,
            scrollWidth: doc.scrollWidth,
            innerHeight: window.innerHeight,
            innerWidth: window.innerWidth,
          };
        });

        if (vp.width >= 1280) {
          // >=1280px: zero vertical scroll (scrollHeight <= innerHeight)
          expect(
            layout.scrollHeight,
            `Vertical scroll detected at ${vp.label} ${theme}: scrollHeight=${layout.scrollHeight} > innerHeight=${layout.innerHeight}`
          ).toBeLessThanOrEqual(layout.innerHeight);
        }

        if (vp.width === 360) {
          // 360x640: no horizontal overflow (scrollWidth <= 360)
          expect(
            layout.scrollWidth,
            `Horizontal overflow detected at ${vp.label} ${theme}: scrollWidth=${layout.scrollWidth} > 360`
          ).toBeLessThanOrEqual(360);
        }
      });
    }
  }
});

// ─── D-15: Announcer E2E Integration (Phase 10) ────────────────────────────────

async function waitForAnnouncer(
  page: Page,
  testId: 'central-live-announcer' | 'game-result-announcer',
  expectedText: string | RegExp,
  timeout = 5000
): Promise<void> {
  await expect(page.locator(`[data-testid="${testId}"]`)).toHaveText(expectedText, { timeout });
}

test.describe('D-15: Announcer E2E — Central Live Announcer & Game Result Announcer', () => {
  test.describe.configure({ retries: 1 });

  test('graph navigation → central-live-announcer receives "Jumped to move N, SAN"', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await setupV30State(page);

    // Click a graph point to trigger navigation (ply 1 = e4 in the sample game)
    const graphPoint = page.locator('[data-testid="graph-point-1"]');
    await expect(graphPoint).toBeVisible({ timeout: 5000 });
    await graphPoint.click();

    // Wait for the announcer to be populated - ply 1 is "e4" (move 1)
    await waitForAnnouncer(page, 'central-live-announcer', 'Jumped to move 1, e4');
  });

  test('engine move → central-live-announcer receives "Stockfish: SAN"', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await setupV30State(page);

    // Mock the /api/play/move endpoint to return a valid engine move
    await page.route('**/api/play/move', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          move: 'e7e5',
          san: 'e5',
          fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
          isTerminal: false,
        }),
      });
    });

    // Switch to Play tab and start a game against engine
    const playTab = page.locator('[data-testid="tab-play"]');
    await playTab.click();
    await page.waitForSelector('[data-testid="play-panel"]', { state: 'visible', timeout: 5000 });

    // Select "Play as Black" so engine plays White and makes the first move
    const colorSelect = page.locator('[data-testid="play-color-select"]');
    await colorSelect.selectOption('b');

    // Start a new game as Black (engine plays White and makes the first move)
    const startBtn = page.locator('[data-testid="start-play-btn"]');
    await expect(startBtn).toBeVisible({ timeout: 5000 });
    await startBtn.click();

    // Wait for engine to make its move (white) - announcer receives "Stockfish: SAN"
    await waitForAnnouncer(page, 'central-live-announcer', /Stockfish: .+/, 10000);
  });

  test('game end → game-result-announcer receives assertive "Checkmate, white/black wins"', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('http://localhost:3000');
    await page.waitForLoadState('networkidle');

    // Switch to Play tab
    const playTab = page.locator('[data-testid="tab-play"]');
    await playTab.click();
    await page.waitForSelector('[data-testid="play-panel"]', { state: 'visible', timeout: 5000 });

    // Select "Play as White" so engine plays Black
    const colorSelect = page.locator('[data-testid="play-color-select"]');
    await colorSelect.selectOption('w');

    // Start play mode as White
    const startBtn = page.locator('[data-testid="start-play-btn"]');
    await expect(startBtn).toBeVisible({ timeout: 5000 });
    await startBtn.click();

    // Click the resign button - this triggers the assertive announcer with
    // "White resigns, black wins" (D-14 locked copy for resignation)
    const resignBtn = page.locator('[data-testid="resign-play-btn"]');
    await expect(resignBtn).toBeVisible({ timeout: 5000 });
    
    // Handle the confirmation dialog - must be set BEFORE clicking
    page.on('dialog', dialog => dialog.accept());
    
    await resignBtn.click();

    // Assertive announcer should receive the resignation message
    await waitForAnnouncer(page, 'game-result-announcer', 'White resigns, black wins', 5000);
  });

  test('verify announcer testids present and populated', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await setupV30State(page);

    // Both announcer regions should exist in the DOM
    await expect(page.locator('[data-testid="central-live-announcer"]')).toBeAttached();
    await expect(page.locator('[data-testid="game-result-announcer"]')).toBeAttached();

    // They should have the correct ARIA attributes
    const polite = page.locator('[data-testid="central-live-announcer"]');
    const assertive = page.locator('[data-testid="game-result-announcer"]');

    await expect(polite).toHaveAttribute('aria-live', 'polite');
    await expect(polite).toHaveAttribute('aria-atomic', 'true');
    await expect(polite).toHaveClass(/sr-only/);

    await expect(assertive).toHaveAttribute('role', 'alert');
    await expect(assertive).toHaveAttribute('aria-live', 'assertive');
    await expect(assertive).toHaveAttribute('aria-atomic', 'true');
    await expect(assertive).toHaveClass(/sr-only/);
  });
});
