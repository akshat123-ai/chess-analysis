import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const SCREENS_DIR = path.resolve(__dirname, '../../../docs/evidence/screens');

// B1 Viewports:
// 1100x700, 1024x768, 900x700, 820x1180 (tablet portrait), 768x1024, 600x900, 390x844, 360x640, 320x568
const B1_VIEWPORTS = [
  { name: '1100x700', width: 1100, height: 700, type: 'two-column' },
  { name: '1024x768', width: 1024, height: 768, type: 'compact-two-column' },
  { name: '900x700', width: 900, height: 700, type: 'compact-two-column' },
  { name: '820x1180', width: 820, height: 1180, type: 'stacked' },
  { name: '768x1024', width: 768, height: 1024, type: 'stacked' },
  { name: '600x900', width: 600, height: 900, type: 'stacked' },
  { name: '390x844', width: 390, height: 844, type: 'stacked' },
  { name: '360x640', width: 360, height: 640, type: 'stacked' },
  { name: '320x568', width: 320, height: 568, type: 'stacked' },
];

// B2 Large Monitor Viewports:
// 1920x1080, 2560x1440, 1536x864, 1366x768, 1280x720
const B2_VIEWPORTS = [
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '2560x1440', width: 2560, height: 1440 },
  { name: '1536x864', width: 1536, height: 864 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '1280x720', width: 1280, height: 720 },
];

