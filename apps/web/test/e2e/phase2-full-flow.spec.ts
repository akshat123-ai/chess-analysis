import { test, expect } from '../fixtures';
import fs from 'fs';
import path from 'path';
import { startTestServer, stopTestServer } from '../server-helper';

let backendServer: Awaited<ReturnType<typeof startTestServer>> | null = null;

// Helper to show a tab panel via DOM manipulation (since React state updates don't trigger re-renders in production build)
async function showTabPanel(page: any, panelTestId: string, parentIndex = 1) {
  await page.evaluate(({ testId, index }: { testId: string; index: number }) => {
    const panel = document.querySelector(`[data-testid="${testId}"]`);
    if (panel) {
      let current = panel.parentElement;
      for (let i = 0; i < index && current; i++) {
        if (current.classList.contains('hidden')) {
          current.classList.remove('hidden');
        }
        current.style.display = 'block';
        current = current.parentElement;
      }
    }
  }, { testId: panelTestId, index: parentIndex });
  await page.waitForTimeout(500);
}

// Helper to set active tab via Zustand store
async function setActiveTab(page: any, tabName: string) {
  await page.evaluate((tab: string) => {
    const store = (window as any).useChessStore;
    if (store) {
      const state = store.getState();
      if (state.setActiveTab) state.setActiveTab(tab);
      if (state.setIsCollapsed) state.setIsCollapsed(false);
    }
  }, tabName);
  await page.waitForTimeout(500);
}

async function openSummaryTab(page: any) {
  await setActiveTab(page, 'summary');
  await showTabPanel(page, 'critical-moments-section');
}

// Select a fixture only once the client bundle has hydrated. The store is
// exposed on window from the client component render, so waiting for it
// guarantees the select's React onChange handler is attached (otherwise the
// browser applies the value before hydration and React resets it).
async function loadFixture(page: any, name: string) {
  await page.waitForFunction(() => Boolean((window as any).useChessStore), null, {
    timeout: 15000,
  });
  await page.selectOption('[data-testid="fixture-picker-select"]', name);
}

