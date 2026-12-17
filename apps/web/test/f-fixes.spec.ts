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

  test('F3: Move list layout (min-height 240px at >=700px), collapsible legend, table rendering (>=8 visible rows at 1912x877 with 40-ply game, board jumping on click, arrow keys)', async ({ page }) => {
    await page.setViewportSize({ width: 1912, height: 877 });
    await page.goto('/');
    await page.waitForSelector('[data-testid="chessboard"]');

    // 1. Move list card min-height >= 240px at height >= 700px
    const moveListCard = page.locator('.side-panel-movelist');
    await expect(moveListCard).toBeVisible();
    const cardBox = await moveListCard.boundingBox();
    expect(cardBox).not.toBeNull();
    expect(cardBox!.height).toBeGreaterThanOrEqual(240);

    // 2. Legend disclosure is closed by default
    const legendBtn = page.locator('[data-testid="toggle-legend-btn"]');
    await expect(legendBtn).toBeVisible();
    await expect(legendBtn).toHaveAttribute('aria-expanded', 'false');
    const legendRegion = page.locator('[data-testid="classification-legend"]');
    await expect(legendRegion).toBeHidden();

    // Opening the legend discloses classification symbols with text names
    await legendBtn.click();
    await expect(legendBtn).toHaveAttribute('aria-expanded', 'true');
    await expect(legendRegion).toBeVisible();
    await expect(legendRegion).toContainText('★ Best');
    await expect(legendRegion).toContainText('⁇ Blunder');

    // Close legend again to ensure maximum move list room
    await legendBtn.click();
    await expect(legendRegion).toBeHidden();

    // 3. Load a 40-ply game (Evergreen Game fixture: 47 plies)
    const fixturePicker = page.locator('[data-testid="fixture-picker-select"]');
    await fixturePicker.selectOption({ label: 'Evergreen Game' });
    await page.waitForFunction(() => {
      const el = document.querySelector('[data-testid="move-list-header-count"]');
      return el && el.textContent?.includes('47 plies');
    });

    // 4. Verify table structure: move table exists, headers: #, White, Black
    const moveTable = page.locator('[data-testid="move-table"]');
    await expect(moveTable).toBeVisible();
    await expect(moveTable.locator('[role="columnheader"]').nth(0)).toHaveText('#');
    await expect(moveTable.locator('[role="columnheader"]').nth(1)).toHaveText('White');
    await expect(moveTable.locator('[role="columnheader"]').nth(2)).toHaveText('Black');

    // 5. At least 8 move rows visible without scrolling in the move-list viewport
    const visibleRowCount = await page.evaluate(() => {
      const container = document.querySelector('[data-testid="move-list"]');
      if (!container) return 0;
      const cRect = container.getBoundingClientRect();
      const rows = Array.from(document.querySelectorAll('[data-testid="move-table"] [role="rowgroup"] .move-row'));
      return rows.filter((r) => {
        const rRect = r.getBoundingClientRect();
        return rRect.top >= cRect.top - 2 && rRect.bottom <= cRect.bottom + 2;
      }).length;
    });
    console.log('F3 visible move rows without scrolling at 1912x877:', visibleRowCount);
    expect(visibleRowCount).toBeGreaterThanOrEqual(8);

    // 6. Clicking a move jumps the board
    const moveRow10 = page.locator('[data-testid="move-table"] [role="rowgroup"] .move-row').nth(9);
    const move10 = moveRow10.locator('.move-span').first();
    await move10.click();
    await expect(page.locator('[data-testid="current-ply"]')).toHaveText('19');

    // 7. Arrow keys keep working
    await page.keyboard.press('ArrowRight'); // ply 20
    await expect(page.locator('[data-testid="current-ply"]')).toHaveText('20');
    await page.keyboard.press('ArrowLeft'); // ply 19
    await expect(page.locator('[data-testid="current-ply"]')).toHaveText('19');
    await page.keyboard.press('Home'); // ply 0
    await expect(page.locator('[data-testid="current-ply"]')).toHaveText('0');
  });

  test('F4: Visual hierarchy - header height <= 56px, Open Board Editor is secondary with icon, exactly 1 primary button per view', async ({ page }) => {
    await page.setViewportSize({ width: 1912, height: 877 });
    await page.goto('/');
    await page.waitForSelector('[data-testid="chessboard"]');

    // 1. Header height at most 56px
    const header = page.locator('.app-header');
    await expect(header).toBeVisible();
    const headerBox = await header.boundingBox();
    expect(headerBox).not.toBeNull();
    console.log('F4 Header height:', headerBox!.height);
    expect(headerBox!.height).toBeLessThanOrEqual(56);

    // 2. Open Board Editor is a secondary/ghost button with an icon
    const editorBtn = page.locator('[data-testid="toggle-board-editor-btn"]');
    await expect(editorBtn).toBeVisible();
    await expect(editorBtn).toHaveClass(/btn-secondary/);
    const editorIcon = editorBtn.locator('svg');
    await expect(editorIcon).toBeVisible();

    // Helper to count visible primary buttons (excluding role="tab" buttons)
    const countPrimaryButtons = async () => {
      return page.evaluate(() => {
        const isVisible = (el: HTMLElement) => {
          const rect = el.getBoundingClientRect();
          const style = window.getComputedStyle(el);
          return (
            rect.width > 0 &&
            rect.height > 0 &&
            style.visibility !== 'hidden' &&
            style.display !== 'none' &&
            rect.top >= 0 &&
            rect.bottom <= window.innerHeight &&
            rect.left >= 0 &&
            rect.right <= window.innerWidth
          );
        };

        const buttons = Array.from(document.querySelectorAll('button:not([role="tab"])')) as HTMLElement[];
        return buttons.filter((btn) => {
          if (!isVisible(btn)) return false;
          return btn.classList.contains('btn-primary') || btn.getAttribute('data-variant') === 'primary';
        }).length;
      });
    };

    // 3. View 1: Summary tab -> Exactly 1 primary button (Start analysis)
    await page.click('[data-testid="tab-summary"]');
    await page.waitForSelector('[data-testid="summary-panel"]');
    const summaryPrimaryCount = await countPrimaryButtons();
    console.log('F4 Summary primary button count:', summaryPrimaryCount);
    expect(summaryPrimaryCount).toBe(1);
    await expect(page.locator('[data-testid="summary-panel"] [data-testid="summary-start-analysis-btn"]')).toBeVisible();

    // 4. View 2: Play tab -> Exactly 1 primary button (Start game)
    await page.click('[data-testid="tab-play"]');
    await page.waitForSelector('[data-testid="play-panel"]');
    const playPrimaryCount = await countPrimaryButtons();
    console.log('F4 Play primary button count:', playPrimaryCount);
    expect(playPrimaryCount).toBe(1);
    await expect(page.locator('[data-testid="start-play-btn"]')).toBeVisible();

    // 5. View 3: Inputs tab -> Exactly 1 primary button (Load)
    await page.click('[data-testid="tab-inputs"]');
    await page.waitForSelector('input[data-testid="fen-input"]');
    const inputsPrimaryCount = await countPrimaryButtons();
    console.log('F4 Inputs primary button count:', inputsPrimaryCount);
    expect(inputsPrimaryCount).toBe(1);
    await expect(page.locator('[data-testid="load-fen-btn"]')).toBeVisible();
  });

  test('F5: Player strips - 32px height, captured pieces & material diff from @chess/core, PGN names, accessible turn indicator, rating hidden in analysis', async ({ page }) => {
    await page.setViewportSize({ width: 1912, height: 877 });
    await page.goto('/');
    await page.waitForSelector('[data-testid="chessboard"]');

    // 1. Strips height: 32px
    const topStrip = page.locator('[data-testid="player-strip-top"]');
    const bottomStrip = page.locator('[data-testid="player-strip-bottom"]');
    await expect(topStrip).toBeVisible();
    await expect(bottomStrip).toBeVisible();

    const topBox = await topStrip.boundingBox();
    const bottomBox = await bottomStrip.boundingBox();
    expect(topBox).not.toBeNull();
    expect(bottomBox).not.toBeNull();
    console.log('F5 Player strip heights:', { top: topBox!.height, bottom: bottomBox!.height });
    expect(topBox!.height).toBeCloseTo(32, 1);
    expect(bottomBox!.height).toBeCloseTo(32, 1);

    // 2. Default initial names: "Black" (top) and "White" (bottom)
    await expect(page.locator('[data-testid="player-name-top"]')).toHaveText('Black');
    await expect(page.locator('[data-testid="player-name-bottom"]')).toHaveText('White');

    // 3. Turn indicator: White to move initially, accessible label
    const bottomTurn = page.locator('[data-testid="turn-indicator-bottom"]');
    await expect(bottomTurn).toBeVisible();
    await expect(bottomTurn).toHaveAttribute('role', 'status');
    await expect(bottomTurn).toHaveAttribute('aria-label', 'White to move');
    await expect(page.locator('[data-testid="turn-indicator-top"]')).toHaveCount(0);

    // 4. Rating is hidden in Analysis mode
    await expect(topStrip.locator('text=Elo')).toHaveCount(0);
    await expect(bottomStrip.locator('text=Elo')).toHaveCount(0);

    // 5. Load Opera Game fixture to check PGN headers and captures/material diff
    const fixturePicker = page.locator('[data-testid="fixture-picker-select"]');
    await fixturePicker.selectOption({ label: 'Opera Game' });
    await page.waitForTimeout(300);

    // Names from PGN headers: Morphy vs Duke Karl / Isouard
    const topNameEl = page.locator('[data-testid="player-name-top"]');
    const bottomNameEl = page.locator('[data-testid="player-name-bottom"]');
    const topNameText = await topNameEl.textContent();
    const bottomNameText = await bottomNameEl.textContent();
    console.log('F5 Opera Game player names:', { top: topNameText, bottom: bottomNameText });
    expect(bottomNameText).toContain('Morphy');
    expect(topNameText).toContain('Duke');

    // 6. Navigate to end of Opera Game (move 17 White wins with Rd8#)
    await page.keyboard.press('End');
    await page.waitForTimeout(200);

    // Check captured pieces and material diff are rendered
    const topCaptured = page.locator('[data-testid="player-captured-top"]');
    const bottomCaptured = page.locator('[data-testid="player-captured-bottom"]');
    await expect(topCaptured).toBeVisible();
    await expect(bottomCaptured).toBeVisible();

    const materialDiffs = page.locator('[data-testid^="material-diff-"]');
    const diffCount = await materialDiffs.count();
    console.log('F5 Material diff badges count:', diffCount);
    expect(diffCount).toBeGreaterThan(0);
  });

  test('F6: Eval graph card - constant 120px height in empty and analysed states, CLS < 0.02, tabs card does not move vertically', async ({ page }) => {
    await page.setViewportSize({ width: 1912, height: 877 });
    await page.goto('/');
    await page.waitForSelector('[data-testid="chessboard"]');

    const evalGraph = page.locator('[data-testid="eval-graph"]');
    const tabsCard = page.locator('.side-panel-tabs');
    await expect(evalGraph).toBeVisible();
    await expect(tabsCard).toBeVisible();

    // 1. In empty state: height is 120px
    const emptyBox = await evalGraph.boundingBox();
    expect(emptyBox).not.toBeNull();
    console.log('F6 Empty state eval graph height:', emptyBox!.height);
    expect(emptyBox!.height).toBeCloseTo(120, 1);

    // Empty state shows faint chart frame with 50 percent baseline and one-line hint
    await expect(evalGraph.locator('text=Run analysis to see the evaluation curve')).toBeVisible();
    await expect(evalGraph.locator('text=50%')).toBeVisible();
    await expect(evalGraph.locator('rect')).toBeVisible();

    const tabsBoxBefore = await tabsCard.boundingBox();
    expect(tabsBoxBefore).not.toBeNull();
    const tabsYBefore = tabsBoxBefore!.y;

    // Attach PerformanceObserver to record LayoutShift entries
    await page.evaluate(() => {
      (window as any).__clsScore = 0;
      const observer = new PerformanceObserver((entryList) => {
        for (const entry of entryList.getEntries()) {
          if (!(entry as any).hadRecentInput) {
            (window as any).__clsScore += (entry as any).value;
          }
        }
      });
      observer.observe({ type: 'layout-shift', buffered: true });
    });

    // 2. Load Opera Game fixture
    const fixturePicker = page.locator('[data-testid="fixture-picker-select"]');
    await fixturePicker.selectOption({ label: 'Opera Game' });
    await page.waitForTimeout(200);

    // Verify eval graph height with moves loaded
    const loadedBox = await evalGraph.boundingBox();
    expect(loadedBox).not.toBeNull();
    console.log('F6 Loaded moves eval graph height:', loadedBox!.height);
    expect(loadedBox!.height).toBeCloseTo(120, 1);

    // Start analysis
    await page.click('[data-testid="tab-summary"]');
    const startAnalysisBtn = page.locator('[data-testid="summary-start-analysis-btn"]');
    await startAnalysisBtn.click();
    await page.waitForTimeout(1000);

    // 3. Verify in analysed/analyzing state: height remains 120px
    const analysedBox = await evalGraph.boundingBox();
    expect(analysedBox).not.toBeNull();
    console.log('F6 Analysed eval graph height:', analysedBox!.height);
    expect(analysedBox!.height).toBeCloseTo(120, 1);

    // 4. Assert tabs card does not move vertically
    const tabsBoxAfter = await tabsCard.boundingBox();
    expect(tabsBoxAfter).not.toBeNull();
    console.log('F6 Tabs card Y position before vs after:', { before: tabsYBefore, after: tabsBoxAfter!.y });
    expect(tabsBoxAfter!.y).toBeCloseTo(tabsYBefore, 1);

    // 5. Measure Cumulative Layout Shift (CLS must stay under 0.02)
    const cls = await page.evaluate(() => (window as any).__clsScore || 0);
    console.log('F6 Measured CLS during analysis start:', cls);
    expect(cls).toBeLessThanOrEqual(0.02);
  });

  test('F7: Piece sets - at least 2 added permissive sets (Spatial, Chessnut), selector updates board pieces, About dialog records licensing', async ({ page }) => {
    await page.setViewportSize({ width: 1912, height: 877 });
    await page.goto('/');
    await page.waitForSelector('[data-testid="chessboard"]');

    const pieceSelector = page.locator('[data-testid="piece-set-select"]');
    await expect(pieceSelector).toBeVisible();

    // Verify all 4 options are present
    const options = await pieceSelector.locator('option').allTextContents();
    console.log('F7 Piece set options:', options);
    expect(options).toContain('Pieces: Cburnett');
    expect(options).toContain('Pieces: Merida');
    expect(options).toContain('Pieces: Spatial');
    expect(options).toContain('Pieces: Chessnut');

    const whiteKing = page.locator('[data-testid="piece-wk"]');
    await expect(whiteKing).toBeVisible();

    // 1. Switch to Merida
    await pieceSelector.selectOption('merida');
    await expect(whiteKing).toHaveAttribute('src', /\/pieces\/merida\/wK\.svg/);

    // 2. Switch to Spatial (MIT)
    await pieceSelector.selectOption('spatial');
    await expect(whiteKing).toHaveAttribute('src', /\/pieces\/spatial\/wK\.svg/);

    // 3. Switch to Chessnut (Apache 2.0)
    await pieceSelector.selectOption('chessnut');
    await expect(whiteKing).toHaveAttribute('src', /\/pieces\/chessnut\/wK\.svg/);

    // 4. Switch back to Cburnett (default)
    await pieceSelector.selectOption('cburnett');
    await expect(whiteKing).toHaveAttribute('src', /\/pieces\/(cburnett\/)?wK\.svg/);

    // 5. Check About dialog contains licensing for all 4 sets
    await page.click('[data-testid="about-dialog-btn"]');
    const aboutDialog = page.locator('div[role="dialog"]');
    await expect(aboutDialog).toBeVisible();
    await expect(aboutDialog.locator('text=Cburnett Set')).toBeVisible();
    await expect(aboutDialog.locator('text=Merida Set')).toBeVisible();
    await expect(aboutDialog.locator('text=Spatial Set')).toBeVisible();
    await expect(aboutDialog.locator('text=Chessnut Set')).toBeVisible();
    await expect(aboutDialog.locator('text=MIT License')).toBeVisible();
    await expect(aboutDialog.locator('text=Apache License 2.0')).toBeVisible();

    // Close about dialog
    await page.click('div[role="dialog"] button:has-text("Close")');
    await expect(aboutDialog).not.toBeVisible();
  });

  test('F8: Footer - attribution reads "Pieces: Cburnett (CC BY-SA 3.0) · About & Licenses" without stray spaces in parentheses, height <= 28px', async ({ page }) => {
    await page.setViewportSize({ width: 1912, height: 877 });
    await page.goto('/');
    await page.waitForSelector('[data-testid="chessboard"]');

    const footer = page.locator('[data-testid="attribution-footer"]');
    await expect(footer).toBeVisible();

    // 1. Text content: clean attribution string without stray spaces in parentheses
    const footerText = (await footer.textContent())?.replace(/\s+/g, ' ').trim();
    console.log('F8 Footer text content:', `"${footerText}"`);
    expect(footerText).toBe('Pieces: Cburnett (CC BY-SA 3.0) · About & Licenses');

    // Specifically verify no stray spaces inside parentheses:
    expect(footerText).not.toContain('( ');
    expect(footerText).not.toContain(' )');
    expect(footerText).toContain('(CC BY-SA 3.0)');

    // 2. Height at most 28px
    const footerBox = await footer.boundingBox();
    expect(footerBox).not.toBeNull();
    console.log('F8 Footer bounding box height:', footerBox!.height);
    expect(footerBox!.height).toBeLessThanOrEqual(28);
  });
});