test.describe('Part 1: Responsive Layout & Mid-Size Screens (B1 - B3)', () => {
  test.beforeAll(() => {
    if (!fs.existsSync(SCREENS_DIR)) {
      fs.mkdirSync(SCREENS_DIR, { recursive: true });
    }
  });

  // B1 Tests: All mid-size and mobile viewports
  for (const vp of B1_VIEWPORTS) {
    test(`B1 Viewport ${vp.name} (${vp.type}): zero page scroll, board squareness, tab bar & active panel visible`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('[data-testid="chess-board"]', { state: 'visible' });

      const metrics = await page.evaluate(() => {
        const board = document.querySelector('[data-testid="chess-board"]');
        const evalBar = document.querySelector('[data-testid="eval-bar-root"]');
        const tabList = document.querySelector('[role="tablist"]');
        const activePanelFirstRow = document.querySelector('[data-testid="summary-accuracy-card"], [data-testid="accuracy-card-w"], [data-testid="summary-panel"]');
        const boardRect = board?.getBoundingClientRect();
        const evalRect = evalBar?.getBoundingClientRect();
        const tabRect = tabList?.getBoundingClientRect();
        const panelRect = activePanelFirstRow?.getBoundingClientRect();

        return {
          innerWidth: window.innerWidth,
          innerHeight: window.innerHeight,
          scrollWidth: document.documentElement.scrollWidth,
          scrollHeight: document.documentElement.scrollHeight,
          board: boardRect ? { x: boardRect.x, y: boardRect.y, width: boardRect.width, height: boardRect.height } : null,
          evalBar: evalRect ? { x: evalRect.x, y: evalRect.y, width: evalRect.width, height: evalRect.height } : null,
          tabBarVisible: !!tabRect && tabRect.height > 0 && tabRect.top < window.innerHeight,
          panelFirstRowVisible: !!panelRect && panelRect.height > 0 && panelRect.top < window.innerHeight,
        };
      });

      const board = metrics.board!;
      const pageScroll = Math.max(0, metrics.scrollHeight - metrics.innerHeight);
      const horizScroll = metrics.scrollWidth > metrics.innerWidth ? 'YES' : 'None';
      console.log(`[B1 TABLE] | ${vp.name} | ${vp.type} | ${Math.round(board.width)}x${Math.round(board.height)} | ${pageScroll} | ${metrics.tabBarVisible ? 'Visible' : 'Hidden'} | ${metrics.panelFirstRowVisible ? 'Visible' : 'Hidden'} | ${horizScroll} |`);

      // 1. Assert NO horizontal scroll
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);

      // 2. Assert NO page vertical scroll (page does not scroll, scrollHeight <= innerHeight + 1)
      expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.innerHeight + 1);

      // 3. Board is square within 1.5 px
      expect(Math.abs(board.width - board.height)).toBeLessThanOrEqual(1.5);

      // 4. Tab bar is visible
      expect(metrics.tabBarVisible).toBe(true);

      // 5. Active panel first rows are visible
      expect(metrics.panelFirstRowVisible).toBe(true);

      // 6. Stacked bounds: at most 100vw minus margins, at most 62dvh
      if (vp.type === 'stacked') {
        expect(board.width).toBeLessThanOrEqual(metrics.innerWidth);
        expect(board.height).toBeLessThanOrEqual(metrics.innerHeight * 0.62 + 2);
      }

      // Save screenshot
      const screenPath = path.join(SCREENS_DIR, `after-${vp.name}.png`);
      await page.screenshot({ path: screenPath });
      expect(fs.existsSync(screenPath)).toBe(true);
    });
  }

  // B2 Tests: Board Sizing on Large Displays
  for (const vp of B2_VIEWPORTS) {
    test(`B2 Board Sizing at ${vp.name}: up to 90dvh with sane maximum 900px`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('[data-testid="chess-board"]', { state: 'visible' });

      const metrics = await page.evaluate(() => {
        const board = document.querySelector('[data-testid="chess-board"]');
        const boardRect = board?.getBoundingClientRect();
        const h = document.querySelector('.app-header');
        const hDiv = h?.firstElementChild as HTMLElement;
        const leftDiv = hDiv?.children[0] as HTMLElement;
        const rightDiv = hDiv?.children[1] as HTMLElement;
        return {
          innerWidth: window.innerWidth,
          innerHeight: window.innerHeight,
          scrollWidth: document.documentElement.scrollWidth,
          scrollHeight: document.documentElement.scrollHeight,
          boardWidth: boardRect ? boardRect.width : 0,
          boardHeight: boardRect ? boardRect.height : 0,
          debug: {
            hHeight: h?.getBoundingClientRect().height,
            hDivHeight: hDiv?.getBoundingClientRect().height,
            leftHeight: leftDiv?.getBoundingClientRect().height,
            rightHeight: rightDiv?.getBoundingClientRect().height,
            leftContent: leftDiv?.innerText,
            rightContent: rightDiv?.innerText,
          },
        };
      });
      console.log(`HEADER BREAKDOWN:`, metrics.debug);

      // No page scroll
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
      expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.innerHeight + 1);

      // Sane maximum of 900 px
      expect(metrics.boardWidth).toBeLessThanOrEqual(900.5);
      expect(metrics.boardHeight).toBeLessThanOrEqual(900.5);

      // Square aspect ratio
      expect(Math.abs(metrics.boardWidth - metrics.boardHeight)).toBeLessThanOrEqual(1.5);

      console.log(`[B2 TABLE] | ${vp.name} | ${Math.round(metrics.boardWidth)}x${Math.round(metrics.boardHeight)} | ${Math.round(metrics.boardHeight)}px (<= ${Math.round(vp.height * 0.9)}px) | Yes (<= 900px) | ${Math.max(0, metrics.scrollHeight - metrics.innerHeight)} px |`);

      // On 1920x1080 and 2560x1440, board reaches full 900 px cap
      if (vp.width >= 1920 && vp.height >= 1080) {
        expect(Math.round(metrics.boardWidth)).toBe(900);
      }

      // On 1536x864, 1366x768, 1280x720, board is >= 560px
      if (vp.width <= 1536) {
        expect(metrics.boardWidth).toBeGreaterThanOrEqual(560);
      }
    });
  }

  // B3 Tests: Browser Zoom Emulation
  test('B3 Browser Zoom Emulation (0.5, 0.75, 1.0, 1.25, 1.5, 2.0)', async ({ browser }) => {
    const zoomFactors = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0];
    const baseViewports = [
      { name: '1920x1080', w: 1920, h: 1080 },
      { name: '1366x768', w: 1366, h: 768 },
    ];

    for (const base of baseViewports) {
      for (const zoom of zoomFactors) {
        const cssW = Math.round(base.w / zoom);
        const cssH = Math.round(base.h / zoom);

        const context = await browser.newContext({
          viewport: { width: cssW, height: cssH },
          deviceScaleFactor: zoom,
        });
        const page = await context.newPage();
        await page.goto('/', { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('[data-testid="chess-board"]', { state: 'visible' });

        const metrics = await page.evaluate(() => {
          const board = document.querySelector('[data-testid="chess-board"]');
          const boardRect = board?.getBoundingClientRect();
          const tabList = document.querySelector('[role="tablist"]');
          const tabRect = tabList?.getBoundingClientRect();
          const moveList = document.querySelector('[data-testid="move-list"]');
          const moveListRect = moveList?.getBoundingClientRect();

          const tabBarPresent = !!tabRect && tabRect.height > 0;
          const moveListPresent = !!moveListRect && moveListRect.height > 0;

          return {
            innerWidth: window.innerWidth,
            innerHeight: window.innerHeight,
            scrollWidth: document.documentElement.scrollWidth,
            scrollHeight: document.documentElement.scrollHeight,
            boardWidth: boardRect ? boardRect.width : 0,
            boardHeight: boardRect ? boardRect.height : 0,
            tabBarPresent,
            tabBarReachable: tabBarPresent && tabRect.top <= document.documentElement.scrollHeight,
            moveListPresent,
            moveListReachable: moveListPresent && moveListRect.top <= document.documentElement.scrollHeight,
          };
        });

        const vScroll = Math.max(0, metrics.scrollHeight - metrics.innerHeight);
        const hScroll = Math.max(0, metrics.scrollWidth - metrics.innerWidth);
        let scrollDirection = 'None';
        if (vScroll > 1 && hScroll > 1) {
          scrollDirection = `Both (v:${vScroll}px, h:${hScroll}px)`;
        } else if (vScroll > 1) {
          scrollDirection = `Vertical (${vScroll}px)`;
        } else if (hScroll > 1) {
          scrollDirection = `Horizontal (${hScroll}px)`;
        }

        console.log(
          `[B3 TABLE] | ${base.name} | ${zoom}x | ${cssW}x${cssH} | ${Math.round(metrics.boardWidth)}x${Math.round(metrics.boardHeight)} | ${scrollDirection} | ${metrics.tabBarReachable ? 'Reachable' : 'Hidden'} | ${metrics.moveListReachable ? 'Reachable' : 'Hidden'} |`
        );

        // 1. Assert zero horizontal blowout (horizontal scroll is strictly zero)
        expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);

        // 2. Minimum board side of 320 px (where viewport is wider than 320 px)
        if (cssW > 320) {
          expect(metrics.boardWidth).toBeGreaterThanOrEqual(320);
          expect(metrics.boardHeight).toBeGreaterThanOrEqual(320);
        }

        // 3. Board is square within 1.5 px
        expect(Math.abs(metrics.boardWidth - metrics.boardHeight)).toBeLessThanOrEqual(1.5);

        // 4. Tab bar is reachable
        expect(metrics.tabBarReachable).toBe(true);

        // 5. Move list is reachable
        expect(metrics.moveListReachable).toBe(true);

        await context.close();
      }
    }
  });

  // Continuous live resize sequence
  test('A1.4: Live resize sequence adapts continuously without breaking', async ({ page }) => {
    const sequence = [
      { width: 1920, height: 1080 },
      { width: 1366, height: 768 },
      { width: 1024, height: 768 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
      { width: 1920, height: 1080 },
    ];

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="chess-board"]', { state: 'visible' });

    for (const size of sequence) {
      await page.setViewportSize(size);
      await page.waitForTimeout(100);

      const metrics = await page.evaluate(() => ({
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        scrollWidth: document.documentElement.scrollWidth,
        scrollHeight: document.documentElement.scrollHeight,
        board: document.querySelector('[data-testid="chess-board"]')?.getBoundingClientRect(),
      }));

      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
      expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.innerHeight + 1);
      if (metrics.board) {
        expect(Math.abs(metrics.board.width - metrics.board.height)).toBeLessThanOrEqual(1.5);
      }
    }
  });
});
