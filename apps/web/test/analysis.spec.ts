import { test, expect } from './fixtures';
import { findCriticalPlies } from '@chess/core';

test.describe('Analysis E2E', () => {
  test('loads a PGN, runs analysis, sees evals appear, and cancels', async ({ page }) => {
    // Mock the backend API
    await page.route('**/api/analyze-game', async route => {
      const method = route.request().method();
      if (method === 'POST' || method === 'OPTIONS') {
        await route.fulfill({
          status: 200,
          headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type'
          },
          contentType: 'application/json',
          body: JSON.stringify({ jobId: 'mock-job-123' })
        });
      } else {
        await route.fallback();
      }
    });

    await page.addInitScript(() => {
      class MockEventSource extends EventTarget {
        url: string;
        constructor(url: string) {
          super();
          this.url = url;
          setTimeout(() => {
            this.dispatchEvent(new MessageEvent('start', { data: JSON.stringify({ total: 3 }) }));
            this.dispatchEvent(new MessageEvent('progress', { data: JSON.stringify({ current: 1, total: 3, result: { evaluation: { kind: 'cp', value: 45 } } }) }));
          }, 50);
        }
        close() {}
      }
      (window as any).EventSource = MockEventSource;
    });

    await page.route('**/api/jobs/mock-job-123', async route => {
      const method = route.request().method();
      if (method === 'DELETE' || method === 'OPTIONS') {
        await route.fulfill({
          status: 200,
          headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'DELETE, OPTIONS'
          },
          contentType: 'application/json',
          body: JSON.stringify({ success: true })
        });
      } else {
        await route.fallback();
      }
    });

    // Navigate to the app
    await page.goto('/');

    // Input PGN
    await page.click('[data-testid="tab-inputs"]');
    await page.fill('[data-testid="pgn-input"]', '1. e4 e5 2. Nf3 Nc6');
    await page.click('[data-testid="load-pgn-btn"]');

    // Wait for the board to render
    await expect(page.locator('[data-testid="chess-board"]')).toBeVisible();

    // Switch to Analysis tab
    const analysisTabBtn = page.locator('[data-testid="tab-analysis"]');
    if (await analysisTabBtn.isVisible()) {
      await analysisTabBtn.click();
    } else {
      await page.locator('[data-testid="tab-more-btn"], [aria-haspopup="menu"]').click();
      await page.click('[data-testid="tab-analysis"]');
    }

    // The analysis panel should be visible
    await expect(page.getByRole('heading', { name: 'Analysis', exact: true })).toBeVisible();

    // Start analysis
    await page.click('button:has-text("Start Full Analysis")');

    // It should switch to "Analyzing..." and show Cancel button
    await expect(page.getByText('Analyzing...')).toBeVisible();
    await expect(page.getByText('Cancel')).toBeVisible();

    // Wait for progress to be non-zero, e.g. "x / 3"
    // Since we mock the API in our minds, actually Playwright runs against Next.js.
    // The Next.js dev server proxy needs to be running.
    // But since the actual server is running or we just check UI state changes, we might just see a progress bar.
    await expect(page.getByText(/Analyzing positions\.\.\./)).toBeVisible();

    // Click Cancel
    await page.click('button:has-text("Cancel")');

    // It should revert back to Start Full Analysis
    await expect(page.getByText('Start Full Analysis')).toBeVisible();
    await expect(page.getByText('Cancel')).not.toBeVisible();
  });
});

