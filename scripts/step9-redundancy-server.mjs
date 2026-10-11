import { getPositionsToAnalyze } from '../packages/core/dist/index.js';
import { buildApp, gracefulShutdown } from '../apps/server/dist/app.js';

const operaPgn = '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0';
const evergreenPgn = '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4 7. O-O d3 8. Qb3 Qf6 9. e5 Qg6 10. Re1 Nge7 11. Ba3 b5 12. Qxb5 Rb8 13. Qa4 Bb6 14. Nbd2 Bb7 15. Ne4 Qf5 16. Bxd3 Qh5 17. Nf6+ gxf6 18. exf6 Rg8 19. Rad1 Qxf3 20. Rxe7+ Nxe7 21. Qxd7+ Kxd7 22. Bf5+ Ke8 23. Bd7+ Kf8 24. Bxe7# 1-0';
const transpositionPgn = '1. d4 d6 2. e4 e5 3. Nf3 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5';

const norm = fen => fen.split(' ').slice(0, 4).join(' ');

async function waitForJob(port, jobId) {
  const url = `http://127.0.0.1:${port}/api/jobs/${jobId}`;
  for (let i = 0; i < 200; i++) {
    const res = await fetch(url);
    const data = await res.json();
    if (data.status === 'completed') {
      return data;
    }
    if (data.status === 'failed' || data.status === 'cancelled') {
      throw new Error(`Job ${jobId} failed with status: ${data.status}`);
    }
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error(`Job ${jobId} timed out`);
}

async function getMetrics(port) {
  const res = await fetch(`http://127.0.0.1:${port}/metrics`);
  const text = await res.text();
  const match = text.match(/^chess_engine_invocations_total\s+(\d+)/m);
  const invocations = match ? parseInt(match[1], 10) : NaN;
  const rawLine = match ? match[0] : '';
  return { text, invocations, rawLine };
}

async function main() {
  console.log('=== V3: REDUNDANT ENGINE CALLS AUDIT (REAL SERVER) ===\n');

  // Precomputed unique non-terminal normalized FENs from @chess/core
  const operaPositions = getPositionsToAnalyze(operaPgn);
  const operaNormFens = new Set(operaPositions.map(p => norm(p.fen)));
  console.log(`[CORE] Opera Game: ${operaPositions.length} non-terminal positions, ${operaNormFens.size} unique normalized FENs.`);

  const egPositions = getPositionsToAnalyze(evergreenPgn);
  const egNormFens = new Set(egPositions.map(p => norm(p.fen)));
  let egOverlapWithOpera = 0;
  for (const p of egPositions) {
    if (operaNormFens.has(norm(p.fen))) egOverlapWithOpera++;
  }
  console.log(`[CORE] Evergreen Game: ${egPositions.length} non-terminal positions, ${egNormFens.size} unique normalized FENs.`);
  console.log(`[CORE] Evergreen overlap with Opera: ${egOverlapWithOpera} positions (expected new: ${egPositions.length - egOverlapWithOpera}).`);

  const transPositions = getPositionsToAnalyze(transpositionPgn);
  const allCachedSoFar = new Set([...operaNormFens, ...egNormFens]);
  let transOverlap = 0;
  for (const p of transPositions) {
    if (allCachedSoFar.has(norm(p.fen))) transOverlap++;
  }
  console.log(`[CORE] Transposition Game: ${transPositions.length} non-terminal positions.`);
  console.log(`[CORE] Transposition overlap with cached: ${transOverlap} positions (expected new: ${transPositions.length - transOverlap}).\n`);

  // Start real server
  process.env.STOCKFISH_PATH = './engines/stockfish/stockfish.exe';
  process.env.NODE_ENV = 'production';
  delete process.env.METRICS_TOKEN;

  const app = await buildApp();
  const port = 3099;
  await app.listen({ port, host: '127.0.0.1' });
  console.log(`Server listening at http://127.0.0.1:${port}`);

  // 1. Initial metrics baseline
  let m = await getMetrics(port);
  console.log(`\n[Baseline] Prometheus line: ${m.rawLine} (invocations: ${m.invocations})`);
  let lastInvocations = m.invocations;

  // 2. Opera Run 1
  console.log('\n--- [1] POST /api/analyze-game (Opera Game Run 1) ---');
  let postRes = await fetch(`http://127.0.0.1:${port}/api/analyze-game`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pgn: operaPgn, depth: 6 }),
  });
  let { jobId } = await postRes.json();
  await waitForJob(port, jobId);
  m = await getMetrics(port);
  const opera1Delta = m.invocations - lastInvocations;
  console.log(`[Opera Run 1 Completed] Prometheus metric:`);
  console.log(m.rawLine);
  console.log(`Invocations delta: ${opera1Delta} (expected: ${operaPositions.length})`);
  if (opera1Delta !== operaPositions.length) throw new Error(`Opera Run 1 mismatch: ${opera1Delta} !== ${operaPositions.length}`);
  lastInvocations = m.invocations;

  // 3. Opera Run 2
  console.log('\n--- [2] POST /api/analyze-game (Opera Game Run 2 - Cache Check) ---');
  postRes = await fetch(`http://127.0.0.1:${port}/api/analyze-game`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pgn: operaPgn, depth: 6 }),
  });
  ({ jobId } = await postRes.json());
  await waitForJob(port, jobId);
  m = await getMetrics(port);
  const opera2Delta = m.invocations - lastInvocations;
  console.log(`[Opera Run 2 Completed] Prometheus metric:`);
  console.log(m.rawLine);
  console.log(`Invocations delta: ${opera2Delta} (expected: 0)`);
  if (opera2Delta !== 0) throw new Error(`Opera Run 2 mismatch: ${opera2Delta} !== 0`);
  lastInvocations = m.invocations;

  // 4. Evergreen Run 1
  console.log('\n--- [3] POST /api/analyze-game (Evergreen Game Run 1) ---');
  postRes = await fetch(`http://127.0.0.1:${port}/api/analyze-game`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pgn: evergreenPgn, depth: 6 }),
  });
  ({ jobId } = await postRes.json());
  await waitForJob(port, jobId);
  m = await getMetrics(port);
  const eg1Delta = m.invocations - lastInvocations;
  const expectedEg1 = egPositions.length - egOverlapWithOpera;
  console.log(`[Evergreen Run 1 Completed] Prometheus metric:`);
  console.log(m.rawLine);
  console.log(`Invocations delta: ${eg1Delta} (expected: ${expectedEg1})`);
  if (eg1Delta !== expectedEg1) throw new Error(`Evergreen Run 1 mismatch: ${eg1Delta} !== ${expectedEg1}`);
  lastInvocations = m.invocations;

  // 5. Evergreen Run 2
  console.log('\n--- [4] POST /api/analyze-game (Evergreen Game Run 2 - Cache Check) ---');
  postRes = await fetch(`http://127.0.0.1:${port}/api/analyze-game`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pgn: evergreenPgn, depth: 6 }),
  });
  ({ jobId } = await postRes.json());
  await waitForJob(port, jobId);
  m = await getMetrics(port);
  const eg2Delta = m.invocations - lastInvocations;
  console.log(`[Evergreen Run 2 Completed] Prometheus metric:`);
  console.log(m.rawLine);
  console.log(`Invocations delta: ${eg2Delta} (expected: 0)`);
  if (eg2Delta !== 0) throw new Error(`Evergreen Run 2 mismatch: ${eg2Delta} !== 0`);
  lastInvocations = m.invocations;

  // 6. Transposition Game
  console.log('\n--- [5] POST /api/analyze-game (Transposition Game) ---');
  postRes = await fetch(`http://127.0.0.1:${port}/api/analyze-game`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pgn: transpositionPgn, depth: 6 }),
  });
  ({ jobId } = await postRes.json());
  await waitForJob(port, jobId);
  m = await getMetrics(port);
  const transDelta = m.invocations - lastInvocations;
  const expectedTrans = transPositions.length - transOverlap;
  console.log(`[Transposition Game Completed] Prometheus metric:`);
  console.log(m.rawLine);
  console.log(`Invocations delta: ${transDelta} (expected: ${expectedTrans})`);
  if (transDelta !== expectedTrans) throw new Error(`Transposition mismatch: ${transDelta} !== ${expectedTrans}`);

  console.log('\n=== V3 AUDIT PASS: All Prometheus metric lines and deltas verified against @chess/core ===');
  await gracefulShutdown(app);
}

main().catch(err => {
  console.error('V3 FAIL:', err);
  process.exit(1);
});
