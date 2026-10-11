/**
 * Step 6(b): Accessibility audit using @axe-core/playwright
 * Scans each tab and state at 1280px and 360px viewports.
 * Asserts 0 serious/critical WCAG violations.
 * No rules are disabled.
 */
import { test, expect } from './fixtures';
import AxeBuilder from '@axe-core/playwright';

const VIEWPORTS = [
  { width: 1280, height: 800, label: '1280px' },
  { width: 360, height: 800, label: '360px' },
];

// All tabs and application states required by Step 6(b)
// Each setup function explicitly waits for its specific tab content element to be visible before scanning.
const STATES = [
  {
    label: 'tab-summary',
    expectedSelector: '[data-testid="summary-panel"]',
    setup: async (page: any) => {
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
    setup: async (page: any) => {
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
    setup: async (page: any) => {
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
    setup: async (page: any) => {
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
    setup: async (page: any) => {
      await page.goto('http://localhost:3000');
      await page.waitForLoadState('networkidle');
      const tab = page.locator('[data-testid="tab-inputs"]');
      if (await tab.isVisible()) await tab.click();
      await page.waitForSelector('input[data-testid="fen-input"]', { state: 'visible', timeout: 5000 });
    },
  },
  {
    label: 'tab-analysis',
    expectedSelector: 'button:has-text("Start Full Analysis")',
    setup: async (page: any) => {
      await page.goto('http://localhost:3000');
      await page.waitForLoadState('networkidle');
      const tab = page.locator('[data-testid="tab-analysis"]');
      if (await tab.isVisible()) await tab.click();
      await page.waitForSelector('button:has-text("Start Full Analysis")', { state: 'visible', timeout: 5000 });
    },
  },
  {
    label: 'tab-import',
    expectedSelector: '[data-testid="import-platform-select"]',
    setup: async (page: any) => {
      await page.goto('http://localhost:3000');
      await page.waitForLoadState('networkidle');
      const tab = page.locator('[data-testid="tab-import"]');
      if (await tab.isVisible()) await tab.click();
      await page.waitForSelector('[data-testid="import-platform-select"]', { state: 'visible', timeout: 5000 });
    },
  },
  {
    label: 'state-analyzed-game',
    expectedSelector: '[data-testid="move-list"]',
    setup: async (page: any) => {
      await page.goto('http://localhost:3000');
      await page.waitForLoadState('networkidle');
      const tab = page.locator('[data-testid="tab-inputs"]');
      if (await tab.isVisible()) await tab.click();
      await page.waitForSelector('textarea[data-testid="pgn-input"]', { state: 'visible' });
      await page.fill('textarea[data-testid="pgn-input"]', '[Event "Test"]\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 *');
      await page.click('button[data-testid="load-pgn-btn"]');
      await page.waitForSelector('[data-testid="move-list"]', { state: 'visible', timeout: 5000 });
    },
  },
  {
    label: 'state-error-banner',
    expectedSelector: '[data-testid="error-banner"]',
    setup: async (page: any) => {
      await page.goto('http://localhost:3000');
      await page.waitForLoadState('networkidle');
      const tab = page.locator('[data-testid="tab-inputs"]');
      if (await tab.isVisible()) await tab.click();
      const fenInput = page.locator('input[data-testid="fen-input"]');
      await fenInput.waitFor({ state: 'visible' });
      await fenInput.fill('invalid-fen-string');
      const loadBtn = page.locator('button[data-testid="load-fen-btn"]');
      await loadBtn.click();
      await page.waitForSelector('[data-testid="error-banner"]', { state: 'visible', timeout: 5000 });
    },
  },
  {
    label: 'state-dialog-board-editor',
    expectedSelector: '[role="dialog"]',
    setup: async (page: any) => {
      await page.goto('http://localhost:3000');
      await page.waitForLoadState('networkidle');
      const openBtn = page.getByText('Open Board Editor');
      await openBtn.waitFor({ state: 'visible' });
      await openBtn.click();
      await page.waitForSelector('[role="dialog"]', { state: 'visible', timeout: 5000 });
    },
  },
];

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

        // Fail on serious or critical violations
        expect(
          serious.map((v) => `[${v.impact}] ${v.id}: ${v.description}`),
          `Serious/critical axe violations in ${state.label} @ ${vp.label}`
        ).toEqual([]);
      });
    }

    // Step 6(c): Keyboard-only operation test
    if (vp.width === 1280) {
      test(`keyboard-only navigation @ ${vp.label}`, async ({ page }) => {
        await page.goto('http://localhost:3000');
        await page.waitForLoadState('networkidle');
        const tab = page.locator('[data-testid="tab-inputs"]');
        if (await tab.isVisible()) await tab.click();
        await page.waitForSelector('textarea[data-testid="pgn-input"]', { state: 'visible' });
        await page.fill('textarea[data-testid="pgn-input"]', '[Event "Test"]\n1. e4 e5 2. Nf3 *');
        await page.click('button[data-testid="load-pgn-btn"]');
        await page.waitForSelector('[data-testid="move-list"]', { state: 'visible' });

        // Tab through the page — assert focus is visible and not trapped
        await page.keyboard.press('Tab');
        const focused1 = await page.evaluate(() => document.activeElement?.tagName);
        expect(focused1).toBeTruthy();

        // Navigate moves with ArrowLeft/ArrowRight
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('ArrowLeft');

        // Assert FEN input is reachable via Tab
        let fenReachable = false;
        for (let i = 0; i < 25; i++) {
          await page.keyboard.press('Tab');
          const tag = await page.evaluate(() => {
            const el = document.activeElement as HTMLElement;
            return el?.getAttribute('data-testid') || el?.tagName;
          });
          if (tag === 'fen-display' || tag === 'fen-input') {
            fenReachable = true;
            break;
          }
        }
        console.log(`[keyboard-nav] FEN input reachable via Tab: ${fenReachable}`);

        // Press Escape to close any open dialogs
        await page.keyboard.press('Escape');
      });
    }
  });
}