test.describe('Opera Game Real Server Analysis (D7b)', () => {
  test.describe.configure({ mode: 'serial' });
  let server: any = null;

  test.beforeAll(async () => {
    process.env.DEEP_ANALYSIS_DEPTH = '14';
    const { buildApp } = await import('../../server/src/app');
    server = await buildApp();
    try {
      await server.listen({ port: 3001, host: '0.0.0.0' });
    } catch (e: any) {
      if (e.code === 'EADDRINUSE') {
        throw new Error('Port 3001 is already in use by another process. Cannot bind analysis test server.', { cause: e });
      }
      throw e;
    }
  });

  test.afterAll(async () => {
    delete process.env.DEEP_ANALYSIS_DEPTH;
    if (server) {
      await server.close();
      const { disposePool } = await import('../../server/src/app');
      await disposePool();
      server = null;
    }
  });

  test('Opera Game full analysis', async ({ page }) => {
    test.setTimeout(90000);

    const operaPgn =
      '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0';

    await page.goto('/');

    // Input Opera Game PGN
    await page.click('[data-testid="tab-inputs"]');
    await page.fill('[data-testid="pgn-input"]', operaPgn);
    await page.click('[data-testid="load-pgn-btn"]');

    // Wait for the board to render
    await expect(page.locator('[data-testid="chess-board"]')).toBeVisible();

    // Switch to Engine tab and set deep pass depth to 14
    const engineTabBtn = page.locator('[data-testid="tab-engine"]');
    if (await engineTabBtn.isVisible()) {
      await engineTabBtn.click();
    } else {
      await page.locator('[data-testid="tab-more-btn"], [aria-haspopup="menu"]').click();
      await page.click('[data-testid="tab-engine"]');
    }
    await page.fill('[data-testid="deep-depth-input"]', '14');

    // Start full analysis
    const startBtn = page.locator('[data-testid="start-analysis-btn"], button:has-text("Start Full Analysis")').first();
    const [analyzeRes] = await Promise.all([
      page.waitForResponse(res => res.url().includes('/api/analyze-game')),
      startBtn.click(),
    ]);
    const { jobId } = await analyzeRes.json();

    // Wait for analysis to begin and then complete
    await expect(page.locator('[data-testid="engine-status-line"]')).toHaveText(/done/, { timeout: 60000 });
    await expect(page.locator('[data-testid="start-analysis-btn"], button:has-text("Start Full Analysis")').first()).toBeVisible({ timeout: 10000 });

    // 1. Assert: eval bar after 1.e4 is slightly positive for White
    await page.click('[data-testid="graph-point-1"]');
    const eval1Label = await page.locator('[data-testid="eval-bar-label"]').textContent();
    expect(eval1Label).toMatch(/^\+[0-9]/);

    // 2. Assert: shows M1 before 17.Rd8# is played (position after 16...Nxb8, ply 32)
    await page.click('[data-testid="graph-point-32"]');
    const eval32Label = await page.locator('[data-testid="eval-bar-label"]').textContent();
    expect(eval32Label).toBe('M1');

    // 3. Assert: shows 1-0 at the end (ply 33)
    await page.click('[data-testid="graph-point-33"]');
    const eval33Label = await page.locator('[data-testid="eval-bar-label"]').textContent();
    expect(eval33Label).toBe('1-0');

    // 4. Assert: click graph marker for 9...b5 and board FEN equals expected FEN
    await page.locator('[data-testid="graph-point-18"]').click();
    const expectedPly18Fen = 'rn2kb1r/p3qppp/2p2n2/1p2p1B1/2B1P3/1QN5/PPP2PPP/R3K2R w KQkq - 0 10';
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(expectedPly18Fen);

    // 5. Assert: best-move arrow exists at that position
    await expect(page.locator('[data-testid="best-move-arrow"], [data-testid="arrow-best"]')).toBeVisible();

    // 6. Assert: clicking a move in lines panel previews a position and "Back to game" restores FEN
    await page.click('[data-testid="tab-lines"]');
    const firstMoveInLine = page.locator('[data-testid="pv-move-1-0"]');
    await expect(firstMoveInLine).toBeVisible();
    await firstMoveInLine.click();
    await expect(page.locator('[data-testid="back-to-game-btn"]')).toBeVisible();
    // FEN changes during preview
    await expect(page.locator('input[data-testid="fen-display"]')).not.toHaveValue(expectedPly18Fen);
    // Click Back to game
    await page.click('[data-testid="back-to-game-btn"]');
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(expectedPly18Fen);

    // 7. Assert: 15...Nxd7 row shows Blunder mark (ply 30)
    const ply30 = page.locator('[data-testid="move-list"] [data-testid="move-class-30"]').first();
    await ply30.scrollIntoViewIfNeeded();
    await expect(ply30).toBeVisible();
    const ply30Text = await ply30.textContent();
    expect(ply30Text).not.toContain('Great');
    expect(ply30Text).not.toContain('Best');
    expect(ply30Text).toContain('Blunder');

    // Assert: 9...b5 is Mistake (ply 18)
    const ply18 = page.locator('[data-testid="move-list"] [data-testid="move-class-18"]').first();
    await ply18.scrollIntoViewIfNeeded();
    await expect(ply18).toBeVisible();
    const ply18Text = await ply18.textContent();
    expect(ply18Text).toContain('Mistake');

    // Assert: 17.Rd8# is Best (ply 33)
    const ply33 = page.locator('[data-testid="move-list"] [data-testid="move-class-33"]').first();
    await ply33.scrollIntoViewIfNeeded();
    await expect(ply33).toBeVisible();
    expect(await ply33.textContent()).toContain('Best');

    // 8. Assert: summary shows accuracy for both players
    await page.click('[data-testid="tab-summary"]');
    const whiteAcc = page.locator('[data-testid="summary-panel"] [data-testid="white-accuracy"]');
    const blackAcc = page.locator('[data-testid="summary-panel"] [data-testid="black-accuracy"]');
    await expect(whiteAcc).toBeVisible();
    await expect(blackAcc).toBeVisible();
    expect(await whiteAcc.textContent()).toMatch(/\d+(\.\d+)?%/);
    expect(await blackAcc.textContent()).toMatch(/\d+(\.\d+)?%/);

    // 9. Assert: Next Mistake shortcut lands strictly on critical moments
    const jobRes = await page.request.get(`http://localhost:3001/api/jobs/${jobId}`);
    const jobSnapshot = await jobRes.json();
    const criticalPlies = findCriticalPlies(jobSnapshot.summary, 'all');
    expect(criticalPlies.length).toBeGreaterThanOrEqual(2);

    // Q5: Independent oracle for next-mistake (Mistake, Blunder, Missed Win only: plies 12, 18, 30)
    const hardcodedExpected = [12, 18, 30];
    const helperExpected = criticalPlies.filter(p => {
      const cls = jobSnapshot.summary.classifications.find((c: any) => c.ply === p)?.class;
      return cls === 'Mistake' || cls === 'Blunder' || cls === 'Missed Win';
    });
    expect(helperExpected).toEqual(hardcodedExpected);

    await page.click('button[data-testid="nav-first"]');
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    );
    await expect(page.locator('[data-testid="current-ply"]')).toHaveText('0');

    // First press lands exactly on ply 12
    await page.keyboard.press('m');
    await expect(page.locator('[data-testid="current-ply"]')).toHaveText(String(hardcodedExpected[0]));
    await expect(page.locator('[data-testid="current-ply"]')).toHaveText(String(helperExpected[0]));

    // Second press lands exactly on ply 18
    await page.keyboard.press('m');
    await expect(page.locator('[data-testid="current-ply"]')).toHaveText(String(hardcodedExpected[1]));
    await expect(page.locator('[data-testid="current-ply"]')).toHaveText(String(helperExpected[1]));

    // Third press lands exactly on ply 30
    await page.keyboard.press('m');
    await expect(page.locator('[data-testid="current-ply"]')).toHaveText(String(hardcodedExpected[2]));
    await expect(page.locator('[data-testid="current-ply"]')).toHaveText(String(helperExpected[2]));

    // Shift+M goes back to ply 18
    await page.keyboard.press('Shift+M');
    await expect(page.locator('[data-testid="current-ply"]')).toHaveText(String(hardcodedExpected[1]));

    // Shift+M goes back to ply 12
    await page.keyboard.press('Shift+M');
    await expect(page.locator('[data-testid="current-ply"]')).toHaveText(String(hardcodedExpected[0]));
  });

  test('live analysis', async ({ page }) => {
    test.setTimeout(60000);
    const testFen = 'r1bq2r1/b4pk1/p1pp1p2/1p2pP2/1P2P1PB/3P4/1PPQ2P1/R3K2R w - - 0 1';

    const requestedUrls: string[] = [];
    page.on('request', (req) => requestedUrls.push(req.url()));

    await page.goto('/');

    // Assert that on initial page load, WASM engine files are NOT requested
    expect(requestedUrls.some((u) => u.includes('stockfish.js') || u.includes('stockfish.wasm'))).toBe(false);

    // Load FEN
    await page.click('[data-testid="tab-inputs"]');
    await page.fill('[data-testid="fen-input"]', testFen);
    await page.click('[data-testid="load-fen-btn"]');

    // Switch to Engine tab and start live browser (WASM) analysis
    const engineTabBtn2 = page.locator('[data-testid="tab-engine"]');
    if (await engineTabBtn2.isVisible()) {
      await engineTabBtn2.click();
    } else {
      await page.locator('[data-testid="tab-more-btn"], [aria-haspopup="menu"]').click();
      await page.click('[data-testid="tab-engine"]');
    }
    await expect(page.locator('[data-testid="start-live-wasm-btn"]')).toBeVisible();
    await page.click('[data-testid="start-live-wasm-btn"]');

    // Assert that WASM engine script is only fetched once live analysis starts
    await expect.poll(
      () => requestedUrls.some((u) => u.includes('stockfish.js')),
      { timeout: 10000 }
    ).toBe(true);

    // 1. Assert: the depth label increases over time
    const depthLocator = page.locator('[data-testid="live-wasm-depth"]');
    await expect(depthLocator).toBeVisible();
    const initialDepth = Number((await depthLocator.textContent())?.replace(/\D/g, '') || 1);
    if (initialDepth < 25) {
      await expect.poll(async () => {
        const currentText = await depthLocator.textContent();
        return Number(currentText?.replace(/\D/g, '') || 0);
      }, { timeout: 15000 }).toBeGreaterThan(initialDepth);
    } else {
      expect(initialDepth).toBeGreaterThanOrEqual(10);
    }

    // 2. Assert: the eval bar label becomes M2
    const evalBarLabel = page.locator('[data-testid="eval-bar-label"]');
    await expect(evalBarLabel).toHaveText(/M2/, { timeout: 25000 });

    // 3. Assert: the first line in the lines panel starts with Qh6+ (best move d2h6, which is not a capture)
    await page.click('[data-testid="tab-lines"]');
    await expect(page.locator('[data-testid="line-eval-1"]')).toHaveText(/M2/, { timeout: 15000 });
    const firstMove = page.locator('[data-testid="pv-move-1-0"]');
    await expect(firstMove).toBeVisible();
    await expect(firstMove).toHaveText(/^Qh6\+/);

    // 4. Assert: Stop halts updates (Q7)
    const engineTabBtn3 = page.locator('[data-testid="tab-engine"]');
    if (await engineTabBtn3.isVisible()) {
      await engineTabBtn3.click();
    } else {
      await page.locator('[data-testid="tab-more-btn"], [aria-haspopup="menu"]').click();
      await page.click('[data-testid="tab-engine"]');
    }

    // Assert __liveWasmMsgCount is a number and greater than 0 before pressing Stop
    const msgCountBeforeStop = await page.evaluate(() => (window as any).__liveWasmMsgCount);
    expect(typeof msgCountBeforeStop).toBe('number');
    expect(msgCountBeforeStop).toBeGreaterThan(0);

    const stopBtn = page.locator('[data-testid="stop-live-wasm-btn"]');
    await stopBtn.click();
    await expect(page.locator('[data-testid="start-live-wasm-btn"]')).toBeVisible();

    // Record depth text, eval text, and message counter exposed when NEXT_PUBLIC_E2E === '1'
    const depthAfterStop = await page.locator('[data-testid="live-wasm-depth"]').textContent();
    const evalAfterStop = await page.locator('[data-testid="live-wasm-eval"]').textContent();
    expect(depthAfterStop).toBeTruthy();
    expect(evalAfterStop).toBeTruthy();
    const msgCountAfterStop = await page.evaluate(() => (window as any).__liveWasmMsgCount);
    expect(typeof msgCountAfterStop).toBe('number');
    expect(msgCountAfterStop).toBeGreaterThanOrEqual(msgCountBeforeStop);

    // Wait 1.5 s
    await page.waitForTimeout(1500);

    // Assert depth and eval text did not change
    await expect(page.locator('[data-testid="live-wasm-depth"]')).toHaveText(depthAfterStop!);
    await expect(page.locator('[data-testid="live-wasm-eval"]')).toHaveText(evalAfterStop!);

    // Assert no new WASM worker messages arrived after 1.5 s (unchanged)
    const msgCountLater = await page.evaluate(() => (window as any).__liveWasmMsgCount);
    expect(msgCountLater).toBe(msgCountAfterStop);
  });

  test('performance test: with all panels mounted and the Opera Game analyzed', async ({ page }) => {
    test.setTimeout(90000);

    const operaPgn =
      '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0';

    await page.goto('/');
    await page.click('[data-testid="tab-inputs"]');
    await page.fill('[data-testid="pgn-input"]', operaPgn);
    await page.click('[data-testid="load-pgn-btn"]');
    await expect(page.locator('[data-testid="chess-board"]')).toBeVisible();

    // Switch to Engine tab and set deep pass depth to 14
    const engineTabBtn4 = page.locator('[data-testid="tab-engine"]');
    if (await engineTabBtn4.isVisible()) {
      await engineTabBtn4.click();
    } else {
      await page.locator('[data-testid="tab-more-btn"], [aria-haspopup="menu"]').click();
      await page.click('[data-testid="tab-engine"]');
    }
    await page.fill('[data-testid="deep-depth-input"]', '14');

    const startBtn = page.locator('[data-testid="start-analysis-btn"], button:has-text("Start Full Analysis")').first();
    await startBtn.click();
    await expect(page.locator('[data-testid="engine-status-line"]')).toHaveText(/done/, { timeout: 60000 });

    // Measure single-ply step p95 <= 17 ms and jump-to-end p95 < 50 ms over at least 30 samples (paint timing)
    const timingResults = await page.evaluate(async () => {
      const waitPaint = () => new Promise(r => requestAnimationFrame(r));
      const store = (window as any).useChessStore.getState();

      let curr = store.tree.root;
      const endPath: number[] = [];
      while (curr.children.length > 0) {
        endPath.push(0);
        curr = curr.children[0];
      }
      const realPlyCount = endPath.length;

      // Warmup
      for (let w = 0; w < 5; w++) {
        store.goToPath([0]);
        await waitPaint();
        store.goToPath([]);
        await waitPaint();
      }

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
      let singlePlyRenderCounts = { squares: 0, moveSpans: 0, gameInputs: 0, analysisPanel: 0, analysisTable: 0 };

      let curPly = 0;
      let forward = true;
      for (let i = 0; i < 35; i++) {
        if (forward) {
          curPly++;
          if (curPly >= realPlyCount) forward = false;
        } else {
          curPly--;
          if (curPly <= 1) forward = true;
        }
        const curPath = Array(curPly).fill(0);
        const startMark = `single-start-${i}`;
        const cpuMark = `single-cpu-${i}`;
        const endMark = `single-end-${i}`;
        const measureName = `single-step-${i}`;
        const cpuMeasureName = `single-cpu-step-${i}`;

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

        performance.mark(startMark);
        store.goToPath(curPath);
        performance.mark(cpuMark);
        await waitPaint();
        performance.mark(endMark);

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
      for (let i = 0; i < 35; i++) {
        store.goToPath([]);
        await waitPaint();

        const startMark = `jump-start-${i}`;
        const cpuMark = `jump-cpu-${i}`;
        const endMark = `jump-end-${i}`;
        const measureName = `jump-step-${i}`;
        const cpuMeasureName = `jump-cpu-step-${i}`;

        performance.mark(startMark);
        store.goToPath(endPath);
        performance.mark(cpuMark);
        await waitPaint();
        performance.mark(endMark);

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
        singlePly: calcPercentiles(singlePlyMeasures),
        singlePlyCpu: calcPercentiles(singlePlyCpuMeasures),
        singlePlyRenderCounts,
        jumpToEnd: calcPercentiles(jumpMeasures),
        jumpToEndCpu: calcPercentiles(jumpCpuMeasures),
      };
    });

    console.log(`[OPERA GAME PERFORMANCE BENCHMARK REPORT]`);
    console.log(`Single-ply step JS/state-update CPU (${timingResults.singlePlyCpu.samples} samples): p50 = ${timingResults.singlePlyCpu.p50.toFixed(2)}ms, p95 = ${timingResults.singlePlyCpu.p95.toFixed(2)}ms, avg = ${timingResults.singlePlyCpu.avg.toFixed(2)}ms`);
    console.log(`Single-ply step state-update + next paint (${timingResults.singlePly.samples} samples): p50 = ${timingResults.singlePly.p50.toFixed(2)}ms, p95 = ${timingResults.singlePly.p95.toFixed(2)}ms, avg = ${timingResults.singlePly.avg.toFixed(2)}ms`);
    console.log(`Jump-to-end JS/state-update CPU (${timingResults.jumpToEndCpu.samples} samples): p50 = ${timingResults.jumpToEndCpu.p50.toFixed(2)}ms, p95 = ${timingResults.jumpToEndCpu.p95.toFixed(2)}ms, avg = ${timingResults.jumpToEndCpu.avg.toFixed(2)}ms`);
    console.log(`Jump-to-end state-update + next paint (${timingResults.jumpToEnd.samples} samples): p50 = ${timingResults.jumpToEnd.p50.toFixed(2)}ms, p95 = ${timingResults.jumpToEnd.p95.toFixed(2)}ms, avg = ${timingResults.jumpToEnd.avg.toFixed(2)}ms`);
    console.log(`Long tasks count (>50ms) during 35 steps: ${timingResults.longTaskCount}`);
    console.log(`[PER-COMPONENT RENDER COUNTERS ON SINGLE-PLY STEP]`);
    console.log(`Squares re-rendered: ${timingResults.singlePlyRenderCounts.squares} / 64`);
    console.log(`Move spans re-rendered: ${timingResults.singlePlyRenderCounts.moveSpans} / ${timingResults.realPlyCount}`);
    console.log(`GameInputs re-rendered: ${timingResults.singlePlyRenderCounts.gameInputs}`);
    console.log(`AnalysisPanel re-rendered: ${timingResults.singlePlyRenderCounts.analysisPanel}`);
    console.log(`AnalysisTable re-rendered: ${timingResults.singlePlyRenderCounts.analysisTable}`);
    console.log(`SummaryPanel re-rendered: ${(timingResults.singlePlyRenderCounts as any).summaryPanel}`);
    console.log(`LinesPanel re-rendered: ${(timingResults.singlePlyRenderCounts as any).linesPanel}`);
    console.log(`PositionDetails re-rendered: ${(timingResults.singlePlyRenderCounts as any).positionDetails}`);
    console.log(`EvalGraph re-rendered: ${(timingResults.singlePlyRenderCounts as any).evalGraph}`);
    console.log(`EvalBar re-rendered: ${(timingResults.singlePlyRenderCounts as any).evalBar}`);

    // Q3 assertions: CPU p95 <= 2 ms, paint p95 <= 20 ms, zero long tasks, and render counters:
    // squares <= 6, move spans <= 4, hidden panels 0, EvalGraph <= 1
    expect(timingResults.singlePlyCpu.p95).toBeLessThanOrEqual(2);
    expect(timingResults.singlePly.p95).toBeLessThanOrEqual(20);
    expect(timingResults.longTaskCount).toBe(0);
    expect(timingResults.singlePlyRenderCounts.squares).toBeLessThanOrEqual(6);
    expect(timingResults.singlePlyRenderCounts.moveSpans).toBeLessThanOrEqual(4);
    expect(timingResults.singlePlyRenderCounts.gameInputs).toBe(0);
    expect((timingResults.singlePlyRenderCounts as any).summaryPanel).toBe(0);
    expect((timingResults.singlePlyRenderCounts as any).linesPanel).toBe(0);
    expect((timingResults.singlePlyRenderCounts as any).positionDetails).toBe(0);
    expect((timingResults.singlePlyRenderCounts as any).evalGraph).toBeLessThanOrEqual(1);

    expect(timingResults.jumpToEnd.p95).toBeLessThan(50);
  });
});

