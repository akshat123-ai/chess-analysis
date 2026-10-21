import { test, expect } from '@playwright/test';

const TAB_LABELS: Record<string, string> = {
  summary: 'Summary',
  lines: 'Lines',
  play: 'Play',
  import: 'Import',
  inputs: 'Inputs',
  engine: 'Engine',
  details: 'Details',
  analysis: 'Full Analysis',
};

const ALL_TABS = ['summary', 'lines', 'play', 'import', 'inputs', 'engine', 'details', 'analysis'];
const PRIMARY_TABS = ['summary', 'lines', 'play', 'import', 'inputs'];
const MORE_TABS = ['engine', 'details', 'analysis'];

test.describe('Prompt E Defect Fixes Suite (F1 - F10)', () => {
  test('F1: Active tab label is never truncated (scrollWidth <= clientWidth, no text-overflow: ellipsis) across panel widths 360, 420, 480, 525 px for all 8 tabs', async ({ page }) => {
    await page.goto('http://localhost:3000');
    await page.waitForLoadState('networkidle');

    const panelWidths = [360, 420, 480, 525];

    for (const width of panelWidths) {
      // Set panel width explicitly
      await page.evaluate((w) => {
        const panel = document.querySelector('.side-panel-tabs') as HTMLElement;
        if (panel) {
          panel.style.width = `${w}px`;
          panel.style.maxWidth = `${w}px`;
          panel.style.minWidth = `${w}px`;
        }
      }, width);

      // Give ResizeObserver and layout a moment to settle
      await page.waitForTimeout(50);

      for (const tab of ALL_TABS) {
        // Activate tab
        const isPrimary = PRIMARY_TABS.includes(tab);
        if (isPrimary) {
          await page.click(`[data-testid="tab-${tab}"]`);
        } else {
          // Open more menu and click
          const moreBtn = page.locator('[data-testid="tab-more-btn"], [data-testid^="tab-"]');
          await page.click('[data-testid="tab-more-btn"], .tab-more-btn');
          await page.click(`[data-testid="tab-more-menu"] [data-testid="tab-${tab}"], [data-testid="tab-more-menu"] [data-testid="more-item-${tab}"]`);
        }

        // Verify active button
        const activeBtn = page.locator('.side-panel-tab-bar [aria-selected="true"]');
        await expect(activeBtn).toBeVisible();

        // Verify active label inside the active tab slot
        const activeLabel = activeBtn.locator('.tab-label');
        await expect(activeLabel).toBeVisible();
        await expect(activeLabel).toHaveText(TAB_LABELS[tab]);

        // Assert scrollWidth <= clientWidth and text-overflow is not ellipsis
        const metrics = await activeLabel.evaluate((el) => {
          const style = window.getComputedStyle(el);
          return {
            scrollWidth: el.scrollWidth,
            clientWidth: el.clientWidth,
            textOverflow: style.textOverflow,
          };
        });

        expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
        expect(metrics.textOverflow).not.toBe('ellipsis');
      }
    }
  });

  test('F2: Tab bar discoverability - icon+text on primary tabs at >= 440px, More menu contains engine/details/analysis, icon-only below 440px', async ({ page }) => {
    // 1. Test at desktop viewports 1912, 1366, 1024 px: primary tabs have visible text, More menu lists secondary tabs
    const desktopViewports = [
      { width: 1912, height: 877 },
      { width: 1366, height: 590 },
      { width: 1024, height: 700 },
    ];

    for (const vp of desktopViewports) {
      await page.setViewportSize(vp);
      await page.goto('http://localhost:3000');
      await page.waitForLoadState('networkidle');

      const info = await page.evaluate(() => {
        const bar = document.querySelector('.side-panel-tab-bar');
        const tabs = document.querySelector('.side-panel-tabs');
        const linesLabel = document.querySelector('[data-testid="tab-lines"] .tab-label');
        return {
          barWidth: bar ? bar.getBoundingClientRect().width : null,
          tabsWidth: tabs ? tabs.getBoundingClientRect().width : null,
          compactAttr: bar ? bar.getAttribute('data-compact-tabs') : null,
          linesDisplay: linesLabel ? window.getComputedStyle(linesLabel).display : null,
        };
      });
      console.log('F2 Metrics at', vp.width, info);

      // Verify all primary tabs have visible text labels
      for (const t of PRIMARY_TABS) {
        const label = page.locator(`[data-testid="tab-${t}"] .tab-label`);
        await expect(label).toBeVisible();
        await expect(label).toHaveText(TAB_LABELS[t]);
      }

      // Open More menu and verify Engine, Details, Full Analysis are listed with text
      await page.click('[data-testid="tab-more-btn"]');
      const moreMenu = page.locator('[data-testid="tab-more-menu"]');
      await expect(moreMenu).toBeVisible();

      for (const t of MORE_TABS) {
        const item = moreMenu.locator(`[data-testid="tab-${t}"]`);
        await expect(item).toBeVisible();
        await expect(item).toContainText(TAB_LABELS[t]);
      }

      // Close menu
      await page.click('[data-testid="tab-more-btn"]');
      await expect(moreMenu).not.toBeVisible();
    }

    // 2. Below 440px (e.g. 390px viewport): inactive tabs are icon-only (tab-label hidden), active has label
    await page.setViewportSize({ width: 390, height: 700 });
    await page.goto('http://localhost:3000');
    await page.waitForLoadState('networkidle');

    // Summary is active on initial load
    const activeSummaryLabel = page.locator('[data-testid="tab-summary"] .tab-label');
    await expect(activeSummaryLabel).toBeVisible();

    // Inactive tabs have hidden labels below 440px
    const inactiveLinesLabel = page.locator('[data-testid="tab-lines"] .tab-label');
    await expect(inactiveLinesLabel).toBeHidden();

    // Inactive tabs retain accessible tooltips and aria-labels
    const linesBtn = page.locator('[data-testid="tab-lines"]');
    await expect(linesBtn).toHaveAttribute('aria-label', 'Lines panel tab');
    await expect(linesBtn).toHaveAttribute('title', 'Lines');

    // 3. More button displays the active tab name when active tab lives inside it
    await page.click('.tab-more-btn, [data-testid="tab-more-btn"]');
    await page.click('[data-testid="tab-more-menu"] [data-testid="tab-engine"]');

    // Active tab is now Engine: More button displays "Engine" with icon
    const activeEngineInMore = page.locator('.side-panel-tab-bar [aria-selected="true"]');
    await expect(activeEngineInMore).toBeVisible();
    await expect(activeEngineInMore.locator('.tab-label')).toHaveText('Engine');

    // Arrow key navigation from active Engine tab works smoothly
    await activeEngineInMore.focus();
    await page.keyboard.press('ArrowRight'); // Details
    const activeDetails = page.locator('.side-panel-tab-bar [aria-selected="true"]');
    await expect(activeDetails.locator('.tab-label')).toHaveText('Details');

    await page.keyboard.press('ArrowRight'); // Inputs
    const activeInputs = page.locator('[data-testid="tab-inputs"]');
    await expect(activeInputs).toHaveAttribute('aria-selected', 'true');
  });
});
