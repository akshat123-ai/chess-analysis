import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { buildApp, disposePool, getPool } from '../src/app';
import { ChessPosition } from '@chess/core';
import { execSync } from 'child_process';

let app: any;

beforeAll(async () => {
  app = await buildApp();
});

beforeEach(async () => {
  const pool = getPool();
  if (pool) {
    for (const item of (pool as any).queue) {
      clearTimeout(item.timeoutId);
      item.reject(new Error('Test cleanup'));
    }
    (pool as any).queue = [];
    let attempts = 0;
    while ((pool.busyCount > 0 || (pool as any).engines.some((e: any) => e.client?.isAnalyzing())) && attempts < 40) {
      await new Promise(r => setTimeout(r, 50));
      attempts++;
    }
  }
});

afterAll(async () => {
  await app.close();
  await disposePool();
});

describe('POST /api/play/move - Route Specifications (A3.1 & A3.2)', () => {
  it('valid request: returns legal move, san, next fen, and non-terminal status', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/play/move',
      payload: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        strength: 1500,
        movetime: 200,
      },
    });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.move).toMatch(/^[a-h][1-8][a-h][1-8][qrbn]?$/);
    expect(body.san).toBeTruthy();
    expect(body.fen).toBeTruthy();
    expect(body.isTerminal).toBe(false);

    // Verify move legality via @chess/core
    const startPos = ChessPosition.fromStart();
    const legalUcis = startPos.legalMovesUci();
    expect(legalUcis).toContain(body.move);
  });

  it('invalid FEN returns 400 INVALID_FEN', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/play/move',
      payload: {
        fen: 'not-a-valid-fen-string',
        strength: 1500,
        movetime: 200,
      },
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body);
    expect(body.error).toBe('INVALID_FEN');
  });

  it('strength cap: < 1320 returns 400 INVALID_REQUEST', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/play/move',
      payload: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        strength: 1300,
        movetime: 200,
      },
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body);
    expect(body.error).toBe('INVALID_REQUEST');
  });

  it('strength cap: > 3190 returns 400 INVALID_REQUEST', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/play/move',
      payload: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        strength: 3200,
        movetime: 200,
      },
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body);
    expect(body.error).toBe('INVALID_REQUEST');
  });

  it('movetime cap: < 200ms (<0.2s) returns 400 INVALID_REQUEST', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/play/move',
      payload: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        strength: 1500,
        movetime: 0.1,
      },
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body);
    expect(body.error).toBe('INVALID_REQUEST');
  });

  it('movetime cap: > 3000ms (>3.0s) returns 400 INVALID_REQUEST', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/play/move',
      payload: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        strength: 1500,
        movetime: 3500,
      },
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body);
    expect(body.error).toBe('INVALID_REQUEST');
  });

  it('raw UCI options in request body are rejected with 400 INVALID_REQUEST', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/play/move',
      payload: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        strength: 1500,
        movetime: 200,
        Threads: 4,
        Hash: 128,
      },
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body);
    expect(body.error).toBe('INVALID_REQUEST');
  });

  it('terminal position (checkmate): answered immediately without engine', async () => {
    // Fool's Mate checkmate position (Black won)
    const checkmateFen = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3';
    const res = await app.inject({
      method: 'POST',
      url: '/api/play/move',
      payload: {
        fen: checkmateFen,
        strength: 1500,
        movetime: 200,
      },
    });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.move).toBeNull();
    expect(body.san).toBeNull();
    expect(body.isTerminal).toBe(true);
    expect(body.result).toBe('0-1');
    expect(body.reason).toBe('checkmate');
  });

  it('terminal position (stalemate): answered immediately without engine', async () => {
    // Standard stalemate position
    const stalemateFen = 'k7/8/1Q6/8/8/8/8/7K b - - 0 1';
    const res = await app.inject({
      method: 'POST',
      url: '/api/play/move',
      payload: {
        fen: stalemateFen,
        strength: 1500,
        movetime: 200,
      },
    });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.move).toBeNull();
    expect(body.isTerminal).toBe(true);
    expect(body.result).toBe('1/2-1/2');
    expect(body.reason).toBe('stalemate');
  });

  it('server busy: queue cap overflow returns 503 SERVER_BUSY', async () => {
    const pool = getPool();
    if (!pool) return;
    const origQueue = (pool as any).queue;
    // Simulate full queue
    (pool as any).queue = new Array(100).fill({
      fen: '',
      limits: {},
      resolve: () => {},
      reject: () => {},
      jobId: 'fake',
      timeoutId: setTimeout(() => {}, 100000),
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/play/move',
      payload: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        strength: 1500,
        movetime: 200,
      },
    });

    // Clean up fake queue
    for (const item of (pool as any).queue) {
      clearTimeout(item.timeoutId);
    }
    (pool as any).queue = origQueue;

    expect(res.statusCode).toBe(503);
    const body = JSON.parse(res.body);
    expect(body.error).toBe('SERVER_BUSY');
  });
});

