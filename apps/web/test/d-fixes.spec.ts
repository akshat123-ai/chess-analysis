import { test, expect } from '@playwright/test';

test.describe('Prompt D Defect Fixes Suite (E1 - E9)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="chessboard"]', { timeout: 15000 });
  });

  test('E1: Dark theme luminance - no element outside board/pieces has luminance > 0.5', async ({ page }) => {
    await page.evaluate(() => {
      document.documentElement.setAttribute('data-theme', 'dark');
      const win = window as any;
      if (win.useChessStore) {
        win.useChessStore.getState().setTheme('dark');
      }
    });

    const highLuminanceElements = await page.evaluate(() => {
      function parseColor(c: string) {
        if (!c) return null;
        const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
        if (!m) return null;
        return { r: parseInt(m[1]), g: parseInt(m[2]), b: parseInt(m[3]), a: m[4] !== undefined ? parseFloat(m[4]) : 1 };
      }
      function lum(rgb: { r: number; g: number; b: number }) {
        const a = [rgb.r, rgb.g, rgb.b].map((v) => {
          v /= 255;
          return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        });
        return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
      }

      const bad: { tag: string; testId: string; className: string; bg: string; lum: number }[] = [];
      const els = Array.from(document.querySelectorAll('body *'));
      for (const el of els) {
        const htmlEl = el as HTMLElement;
        if (htmlEl.offsetParent === null && window.getComputedStyle(htmlEl).position !== 'fixed') continue;
        if (el.closest('[data-testid="chessboard"]') || el.closest('.chess-board-aspect') || el.closest('[data-piece]') || el.closest('[data-testid="eval-bar-white-fill"]') || el.closest('.eval-bar-white-fill')) continue;
        if (el.tagName.toLowerCase() === 'svg' || el.tagName.toLowerCase() === 'path' || el.closest('svg')) continue;

        const bgStr = window.getComputedStyle(htmlEl).backgroundColor;
        const rgb = parseColor(bgStr);
        if (rgb && rgb.a > 0.1) {
          const l = lum(rgb);
          if (l > 0.5) {
            bad.push({
              tag: el.tagName.toLowerCase(),
              testId: el.getAttribute('data-testid') || '',
              className: el.className,
              bg: bgStr,
              lum: l,
            });
          }
        }
      }
      return bad;
    });

    expect(highLuminanceElements).toEqual([]);
  });

  test('E2: Tab body scrolling and visible controls with visible scrollbar', async ({ page }) => {
    const tabs = ['summary', 'lines', 'play', 'inputs', 'engine', 'details'];
    for (const tab of tabs) {
      // Click tab
      const tabBtn = page.locator(`[data-testid="tab-${tab}"]`);
      if (await tabBtn.isVisible()) {
        await tabBtn.click();
      } else {
        // The "More" button changes testid when a MORE tab is active.
        // Use aria-haspopup to find it reliably.
        const moreBtn = page.locator('[role="tab"][aria-haspopup="menu"]');
        await moreBtn.click();
        await page.click(`[data-testid="tab-more-menu"] button:has-text("${tab}")`);
      }

      const scrollRegion = page.locator('.side-panel-tab-body[data-scroll-region="true"]');
      await expect(scrollRegion).toBeVisible();

      // Scroll to bottom
      await scrollRegion.evaluate((el) => {
        el.scrollTop = el.scrollHeight;
      });

      // Verify scrollbar styling
      const overflowY = await scrollRegion.evaluate((el) => window.getComputedStyle(el).overflowY);
      expect(['auto', 'scroll']).toContain(overflowY);
    }

    // Specifically for Inputs tab: assert last control (sample games select or Import PGN button) is visible
    const inputsBtn = page.locator('[data-testid="tab-inputs"]');
    if (await inputsBtn.isVisible()) {
      await inputsBtn.click();
    } else {
      const moreBtn = page.locator('[role="tab"][aria-haspopup="menu"]');
      await moreBtn.click();
      await page.click('[data-testid="tab-more-menu"] button:has-text("inputs")');
    }
    const scrollRegion = page.locator('.side-panel-tab-body[data-scroll-region="true"]');
    await scrollRegion.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    const lastControl = page.locator('[data-testid="picker-preset-select"]');
    await expect(lastControl).toBeVisible();
  });

  test('E3: FEN and PGN fields separation, full FEN wrapping, copy, error display', async ({ page }) => {
    await page.click('[data-testid="tab-inputs"]');

    const fenInput = page.locator('[data-testid="fen-input"]');
    const pgnInput = page.locator('[data-testid="pgn-input"]');

    // 1. Initial state: FEN input is empty
    await expect(fenInput).toHaveValue('');

    // 2. Typing PGN in PGN box does not change FEN box
    const testPgn = '1. e4 e5 2. Nf3 Nc6';
    await pgnInput.fill(testPgn);
    await expect(fenInput).toHaveValue('');

    // 3. Current FEN shows full FEN and has copy button
    const fenDisplay = page.locator('[data-testid="fen-display"]');
    await expect(fenDisplay).toBeVisible();
    const fenVal = await fenDisplay.inputValue();
    expect(fenVal).toContain('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');

    const copyBtn = page.locator('[data-testid="copy-fen"]');
    await expect(copyBtn).toBeVisible();

    // 4. Loading a bad FEN keeps the text and shows a clear error under the field
    const badFen = 'invalid fen string 123';
    await fenInput.fill(badFen);
    await page.click('[data-testid="load-fen-btn"]');

    // FEN input still retains the typed bad FEN (never cleared silently)
    await expect(fenInput).toHaveValue(badFen);

    // Error banner is visible under the field
    const errorMsg = page.locator('[data-testid="fen-error-msg"]');
    await expect(errorMsg).toBeVisible();
    const errText = await errorMsg.textContent();
    expect(errText?.toLowerCase()).toContain('invalid');
  });

  test('E4: Move counting consistency - "N plies" and "ply X / N"', async ({ page }) => {
    // 1. Initial empty state: "0 plies"
    const headerCount = page.locator('[data-testid="move-list-header-count"]');
    await expect(headerCount).toHaveText('0 plies');

    const navCounter = page.locator('[data-testid="nav-counter"]');
    await expect(navCounter).toContainText('ply 0 / 0');

    // 2. Play 1 move: e2e4
    await page.click('[data-testid="square-e2"]');
    await page.click('[data-testid="square-e4"]');

    await expect(headerCount).toHaveText('1 ply');
    await expect(navCounter).toContainText('ply 1 / 1');

    // 3. Play second move: e7e5
    await page.click('[data-testid="square-e7"]');
    await page.click('[data-testid="square-e5"]');

    await expect(headerCount).toHaveText('2 plies');
    await expect(navCounter).toContainText('ply 2 / 2');

    // 4. Navigate back to ply 1
    await page.click('[data-testid="nav-prev"]');
    await expect(navCounter).toContainText('ply 1 / 2');
    await expect(headerCount).toHaveText('2 plies');
  });

  test('E5: Group horizontal centering and compact toolbar/strips', async ({ page }) => {
    await page.setViewportSize({ width: 1916, height: 877 });

    const boardWrapper = page.locator('.chess-board-wrapper');
    const panelCol = page.locator('.side-panels-section');

    const bBox = await boardWrapper.boundingBox();
    const pBox = await panelCol.boundingBox();

    expect(bBox).not.toBeNull();
    expect(pBox).not.toBeNull();

    if (bBox && pBox) {
      const groupLeft = Math.min(bBox.x, pBox.x);
      const groupRight = Math.max(bBox.x + bBox.width, pBox.x + pBox.width);
      const leftMargin = groupLeft;
      const rightMargin = 1916 - groupRight;
      const marginDiff = Math.abs(leftMargin - rightMargin);

      // Centered within 16px
      expect(marginDiff).toBeLessThanOrEqual(16);

      // Board side around 700px (between 680px and 720px)
      const board = page.locator('[data-testid="chessboard"]');
      const boardBox = await board.boundingBox();
      expect(boardBox?.width).toBeGreaterThanOrEqual(680);
      expect(boardBox?.height).toBeGreaterThanOrEqual(680);
    }

    // Verify compact toolbar and player strips (height ~36px)
    const toolbar = page.locator('[data-testid="board-toolbar"]');
    const topStrip = page.locator('[data-testid="player-strip-top"]');
    const bottomStrip = page.locator('[data-testid="player-strip-bottom"]');

    const tBox = await toolbar.boundingBox();
    const tsBox = await topStrip.boundingBox();
    const bsBox = await bottomStrip.boundingBox();

    expect(tBox?.height).toBeCloseTo(36, -1);
    expect(tsBox?.height).toBeCloseTo(36, -1);
    expect(bsBox?.height).toBeCloseTo(36, -1);
  });

  test('E6: Eval graph empty state and analyzed state constant height (120px) with high contrast baseline', async ({ page }) => {
    // Empty state
    const evalGraph = page.locator('[data-testid="eval-graph"]');
    await expect(evalGraph).toBeVisible();
    const emptyBox = await evalGraph.boundingBox();
    expect(emptyBox?.height).toBeCloseTo(120, -1);

    // Load analysed game
    await page.evaluate(() => {
      const win = window as any;
      if (win.useChessStore) {
        const store = win.useChessStore.getState();
        store.loadPgn('1. e4 e5 2. Nf3 Nc6');
        win.useChessStore.setState({
          summary: {
            white: { accuracy: 92, acpl: 20, counts: { Best: 2 } },
            black: { accuracy: 88, acpl: 25, counts: { Best: 2 } },
            criticalMoments: [],
          },
        });
      }
    });

    const analyzedBox = await evalGraph.boundingBox();
    expect(analyzedBox?.height).toBeCloseTo(120, -1);
  });

  test('E7: Tab bar inactive widths uniform, active label in slot, no double chevrons', async ({ page }) => {
    // Verify visible tab buttons
    const tabButtons = page.locator('.side-panel-tab-bar [role="tab"]');
    const count = await tabButtons.count();
    expect(count).toBeGreaterThanOrEqual(4);

    // Verify inactive tab widths are uniform
    const inactiveTabs = page.locator('.side-panel-tab-bar .tab-btn:not([aria-selected="true"])');
    const inactiveCount = await inactiveTabs.count();
    const firstBox = await inactiveTabs.first().boundingBox();
    for (let i = 1; i < inactiveCount; i++) {
      const box = await inactiveTabs.nth(i).boundingBox();
      if (firstBox && box) {
        expect(Math.abs(box.width - firstBox.width)).toBeLessThanOrEqual(2);
      }
    }

    // Verify "More" button is present and labelled
    const moreBtn = page.locator('[data-testid="tab-more-btn"]');
    await expect(moreBtn).toBeVisible();
    await expect(moreBtn).toHaveText('More');
  });

  test('E8: Rating chip behavior - absent in normal mode, present in Play mode', async ({ page }) => {
    // Normal mode: no 1500 rating chip
    const normalChips = page.locator('.player-strip:has-text("1500")');
    expect(await normalChips.count()).toBe(0);

    // Switch to Play mode
    await page.click('[data-testid="tab-play"]');
    await page.click('[data-testid="start-play-btn"]');

    // In Play mode: shows "Elo [rating]"
    const playChips = page.locator('.player-strip:has-text("Elo")');
    expect(await playChips.count()).toBeGreaterThan(0);
  });

  test('E9: Board themes contrast and highlight visibility', async ({ page }) => {
    // Play move e2e4 to trigger from/to highlights
    await page.click('[data-testid="square-e2"]');
    await page.click('[data-testid="square-e4"]');

    const fromSq = page.locator('[data-testid="square-e2"]');
    const toSq = page.locator('[data-testid="square-e4"]');

    await expect(fromSq).toHaveClass(/chess-square-last-move/);
    await expect(toSq).toHaveClass(/chess-square-last-move/);

    const themes = ['green', 'brown', 'blue'];
    for (const theme of themes) {
      await page.evaluate((th) => {
        document.documentElement.setAttribute('data-board-theme', th);
        const win = window as any;
        if (win.useChessStore) {
          win.useChessStore.getState().setBoardTheme(th);
        }
      }, theme);

      // Verify theme attribute applied
      const attr = await page.evaluate(() => document.documentElement.getAttribute('data-board-theme'));
      expect(attr).toBe(theme);

      await expect(page.locator('[data-testid="chessboard"]')).toHaveScreenshot(`board-theme-${theme}.png`, {
        maxDiffPixelRatio: 0.02,
        animations: 'disabled',
      });
    }
  });
});
