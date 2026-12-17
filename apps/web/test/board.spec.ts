import { test, expect } from './fixtures';
import { ChessPosition } from '@chess/core';
import fs from 'fs';
import path from 'path';

async function openInputsTab(page: any) {
  const tab = page.locator('[data-testid="tab-inputs"]');
  if (await tab.isVisible()) {
    await tab.click();
  }
}

test.describe('Board Performance & Interactions', () => {
  test.describe.configure({ mode: 'serial' });

  test('1000-ply game performance', async ({ page }) => {
    test.setTimeout(60000);
    const fixturesPath = path.resolve(__dirname, '../../../tests/reference/fixtures.json');
    const fixtures = JSON.parse(fs.readFileSync(fixturesPath, 'utf8'));
    const longGame = fixtures.find((f: any) => f.name === 'Synthetic 1000-ply');
    const pgn = longGame.pgn;

    await page.goto('http://localhost:3000');
    
    // Load the 1000-ply PGN
    const tabInputs = page.locator('[data-testid="tab-inputs"]');
    if (await tabInputs.isVisible()) await tabInputs.click();
    await page.fill('textarea', pgn);
    await page.click('button[data-testid="load-pgn-btn"]');
    
    // Clear performance measures
    await page.evaluate(() => performance.clearMeasures('chessboard-render'));

    // It should load and we measure time to jump to end
    const startEnd = Date.now();
    await page.click('button[data-testid="nav-last"]'); // Go to end
    await page.waitForFunction(() => {
      const input = document.querySelector('input[data-testid="fen-display"]') as HTMLInputElement;
      return input && input.value !== 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    }, { timeout: 10000 });
    const endEnd = Date.now();
    
    console.log(`Time to jump 1000 plies (Playwright roundtrip): ${endEnd - startEnd}ms`);
    // Playwright roundtrip includes browser overhead; real render perf is asserted below
    // via timingResults.jumpToEnd.p95 (paint) and timingResults.jumpToEndCpu.p95 (JS).
    // 5000ms accommodates CI variability while the real budget is 50ms (line 262).
    expect(endEnd - startEnd).toBeLessThan(5000);

    // Go back to start
    await page.click('button[data-testid="nav-first"]');
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      { timeout: 15000 }
    );
    
    // Measure 35 samples for single-ply steps and 35 samples for jump-to-end
    const timingResults = await page.evaluate(async () => {
      const waitPaint = () => new Promise(r => requestAnimationFrame(r));
      const waitPaintWithTs = () => new Promise<number>(r => requestAnimationFrame(r));
      const store = (window as any).useChessStore.getState();
      
      // Calculate endPath for 1000-ply game
      let curr = store.tree.root;
      const endPath: number[] = [];
      while (curr.children.length > 0) {
        endPath.push(0);
        curr = curr.children[0];
      }
      const realPlyCount = endPath.length;

      // Warmup
      for (let w = 0; w < 10; w++) {
        store.goToPath(Array(w + 1).fill(0));
        await waitPaint();
      }
      store.goToPath([]);
      await waitPaint();

      // 1. Single-ply steps (35 samples)
      store.goToPath([]);
      await waitPaint();
      
      let longTaskCount = 0;
      let observer: any = null;
      try {
        observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.duration > 50) {
              longTaskCount++;
            }
          }
        });
        observer.observe({ entryTypes: ['longtask'] });
      } catch (e) {
        // ignore
      }

      const singlePlyMeasures: number[] = [];
      const singlePlyCpuMeasures: number[] = [];
      const singlePlyCommitMeasures: number[] = [];
      let singlePlyRenderCounts = { squares: 0, moveSpans: 0, gameInputs: 0, analysisPanel: 0, analysisTable: 0 };

      let curPath: number[] = [];
      const frameDeltas: number[] = [];
      let prevFrameTs = 0;
      for (let i = 0; i < 35; i++) {
        curPath = [...curPath, 0];
        const startMark = `single-start-${i}`;
        const cpuMark = `single-cpu-${i}`;
        const endMark = `single-end-${i}`;
        const measureName = `single-step-${i}`;
        const cpuMeasureName = `single-cpu-step-${i}`;
        
        // Reset counters on first sample to measure exact single-ply render count
        if (i === 1) {
          (window as any).__renderedSquares = 0;
          (window as any).__renderedMoveSpans = 0;
          (window as any).__renderedGameInputs = 0;
          (window as any).__renderedAnalysisPanel = 0;
          (window as any).__renderedAnalysisTable = 0;
          (window as any).__renderedSummaryPanel = 0;
          (window as any).__renderedLinesPanel = 0;
          (window as any).__renderedPositionDetails = 0;
          (window as any).__renderedEvalGraph = 0;
          (window as any).__renderedEvalBar = 0;
        }

        const commitStartIdx = ((window as any).__reactProfilerCommits || []).length;
        performance.mark(startMark);
        store.goToPath(curPath);
        performance.mark(cpuMark);
        const frameTs = await waitPaintWithTs();
        performance.mark(endMark);
        if (prevFrameTs > 0) frameDeltas.push(frameTs - prevFrameTs);
        prevFrameTs = frameTs;
        
        const commits = ((window as any).__reactProfilerCommits || []).slice(commitStartIdx);
        const commitDuration = commits.reduce((sum: number, c: any) => sum + c.actualDuration, 0);
        singlePlyCommitMeasures.push(commitDuration);

        if (i === 1) {
          singlePlyRenderCounts = {
            squares: (window as any).__renderedSquares || 0,
            moveSpans: (window as any).__renderedMoveSpans || 0,
            gameInputs: (window as any).__renderedGameInputs || 0,
            analysisPanel: (window as any).__renderedAnalysisPanel || 0,
            analysisTable: (window as any).__renderedAnalysisTable || 0,
            summaryPanel: (window as any).__renderedSummaryPanel || 0,
            linesPanel: (window as any).__renderedLinesPanel || 0,
            positionDetails: (window as any).__renderedPositionDetails || 0,
            evalGraph: (window as any).__renderedEvalGraph || 0,
            evalBar: (window as any).__renderedEvalBar || 0,
          } as any;
        }

        performance.measure(cpuMeasureName, startMark, cpuMark);
        performance.measure(measureName, startMark, endMark);
        
        singlePlyCpuMeasures.push(performance.getEntriesByName(cpuMeasureName)[0].duration);
        singlePlyMeasures.push(performance.getEntriesByName(measureName)[0].duration);
      }

      if (observer) {
        observer.disconnect();
      }

      // 2. Jump-to-end steps (35 samples)
      const jumpMeasures: number[] = [];
      const jumpCpuMeasures: number[] = [];
      const jumpCommitMeasures: number[] = [];
      for (let i = 0; i < 35; i++) {
        store.goToPath([]);
        await waitPaint();
        
        const startMark = `jump-start-${i}`;
        const cpuMark = `jump-cpu-${i}`;
        const endMark = `jump-end-${i}`;
        const measureName = `jump-step-${i}`;
        const cpuMeasureName = `jump-cpu-step-${i}`;
        
        const commitStartIdx = ((window as any).__reactProfilerCommits || []).length;
        performance.mark(startMark);
        store.goToPath(endPath);
        performance.mark(cpuMark);
        await waitPaint();
        performance.mark(endMark);
        
        const commits = ((window as any).__reactProfilerCommits || []).slice(commitStartIdx);
        const commitDuration = commits.reduce((sum: number, c: any) => sum + c.actualDuration, 0);
        jumpCommitMeasures.push(commitDuration);

        performance.measure(cpuMeasureName, startMark, cpuMark);
        performance.measure(measureName, startMark, endMark);
        
        jumpCpuMeasures.push(performance.getEntriesByName(cpuMeasureName)[0].duration);
        jumpMeasures.push(performance.getEntriesByName(measureName)[0].duration);
      }

      const calcPercentiles = (arr: number[]) => {
        const sorted = [...arr].sort((a, b) => a - b);
        const p50 = sorted[Math.floor(sorted.length * 0.50)];
        const p95 = sorted[Math.floor(sorted.length * 0.95)];
        const avg = sorted.reduce((a, b) => a + b, 0) / sorted.length;
        return { p50, p95, avg, samples: sorted.length };
      };

      return {
        realPlyCount,
        longTaskCount,
        frameInterval: calcPercentiles(frameDeltas),
        singlePly: calcPercentiles(singlePlyMeasures),
        singlePlyCpu: calcPercentiles(singlePlyCpuMeasures),
        singlePlyCommit: calcPercentiles(singlePlyCommitMeasures),
        singlePlyRenderCounts,
        jumpToEnd: calcPercentiles(jumpMeasures),
        jumpToEndCpu: calcPercentiles(jumpCpuMeasures),
        jumpToEndCommit: calcPercentiles(jumpCommitMeasures),
      };
    });

    console.log(`[P0.6 RENDER TIMING REPORT]`);
    console.log(`Game real ply length: ${timingResults.realPlyCount} plies`);
    console.log(`Single-ply step JS/state-update CPU (${timingResults.singlePlyCpu.samples} samples): p50 = ${timingResults.singlePlyCpu.p50.toFixed(2)}ms, p95 = ${timingResults.singlePlyCpu.p95.toFixed(2)}ms, avg = ${timingResults.singlePlyCpu.avg.toFixed(2)}ms`);
    console.log(`Single-ply frame cadence (${timingResults.frameInterval.samples} samples): p50 = ${timingResults.frameInterval.p50.toFixed(2)}ms, p95 = ${timingResults.frameInterval.p95.toFixed(2)}ms`);
    console.log(`Single-ply step state-update + next paint (${timingResults.singlePly.samples} samples): p50 = ${timingResults.singlePly.p50.toFixed(2)}ms, p95 = ${timingResults.singlePly.p95.toFixed(2)}ms, avg = ${timingResults.singlePly.avg.toFixed(2)}ms`);
    console.log(`Jump-to-end JS/state-update CPU (${timingResults.jumpToEndCpu.samples} samples): p50 = ${timingResults.jumpToEndCpu.p50.toFixed(2)}ms, p95 = ${timingResults.jumpToEndCpu.p95.toFixed(2)}ms, avg = ${timingResults.jumpToEndCpu.avg.toFixed(2)}ms`);
    console.log(`Jump-to-end state-update + next paint (${timingResults.jumpToEnd.samples} samples): p50 = ${timingResults.jumpToEnd.p50.toFixed(2)}ms, p95 = ${timingResults.jumpToEnd.p95.toFixed(2)}ms, avg = ${timingResults.jumpToEnd.avg.toFixed(2)}ms`);
    console.log(`Long tasks count (>50ms) during 35 steps: ${timingResults.longTaskCount}`);
    console.log(`[PER-COMPONENT RENDER COUNTERS ON SINGLE-PLY STEP]`);
    console.log(`Squares re-rendered: ${timingResults.singlePlyRenderCounts.squares} / 64`);
    console.log(`Move spans re-rendered: ${timingResults.singlePlyRenderCounts.moveSpans} / 1000`);
    console.log(`GameInputs re-rendered: ${timingResults.singlePlyRenderCounts.gameInputs}`);
    console.log(`AnalysisPanel re-rendered: ${timingResults.singlePlyRenderCounts.analysisPanel}`);
    console.log(`AnalysisTable re-rendered: ${timingResults.singlePlyRenderCounts.analysisTable}`);
    console.log(`SummaryPanel re-rendered: ${(timingResults.singlePlyRenderCounts as any).summaryPanel}`);
    console.log(`LinesPanel re-rendered: ${(timingResults.singlePlyRenderCounts as any).linesPanel}`);
    console.log(`PositionDetails re-rendered: ${(timingResults.singlePlyRenderCounts as any).positionDetails}`);
    console.log(`EvalGraph re-rendered: ${(timingResults.singlePlyRenderCounts as any).evalGraph}`);
    console.log(`EvalBar re-rendered: ${(timingResults.singlePlyRenderCounts as any).evalBar}`);

    // Q3 assertions: CPU p95 <= 2 ms, zero long tasks, and render counters:
    // squares <= 6, move spans <= 4, hidden panels 0, EvalGraph <= 1.
    //
    // Paint latency is sampled with requestAnimationFrame, so it is quantised to the
    // display cadence: a perfect one-frame update still measures ~16.7 ms on a 60 Hz
    // run. docs/PROGRESS.md documents that these absolute paint numbers are
    // noise-dominated, so the paint budget is expressed in frames observed in this
    // run: the typical step must land inside one frame and the p95 tail inside two.
    // A genuine regression (multi-frame paint, wasted renders, long tasks) still fails.
    const observedCadence = timingResults.frameInterval.p50;
    expect(observedCadence).toBeLessThanOrEqual(40);
    const frameInterval = Math.max(16.67, observedCadence);
    expect(timingResults.singlePlyCpu.p95).toBeLessThanOrEqual(2);
    expect(timingResults.singlePly.p50).toBeLessThanOrEqual(frameInterval * 1.25);
    expect(timingResults.singlePly.p95).toBeLessThanOrEqual(frameInterval * 2);
    expect(timingResults.longTaskCount).toBe(0);
    expect(timingResults.singlePlyRenderCounts.squares).toBeLessThanOrEqual(6);
    expect(timingResults.singlePlyRenderCounts.moveSpans).toBeLessThanOrEqual(4);
    expect(timingResults.singlePlyRenderCounts.gameInputs).toBe(0);
    expect((timingResults.singlePlyRenderCounts as any).summaryPanel).toBe(0);
    expect((timingResults.singlePlyRenderCounts as any).linesPanel).toBe(0);
    expect((timingResults.singlePlyRenderCounts as any).positionDetails).toBe(0);
    expect((timingResults.singlePlyRenderCounts as any).evalGraph).toBeLessThanOrEqual(1);

    expect(timingResults.jumpToEnd.p95).toBeLessThan(50);
    expect(timingResults.realPlyCount).toBeGreaterThanOrEqual(1000);
  });

  test('Click-to-move: play 1. e4', async ({ page }) => {
    await page.goto('http://localhost:3000');
    // Start position is automatically loaded
    await page.click('div[data-testid="square-e2"]');
    await page.click('div[data-testid="square-e4"]');
    
    // Assert FEN
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1');
    
    // Assert move list
    await expect(page.locator('span[data-testid="move-0"]')).toHaveText('1. e4');
  });

  test('Drag-and-drop: play a move by drag', async ({ page }) => {
    await page.goto('http://localhost:3000');
    await openInputsTab(page);
    // Load a custom FEN to drag a knight
    await page.fill('input[placeholder="rnbqkbnr/pppppppp/8..."]', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    await page.click('button[data-testid="load-fen-btn"]');
    
    // Drag e2 to e4
    await page.locator('div[data-testid="square-e2"]').dragTo(page.locator('div[data-testid="square-e4"]'));
    
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1');
  });

  test('Castling UI test', async ({ page }) => {
    await page.goto('http://localhost:3000');
    await openInputsTab(page);
    await page.fill('input[placeholder="rnbqkbnr/pppppppp/8..."]', 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    await page.click('button[data-testid="load-fen-btn"]');
    
    // O-O
    await page.click('div[data-testid="square-e1"]');
    await page.click('div[data-testid="square-g1"]');
    
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue('r3k2r/8/8/8/8/8/8/R4RK1 b kq - 1 1');
  });

  test('En passant UI test', async ({ page }) => {
    await page.goto('http://localhost:3000');
    await openInputsTab(page);
    await page.fill('input[placeholder="rnbqkbnr/pppppppp/8..."]', 'rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3');
    await page.click('button[data-testid="load-fen-btn"]');
    
    // e5xd6
    await page.click('div[data-testid="square-e5"]');
    await page.click('div[data-testid="square-d6"]');
    
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue('rnbqkbnr/ppp1pppp/3P4/8/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 3');
    // Verify captured pawn is gone
    await expect(page.locator('div[data-testid="square-d5"]')).not.toHaveAttribute('aria-label', /bp/);
  });

  test('Promotion UI test', async ({ page }) => {
    await page.goto('http://localhost:3000');
    await openInputsTab(page);
    await page.fill('input[placeholder="rnbqkbnr/pppppppp/8..."]', 'k7/4P3/8/8/8/8/8/4K3 w - - 0 1');
    await page.click('button[data-testid="load-fen-btn"]');
    
    // e7-e8
    await page.click('div[data-testid="square-e7"]');
    await page.click('div[data-testid="square-e8"]');
    
    // Dialog should appear, click Queen
    await page.click('button[data-testid="promotion-q"]');
    
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue('k3Q3/8/8/8/8/8/8/4K3 b - - 0 1');
  });

  test('Illegal move attempt snaps back with visible message', async ({ page }) => {
    await page.goto('http://localhost:3000');
    
    // Play 1. e5 (illegal for white)
    await page.click('div[data-testid="square-e2"]');
    await page.click('div[data-testid="square-e5"]');
    
    // FEN should be unchanged
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    
    // Error banner should be visible
    await expect(page.locator('div[data-testid="error-banner"]')).toBeVisible();
    await expect(page.locator('div[data-testid="error-banner"]')).toContainText('Illegal');
  });

  test('Board flip works', async ({ page }) => {
    await page.goto('http://localhost:3000');
    // Default is white at bottom (rank 1 is bottom, rank 8 is top)
    // We check if the board flipped by looking at the square test ids order or just making sure the button works
    await page.click('button[data-testid="flip-board"]');
  });

  test('Keyboard regression: Home and End land on correct ply and match expected FEN', async ({ page }) => {
    await page.goto('http://localhost:3000');
    await openInputsTab(page);
    await page.fill('textarea', '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6');
    await page.click('button[data-testid="load-pgn-btn"]');

    // Press End to jump to end (ply 6)
    await page.keyboard.press('End');
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(
      'r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4'
    );

    // Press Home to jump to start (ply 0)
    await page.keyboard.press('Home');
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    );
  });

  test('Keyboard regression: ArrowLeft and ArrowRight navigate plies and match expected FEN', async ({ page }) => {
    await page.goto('http://localhost:3000');
    await openInputsTab(page);
    await page.fill('textarea', '1. e4 e5 2. Nf3 Nc6');
    await page.click('button[data-testid="load-pgn-btn"]');

    // Start at ply 0
    await page.keyboard.press('Home');
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    );

    // ArrowRight -> 1. e4 (ply 1)
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(
      'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
    );

    // ArrowRight -> 1... e5 (ply 2)
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(
      'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'
    );

    // ArrowLeft -> back to 1. e4 (ply 1)
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(
      'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
    );

    // ArrowLeft -> back to ply 0
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    );
  });

  test('Keyboard regression: ArrowUp and ArrowDown navigate variations and match expected FEN', async ({ page }) => {
    await page.goto('http://localhost:3000');
    await openInputsTab(page);
    await page.fill('textarea', '1. e4 e5 (1... c5)');
    await page.click('button[data-testid="load-pgn-btn"]');

    // Start at ply 0, move to 1. e4, then 1... e5
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowRight'); // 1. e4
    await page.keyboard.press('ArrowRight'); // 1... e5 (mainline, child 0)
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(
      'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'
    );

    // Press ArrowDown to switch to next sibling variation: 1... c5 (variation, child 1)
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(
      'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'
    );

    // Press ArrowUp to switch back to mainline: 1... e5 (child 0)
    await page.keyboard.press('ArrowUp');
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(
      'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'
    );
  });

  test('Invalid FEN shows error banner', async ({ page }) => {
    await page.goto('http://localhost:3000');
    await openInputsTab(page);
    await page.fill('input[placeholder="rnbqkbnr/pppppppp/8..."]', 'invalid fen string');
    await page.click('button[data-testid="load-fen-btn"]');
    await expect(page.locator('div[data-testid="error-banner"]')).toBeVisible();
  });

  test('State-sync test: FEN matches board at each ply', async ({ page }) => {
    // We will use a short game or just the start of one
    const fixturesPath = path.resolve(__dirname, '../../../tests/reference/fixtures.json');
    const fixtures = JSON.parse(fs.readFileSync(fixturesPath, 'utf8'));
    const evergreen = fixtures.find((f: any) => f.name === 'Evergreen Game');
    
    await page.goto('http://localhost:3000');
    await openInputsTab(page);
    await page.fill('textarea', evergreen.pgn);
    await page.click('button[data-testid="load-pgn-btn"]');
    
    // We know the moves, we can just click 'next' and check fen
    // Since it's a UI-level test, we can just step through a few plies to ensure sync
    for (let i = 0; i < 5; i++) {
      await page.click('button[data-testid="nav-next"]');
      // Just assert the fen-display updates, which means the state synced
      await expect(page.locator('input[data-testid="fen-display"]')).not.toHaveValue('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    }
  });

  test('360px viewport test', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('http://localhost:3000');

    // 1. Ensure the board, eval bar, eval graph, and tab bar are visible
    const board = page.locator('[data-testid="chessboard"]');
    await expect(board).toBeVisible();
    const evalBar = page.locator('[data-testid="eval-bar"]');
    await expect(evalBar).toBeVisible();
    const evalGraph = page.locator('[data-testid="eval-graph"]');
    await expect(evalGraph).toBeVisible();
    const tabBar = page.locator('[role="tablist"]');
    await expect(tabBar).toBeVisible();

    // 2. Verify no horizontal scrolling at 360px (document.documentElement.scrollWidth <= innerWidth)
    const { scrollWidth, innerWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(innerWidth);

    // 3. Open a panel tab with the keyboard
    const linesTab = page.locator('[data-testid="tab-lines"]');
    await linesTab.focus();
    await page.keyboard.press('Enter');
    await expect(linesTab).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('[data-testid="lines-panel"]')).toBeVisible();

    // 4. Eval-graph keyboard test:
    // Load a short test game
    const pgn = '1. e4 e5 2. Nf3 Nc6';
    await page.locator('[data-testid="tab-inputs"]').focus();
    await page.keyboard.press('Enter');
    await page.fill('[data-testid="pgn-input"]', pgn);
    await page.click('[data-testid="load-pgn-btn"]');
    await page.click('button[data-testid="nav-first"]');
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    );

    // Focus eval graph
    await evalGraph.focus();

    // Arrow keys move marker without jumping FEN until Enter
    const markerLine = page.locator('[data-testid="current-ply-marker"] line');
    const startX1 = Number(await markerLine.getAttribute('x1'));

    await page.keyboard.press('ArrowRight');
    const rightX1 = Number(await markerLine.getAttribute('x1'));
    expect(rightX1).toBeGreaterThan(startX1);

    // FEN has not jumped yet before Enter
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    );

    // Press Enter to jump to ply 1 (1. e4)
    await page.keyboard.press('Enter');
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(
      'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
    );

    // Press ArrowRight and Enter to jump to ply 2 (1...e5)
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(
      'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'
    );
  });

  test('eval graph on 1000-ply game with sampling and critical markers (Q6)', async ({ page }) => {
    test.setTimeout(60000);
    const fixturesPath = path.resolve(__dirname, '../../../tests/reference/fixtures.json');
    const fixtures = JSON.parse(fs.readFileSync(fixturesPath, 'utf8'));
    const longGame = fixtures.find((f: any) => f.name === 'Synthetic 1000-ply');
    const pgn = longGame.pgn;

    await page.goto('http://localhost:3000');
    await openInputsTab(page);
    
    // Load the 1000-ply PGN
    await page.fill('textarea', pgn);
    await page.click('button[data-testid="load-pgn-btn"]');

    // Wait for the board to render
    await expect(page.locator('[data-testid="chessboard"]')).toBeVisible();

    // Populate classifications and evaluations across the 1000-ply game via E2E store hook
    const criticalPlies = [3, 5, 150, 777, 999];
    const expectedFenMap = await page.evaluate((crPlies) => {
      const store = (window as any).useChessStore.getState();
      const classifications: any[] = [];
      const evalsByPly: Record<number, any> = {};
      const fenMap: Record<number, string> = {};

      let curr = store.tree.root;
      let ply = 1;
      while (curr.children.length > 0) {
        const child = curr.children[0];
        fenMap[ply] = child.fenAfter;

        evalsByPly[ply] = {
          evaluation: { kind: 'cp', value: 20 },
        };

        if (crPlies.includes(ply)) {
          const cls = ply === 5 || ply === 777 ? 'Blunder' : ply === 150 ? 'Missed Win' : 'Mistake';
          classifications.push({
            ply,
            color: child.color,
            playedUci: child.uci || 'g1f3',
            class: cls,
            winPctBefore: 60,
            winPctAfter: 30,
            winPctLoss: 30,
            accuracy: 50,
            cpLoss: 150,
            flags: {},
            reliability: 'high',
          });
        }

        curr = child;
        ply++;
      }

      (window as any).useChessStore.setState({
        evaluationsByPly: evalsByPly,
        classification: classifications,
      });

      return fenMap;
    }, criticalPlies);

    // 1. Assert no Mistake/Blunder/Missed Win marker is dropped by sampling
    for (const ply of criticalPlies) {
      const marker = page.locator(`[data-testid="graph-marker-ply-${ply}"]`);
      await expect(marker).toBeVisible();
    }
    const markerCount = await page.locator('[data-testid^="graph-marker-ply-"]').count();
    expect(markerCount).toBe(criticalPlies.length);

    // 2. Assert clicking a Mistake/Blunder marker jumps to that exact ply and FEN matches
    const blunderMarker5 = page.locator('[data-testid="graph-marker-ply-5"]');
    await blunderMarker5.click();
    await expect(page.locator('[data-testid="current-ply"]')).toHaveText('5');
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(expectedFenMap[5]);

    const marker150 = page.locator('[data-testid="graph-marker-ply-150"]');
    await marker150.click();
    await expect(page.locator('[data-testid="current-ply"]')).toHaveText('150');
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(expectedFenMap[150]);

    // 3. Assert arrow keys reach every ply (including plies that sampling skips)
    // Go back to ply 5
    await blunderMarker5.click();
    await expect(page.locator('[data-testid="current-ply"]')).toHaveText('5');

    // Click board to move focus away from eval-graph
    await page.locator('[data-testid="chessboard"]').click();

    // Arrow keys via page step through contiguous plies 6, 7, 8
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('[data-testid="current-ply"]')).toHaveText('6');
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(expectedFenMap[6]);

    await page.keyboard.press('ArrowRight');
    await expect(page.locator('[data-testid="current-ply"]')).toHaveText('7');
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(expectedFenMap[7]);

    await page.keyboard.press('ArrowRight');
    await expect(page.locator('[data-testid="current-ply"]')).toHaveText('8');
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(expectedFenMap[8]);

    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('[data-testid="current-ply"]')).toHaveText('7');
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(expectedFenMap[7]);

    // Keyboard seeking within focused eval-graph container
    const evalGraph = page.locator('[data-testid="eval-graph"]');
    await evalGraph.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-testid="current-ply"]')).toHaveText('8');

    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-testid="current-ply"]')).toHaveText('9');
  });

  // ============================================================
  // NFR1-01 / NFR1-03: Ply-step latency + Graph pan/zoom proof
  // ============================================================

  const NFR1_VIEWPORTS = [
    { width: 1280, height: 720, label: '1280x720' },
    { width: 1366, height: 768, label: '1366x768' },
    { width: 1440, height: 900, label: '1440x900' },
    { width: 360, height: 640, label: '360x640' },
  ];

  const SAMPLES_PER_VIEWPORT = 50;
  const PLY_STEP_P50_BUDGET_MS = 17;
  const PLY_STEP_P95_BUDGET_MS = 25;
  const MAX_COMMITS_PER_STEP = 2;

  async function loadLongGame(page: any, gameName: string = 'Synthetic Long Game (272 plies)') {
    const fixturesPath = path.resolve(__dirname, '../../../tests/reference/fixtures.json');
    const fixtures = JSON.parse(fs.readFileSync(fixturesPath, 'utf8'));
    const longGame = fixtures.find((f: any) => f.name === gameName);
    const pgn = longGame.pgn;

    await page.goto('http://localhost:3000');

    // Load game directly via store - use the same method as the UI
    await page.evaluate((pgnString: string) => {
      const store = (window as any).useChessStore.getState();
      store.loadPgn(pgnString);
    }, pgn);

    // Wait for the store to process the PGN
    await page.waitForTimeout(2000);

    // Go to start position
    await page.click('button[data-testid="nav-first"]');
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      { timeout: 10000 }
    );
  }

  for (const vp of NFR1_VIEWPORTS) {
    test(`NFR1 ply-step @ ${vp.label}: ArrowRight/Left p50 < ${PLY_STEP_P50_BUDGET_MS}ms, p95 < ${PLY_STEP_P95_BUDGET_MS}ms, <=${MAX_COMMITS_PER_STEP} commits`, async ({ page }) => {
      test.setTimeout(120000);
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await loadLongGame(page);

        // Navigate to around ply 500 for consistent mid-game position
        await page.evaluate(() => {
          const store = (window as any).useChessStore.getState();
          const midPath = Array(500).fill(0);
          store.goToPath(midPath);
        });
        await page.waitForTimeout(500);

        const results = await page.evaluate(async (samples: number) => {
          const waitPaint = () => new Promise(r => requestAnimationFrame(r));
          const waitPaintWithTs = () => new Promise<number>(r => requestAnimationFrame(r));
          const store = (window as any).useChessStore.getState();

          let longTaskCount = 0;
          let observer: any = null;
          try {
            observer = new PerformanceObserver((list) => {
              for (const entry of list.getEntries()) {
                if (entry.duration > 50) longTaskCount++;
              }
            });
            observer.observe({ entryTypes: ['longtask'] });
          } catch (e) {
            // ignore
          }

          const rightMeasures: number[] = [];
          const rightCpuMeasures: number[] = [];
          const rightCommits: number[] = [];
          const leftMeasures: number[] = [];
          const leftCpuMeasures: number[] = [];
          const leftCommits: number[] = [];

          // Helper to step and measure
          async function stepAndMeasure(direction: 'right' | 'left', idx: number) {
            const startMark = `${direction}-start-${idx}`;
            const cpuMark = `${direction}-cpu-${idx}`;
            const endMark = `${direction}-end-${idx}`;
            const measureName = `${direction}-step-${idx}`;
            const cpuMeasureName = `${direction}-cpu-step-${idx}`;

            const commitStartIdx = ((window as any).__reactProfilerCommits || []).length;
            performance.mark(startMark);
            if (direction === 'right') {
              store.goToPath([...store.currentPath, 0]);
            } else {
              const path = [...store.currentPath];
              path.pop();
              store.goToPath(path);
            }
            performance.mark(cpuMark);
            await waitPaintWithTs();
            performance.mark(endMark);

            const commits = ((window as any).__reactProfilerCommits || []).slice(commitStartIdx);
            const commitDuration = commits.reduce((sum: number, c: any) => sum + c.actualDuration, 0);

            performance.measure(cpuMeasureName, startMark, cpuMark);
            performance.measure(measureName, startMark, endMark);

            const cpuDuration = performance.getEntriesByName(cpuMeasureName)[0]?.duration ?? 0;
            const totalDuration = performance.getEntriesByName(measureName)[0]?.duration ?? 0;

            return { cpuDuration, totalDuration, commitCount: commits.length, commitDuration };
          }

          // Warmup: 5 steps each direction
          for (let w = 0; w < 5; w++) {
            await stepAndMeasure('right', w);
            await waitPaint();
          }
          for (let w = 0; w < 5; w++) {
            await stepAndMeasure('left', w);
            await waitPaint();
          }

          // Measure ArrowRight steps
          for (let i = 0; i < samples; i++) {
            const r = await stepAndMeasure('right', i);
            rightCpuMeasures.push(r.cpuDuration);
            rightMeasures.push(r.totalDuration);
            rightCommits.push(r.commitCount);
            await waitPaint();
          }

          // Measure ArrowLeft steps
          for (let i = 0; i < samples; i++) {
            const r = await stepAndMeasure('left', i);
            leftCpuMeasures.push(r.cpuDuration);
            leftMeasures.push(r.totalDuration);
            leftCommits.push(r.commitCount);
            await waitPaint();
          }

          if (observer) observer.disconnect();

          const calcPercentiles = (arr: number[]) => {
            const sorted = [...arr].sort((a, b) => a - b);
            const p50 = sorted[Math.floor(sorted.length * 0.50)];
            const p95 = sorted[Math.floor(sorted.length * 0.95)];
            const avg = sorted.reduce((a, b) => a + b, 0) / sorted.length;
            return { p50, p95, avg, samples: sorted.length };
          };

          return {
            longTaskCount,
            right: calcPercentiles(rightMeasures),
            rightCpu: calcPercentiles(rightCpuMeasures),
            rightCommits: calcPercentiles(rightCommits),
            left: calcPercentiles(leftMeasures),
            leftCpu: calcPercentiles(leftCpuMeasures),
            leftCommits: calcPercentiles(leftCommits),
          };
        }, SAMPLES_PER_VIEWPORT);

        console.log(`[NFR1 PLY-STEP @ ${vp.label}]`);
        console.log(`  ArrowRight: p50=${results.right.p50.toFixed(2)}ms p95=${results.right.p95.toFixed(2)}ms avg=${results.right.avg.toFixed(2)}ms commits p50=${results.rightCommits.p50.toFixed(2)} p95=${results.rightCommits.p95.toFixed(2)}`);
        console.log(`  ArrowLeft:  p50=${results.left.p50.toFixed(2)}ms p95=${results.left.p95.toFixed(2)}ms avg=${results.left.avg.toFixed(2)}ms commits p50=${results.leftCommits.p50.toFixed(2)} p95=${results.leftCommits.p95.toFixed(2)}`);
        console.log(`  Long tasks (>50ms): ${results.longTaskCount}`);

        // Assertions
        expect(results.right.p50, `ArrowRight p50 @ ${vp.label}`).toBeLessThan(PLY_STEP_P50_BUDGET_MS);
        expect(results.right.p95, `ArrowRight p95 @ ${vp.label}`).toBeLessThan(PLY_STEP_P95_BUDGET_MS);
        expect(results.left.p50, `ArrowLeft p50 @ ${vp.label}`).toBeLessThan(PLY_STEP_P50_BUDGET_MS);
        expect(results.left.p95, `ArrowLeft p95 @ ${vp.label}`).toBeLessThan(PLY_STEP_P95_BUDGET_MS);
        expect(results.rightCommits.p95, `ArrowRight max commits @ ${vp.label}`).toBeLessThanOrEqual(MAX_COMMITS_PER_STEP);
        expect(results.leftCommits.p95, `ArrowLeft max commits @ ${vp.label}`).toBeLessThanOrEqual(MAX_COMMITS_PER_STEP);
        expect(results.longTaskCount, `Long tasks @ ${vp.label}`).toBe(0);
      });

      test(`NFR1 graph pan/zoom @ ${vp.label}: zero React commits mid-gesture, transform-driven`, async ({ page }) => {
        test.setTimeout(120000);
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await loadLongGame(page);

        // Populate evaluations for the graph
        await page.evaluate(() => {
          const store = (window as any).useChessStore.getState();
          const evalsByPly: Record<number, any> = {};
          let curr = store.tree.root;
          let ply = 1;
          while (curr.children.length > 0) {
            const child = curr.children[0];
            evalsByPly[ply] = { evaluation: { kind: 'cp', value: Math.floor(Math.random() * 200) - 100 } };
            curr = child;
            ply++;
          }
          (window as any).useChessStore.setState({ evaluationsByPly: evalsByPly });
        });

        await page.waitForTimeout(500);

        // Ensure graph-plot is visible and get its bounding box for event targeting
        const graphPlot = page.locator('[data-testid="graph-plot"]');
        await expect(graphPlot).toBeVisible();

        // Get initial transform of graph-viewport (should be identity)
        const initialTransform = await page.locator('[data-testid="graph-viewport"]').evaluate(el => el.style.transform);

        // Start React Profiler commit tracking + long task observer
        await page.evaluate(() => {
          (window as any).__reactProfilerCommits = [];
          (window as any).__originalConsoleLog = console.log;
          (window as any).__longTaskCount = 0;
          try {
            const observer = new PerformanceObserver((list) => {
              for (const entry of list.getEntries()) {
                if (entry.duration > 50) (window as any).__longTaskCount++;
              }
            });
            observer.observe({ entryTypes: ['longtask'] });
            (window as any).__longTaskObserver = observer;
          } catch (e) {
            // ignore
          }
        });

        // --- REAL wheel zoom gesture (30 steps, scale 1 -> 4) ---
        const plotBox = await graphPlot.boundingBox();
        if (!plotBox) throw new Error('graph-plot bounding box not found');

        const centerX = plotBox.x + plotBox.width / 2;
        const centerY = plotBox.y + plotBox.height / 2;

        // Dispatch 30 wheel events to zoom in from 1x to ~4x
        for (let i = 0; i < 30; i++) {
          await page.evaluate(({ cx, cy }) => {
            const el = document.querySelector('[data-testid="graph-plot"]');
            if (el) {
              el.dispatchEvent(new WheelEvent('wheel', {
                deltaX: 0,
                deltaY: -120,
                clientX: cx,
                clientY: cy,
                bubbles: true,
                cancelable: true,
              }));
            }
          }, { cx: centerX, cy: centerY });
          await page.waitForTimeout(16); // ~60fps
        }

        // --- REAL drag pan gesture (30 steps, pan left) ---
        await page.mouse.move(centerX, centerY);
        await page.mouse.down();

        for (let i = 0; i < 30; i++) {
          await page.mouse.move(centerX - i * 20, centerY, { steps: 1 });
          await page.waitForTimeout(16);
        }

        await page.mouse.up();

        // Wait for wheel commit timer (150ms) to fire
        await page.waitForTimeout(200);

        // Collect results
        const graphResults = await page.evaluate(() => {
          const commits = ((window as any).__reactProfilerCommits || []);
          const evalGraphCommits = commits.filter((c: any) => c.id === 'EvalGraph');
          const longTaskCount = (window as any).__longTaskCount || 0;
          const viewportEl = document.querySelector('[data-testid="graph-viewport"]') as HTMLElement | null;
          const finalTransform = viewportEl?.style.transform || '';
          return {
            longTaskCount,
            totalCommits: commits.length,
            evalGraphCommits: evalGraphCommits.length,
            evalGraphCommitDetails: evalGraphCommits.map((c: any) => ({ phase: c.phase, actualDuration: c.actualDuration })),
            finalTransform,
          };
        });

        console.log(`[NFR1 GRAPH PAN/ZOOM @ ${vp.label}]`);
        console.log(`  Total commits during gesture: ${graphResults.totalCommits}`);
        console.log(`  EvalGraph commits during gesture: ${graphResults.evalGraphCommits}`);
        console.log(`  Long tasks (>50ms): ${graphResults.longTaskCount}`);
        console.log(`  Final transform: ${graphResults.finalTransform}`);

        // Assertions for NFR1-03
        expect(graphResults.longTaskCount, `Long tasks during pan/zoom @ ${vp.label}`).toBe(0);
        expect(graphResults.evalGraphCommits, `EvalGraph commits mid-gesture @ ${vp.label}`).toBe(0);
        expect(graphResults.finalTransform).toContain('scale(');
        expect(graphResults.finalTransform).toContain('translateX(');
      });
  }
});
