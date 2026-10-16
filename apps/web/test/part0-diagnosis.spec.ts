import { test, expect } from './fixtures';
import path from 'path';

const VIEWPORTS = [
  { width: 1920, height: 1080, dpr: 1.0, name: '1920x1080' },
  { width: 1536, height: 864, dpr: 1.25, name: '1536x864' },
  { width: 1366, height: 768, dpr: 1.0, name: '1366x768' },
  { width: 1280, height: 720, dpr: 1.0, name: '1280x720' },
  { width: 1024, height: 768, dpr: 1.0, name: '1024x768' },
  { width: 768, height: 1024, dpr: 1.0, name: '768x1024' },
  { width: 390, height: 844, dpr: 3.0, name: '390x844' },
];

test.describe('Part 0 Diagnosis', () => {
  test.setTimeout(120000);
  test('A0.1 Viewport screenshots and layout metrics', async ({ page }) => {
    const screensDir = path.resolve(process.cwd(), '../../docs/evidence/screens');

    console.log('=== A0.1 VIEWPORT LAYOUT MEASUREMENTS ===');
    for (const vp of VIEWPORTS) {
      const context = await page.context().browser()!.newContext({
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: vp.dpr,
      });
      const p = await context.newPage();
      await p.goto('http://localhost:3000');
      await p.waitForSelector('[data-testid="chess-board"]');
      await p.waitForTimeout(300);

      const metrics = await p.evaluate(() => {
        const board = document.querySelector('[data-testid="chess-board"]');
        const moveList = document.querySelector('aside');
        const bRect = board?.getBoundingClientRect() || { width: 0, height: 0, top: 0, bottom: 0, left: 0, right: 0 };
        const mRect = moveList?.getBoundingClientRect() || { width: 0, height: 0, top: 0, bottom: 0, left: 0, right: 0 };

        const doc = document.documentElement;
        const needsVerticalScroll = doc.scrollHeight > window.innerHeight + 1;
        const needsHorizontalScroll = doc.scrollWidth > window.innerWidth + 1;

        const boardFullyVisible = bRect.top >= 0 && bRect.bottom <= window.innerHeight && bRect.left >= 0 && bRect.right <= window.innerWidth;
        const moveListFullyVisible = mRect.top >= 0 && mRect.bottom <= window.innerHeight && mRect.left >= 0 && mRect.right <= window.innerWidth;

        return {
          dpr: window.devicePixelRatio,
          windowInner: { w: window.innerWidth, h: window.innerHeight },
          docScroll: { w: doc.scrollWidth, h: doc.scrollHeight },
          needsVerticalScroll,
          needsHorizontalScroll,
          boardSize: { w: Math.round(bRect.width), h: Math.round(bRect.height) },
          boardFullyVisible,
          moveListSize: { w: Math.round(mRect.width), h: Math.round(mRect.height) },
          moveListFullyVisible,
          boardRect: { top: Math.round(bRect.top), bottom: Math.round(bRect.bottom), left: Math.round(bRect.left), right: Math.round(bRect.right) }
        };
      });

      const shotPath = path.join(screensDir, `before-${vp.name}.png`);
      await p.screenshot({ path: shotPath, fullPage: false });
      await context.close();

      console.log(`Viewport ${vp.name} (devicePixelRatio: ${metrics.dpr}):`);
      console.log(`  Board Size: ${metrics.boardSize.w}x${metrics.boardSize.h} px`);
      console.log(`  Needs Vertical Scrolling: ${metrics.needsVerticalScroll} (scrollHeight: ${metrics.docScroll.h} vs innerHeight: ${metrics.windowInner.h})`);
      console.log(`  Needs Horizontal Scrolling: ${metrics.needsHorizontalScroll} (scrollWidth: ${metrics.docScroll.w} vs innerWidth: ${metrics.windowInner.w})`);
      console.log(`  Board Fully Visible: ${metrics.boardFullyVisible} (top: ${metrics.boardRect.top}, bottom: ${metrics.boardRect.bottom})`);
      console.log(`  Move List Fully Visible: ${metrics.moveListFullyVisible} (size: ${metrics.moveListSize.w}x${metrics.moveListSize.h})`);
      console.log(`  Screenshot saved: before-${vp.name}.png`);
    }
  });

  test('A0.2 Legal-move indicator inspection upon piece selection', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('http://localhost:3000');
    await page.waitForSelector('[data-testid="chess-board"]');

    console.log('=== A0.2 LEGAL MOVE INDICATOR INSPECTION ===');

    // Initial state before selection
    const beforeClick = await page.evaluate(() => {
      const sqE2 = document.querySelector('[data-testid="square-e2"]');
      const sqE3 = document.querySelector('[data-testid="square-e3"]');
      const sqE4 = document.querySelector('[data-testid="square-e4"]');
      return {
        e2Children: sqE2?.children.length || 0,
        e3Children: sqE3?.children.length || 0,
        e4Children: sqE4?.children.length || 0,
      };
    });
    console.log('Before selecting e2:', beforeClick);

    // Click e2 pawn
    await page.click('[data-testid="square-e2"]');
    await page.waitForTimeout(200);

    const afterClick = await page.evaluate(() => {
      const sqE2 = document.querySelector('[data-testid="square-e2"]');
      const sqE3 = document.querySelector('[data-testid="square-e3"]');
      const sqE4 = document.querySelector('[data-testid="square-e4"]');
      const allIndicators = document.querySelectorAll('[data-testid^="square-"] > div:not([data-testid="board-class-badge"])');

      const describeEl = (el: Element | null) => {
        if (!el) return null;
        const cs = window.getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        return {
          tagName: el.tagName,
          className: el.className,
          rect: { w: rect.width, h: rect.height, top: rect.top, left: rect.left },
          display: cs.display,
          visibility: cs.visibility,
          opacity: cs.opacity,
          zIndex: cs.zIndex,
          pointerEvents: cs.pointerEvents,
          backgroundColor: cs.backgroundColor,
          position: cs.position,
        };
      };

      // Check e3 and e4 children
      const e3ChildrenInfo = Array.from(sqE3?.children || []).map(describeEl);
      const e4ChildrenInfo = Array.from(sqE4?.children || []).map(describeEl);

      // What is at the center of e3 and e4?
      const e3Rect = sqE3?.getBoundingClientRect() || { left: 0, top: 0, width: 0, height: 0 };
      const e4Rect = sqE4?.getBoundingClientRect() || { left: 0, top: 0, width: 0, height: 0 };
      const elAtE3 = document.elementFromPoint(e3Rect.left + e3Rect.width / 2, e3Rect.top + e3Rect.height / 2);
      const elAtE4 = document.elementFromPoint(e4Rect.left + e4Rect.width / 2, e4Rect.top + e4Rect.height / 2);

      return {
        e2Bg: window.getComputedStyle(sqE2!).backgroundColor,
        totalIndicatorElementsFound: allIndicators.length,
        e3ChildrenCount: sqE3?.children.length || 0,
        e3Children: e3ChildrenInfo,
        e4ChildrenCount: sqE4?.children.length || 0,
        e4Children: e4ChildrenInfo,
        elementFromPointE3: elAtE3 ? { tag: elAtE3.tagName, class: elAtE3.className, testId: elAtE3.getAttribute('data-testid') } : null,
        elementFromPointE4: elAtE4 ? { tag: elAtE4.tagName, class: elAtE4.className, testId: elAtE4.getAttribute('data-testid') } : null,
      };
    });

    console.log('After selecting e2:');
    console.log(`  e2 Background Color: ${afterClick.e2Bg}`);
    console.log(`  Total Candidate Indicator Elements in DOM: ${afterClick.totalIndicatorElementsFound}`);
    console.log(`  e3 children count: ${afterClick.e3ChildrenCount}`, JSON.stringify(afterClick.e3Children, null, 2));
    console.log(`  e4 children count: ${afterClick.e4ChildrenCount}`, JSON.stringify(afterClick.e4Children, null, 2));
    console.log(`  elementFromPoint at e3 center:`, JSON.stringify(afterClick.elementFromPointE3));
    console.log(`  elementFromPoint at e4 center:`, JSON.stringify(afterClick.elementFromPointE4));

    // Also take a screenshot with e2 selected
    const screensDir = path.resolve(process.cwd(), '../../docs/evidence/screens');
    await page.screenshot({ path: path.join(screensDir, 'before-selection-e2.png'), fullPage: false });
  });
});
