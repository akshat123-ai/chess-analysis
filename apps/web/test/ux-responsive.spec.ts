import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const SCREENS_DIR = path.resolve(__dirname, '../../../docs/evidence/screens');

const VIEWPORTS = [
  { name: '1920x1080', width: 1920, height: 1080, dpr: 1.0, isDesktop: true, isMobile: false },
  { name: '1536x864', width: 1536, height: 864, dpr: 1.25, isDesktop: true, isMobile: false },
  { name: '1366x768', width: 1366, height: 768, dpr: 1.0, isDesktop: true, isMobile: false },
  { name: '1280x720', width: 1280, height: 720, dpr: 1.0, isDesktop: true, isMobile: false },
  { name: '1024x768', width: 1024, height: 768, dpr: 1.0, isDesktop: false, isMobile: false },
  { name: '768x1024', width: 768, height: 1024, dpr: 1.0, isDesktop: false, isMobile: false },
  { name: '390x844', width: 390, height: 844, dpr: 3.0, isDesktop: false, isMobile: true },
];

test.describe('Part 1: Responsive Layout (A1.1 - A1.4)', () => {
  test.beforeAll(() => {
    if (!fs.existsSync(SCREENS_DIR)) {
      fs.mkdirSync(SCREENS_DIR, { recursive: true });
    }
  });

  for (const vp of VIEWPORTS) {
    test(`Viewport ${vp.name} layout compliance & screenshot`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('[data-testid="chess-board"]', { state: 'visible' });

      // Measurements
      const metrics = await page.evaluate(() => {
        const board = document.querySelector('[data-testid="chess-board"]');
        const evalBar = document.querySelector('[data-testid="eval-bar-root"]');
        const moveList = document.querySelector('[data-testid="move-list"]');
        const boardRect = board?.getBoundingClientRect();
        const evalRect = evalBar?.getBoundingClientRect();
        const moveListRect = moveList?.getBoundingClientRect();

        return {
          innerWidth: window.innerWidth,
          innerHeight: window.innerHeight,
          scrollWidth: document.documentElement.scrollWidth,
          scrollHeight: document.documentElement.scrollHeight,
          board: boardRect ? { x: boardRect.x, y: boardRect.y, width: boardRect.width, height: boardRect.height } : null,
          evalBar: evalRect ? { x: evalRect.x, y: evalRect.y, width: evalRect.width, height: evalRect.height } : null,
          moveList: moveListRect ? { x: moveListRect.x, y: moveListRect.y, width: moveListRect.width, height: moveListRect.height } : null,
        };
      });

      expect(metrics.board).not.toBeNull();
      const board = metrics.board!;

      // 1. Assert no horizontal scroll
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);

      // 2. Desktop (>= 1100px width and >= 700px height):
      // assert whole board and eval bar are inside viewport and scrollHeight <= innerHeight + 1
      if (vp.width >= 1100 && vp.height >= 700) {
        expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.innerHeight + 1);
        expect(board.y).toBeGreaterThanOrEqual(0);
        expect(board.y + board.height).toBeLessThanOrEqual(metrics.innerHeight);

        if (metrics.evalBar) {
          expect(metrics.evalBar.y).toBeGreaterThanOrEqual(0);
          expect(metrics.evalBar.y + metrics.evalBar.height).toBeLessThanOrEqual(metrics.innerHeight);
        }
      }

      // 3. Board is square (within 1 px)
      expect(Math.abs(board.width - board.height)).toBeLessThanOrEqual(1.5);

      // 4. Board width bounds:
      // Mobile (< 768px): within 40% to 80% of viewport width
      if (vp.isMobile) {
        expect(board.width).toBeGreaterThanOrEqual(metrics.innerWidth * 0.40);
        expect(board.width).toBeLessThanOrEqual(metrics.innerWidth * 0.80);
      }
      // Desktop: not larger than available height
      if (vp.isDesktop) {
        expect(board.width).toBeLessThanOrEqual(metrics.innerHeight);
      }

      // 5. Panels do not overlap board
      if (metrics.moveList && vp.isDesktop) {
        // Move list is beside the board on wide screens, not overlapping horizontally
        const overlapX = Math.max(0, Math.min(board.x + board.width, metrics.moveList.x + metrics.moveList.width) - Math.max(board.x, metrics.moveList.x));
        const overlapY = Math.max(0, Math.min(board.y + board.height, metrics.moveList.y + metrics.moveList.height) - Math.max(board.y, metrics.moveList.y));
        const hasOverlap = overlapX > 0 && overlapY > 0;
        expect(hasOverlap).toBe(false);
      }

      // 6. Move list is reachable
      const moveListEl = page.locator('[data-testid="move-list"]');
      await expect(moveListEl).toBeAttached();

      // Save after-*.png screenshot
      const screenPath = path.join(SCREENS_DIR, `after-${vp.name}.png`);
      await page.screenshot({ path: screenPath });
      expect(fs.existsSync(screenPath)).toBe(true);
    });
  }

  test('A1.3: Support browser zoom and display scaling (scale 1.0, 1.25, 1.5)', async ({ browser }) => {
    for (const dpr of [1.0, 1.25, 1.5]) {
      const context = await browser.newContext({
        viewport: { width: 1366, height: 768 },
        deviceScaleFactor: dpr,
      });
      const page = await context.newPage();
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('[data-testid="chess-board"]', { state: 'visible' });

      const metrics = await page.evaluate(() => ({
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        scrollWidth: document.documentElement.scrollWidth,
        scrollHeight: document.documentElement.scrollHeight,
      }));

      // Must remain within viewport without horizontal scroll
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
      expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.innerHeight + 1);
      await context.close();
    }
  });

  test('A1.4: Live resize sequence adapts continuously without breaking', async ({ page }) => {
    const sequence = [
      { width: 1920, height: 1080 },
      { width: 1366, height: 768 },
      { width: 1024, height: 768 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1366, height: 768 },
      { width: 1920, height: 1080 },
    ];

    await page.setViewportSize(sequence[0]);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="chess-board"]', { state: 'visible' });

    for (const size of sequence) {
      await page.setViewportSize(size);
      // Give CSS transition/render 1 frame
      await page.waitForTimeout(50);

      const metrics = await page.evaluate(() => {
        const board = document.querySelector('[data-testid="chess-board"]')?.getBoundingClientRect();
        return {
          innerWidth: window.innerWidth,
          innerHeight: window.innerHeight,
          scrollWidth: document.documentElement.scrollWidth,
          scrollHeight: document.documentElement.scrollHeight,
          boardWidth: board?.width ?? 0,
          boardHeight: board?.height ?? 0,
        };
      });

      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
      expect(Math.abs(metrics.boardWidth - metrics.boardHeight)).toBeLessThanOrEqual(1.5);

      if (size.width >= 1100 && size.height >= 700) {
        expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.innerHeight + 1);
      }
      if (size.width < 768) {
        expect(metrics.boardWidth).toBeGreaterThanOrEqual(metrics.innerWidth * 0.40);
        expect(metrics.boardWidth).toBeLessThanOrEqual(metrics.innerWidth * 0.80);
      }
    }
  });
});