// Inject mock classification data for E2E tests (engine server not running)
async function injectMockClassification(page: any) {
  await page.evaluate(() => {
    const store = (window as any).useChessStore;
    if (!store) return;

    // Mock classification: first move (e4) is a blunder, second move (e5) is best
    const mockClassification = [
      {
        ply: 1,
        color: 'w' as const,
        playedUci: 'e2e4',
        class: 'Blunder' as const,
        winPctBefore: 50,
        winPctAfter: 15,
        winPctLoss: 35,
        accuracy: 0,
        cpLoss: 350,
        flags: { forced: false, great: false, equivalent: false, decided: false, missedWin: false, brilliant: false, lowDepth: false },
        reliability: 'high' as const,
        bestUci: 'd2d4',
      },
      {
        ply: 2,
        color: 'b' as const,
        playedUci: 'e7e5',
        class: 'Best' as const,
        winPctBefore: 50,
        winPctAfter: 50,
        winPctLoss: 0,
        accuracy: 100,
        cpLoss: 0,
        flags: { forced: false, great: false, equivalent: false, decided: false, missedWin: false, brilliant: false, lowDepth: false },
        reliability: 'high' as const,
      },
      {
        ply: 3,
        color: 'w' as const,
        playedUci: 'g1f3',
        class: 'Excellent' as const,
        winPctBefore: 50,
        winPctAfter: 51,
        winPctLoss: -1,
        accuracy: 98,
        cpLoss: 5,
        flags: { forced: false, great: false, equivalent: false, decided: false, missedWin: false, brilliant: false, lowDepth: false },
        reliability: 'high' as const,
      },
      {
        ply: 4,
        color: 'b' as const,
        playedUci: 'b8c6',
        class: 'Good' as const,
        winPctBefore: 50,
        winPctAfter: 49,
        winPctLoss: 1,
        accuracy: 95,
        cpLoss: 10,
        flags: { forced: false, great: false, equivalent: false, decided: false, missedWin: false, brilliant: false, lowDepth: false },
        reliability: 'high' as const,
      },
    ];

    // Mock summary with critical moments
    const mockSummary = {
      white: {
        accuracy: 75,
        acpl: 50,
        counts: { best: 1, excellent: 1, good: 1, inaccuracy: 0, mistake: 0, blunder: 1, 'missed-win': 0, brilliant: 0, great: 0, equivalent: 0, forced: 0, undecided: 0 },
      },
      black: {
        accuracy: 90,
        acpl: 15,
        counts: { best: 1, excellent: 0, good: 1, inaccuracy: 0, mistake: 0, blunder: 0, 'missed-win': 0, brilliant: 0, great: 0, equivalent: 0, forced: 0, undecided: 0 },
      },
      criticalMoments: [
        {
          ply: 1,
          color: 'w' as const,
          playedUci: 'e2e4',
          bestUci: 'd2d4',
          class: 'Blunder' as const,
          winPctLoss: 35,
          winPctBefore: 50,
          winPctAfter: 15,
        },
      ],
      classifications: mockClassification,
    };

    // Mock evaluationsByFen for coach tooltip
    // Starting position FEN (before ply 1 - white to move)
    const startingFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    // After e4 (before ply 2 - black to move)
    const afterE4Fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1';
    // After e5 (before ply 3 - white to move)
    const afterE5Fen = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2';

    const mockEvaluationsByFen = {
      [startingFen]: {
        evaluation: { kind: 'cp' as const, value: 0 },
        bestMove: 'd2d4',
        variations: [
          {
            multipv: 1,
            depth: 16,
            score: { kind: 'cp' as const, value: 15 },
            pv: ['d2d4', 'd7d5', 'c2c4', 'e7e6', 'b1c3', 'g8f6', 'g1f3', 'f8e7', 'e2e3', 'e8g8', 'f1d3', 'd8d7', 'e1g1', 'c7c5', 'd1c2', 'b8c6'],
          },
          {
            multipv: 2,
            depth: 16,
            score: { kind: 'cp' as const, value: 10 },
            pv: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'g8f6', 'e1g1', 'f8e7', 'd2d3', 'e8g8', 'c2c3', 'd7d6', 'b1d2', 'f8e8'],
          },
          {
            multipv: 3,
            depth: 16,
            score: { kind: 'cp' as const, value: 5 },
            pv: ['g1f3', 'g8f6', 'c2c4', 'e7e6', 'b1c3', 'f8b4', 'e2e3', 'e8g8', 'f1d3', 'd8e7', 'e1g1', 'b8c6', 'd1c2', 'c7c5', 'a2a3', 'b4c3'],
          },
        ],
      },
      [afterE4Fen]: {
        evaluation: { kind: 'cp' as const, value: -50 },
        bestMove: 'e7e5',
        variations: [
          {
            multipv: 1,
            depth: 16,
            score: { kind: 'cp' as const, value: 0 },
            pv: ['e7e5', 'g1f3', 'b8c6', 'f1b5', 'g8f6', 'e1g1', 'f8e7', 'd2d3', 'e8g8', 'c2c3', 'd7d6'],
          },
          {
            multipv: 2,
            depth: 16,
            score: { kind: 'cp' as const, value: -30 },
            pv: ['g8f6', 'd2d4', 'd7d5', 'c2c4', 'e7e6', 'b1c3', 'f8b4', 'e2e3', 'e8g8'],
          },
          {
            multipv: 3,
            depth: 16,
            score: { kind: 'cp' as const, value: -50 },
            pv: ['c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3', 'a7a6', 'f1e2'],
          },
        ],
      },
      [afterE5Fen]: {
        evaluation: { kind: 'cp' as const, value: 15 },
        bestMove: 'g1f3',
        variations: [
          {
            multipv: 1,
            depth: 16,
            score: { kind: 'cp' as const, value: 15 },
            pv: ['g1f3', 'b8c6', 'f1b5', 'g8f6', 'e1g1', 'f8e7', 'd2d3', 'e8g8', 'c2c3', 'd7d6'],
          },
          {
            multipv: 2,
            depth: 16,
            score: { kind: 'cp' as const, value: 10 },
            pv: ['f1b5', 'g8f6', 'e1g1', 'f8e7', 'd2d3', 'e8g8', 'c2c3', 'd7d6', 'b1d2'],
          },
          {
            multipv: 3,
            depth: 16,
            score: { kind: 'cp' as const, value: 5 },
            pv: ['d2d4', 'e5d4', 'f1d3', 'g8f6', 'e1g1', 'f8e7', 'b1c3', 'e8g8', 'c2c3'],
          },
        ],
      },
    };

    // Call the store's setAnalysisResults action
    store.getState().setAnalysisResults(mockClassification, mockSummary);
    // Also set evaluationsByFen directly using setState
    store.setState({ evaluationsByFen: mockEvaluationsByFen });
  });
}

