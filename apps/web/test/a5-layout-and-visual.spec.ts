import { test, expect } from './fixtures';
import path from 'path';
import fs from 'fs';

const SCREENS_DIR = path.resolve(__dirname, '../../../docs/evidence/screens');

/**
 * Drive the app to a known colour theme. The store defaults to the light palette
 * when nothing is persisted, so screenshot tests must assert the root
 * `data-theme` attribute instead of assuming a particular starting palette.
 */
async function ensureTheme(page: import('@playwright/test').Page, theme: 'dark' | 'light') {
  await page.waitForSelector('[data-testid="theme-toggle-btn"]', { state: 'visible' });
  for (let attempt = 0; attempt < 2; attempt++) {
    const current = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    if (current === theme) break;
    await page.click('[data-testid="theme-toggle-btn"]');
    await page.waitForFunction((target) => document.documentElement.getAttribute('data-theme') === target, theme);
  }
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
}


const REAL_WINDOW_VIEWPORTS = [
  { name: '1920x876', width: 1920, height: 876, isDesktop: true },
  { name: '1536x650', width: 1536, height: 650, isDesktop: true },
  { name: '1366x590', width: 1366, height: 590, isDesktop: true },
  { name: '1280x600', width: 1280, height: 600, isDesktop: true },
  { name: '1100x650', width: 1100, height: 650, isDesktop: true },
  { name: '1024x700', width: 1024, height: 700, isDesktop: false },
  { name: '820x1100', width: 820, height: 1100, isDesktop: false },
  { name: '390x700', width: 390, height: 700, isDesktop: false },
  { name: '360x600', width: 360, height: 600, isDesktop: false },
];

