import { getPositionsToAnalyze } from '../packages/core/dist/index.js';
import { EnginePool, AnalysisOrchestrator } from '../packages/engine/dist/index.js';
import { AnalysisCache } from '../packages/core/dist/index.js';
import { metricsRegistry } from '../apps/server/dist/metrics.js';

const operaPgn = '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0';
const evergreenPgn = '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4 7. O-O d3 8. Qb3 Qf6 9. e5 Qg6 10. Re1 Nge7 11. Ba3 b5 12. Qxb5 Rb8 13. Qa4 Bb6 14. Nbd2 Bb7 15. Ne4 Qf5 16. Bxd3 Qh5 17. Nf6+ gxf6 18. exf6 Rg8 19. Rad1 Qxf3 20. Rxe7+ Nxe7 21. Qxd7+ Kxd7 22. Bf5+ Ke8 23. Bd7+ Kf8 24. Bxe7# 1-0';
const transpositionPgn = '1. d4 d6 2. e4 e5 3. Nf3 Bg4 4. c3';

async function runAnalysis(orchestrator, positions, depth = 6) {
  const results = [];
  for await (const r of orchestrator.analyzePositions(positions, { depth }, { MultiPV: '1' })) {
    results.push(r);
  }
  return results;
}

async function main() {
  console.log('--- STEP 9: REDUNDANT ENGINE CALLS AUDIT ---');

  const pool = new EnginePool(2, {
    stockfishPath: './engines/stockfish/stockfish.exe',
  });
  await pool.init();

  const cache = new AnalysisCache(1000);
  const orchestrator = new AnalysisOrchestrator(pool, cache);

  metricsRegistry.bind({
    enginePool: pool,
    cache: cache,
  });

  const operaPositions = getPositionsToAnalyze(operaPgn);
  const evergreenPositions = getPositionsToAnalyze(evergreenPgn);
  const transposePositions = getPositionsToAnalyze(transpositionPgn);

  console.log(`Opera unique non-terminal FENs: ${operaPositions.length}`);
  console.log(`Evergreen unique non-terminal FENs: ${evergreenPositions.length}`);
  console.log(`Transposition total non-terminal FENs: ${transposePositions.length}`);

  // Initial invocations
  console.log(`Initial pool invocations: ${pool.totalInvocations}`);
  if (pool.totalInvocations !== 0) throw new Error('Expected 0 initial invocations');

  // --- Run 1: Opera Game ---
  console.log('\n[1] Analyzing Opera Game (Run 1)...');
  const t0 = Date.now();
  await runAnalysis(orchestrator, operaPositions);
  const operaInvocations1 = pool.totalInvocations;
  console.log(`Opera Run 1 finished in ${Date.now() - t0}ms. Total engine invocations: ${operaInvocations1}`);
  if (operaInvocations1 !== operaPositions.length) {
    throw new Error(`Expected ${operaPositions.length} invocations for Opera Run 1, got ${operaInvocations1}`);
  }
  console.log(`ASSERT PASS: Opera Run 1 invocations (${operaInvocations1}) == unique non-terminal FENs (${operaPositions.length})`);

  // --- Run 2: Opera Game (Second run) ---
  console.log('\n[2] Analyzing Opera Game (Run 2 - Cache Check)...');
  const t1 = Date.now();
  await runAnalysis(orchestrator, operaPositions);
  const operaInvocations2 = pool.totalInvocations - operaInvocations1;
  console.log(`Opera Run 2 finished in ${Date.now() - t1}ms. Additional engine invocations: ${operaInvocations2}`);
  if (operaInvocations2 !== 0) {
    throw new Error(`Expected 0 new invocations for Opera Run 2, got ${operaInvocations2}`);
  }
  console.log(`ASSERT PASS: Opera Run 2 additional invocations == 0 (100% cache hit)`);

  // --- Run 3: Evergreen Game (First run) ---
  console.log('\n[3] Analyzing Evergreen Game (Run 1)...');
  const prevInvocations = pool.totalInvocations;
  const t2 = Date.now();
  await runAnalysis(orchestrator, evergreenPositions);
  const evergreenInvocations1 = pool.totalInvocations - prevInvocations;
  // Evergreen has 47 positions, but the initial board and 1.e4, 1...e5, 2.Nf3 are already cached from Opera Game!
  // That is 4 overlapping positions, so expected new invocations = 47 - 4 = 43!
  console.log(`Evergreen Run 1 finished in ${Date.now() - t2}ms. Additional engine invocations: ${evergreenInvocations1}`);
  const expectedEvergreenNew = 43; // 47 total - 4 cached from Opera
  if (evergreenInvocations1 !== expectedEvergreenNew) {
    throw new Error(`Expected ${expectedEvergreenNew} new invocations for Evergreen, got ${evergreenInvocations1}`);
  }
  console.log(`ASSERT PASS: Evergreen Run 1 additional invocations (${evergreenInvocations1}) == unique non-terminal FENs minus 4 cached positions (${expectedEvergreenNew})`);

  // --- Run 4: Evergreen Game (Second run) ---
  console.log('\n[4] Analyzing Evergreen Game (Run 2 - Cache Check)...');
  const prevInvocations2 = pool.totalInvocations;
  const t3 = Date.now();
  await runAnalysis(orchestrator, evergreenPositions);
  const evergreenInvocations2 = pool.totalInvocations - prevInvocations2;
  console.log(`Evergreen Run 2 finished in ${Date.now() - t3}ms. Additional engine invocations: ${evergreenInvocations2}`);
  if (evergreenInvocations2 !== 0) {
    throw new Error(`Expected 0 new invocations for Evergreen Run 2, got ${evergreenInvocations2}`);
  }
  console.log(`ASSERT PASS: Evergreen Run 2 additional invocations == 0 (100% cache hit)`);

  // --- Run 5: Transposition Game ---
  console.log('\n[5] Analyzing Transposition Game...');
  // Transposition game reaches positions from Opera Game via different move order
  const prevInvocations3 = pool.totalInvocations;
  const t4 = Date.now();
  await runAnalysis(orchestrator, transposePositions);
  const transposeInvocations = pool.totalInvocations - prevInvocations3;
  console.log(`Transposition Game finished in ${Date.now() - t4}ms. Additional engine invocations: ${transposeInvocations}`);
  // We calculated earlier: 8 total positions, 3 overlap with Opera, 5 are new!
  if (transposeInvocations !== 5) {
    throw new Error(`Expected 5 new invocations for Transposition Game, got ${transposeInvocations}`);
  }
  console.log(`ASSERT PASS: Transposition game only analyzed new positions (${transposeInvocations} new, 3 cached)`);

  // --- Metrics check ---
  console.log('\n[6] Checking /metrics output...');
  const renderedMetrics = metricsRegistry.render();
  const invocationsMatch = renderedMetrics.match(/chess_engine_invocations_total\s+(\d+)/);
  if (!invocationsMatch) {
    throw new Error('chess_engine_invocations_total metric missing from render()');
  }
  const reportedInvocations = parseInt(invocationsMatch[1], 10);
  console.log(`Metrics reports chess_engine_invocations_total = ${reportedInvocations}`);
  console.log(`Pool reports totalInvocations = ${pool.totalInvocations}`);
  if (reportedInvocations !== pool.totalInvocations) {
    throw new Error(`Metric mismatch: ${reportedInvocations} !== ${pool.totalInvocations}`);
  }
  console.log(`ASSERT PASS: Prometheus metric matches pool.totalInvocations (${reportedInvocations})`);

  // Teardown
  await pool.dispose();
  console.log('\n--- STEP 9 COMPLETE: ALL ASSERTIONS PASSED ---');
}

main().catch((err) => {
  console.error('STEP 9 FAILED:', err);
  process.exit(1);
});