describe('POST /api/play/move - Real Stockfish Strength Divergence (A3.2)', () => {
  const seeded30Positions = [
    'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    'r1bqkb1r/pppp1ppp/2n5/4p3/2B1n3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 0 1',
    'r1b1k2r/ppppqppp/2n5/4p3/2B1n3/5Q2/PPPP1PPP/RNB1K2R w KQkq - 0 1',
    'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    'rnbqkb1r/pp2pppp/3p1n2/8/3NP3/8/PPP2PPP/RNBQKB1R w KQkq - 1 5',
    'r1b2rk1/pp1nqppp/2p1pn2/3p4/2PP4/2NBPN2/PP3PPP/R2Q1RK1 w - - 0 10',
    'r2q1rk1/ppp2ppp/2np1n2/2b1p3/2B1P1b1/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 1 8',
    'r1bq1rk1/ppp1bppp/2np1n2/4p3/4P3/2NP1N2/PPP1BPPP/R1BQ1RK1 w - - 0 7',
    'r1b1k2r/pppp1ppp/2n2q2/8/1b1NP3/2N5/PPP2PPP/R1BQKB1R w KQkq - 1 7',
    'r1bqk2r/ppp2ppp/2n5/3np3/1bB5/2NP1N2/PPP2PPP/R1BQK2R w KQkq - 0 7',
    '8/8/4k3/8/8/4K3/4P3/8 w - - 0 1',
    '8/5pk1/6p1/7p/7P/5PK1/6P1/8 w - - 0 1',
    '2r3k1/1p3ppp/p7/3p4/3Q4/1P2P3/P4PPP/2qR2K1 b - - 2 24',
    'r3r1k1/pp3ppp/2p5/3p4/3q4/1P2P3/P4PPP/R3R1K1 w - - 0 20',
    'r2qk2r/ppp2ppp/2n1bn2/2bpp3/4P3/2PP1N2/PP1NBPPP/R1BQK2R w KQkq - 3 7',
    'r1bq1rk1/pp2ppbp/2np1np1/8/3NP3/2N1BP2/PPP3PP/R2QKB1R w KQ - 1 9',
    'r2qkb1r/pp1n1ppp/2p1pn2/3p4/2PP4/2NBPN2/PP3PPP/R1BQK2R b KQkq - 3 7',
    'r1b1kb1r/pppp1ppp/5q2/4n3/3QP3/2N5/PPP2PPP/R1B1KB1R w KQkq - 1 8',
    'r1bqk2r/ppp2ppp/2np4/2b1p3/2B1P1n1/2NP1N2/PPP2PPP/R1BQ1RK1 b kq - 3 7',
    'r3k2r/pb1p1ppp/1pn1pn2/2q5/2P5/2N1PN2/PP1QBPPP/R3K2R w KQkq - 2 11',
    'r1b1r1k1/ppp2ppp/2n5/8/2B5/5N2/PPP2PPP/R3R1K1 b - - 0 14',
    '8/8/8/3k4/8/3K4/3P4/8 w - - 0 1',
    '8/8/1k6/8/8/1K6/1R6/8 w - - 0 1',
    '8/8/1k6/8/8/1K6/8/R7 w - - 0 1',
    'r1b2rk1/2q1bppp/p2ppn2/1p6/3NPP2/2N1B3/PPP2QPP/3R1RK1 w - - 0 14',
    'r1b1k2r/ppq1bppp/2n1pn2/2pp4/3P4/2PBPN2/PP1N1PPP/R1BQ1RK1 w kq - 3 9',
    'r1bq1rk1/1pp1bppp/p1np1n2/4p3/4P3/2NP1N2/PPP1BPPP/R1BQ1RK1 w - - 0 8',
    '3r2k1/p4ppp/1p6/8/8/1P4P1/P4P1P/3R2K1 b - - 0 26',
    'r1bqk2r/pppp1ppp/2n2n2/4p3/1bB1P3/2NP1N2/PPP2PPP/R1BQK2R b KQkq - 0 5',
    'r1bq1rk1/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R w KQ - 1 6',
  ];

  it('verifies that replies are legal moves and at UCI_Elo 1320 the engine does not always pick top move', async () => {
    let divergences = 0;
    const pool = getPool();
    expect(pool).toBeTruthy();

    for (const fen of seeded30Positions) {
      // 1. Get 1320 Elo move
      const res1320 = await app.inject({
        method: 'POST',
        url: '/api/play/move',
        payload: {
          fen,
          strength: 1320,
          movetime: 200,
        },
      });

      expect(res1320.statusCode).toBe(200);
      const data1320 = JSON.parse(res1320.body);
      const move1320 = data1320.move;

      // Assert move legality
      const pos = ChessPosition.fromFen(fen);
      const legalMoves = pos.legalMovesUci();
      expect(legalMoves).toContain(move1320);

      // 2. Get top move at full strength (3190 Elo or standard analysis)
      const resFull = await app.inject({
        method: 'POST',
        url: '/api/play/move',
        payload: {
          fen,
          strength: 3190,
          movetime: 200,
        },
      });

      expect(resFull.statusCode).toBe(200);
      const dataFull = JSON.parse(resFull.body);
      const moveFull = dataFull.move;

      if (move1320 !== moveFull) {
        divergences++;
      }
    }

    const divergenceRate = (divergences / seeded30Positions.length) * 100;
    console.log(`\n=== 1320 Elo vs Full Strength Divergence Rate ===`);
    console.log(`Divergences: ${divergences} / ${seeded30Positions.length} (${divergenceRate.toFixed(1)}%)`);

    // At 1320 Elo, the divergence rate must be between 20% and 95%
    expect(divergenceRate).toBeGreaterThanOrEqual(20);
    expect(divergenceRate).toBeLessThanOrEqual(95);

    // Also assert that at 3190 Elo the move equals the top move of fresh analysis (depth 12) in >= 80% of positions
    let matches3190WithAnalysis = 0;
    for (const fen of seeded30Positions) {
      const resFull = await app.inject({
        method: 'POST',
        url: '/api/play/move',
        payload: {
          fen,
          strength: 3190,
          movetime: 200,
          depth: 12,
        },
      });
      expect(resFull.statusCode).toBe(200);
      const moveFull = JSON.parse(resFull.body).move;

      const resAnalysis = await app.inject({
        method: 'POST',
        url: '/api/analyze-position',
        payload: {
          fen,
          depth: 12,
        },
      });
      expect(resAnalysis.statusCode).toBe(200);
      const bestMoveAnalysis = JSON.parse(resAnalysis.body).bestMove;

      if (moveFull === bestMoveAnalysis) {
        matches3190WithAnalysis++;
      }
    }

    const matchRate3190 = (matches3190WithAnalysis / seeded30Positions.length) * 100;
    console.log(`\n=== 3190 Elo vs Depth-12 Fresh Analysis Top Move Match Rate ===`);
    console.log(`Matches: ${matches3190WithAnalysis} / ${seeded30Positions.length} (${matchRate3190.toFixed(1)}%)`);

    // At 3190 Elo, move equals top move of fresh analysis in at least 80% of positions
    expect(matchRate3190).toBeGreaterThanOrEqual(80);
  }, 180000);

  it('B6: analysis jobs started right after a play game use full strength (depth-12 eval equals fresh run)', async () => {
    const fixedFen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';

    // 1. Fresh run depth-12 evaluation
    const freshRes = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: {
        fen: fixedFen,
        depth: 12,
      },
    });
    expect(freshRes.statusCode).toBe(200);
    const freshData = JSON.parse(freshRes.body);
    expect(freshData.evaluation.depth).toBe(12);

    // 2. Perform a limited-strength play move (UCI_LimitStrength true, UCI_Elo 1320)
    const playRes = await app.inject({
      method: 'POST',
      url: '/api/play/move',
      payload: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        strength: 1320,
        movetime: 200,
      },
    });
    expect(playRes.statusCode).toBe(200);

    // 3. Immediately analyze the fixed position at depth-12
    const afterPlayRes = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: {
        fen: fixedFen,
        depth: 12,
      },
    });
    expect(afterPlayRes.statusCode).toBe(200);
    const afterPlayData = JSON.parse(afterPlayRes.body);

    // Depth-12 evaluation equals the eval of a fresh run
    expect(afterPlayData.evaluation.depth).toBe(12);
    expect(afterPlayData.bestMove).toBe(freshData.bestMove);
    expect(afterPlayData.evaluation.value).toBe(freshData.evaluation.value);
    expect(afterPlayData.evaluation.kind).toBe(freshData.evaluation.kind);
  }, 60000);

  it('exact stockfish process count: equals pool size while pool is up and 0 after disposePool()', async () => {
    const pool = getPool();
    expect(pool).toBeTruthy();
    const poolSize = (pool as any).size ?? 2;

    const getProcessCount = (): number => {
      try {
        if (process.platform === 'win32') {
          const out = execSync('powershell -Command "(Get-Process -Name stockfish -ErrorAction SilentlyContinue).Count"', {
            encoding: 'utf8',
          }).trim();
          return parseInt(out || '0', 10);
        } else {
          const out = execSync('pgrep -c stockfish || true', { encoding: 'utf8' }).trim();
          return parseInt(out || '0', 10);
        }
      } catch {
        return 0;
      }
    };

    // 1. Exact count equal to pool size while pool is up
    const countWhileUp = getProcessCount();
    expect(countWhileUp).toBe(poolSize);

    // 2. Exact count 0 after disposePool()
    await disposePool();

    let countAfterDispose = getProcessCount();
    let attempts = 0;
    while (countAfterDispose > 0 && attempts < 20) {
      await new Promise(r => setTimeout(r, 50));
      countAfterDispose = getProcessCount();
      attempts++;
    }
    expect(countAfterDispose).toBe(0);
  });
});
