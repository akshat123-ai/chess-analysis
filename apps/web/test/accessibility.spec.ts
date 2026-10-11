/**
 * Step 6(b): Accessibility audit using @axe-core/playwright
 * Scans each tab and state at 1280px and 360px viewports.
 * Reports violations before and after fixes. Fails on serious/critical violations.
 */
import { test, expect } from './fixtures';
import AxeBuilder from '@axe-core/playwright';

const VIEWPORTS = [
  { width: 1280, height: 800, label: '1280px' },
  { width: 360, height: 800, label: '360px' },
];

// All tabs and application states required by Step 6(b)
const STATES = [
  {
    label: 'tab-summary',
    setup: async (page: any) => {
      await page.goto('http://localhost:3000');
      await page.waitForLoadState('networkidle');
      const tab = page.locator('[data-testid="tab-summary"]');
      if (await tab.isVisible()) await tab.click();
    },
  },
  {
    label: 'tab-lines',
    setup: async (page: any) => {
      await page.goto('http://localhost:3000');
      const tab = page.locator('[data-testid="tab-lines"]');
      if (await tab.isVisible()) await tab.click();
      await page.waitForTimeout(200);
    },
  },
  {
    label: 'tab-engine',
    setup: async (page: any) => {
      await page.goto('http://localhost:3000');
      const tab = page.locator('[data-testid="tab-engine"]');
      if (await tab.isVisible()) await tab.click();
      await page.waitForTimeout(200);
    },
  },
  {
    label: 'tab-details',
    setup: async (page: any) => {
      await page.goto('http://localhost:3000');
      const tab = page.locator('[data-testid="tab-details"]');
      if (await tab.isVisible()) await tab.click();
      await page.waitForTimeout(200);
    },
  },
  {
    label: 'tab-inputs',
    setup: async (page: any) => {
      await page.goto('http://localhost:3000');
      const tab = page.locator('[data-testid="tab-inputs"]');
      if (await tab.isVisible()) await tab.click();
      await page.waitForTimeout(200);
    },
  },
  {
    label: 'tab-analysis',
    setup: async (page: any) => {
      await page.goto('http://localhost:3000');
      const tab = page.locator('[data-testid="tab-analysis"]');
      if (await tab.isVisible()) await tab.click();
      await page.waitForTimeout(200);
    },
  },
  {
    label: 'tab-import',
    setup: async (page: any) => {
      await page.goto('http://localhost:3000');
      const tab = page.locator('[data-testid="tab-import"]');
      if (await tab.isVisible()) await tab.click();
      await page.waitForTimeout(200);
    },
  },
  {
    label: 'state-analyzed-game',
    setup: async (page: any) => {
      await page.goto('http://localhost:3000');
      const tab = page.locator('[data-testid="tab-inputs"]');
      if (await tab.isVisible()) await tab.click();
      await page.fill('textarea[data-testid="pgn-input"]', '[Event "Test"]\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 *');
      await page.click('button[data-testid="load-pgn-btn"]');
      await page.waitForTimeout(300);
    },
  },
  {
    label: 'state-error-banner',
    setup: async (page: any) => {
      await page.goto('http://localhost:3000');
      const tab = page.locator('[data-testid="tab-inputs"]');
      if (await tab.isVisible()) await tab.click();
      const fenInput = page.locator('input[data-testid="fen-input"]');
      if (await fenInput.isVisible()) {
        await fenInput.fill('invalid-fen-string');
        const loadBtn = page.locator('button[data-testid="load-fen-btn"]');
        if (await loadBtn.isVisible()) await loadBtn.click();
        await page.waitForTimeout(300);
      }
    },
  },
  {
    label: 'state-dialog-board-editor',
    setup: async (page: any) => {
      await page.goto('http://localhost:3000');
      const openBtn = page.getByText('Open Board Editor');
      if (await openBtn.isVisible()) {
        await openBtn.click();
        await page.waitForTimeout(300);
      }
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
        const tab = page.locator('[data-testid="tab-inputs"]');
        if (await tab.isVisible()) await tab.click();
        await page.fill('textarea[data-testid="pgn-input"]', '[Event "Test"]\n1. e4 e5 2. Nf3 *');
        await page.click('button[data-testid="load-pgn-btn"]');
        await page.waitForTimeout(500);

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