test.describe('A5: Real-Window Layout Assertions across 9 Viewports', () => {
  test.beforeAll(() => {
    if (!fs.existsSync(SCREENS_DIR)) {
      fs.mkdirSync(SCREENS_DIR, { recursive: true });
    }
  });

  for (const vp of REAL_WINDOW_VIEWPORTS) {
    test(`Layout verification at ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('[data-testid="chessboard"]', { state: 'visible' });
      await page.waitForTimeout(300);

      const metrics = await page.evaluate(() => {
        const doc = document.documentElement;
        const innerW = window.innerWidth;
        const innerH = window.innerHeight;
        const scrollW = doc.scrollWidth;
        const scrollH = doc.scrollHeight;

        const boardEl = document.querySelector('[data-testid="chessboard"]');
        const boardSection = document.querySelector('.board-section');
        const panelSection = document.querySelector('.side-panels-section');
        const topStrip = document.querySelector('[data-testid="player-strip-top"]');
        const bottomStrip = document.querySelector('[data-testid="player-strip-bottom"]');
        const toolbar = document.querySelector('[data-testid="board-toolbar"]');

        const boardRect = boardEl?.getBoundingClientRect();
        const panelRect = panelSection?.getBoundingClientRect();
        const topRect = topStrip?.getBoundingClientRect();
        const bottomRect = bottomStrip?.getBoundingClientRect();
        const toolbarRect = toolbar?.getBoundingClientRect();

        // Check all 64 squares
        const squares = Array.from(document.querySelectorAll('[data-testid^="square-"]'));
        const squareBoxes = squares.map((sq) => {
          const r = sq.getBoundingClientRect();
          const inside = r.top >= -1 && r.bottom <= innerH + 1 && r.left >= -1 && r.right <= innerW + 1;
          return { id: sq.getAttribute('data-testid'), inside, top: r.top, bottom: r.bottom, left: r.left, right: r.right };
        });

        const allSquaresInside = squareBoxes.every((s) => s.inside);

        let boardToPanelGap: number | null = null;
        if (boardRect && panelRect) {
          boardToPanelGap = Math.round(panelRect.left - boardRect.right);
        }

        return {
          innerW,
          innerH,
          scrollW,
          scrollH,
          hasHorizScroll: scrollW > innerW,
          hasVertScroll: scrollH > innerH + 1,
          allSquaresInside,
          squareCount: squares.length,
          topStripInside: topRect ? topRect.top >= 0 && topRect.bottom <= innerH : false,
          bottomStripInside: bottomRect ? bottomRect.top >= 0 && bottomRect.bottom <= innerH : false,
          toolbarInside: toolbarRect ? toolbarRect.top >= 0 && toolbarRect.bottom <= innerH : false,
          boardRect: boardRect ? { left: boardRect.left, right: boardRect.right, top: boardRect.top, bottom: boardRect.bottom, w: boardRect.width, h: boardRect.height } : null,
          panelRect: panelRect ? { left: panelRect.left, right: panelRect.right, top: panelRect.top, bottom: panelRect.bottom } : null,
          boardToPanelGap,
          boardSectionRect: boardSection?.getBoundingClientRect(),
        };
      });

      console.log('1920x876 metrics:', JSON.stringify({
        boardRect: metrics.boardRect,
        panelRect: metrics.panelRect,
        boardSectionRect: metrics.boardSectionRect,
        boardToPanelGap: metrics.boardToPanelGap,
      }, null, 2));

      // 1. No horizontal scroll
      expect(metrics.hasHorizScroll).toBe(false);

      // 2. For widths >= 1100 and heights >= 560
      if (vp.width >= 1100 && vp.height >= 560) {
        // No vertical scroll
        expect(metrics.hasVertScroll).toBe(false);

        // All 64 squares inside viewport
        expect(metrics.squareCount).toBe(64);
        expect(metrics.allSquaresInside).toBe(true);

        // Both player strips and toolbar inside viewport
        expect(metrics.topStripInside).toBe(true);
        expect(metrics.bottomStripInside).toBe(true);
        expect(metrics.toolbarInside).toBe(true);

        // Board column and panel column do not overlap
        expect(metrics.boardRect).not.toBeNull();
        expect(metrics.panelRect).not.toBeNull();
        if (metrics.boardRect && metrics.panelRect) {
          expect(metrics.boardRect.right).toBeLessThanOrEqual(metrics.panelRect.left + 1);
        }
      }

      // 3. Gap between board and panel column is <= 64px at 1920 width
      if (vp.width === 1920) {
        expect(metrics.boardToPanelGap).not.toBeNull();
        expect(metrics.boardToPanelGap!).toBeLessThanOrEqual(64);
      }

      // Save screenshot for evidence
      const screenPath = path.join(SCREENS_DIR, `after-${vp.name}.png`);
      await page.screenshot({ path: screenPath });
    });
  }
});

test.describe('A5: Screenshot Baselines & Visual Checks', () => {
  const SCREENSHOT_VIEWPORTS = [
    { name: '1920x876', width: 1920, height: 876 },
    { name: '1366x590', width: 1366, height: 590 },
    { name: '1024x700', width: 1024, height: 700 },
    { name: '820x1100', width: 820, height: 1100 },
    { name: '390x700', width: 390, height: 700 },
  ];

  for (const vp of SCREENSHOT_VIEWPORTS) {
    test(`Baseline Dark Theme at ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('[data-testid="chessboard"]', { state: 'visible' });
      await page.waitForTimeout(300);
      await ensureTheme(page, 'dark');

      await expect(page).toHaveScreenshot(`baseline-dark-${vp.name}.png`, {
        maxDiffPixelRatio: 0.02,
        animations: 'disabled',
        mask: [page.locator('[data-testid="eval-score"]'), page.locator('.eval-graph-wrapper'), page.locator('[data-testid="win-chance-fill"]')],
      });
    });

    test(`Baseline Light Theme at ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('[data-testid="chessboard"]', { state: 'visible' });
      await ensureTheme(page, 'light');

      await expect(page).toHaveScreenshot(`baseline-light-${vp.name}.png`, {
        maxDiffPixelRatio: 0.02,
        animations: 'disabled',
        mask: [page.locator('[data-testid="eval-score"]'), page.locator('.eval-graph-wrapper'), page.locator('[data-testid="win-chance-fill"]')],
      });
    });
  }

  test('Selected-piece state screenshot', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 590 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="square-e2"]', { state: 'visible' });

    // Click square-e2
    await page.click('[data-testid="square-e2"]');
    await expect(page.locator('[data-testid="target-dot"]')).toHaveCount(2);

    await expect(page.locator('[data-testid="chessboard"]')).toHaveScreenshot('selected-piece-e2.png', {
      maxDiffPixelRatio: 0.02,
      animations: 'disabled',
    });
  });

  test('Opera Game analysed state screenshot', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 590 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="fixture-picker-select"]', { state: 'visible' });

    // Load Opera Game fixture
    await page.selectOption('[data-testid="fixture-picker-select"]', 'Opera Game');
    await page.waitForTimeout(400);

    await expect(page).toHaveScreenshot('opera-game-analysed.png', {
      maxDiffPixelRatio: 0.03,
      animations: 'disabled',
      mask: [page.locator('[data-testid="eval-score"]'), page.locator('.eval-graph-wrapper'), page.locator('[data-testid="win-chance-fill"]')],
    });
  });
});

test.describe('B2: Permanent Layout, Contrast, Clipping & Styling Checks across 5 Key Viewports', () => {
  const KEY_VIEWPORTS = [
    { name: '1920x876', width: 1920, height: 876, isDesktop: true },
    { name: '1366x590', width: 1366, height: 590, isDesktop: true },
    { name: '1024x700', width: 1024, height: 700, isDesktop: false },
    { name: '820x1100', width: 820, height: 1100, isDesktop: false },
    { name: '390x700', width: 390, height: 700, isDesktop: false },
  ];

  for (const vp of KEY_VIEWPORTS) {
    test(`Permanent Checks at ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('[data-testid="chessboard"]', { state: 'visible' });

      const auditData = await page.evaluate(() => {
        const bodyStyle = window.getComputedStyle(document.body);
        const bodyFont = bodyStyle.fontFamily.toLowerCase();
        const rootStyle = window.getComputedStyle(document.documentElement);
        const surface0 = rootStyle.getPropertyValue('--surface-0').trim();
        const textPrimary = rootStyle.getPropertyValue('--text-primary').trim();

        // 8x8 grid check
        const boardEl = document.querySelector('.chess-board-aspect');
        const boardStyle = boardEl ? window.getComputedStyle(boardEl) : null;
        const isGrid = boardStyle?.display === 'grid';
        const gridCols = boardStyle?.gridTemplateColumns.split(' ').length;
        const squares = document.querySelectorAll('[data-testid^="square-"]');

        // Clipping check
        const innerH = window.innerHeight;
        const innerW = window.innerWidth;
        const squareBoxes = Array.from(squares).map((sq) => {
          const r = sq.getBoundingClientRect();
          return r.top >= -1 && r.bottom <= innerH + 1 && r.left >= -1 && r.right <= innerW + 1;
        });
        const allSquaresInside = squareBoxes.every(Boolean);

        // Buttons styling
        const buttons = Array.from(document.querySelectorAll('button'));
        const unstyledButtons = buttons.filter((b) => {
          const s = window.getComputedStyle(b);
          return s.fontFamily.toLowerCase().includes('times') || s.borderStyle === 'outset';
        });

        // Margins and whitespace
        const mainContent = document.querySelector('#main-content');
        const mainRect = mainContent?.getBoundingClientRect();
        const leftMargin = mainRect ? mainRect.left : 0;
        const rightMargin = mainRect ? innerW - mainRect.right : 0;
        const marginDiff = Math.abs(leftMargin - rightMargin);

        // Gap between board and panel
        const panel = document.querySelector('.side-panels-section');
        const boardWrap = document.querySelector('.chess-board-wrapper');
        let boardToPanelGap: number | null = null;
        if (panel && boardWrap) {
          boardToPanelGap = Math.round(panel.getBoundingClientRect().left - boardWrap.getBoundingClientRect().right);
        }

        return {
          bodyFont,
          surface0,
          textPrimary,
          isGrid,
          gridCols,
          squareCount: squares.length,
          allSquaresInside,
          unstyledButtonCount: unstyledButtons.length,
          marginDiff,
          boardToPanelGap,
          hasHorizScroll: document.documentElement.scrollWidth > innerW,
          hasVertScroll: document.documentElement.scrollHeight > innerH + 1,
        };
      });

      // 1. Styling active
      expect(auditData.bodyFont).not.toMatch(/^times/i);
      expect(auditData.bodyFont).not.toBe('serif');
      expect(auditData.surface0).not.toBe('');
      expect(auditData.textPrimary).not.toBe('');
      expect(auditData.unstyledButtonCount).toBe(0);

      // 2. 8x8 Grid topology preserved unconditionally
      expect(auditData.isGrid).toBe(true);
      expect(auditData.gridCols).toBe(8);
      expect(auditData.squareCount).toBe(64);

      // 3. No horizontal scroll
      expect(auditData.hasHorizScroll).toBe(false);

      // 4. Desktop bounds and whitespace
      if (vp.isDesktop) {
        expect(auditData.hasVertScroll).toBe(false);
        expect(auditData.allSquaresInside).toBe(true);
        expect(auditData.marginDiff).toBeLessThanOrEqual(24);
        if (vp.width === 1920) {
          expect(auditData.boardToPanelGap).not.toBeNull();
          expect(auditData.boardToPanelGap!).toBeLessThanOrEqual(64);
        }
      }
    });
  }
});