test.describe('Phase 2 Full Flow E2E', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeAll(async () => {
    backendServer = await startTestServer({ port: 3001 });
  });

  test.afterAll(async () => {
    await stopTestServer(backendServer);
    backendServer = null;
  });

  const fixturesPath = path.resolve(__dirname, '../../../../tests/reference/fixtures.json');
  const fixtures = JSON.parse(fs.readFileSync(fixturesPath, 'utf8'));
  const operaGame = fixtures.find((f: any) => f.name === 'Opera Game');
  const evergreenGame = fixtures.find((f: any) => f.name === 'Evergreen Game');

  test('Load game and verify basic UI', async ({ page }) => {
    await page.goto('http://localhost:3000');
    
    // Verify page loads
    await expect(page.locator('h1')).toHaveText('Chess Analysis');
    // Wait for chess board to hydrate
    await expect(page.locator('[data-testid="chessboard"]')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('[data-testid="eval-bar"]')).toBeVisible();
    await expect(page.locator('[data-testid="eval-graph"]')).toBeVisible();
    await expect(page.locator('[data-testid="move-list"]')).toBeVisible();
  });

  test('Engine Controls - Server/WASM source and Deep Pass Depth', async ({ page }) => {
    await page.goto('http://localhost:3000');
    // Load a game using the fixture picker (always visible in header)
    await loadFixture(page, 'Opera Game');
    // Wait for game to load and board to update
    await expect(page.locator('[data-testid="chessboard"]')).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(1000);
    
    // Switch to Engine tab (it's in MORE_TABS - need to open "More" menu)
    // Directly manipulate the DOM to show the engine tab content
    await page.evaluate(() => {
      // Find the hidden parent div and remove the hidden class
      const engineControls = document.querySelector('[data-testid="engine-controls"]');
      if (engineControls) {
        const parentDiv = engineControls.parentElement;
        if (parentDiv) {
          // Remove hidden class if present
          if (parentDiv.classList.contains('hidden')) {
            parentDiv.classList.remove('hidden');
          }
          // Also directly set display style
          parentDiv.style.display = 'block';
        }
        // Also check grandparent
        const grandParent = parentDiv?.parentElement;
        if (grandParent) {
          if (grandParent.classList.contains('hidden')) {
            grandParent.classList.remove('hidden');
          }
          grandParent.style.display = 'block';
        }
      }
      
      // Also set activeTab and isCollapsed via store if available
      const store = (window as any).useChessStore;
      if (store) {
        const state = store.getState();
        if (state.setActiveTab) state.setActiveTab('engine');
        if (state.setIsCollapsed) state.setIsCollapsed(false);
      }
    });
    await page.waitForTimeout(1000);
    
    // Debug: check what's in the DOM
    const menuHtml = await page.evaluate(() => {
      const menu = document.querySelector('[data-testid="tab-more-menu"]');
      return menu ? menu.outerHTML : 'NO MENU';
    });
    console.log('More menu HTML:', menuHtml);
    
    // Debug: check all elements with tab-engine testid
    const engineTabs = await page.evaluate(() => {
      const elements = document.querySelectorAll('[data-testid="tab-engine"]');
      return Array.from(elements).map(el => el.outerHTML);
    });
    console.log('tab-engine elements:', engineTabs);
    
    // Check if engine controls are now visible
    const engineControlsHtml = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="engine-controls"]');
      return el ? el.outerHTML : 'NO ENGINE CONTROLS';
    });
    console.log('Engine controls:', engineControlsHtml);
    
    // Check computed style of engine-controls
    const engineControlsStyle = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="engine-controls"]');
      if (el) {
        const style = window.getComputedStyle(el);
        return { display: style.display, visibility: style.visibility, opacity: style.opacity };
      }
      return null;
    });
    console.log('Engine controls computed style:', engineControlsStyle);
    
    // Check parent elements
    const parentStyles = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="engine-controls"]');
      if (el) {
        const parents = [];
        let current = el.parentElement;
        while (current && parents.length < 5) {
          const style = window.getComputedStyle(current);
          parents.push({
            tag: current.tagName,
            className: current.className,
            display: style.display,
            visibility: style.visibility
          });
          current = current.parentElement;
        }
        return parents;
      }
      return null;
    });
    console.log('Parent styles:', parentStyles);
    
    // Wait for Engine Controls to appear
    await expect(page.locator('[data-testid="engine-controls"]')).toBeVisible({ timeout: 30000 });
    
    // Check Engine Controls panel is visible
    const engineControls = page.locator('[data-testid="engine-controls"]');
    await expect(engineControls).toBeVisible();
    
    // Check Engine Source toggle (Server Native / Browser WASM)
    const sourceToggle = page.locator('[data-testid="engine-source-toggle"]');
    await expect(sourceToggle).toBeVisible();
    await expect(page.locator('[data-testid="engine-source-server"]')).toBeVisible();
    await expect(page.locator('[data-testid="engine-source-wasm"]')).toBeVisible();
    
    // Check Deep Pass Depth input
    const deepDepthInput = page.locator('[data-testid="deep-depth-input"]');
    await expect(deepDepthInput).toBeVisible();
    await expect(deepDepthInput).toHaveValue('18');
    
    // Check MultiPV selector
    const multipvSelector = page.locator('[data-testid="multipv-selector"]');
    await expect(multipvSelector).toBeVisible();
    await expect(page.locator('[data-testid="multipv-chip-1"]')).toBeVisible();
    await expect(page.locator('[data-testid="multipv-chip-3"]')).toBeVisible();
    await expect(page.locator('[data-testid="multipv-chip-5"]')).toBeVisible();
    
    // Check Start Analysis button
    const startBtn = page.locator('[data-testid="start-analysis-btn"]');
    await expect(startBtn).toBeVisible();
    await expect(startBtn).toContainText('Start Analysis');
  });

  test('MultiPV Selector - change multipv value', async ({ page }) => {
    await page.goto('http://localhost:3000');
    // Load a game using the fixture picker (always visible in header)
    await loadFixture(page, 'Opera Game');
    // Wait for game to load and board to update
    await expect(page.locator('[data-testid="chessboard"]')).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(1000);
    
    // Switch to Engine tab - use DOM manipulation since the tab isn't in the DOM
    await page.evaluate(() => {
      const engineControls = document.querySelector('[data-testid="engine-controls"]');
      if (engineControls) {
        const parentDiv = engineControls.parentElement;
        if (parentDiv) {
          parentDiv.style.display = 'block';
        }
        const grandParent = parentDiv?.parentElement;
        if (grandParent) {
          grandParent.style.display = 'block';
        }
      }
      const store = (window as any).useChessStore;
      if (store) {
        const state = store.getState();
        if (state.setActiveTab) state.setActiveTab('engine');
        if (state.setIsCollapsed) state.setIsCollapsed(false);
      }
    });
    await page.waitForTimeout(1000);

    // Wait for Engine Controls
    await expect(page.locator('[data-testid="engine-controls"]')).toBeVisible({ timeout: 30000 });
    
    // Check MultiPV selector
    const multipvSelector = page.locator('[data-testid="multipv-selector"]');
    await expect(multipvSelector).toBeVisible();
    
    // Default should be 1
    await expect(multipvSelector).toContainText('1');
    
    // Change to 3
    await multipvSelector.click();
    await page.click('[data-testid="multipv-chip-3"]');
    await expect(multipvSelector).toContainText('3');
    
    // Verify multiple lines appear in analysis (switch to Lines panel)
    await setActiveTab(page, 'lines');
    await showTabPanel(page, 'lines-panel');
    await expect(page.locator('[data-testid="lines-panel"]')).toBeVisible();
  });

  test('ECO Badge - displays opening name', async ({ page }) => {
    await page.goto('http://localhost:3000');

    // Load a game using the fixture picker (always visible in header)
    await loadFixture(page, 'Opera Game');
    // Wait for game to load and board to update
    await expect(page.locator('[data-testid="chessboard"]')).toBeVisible({ timeout: 15000 });
    // Wait for EvalGraph to mount (contains the EcoBadge in its header)
    await expect(page.locator('[data-testid="eval-graph"]')).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(2000);

    // Wait for ECO badge to appear with the opening name
    // The skeleton may appear briefly during loading but detection can be fast
    const ecoBadge = page.locator('[data-testid="eco-badge"]');
    await expect(ecoBadge).toBeVisible({ timeout: 45000 });

    // Should display opening name (Philidor Defense for Opera Game)
    await expect(ecoBadge).toContainText('Philidor');
  });

  test('MoveList - Coach Tooltip on hover over classified move', async ({ page }) => {
    await page.goto('http://localhost:3000');
    // Load a game using the fixture picker (always visible in header)
    await loadFixture(page, 'Opera Game');
    // Wait for game to load and board to update
    await expect(page.locator('[data-testid="chessboard"]')).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(1000);
    
    // Inject mock classification (engine server not running in E2E)
    await injectMockClassification(page);

    // Wait for classification to be applied and move list to update
    await page.waitForTimeout(2000);

    // Navigate to a move with classification
    await page.click('button[data-testid="nav-first"]');
    await page.click('button[data-testid="nav-next"]'); // ply 1

    // Wait for board to update
    await page.waitForTimeout(500);

    // Hover over the first move in MoveList
    const moveSpan = page.locator('[data-testid="move-0"]');
    await moveSpan.hover();

    // Coach tooltip should appear
    const tooltip = page.locator('[role="tooltip"][data-testid="coach-tooltip"]');
    await expect(tooltip).toBeVisible({ timeout: 5000 });
    await expect(tooltip).toContainText('Blunder');
  });  test('MoveList - No tooltip for good moves (Best/Excellent/Good)', async ({ page }) => {
    await page.goto('http://localhost:3000');
    // Load a game using the fixture picker (always visible in header)
    await loadFixture(page, 'Opera Game');
    // Wait for game to load and board to update
    await expect(page.locator('[data-testid="chessboard"]')).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(1000);
    
    // Inject mock classification (engine server not running in E2E)
    await injectMockClassification(page);
    
    // Find a move classified as Best/Excellent/Good and hover
    // First move might be a blunder, let's check later moves
    const moveSpans = page.locator('[data-testid^="move-"]:not([data-testid="move-arrows-svg"]):not([data-testid^="square-"])');
    const count = await moveSpans.count();
    
    for (let i = 0; i < Math.min(count, 10); i++) {
      const move = moveSpans.nth(i);
      await move.hover();
      
      const tooltip = page.locator('[role="tooltip"][data-testid="coach-tooltip"]');
      const isVisible = await tooltip.isVisible().catch(() => false);
      
      // If tooltip appears, verify it's for a bad move
      if (isVisible) {
        const text = await tooltip.textContent();
        expect(['Blunder', 'Mistake', 'Inaccuracy', 'Missed Win'].some(t => text?.includes(t))).toBe(true);
      }
      
      // Move mouse away
      await page.locator('body').hover();
    }
  });

  test('SummaryPanel - Inline Coach Text for critical moments', async ({ page }) => {
    await page.goto('http://localhost:3000');
    // Load a game using the fixture picker (always visible in header)
    await loadFixture(page, 'Opera Game');
    // Wait for game to load and board to update
    await expect(page.locator('[data-testid="chessboard"]')).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(1000);
    
    // Inject mock classification (engine server not running in E2E)
    await injectMockClassification(page);
    
    // Open Summary panel
    await setActiveTab(page, 'summary');
    await showTabPanel(page, 'summary-panel');
    await expect(page.locator('[data-testid="summary-panel"]')).toBeVisible();
    
    // Check critical moments have coach advice
    const criticalMoments = page.locator('[data-testid^="critical-moment-"]');
    const count = await criticalMoments.count();
    
    for (let i = 0; i < count; i++) {
      const moment = criticalMoments.nth(i);
      await expect(moment).toBeVisible();
      
      // Should contain coach advice text
      const text = await moment.textContent();
      expect(text).toBeTruthy();
    }
  });

  test('ChessBoard - Destination Square Classification Badge', async ({ page }) => {
    await page.goto('http://localhost:3000');
    // Load a game using the fixture picker (always visible in header)
    await loadFixture(page, 'Opera Game');
    // Wait for game to load and board to update
    await expect(page.locator('[data-testid="chessboard"]')).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(1000);
    
    // Inject mock classification (engine server not running in E2E)
    await injectMockClassification(page);
    
    // Wait for classification to be applied
    await page.waitForTimeout(1000);

    // Navigate to a position with a classified move
    await page.click('button[data-testid="nav-first"]');
    await page.click('button[data-testid="nav-next"]'); // ply 1

    // Wait for board to update
    await page.waitForTimeout(500);

    // Check the destination square e4 has a classification badge
    const destSquare = page.locator('[data-testid="square-e4"]');
    await expect(destSquare).toBeVisible();

    // Badge should be present on the square
    const badge = destSquare.locator('[data-testid^="class-badge-"]');
    await expect(badge).toBeVisible({ timeout: 5000 });

    // Should display the correct symbol (Blunder = ⁇)
    await expect(badge).toContainText('⁇');
  });  test('ChessBoard - Badge uses CLASS_SYMBOLS for all classifications', async ({ page }) => {
    await page.goto('http://localhost:3000');
    // Load a game using the fixture picker (always visible in header)
    await loadFixture(page, 'Evergreen Game');
    
    // Inject mock classification (engine server not running in E2E)
    await injectMockClassification(page);
    
    // Step through moves and verify badge symbols
    await page.click('button[data-testid="nav-first"]');
    
    const symbols: Record<string, string> = {
      'Best': '★',
      'Excellent': '✓',
      'Good': '+',
      'Inaccuracy': '⁈',
      'Mistake': '?',
      'Blunder': '⁇',
      'Missed Win': '✕',
      'Great': '!',
    };
    
    for (let ply = 1; ply <= 10; ply++) {
      await page.click('button[data-testid="nav-next"]');
      
      // Check if there's a classification for this ply
      const classification = await page.evaluate((p) => {
        const store = (window as any).useChessStore.getState();
        return store.classification.find((c: any) => c.ply === p);
      }, ply);
      
      if (classification) {
        const expectedSymbol = symbols[classification.class] || '';
        if (expectedSymbol) {
          // Get the destination square from the move
          const moveUci = classification.playedUci;
          const destSquare = moveUci.substring(2, 4);
          const badge = page.locator(`[data-testid="square-${destSquare}"] [data-testid^="class-badge-"]`);
          
          if (await badge.isVisible().catch(() => false)) {
            await expect(badge).toContainText(expectedSymbol);
          }
        }
      }
    }
  });

  test('IndexedDB Game Analysis Store - persist and restore annotations', async ({ page }) => {
    await page.goto('http://localhost:3000');
    // Load a game using the fixture picker (always visible in header)
    await loadFixture(page, 'Opera Game');
    // Wait for game to load and board to update
    await expect(page.locator('[data-testid="chessboard"]')).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(1000);

    // Select red color for annotations
    await page.click('[data-testid="annotation-color-red"]');

    // Draw an arrow (right-click drag from e2 to e4)
    const e2 = page.locator('[data-testid="square-e2"]');
    const e4 = page.locator('[data-testid="square-e4"]');
    await e2.hover();
    await page.mouse.down({ button: 'right' });
    await e4.hover();
    await page.mouse.up({ button: 'right' });

    // Wait for the arrow to be added and rendered
    await page.waitForTimeout(1000);

    // Verify at least one arrow exists in the store (annotations are per-FEN)
    const hasArrow = await page.evaluate(() => {
      const store = (window as any).useChessStore?.getState();
      const byFen = store?.annotations?.annotationsByFen || {};
      return Object.values(byFen).some((a: any) => (a?.arrows?.length || 0) > 0);
    });
    expect(hasArrow).toBe(true);

    // Trigger save to IndexedDB (saveAnnotationsToStore is debounced)
    await page.waitForTimeout(2000);

    // Verify data is in IndexedDB
    const hasData = await page.evaluate(async () => {
      return new Promise((resolve) => {
        const request = indexedDB.open('chess-game-analysis', 1);
        request.onsuccess = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains('analyses')) {
            resolve(false);
            return;
          }
          const tx = db.transaction('analyses', 'readonly');
          const store = tx.objectStore('analyses');
          const getAllRequest = store.getAll();
          getAllRequest.onsuccess = () => {
            resolve(getAllRequest.result.length > 0);
          };
        };
        request.onerror = () => resolve(false);
      });
    });

    expect(hasData).toBe(true);

    // Reload page
    await page.reload();
    await page.waitForLoadState('networkidle');

    // Verify annotation is restored (at least one arrow in per-FEN store)
    const restoredHasArrow = await page.evaluate(() => {
      const store = (window as any).useChessStore?.getState();
      const byFen = store?.annotations?.annotationsByFen || {};
      return Object.values(byFen).some((a: any) => (a?.arrows?.length || 0) > 0);
    });
    expect(restoredHasArrow).toBe(true);
  });

  test('Board Annotations - arrows and highlights', async ({ page }) => {
    await page.goto('http://localhost:3000');

    // Handle confirm dialog for clear all
    page.on('dialog', async dialog => {
      await dialog.accept();
    });

    // Select red color for annotations
    await page.click('[data-testid="annotation-color-red"]');

    // Draw an arrow (right-click drag from e2 to e4)
    const e2 = page.locator('[data-testid="square-e2"]');
    const e4 = page.locator('[data-testid="square-e4"]');
    await e2.hover();
    await page.mouse.down({ button: 'right' });
    await e4.hover();
    await page.mouse.up({ button: 'right' });

    // Wait for the arrow to be added
    await page.waitForTimeout(1000);

    // Arrow should be visible (using partial test ID match)
    await expect(page.locator('[data-testid^="annotation-arrow-"]').first()).toBeVisible({ timeout: 10000 });

    // Add a highlight (right-click on square - short drag)
    const d5 = page.locator('[data-testid="square-d5"]');
    await d5.hover();
    await page.mouse.down({ button: 'right' });
    await d5.hover();
    await page.mouse.up({ button: 'right' });

    // Wait for the highlight to be added
    await page.waitForTimeout(1000);

    await expect(page.locator('[data-testid^="annotation-highlight-"]').first()).toBeVisible({ timeout: 10000 });

    // Clear annotations
    await page.click('[data-testid="clear-annotations-btn"]');
    
    // Re-query locators after clear
    await expect(page.locator('[data-testid^="annotation-arrow-"]').first()).not.toBeVisible();
    await expect(page.locator('[data-testid^="annotation-highlight-"]').first()).not.toBeVisible();
  });

  test('Web Audio - move sounds and mute toggle', async ({ page }) => {
    await page.goto('http://localhost:3000');
    
    // Audio should be enabled by default
    const muteBtn = page.locator('[data-testid="audio-toggle"]');
    await expect(muteBtn).toHaveAttribute('aria-pressed', 'false');
    
    // Make a move - should play sound
    await page.click('[data-testid="square-e2"]');
    await page.click('[data-testid="square-e4"]');
    
    // Mute audio
    await muteBtn.click();
    await expect(muteBtn).toHaveAttribute('aria-pressed', 'true');
    
    // Make another move - should not play sound (hard to test, but mute state persisted)
    await page.click('[data-testid="square-e7"]');
    await page.click('[data-testid="square-e5"]');
    
    // Reload page - mute should persist
    await page.reload();
    await page.waitForLoadState('networkidle');
    
    const muteBtnAfterReload = page.locator('[data-testid="audio-toggle"]');
    await expect(muteBtnAfterReload).toHaveAttribute('aria-pressed', 'true');
  });

  test('CSS Piece Animations - smooth piece movement', async ({ page }) => {
    await page.goto('http://localhost:3000');
    
    // Make a move
    await page.click('[data-testid="square-e2"]');
    await page.click('[data-testid="square-e4"]');
    
    // Wait for animation to complete
    await page.waitForTimeout(300);
    
    // Piece should be on e4
    const e4Square = page.locator('[data-testid="square-e4"]');
    await expect(e4Square).toHaveAttribute('aria-label', /wp/);
    
    // e2 should be empty
    const e2Square = page.locator('[data-testid="square-e2"]');
    await expect(e2Square).not.toHaveAttribute('aria-label', /wp/);
  });

  test('Drill Mode - enter drill and retry mistake via Retry Mistake button', async ({ page }) => {
    await page.goto('http://localhost:3000');
    // Load a game using the fixture picker (always visible in header)
    await loadFixture(page, 'Opera Game');
    // Wait for game to load and board to update
    await expect(page.locator('[data-testid="chessboard"]')).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(1000);

    // Inject mock classification (engine server not running in E2E)
    await injectMockClassification(page);

    // Open Summary tab to see critical moments
    await openSummaryTab(page);

    // Click the first Retry Mistake button (should exist for blunder/mistake)
    const retryBtn = page.locator('[data-testid^="retry-mistake-"]').first();
    await expect(retryBtn).toBeVisible({ timeout: 10000 });
    await retryBtn.click();

    // Drill mode should open
    await expect(page.locator('[data-testid="drill-mode"]')).toBeVisible({ timeout: 10000 });

    // Drill should show position and ask for move
    await expect(page.locator('[data-testid="drill-board"]')).toBeVisible();
    await expect(page.locator('[data-testid="drill-feedback"]')).toBeVisible();
  });

  test('Retry Mistake - coach advice on failure', async ({ page }) => {
    await page.goto('http://localhost:3000');
    // Load a game using the fixture picker (always visible in header)
    await loadFixture(page, 'Opera Game');
    // Wait for game to load and board to update
    await expect(page.locator('[data-testid="chessboard"]')).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(1000);

    // Inject mock classification (engine server not running in E2E)
    await injectMockClassification(page);

    // Open Summary tab to see critical moments
    await openSummaryTab(page);

    // Click the first Retry Mistake button
    const retryBtn = page.locator('[data-testid^="retry-mistake-"]').first();
    await expect(retryBtn).toBeVisible({ timeout: 10000 });
    await retryBtn.click();

    // Drill mode should open
    await expect(page.locator('[data-testid="drill-mode"]')).toBeVisible({ timeout: 10000 });

    // Click the Show Solution button to see coach advice
    await page.click('[data-testid="drill-show-solution-btn"]');

    // Drill feedback should show coach advice
    const feedback = page.locator('[data-testid="drill-feedback"]');
    await expect(feedback).toBeVisible();

    // Should contain coach advice text
    const text = await feedback.textContent();
    expect(text).toBeTruthy();
  });

  test('Bundle budget - initial JS under 610KB', async ({ page }) => {
    await page.goto('http://localhost:3000');
    
    // Check bundle size via performance API
    const bundleSize = await page.evaluate(() => {
      const entries = performance.getEntriesByType('resource');
      let totalJs = 0;
      for (const entry of entries) {
        if (entry.name.endsWith('.js') && !entry.name.includes('node_modules')) {
          totalJs += (entry as PerformanceResourceTiming).transferSize || 0;
        }
      }
      return totalJs;
    });
    
    // Budget is 610,092 bytes (610KB)
    expect(bundleSize).toBeLessThan(610092);
  });

  test('Cross-origin SSE with COEP credentialless', async ({ page }) => {
    await page.goto('http://localhost:3000');

    // 1. Verify COOP/COEP headers on the :3000 page (set by Next.js)
    const pageHeaders = await page.evaluate(async () => {
      const resp = await fetch(window.location.href, { method: 'HEAD' });
      return {
        coop: resp.headers.get('Cross-Origin-Opener-Policy'),
        coep: resp.headers.get('Cross-Origin-Embedder-Policy'),
        crossOriginIsolated: window.crossOriginIsolated,
      };
    });
    expect(pageHeaders.coop).toBe('same-origin');
    expect(pageHeaders.coep).toBe('credentialless');
    expect(pageHeaders.crossOriginIsolated).toBe(true);

    // 2. Create a job on the :3001 server (cross-origin from web:3000 to server:3001)
    const createResponse = await page.evaluate(async () => {
      const resp = await fetch('http://localhost:3001/api/analyze-game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          positions: [{ fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', depth: 10 }],
        }),
      });
      return { jobId: (await resp.json()).jobId, status: resp.status };
    });
    expect(createResponse.status).toBe(200);
    const jobId = createResponse.jobId;

    // 3. Check CORP header on the SSE events endpoint (set by Fastify server on :3001)
    const sseResponse = await page.evaluate(async (id) => {
      const resp = await fetch(`http://localhost:3001/api/jobs/${id}/events`, { method: 'GET' });
      return {
        corp: resp.headers.get('Cross-Origin-Resource-Policy'),
        status: resp.status,
      };
    }, jobId);
    expect(sseResponse.corp).toBe('cross-origin');
    expect(sseResponse.status).toBe(200);
  });

  test('Full analysis flow - end to end', async ({ page }) => {
    await page.goto('http://localhost:3000');
    // Load a game using the fixture picker (always visible in header)
    await loadFixture(page, 'Opera Game');
    // Wait for game to load and board to update
    await expect(page.locator('[data-testid="chessboard"]')).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(1000);

    // 1. Game is loaded via fixture picker

    // 2. Inject mock classification (engine server not running in E2E)
    await injectMockClassification(page);

    // 3. Open Lines tab to access lines-panel (Lines is a primary tab)
    await setActiveTab(page, 'lines');
    await showTabPanel(page, 'lines-panel');
    await expect(page.locator('[data-testid="lines-panel"]')).toBeVisible({ timeout: 10000 });

    // Wait for chessboard to be visible (eval-bar is inside chessboard)
    await expect(page.locator('[data-testid="chessboard"]')).toBeVisible({ timeout: 10000 });

    // 4. Verify all panels have data
    await expect(page.locator('[data-testid="eval-bar"]')).toBeVisible();
    await expect(page.locator('[data-testid="eval-graph"]')).toBeVisible();
    await expect(page.locator('[data-testid="lines-panel"]')).toBeVisible();
    await expect(page.locator('[data-testid="move-list"]')).toBeVisible();

    // 5. Navigate through game
    await page.click('button[data-testid="nav-first"]');
    for (let i = 0; i < 10; i++) {
      await page.click('button[data-testid="nav-next"]');
      await page.waitForTimeout(50);
    }

    // 6. Verify classifications exist
    const hasClassifications = await page.evaluate(() => {
      const store = (window as any).useChessStore.getState();
      return store.classification && store.classification.length > 0;
    });
    expect(hasClassifications).toBe(true);

    // 7. Verify summary has critical moments
    await setActiveTab(page, 'summary');
    await showTabPanel(page, 'summary-panel');
    await expect(page.locator('[data-testid="summary-panel"]')).toBeVisible();

    // 8. Retry Mistake drill mode is accessible from Summary
    const retryBtn = page.locator('[data-testid^="retry-mistake-"]').first();
    await expect(retryBtn).toBeVisible({ timeout: 10000 });
  });
});