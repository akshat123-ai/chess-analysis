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
      if (await tab.isVisible()) await tab.click();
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
      if (await tab.isVisible()) await tab.click();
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
      if (await tab.isVisible()) await tab.click();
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
      await page.waitForSelector('[data-testid="board-class-badge"]', { state: 'visible', timeout: 5000 });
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
    if (vp.width === 1280) {
      test(`keyboard-only navigation @ ${vp.label}`, async ({ page }) => {
        await page.goto('http://localhost:3000');
        await page.waitForLoadState('networkidle');

        // 1. Initial Tab navigation to Select Fixture and Open Board Editor
        await page.keyboard.press('Tab');
        await assertFocusIndicator(page, 'first tab');

        await page.keyboard.press('Tab');
        const activeEditorBtn = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
        expect(activeEditorBtn).toBe('toggle-board-editor-btn');
        await assertFocusIndicator(page, 'toggle-board-editor-btn');

        // 2. Test Escape closes dialogs and restores focus (Board Editor)
        await page.keyboard.press('Enter'); // Open Board Editor dialog
        await page.waitForSelector('[role="dialog"]', { state: 'visible' });
        await page.keyboard.press('Escape'); // Close via Escape
        await page.waitForSelector('[role="dialog"]', { state: 'detached' });
        const restoredFocus = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
        expect(restoredFocus).toBe('toggle-board-editor-btn');
        await assertFocusIndicator(page, 'focus restored after dialog close');

        // 3. Tab to Flip Board button
        await page.keyboard.press('Tab');
        const flipBtn = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
        expect(flipBtn).toBe('flip-board');
        await assertFocusIndicator(page, 'flip-board');

        // 4. Tab to Board (roving tabindex square e2)
        await page.keyboard.press('Tab');
        const boardSquare = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
        expect(boardSquare).toBe('square-e2');
        await assertFocusIndicator(page, 'square-e2');

        // 5. Arrow keys operate the board roving tabindex
        await page.keyboard.press('ArrowUp');
        const sqE3 = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
        expect(sqE3).toBe('square-e3');
        await assertFocusIndicator(page, 'square-e3');

        await page.keyboard.press('ArrowDown');
        const sqE2 = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
        expect(sqE2).toBe('square-e2');
        await assertFocusIndicator(page, 'square-e2 return');

        // 6. Tab to Eval Graph then Tab Bar (role="tablist")
        await page.keyboard.press('Tab');
        const evalGraphEl = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
        expect(evalGraphEl).toBe('eval-graph');
        await assertFocusIndicator(page, 'eval-graph');

        await page.keyboard.press('Tab');
        const activeTabEl = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
        expect(activeTabEl).toBe('tab-summary');
        await assertFocusIndicator(page, 'tab-summary');

        // 7. Arrow keys operate the tablist
        await page.keyboard.press('ArrowRight'); // Lines
        expect(await page.evaluate(() => document.activeElement?.getAttribute('data-testid'))).toBe('tab-lines');
        await assertFocusIndicator(page, 'tab-lines');

        await page.keyboard.press('ArrowRight'); // Engine
        expect(await page.evaluate(() => document.activeElement?.getAttribute('data-testid'))).toBe('tab-engine');
        await assertFocusIndicator(page, 'tab-engine');

        await page.keyboard.press('ArrowRight'); // Details
        expect(await page.evaluate(() => document.activeElement?.getAttribute('data-testid'))).toBe('tab-details');
        await assertFocusIndicator(page, 'tab-details');

        await page.keyboard.press('ArrowRight'); // Inputs
        expect(await page.evaluate(() => document.activeElement?.getAttribute('data-testid'))).toBe('tab-inputs');
        await assertFocusIndicator(page, 'tab-inputs');

        // Wait for inputs panel to be visible in DOM
        await page.waitForSelector('input[data-testid="fen-input"]', { state: 'visible' });

        // 8. Tab reaches inside Inputs tab: FEN input, load button, PGN textarea, load button
        let fenInputReached = false;
        let fenLoadBtnReached = false;
        let pgnInputReached = false;
        let pgnLoadBtnReached = false;

        for (let i = 0; i < 25; i++) {
          await page.keyboard.press('Tab');
          await assertFocusIndicator(page, `tab through inputs ${i}`);
          const info = await page.evaluate(() => {
            const el = document.activeElement;
            return {
              tag: el?.tagName,
              testId: el?.getAttribute('data-testid'),
              aria: el?.getAttribute('aria-label'),
            };
          });
          console.log(`[tab-through-inputs] ${i}: tag=${info.tag} testId=${info.testId} aria=${info.aria}`);
          if (info.testId === 'fen-input') fenInputReached = true;
          if (info.testId === 'load-fen-btn') fenLoadBtnReached = true;
          if (info.testId === 'pgn-input') pgnInputReached = true;
          if (info.testId === 'load-pgn-btn') {
            pgnLoadBtnReached = true;
            break;
          }
        }

        expect(fenInputReached, 'FEN input reachable via Tab').toBe(true);
        expect(fenLoadBtnReached, 'Load FEN button reachable via Tab').toBe(true);
        expect(pgnInputReached, 'PGN textarea reachable via Tab').toBe(true);
        expect(pgnLoadBtnReached, 'Import PGN button reachable via Tab').toBe(true);

        // 9. Shift+Tab returns (no focus trap)
        let returnedToTablist = false;
        for (let i = 0; i < 25; i++) {
          await page.keyboard.down('Shift');
          await page.keyboard.press('Tab');
          await page.keyboard.up('Shift');
          await assertFocusIndicator(page, `shift-tab return ${i}`);
          const testId = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
          if (testId === 'tab-inputs') {
            returnedToTablist = true;
            break;
          }
        }
        expect(returnedToTablist, 'Shift+Tab returns to tablist without trap').toBe(true);

        // 10. Arrow key to Analysis tab and Tab to start full analysis button
        await page.keyboard.press('ArrowRight'); // Analysis tab
        expect(await page.evaluate(() => document.activeElement?.getAttribute('data-testid'))).toBe('tab-analysis');
        await assertFocusIndicator(page, 'tab-analysis');

        // Wait for analysis panel to be visible in DOM
        await page.waitForSelector('[data-testid="start-full-analysis-btn"]', { state: 'visible' });

        let analysisBtnReached = false;
        for (let i = 0; i < 8; i++) {
          await page.keyboard.press('Tab');
          await assertFocusIndicator(page, `tab to analysis btn ${i}`);
          const testId = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
          if (testId === 'start-full-analysis-btn') {
            analysisBtnReached = true;
            break;
          }
        }
        expect(analysisBtnReached, 'Analysis start button reachable via Tab').toBe(true);

        // 11. Tab further reaches Move List
        let moveListReached = false;
        for (let i = 0; i < 15; i++) {
          await page.keyboard.press('Tab');
          await assertFocusIndicator(page, `tab to move list ${i}`);
          const testId = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
          if (testId === 'move-list' || testId === 'nav-first') {
            moveListReached = true;
            break;
          }
        }
        expect(moveListReached, 'Move list reachable via Tab').toBe(true);

        // 12. Play a full move including promotion purely via keyboard:
        // Set up promotion position via FEN input by keyboard:
        // Shift+Tab back to tab bar
        for (let i = 0; i < 25; i++) {
          await page.keyboard.down('Shift');
          await page.keyboard.press('Tab');
          await page.keyboard.up('Shift');
          const testId = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
          if (testId === 'tab-analysis') break;
        }
        // Arrow to tab-inputs
        await page.keyboard.press('ArrowLeft'); // tab-inputs
        await page.waitForSelector('input[data-testid="fen-input"]', { state: 'visible' });

        // Tab to fen-input
        for (let i = 0; i < 15; i++) {
          await page.keyboard.press('Tab');
          const testId = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
          if (testId === 'fen-input') break;
        }
        // Type promotion FEN: 8/4P3/8/8/8/8/8/k6K w - - 0 1
        await page.keyboard.press('Control+A');
        await page.keyboard.press('Backspace');
        await page.keyboard.type('8/4P3/8/8/8/8/8/k6K w - - 0 1');

        // Tab to load-fen-btn and press Enter
        await page.keyboard.press('Tab');
        expect(await page.evaluate(() => document.activeElement?.getAttribute('data-testid'))).toBe('load-fen-btn');
        await page.keyboard.press('Enter');
        await page.waitForSelector('[data-testid="square-e7"] [data-testid="piece-wp"]', { state: 'visible' });

        // Navigate back to the board via Shift+Tab
        for (let i = 0; i < 25; i++) {
          await page.keyboard.down('Shift');
          await page.keyboard.press('Tab');
          await page.keyboard.up('Shift');
          const testId = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
          if (testId === 'square-e2') break;
        }

        // On board: navigate to square-e7 (where pawn is)
        // From e2: ArrowUp 5 times reaches e7
        for (let i = 0; i < 5; i++) {
          await page.keyboard.press('ArrowUp');
        }
        expect(await page.evaluate(() => document.activeElement?.getAttribute('data-testid'))).toBe('square-e7');
        await assertFocusIndicator(page, 'focused on pawn at e7');

        // Select square e7 via Enter
        await page.keyboard.press('Enter');

        // Navigate to e8 via ArrowUp
        await page.keyboard.press('ArrowUp');
        expect(await page.evaluate(() => document.activeElement?.getAttribute('data-testid'))).toBe('square-e8');
        await assertFocusIndicator(page, 'target square e8');

        // Trigger move to e8 -> opens promotion dialog
        await page.keyboard.press('Enter');
        await page.waitForSelector('[data-testid="promotion-dialog"]', { state: 'visible' });

        // Queen promotion button is auto-focused; verify visible focus
        const activePromo = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
        expect(activePromo).toBe('promotion-q');
        await assertFocusIndicator(page, 'promotion-q active');

        // Select Queen via Enter
        await page.keyboard.press('Enter');
        await page.waitForSelector('[data-testid="promotion-dialog"]', { state: 'detached' });

        // Assert move was played: check node or fen in store
        const playedFen = await page.evaluate(() => {
          const store = (window as any).useChessStore?.getState();
          const node = store?.tree?.root?.children?.[0];
          return node?.uci;
        });
        expect(playedFen).toBe('e7e8q');
      });
    }
  });
}
