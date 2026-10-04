import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { classifyMove, summarizeGame, findCriticalPlies, MoveClassification } from '../src/classification';

describe('Golden Tests from Stored Analysis Fixtures', () => {
  const analysisDir = path.resolve(__dirname, '../../../tests/reference/analysis');

  it('Opera Game analysis fixture adheres to historical and engine evaluations', () => {
    const fixturePath = path.join(analysisDir, 'opera-game.json');
    expect(fs.existsSync(fixturePath)).toBe(true);

    const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
    expect(fixture.engine).toBe('Stockfish 19');
    expect(fixture.depth).toBe(14);
    expect(fixture.multipv).toBe(2);

    const plies: MoveClassification[] = [];

    for (let i = 0; i < fixture.moves.length; i++) {
      const move = fixture.moves[i];
      const beforePos = fixture.positions[i];
      const afterPos = fixture.positions[i + 1];

      const classification = classifyMove(
        {
          fenBefore: move.fenBefore,
          fenAfter: move.fenAfter,
          before: beforePos,
          after: afterPos,
          playedUci: move.uci,
          color: move.color,
          legalMoveCount: move.legalMoveCount,
        },
        move.ply
      );

      plies.push(classification);
    }

    expect(plies.length).toBe(33);

    // Ply 18 is 9...b5 (Black's move)
    const ply18 = plies[17];
    expect(ply18.playedUci).toBe('b7b5');
    expect(ply18.color).toBe('b');
    // In the Opera Game, Black's 9...b5 (widely cited as the decisive error) should be a Mistake or Blunder
    expect(['Mistake', 'Blunder']).toContain(ply18.class);

    // Ply 19 is 10.Nxb5 (White's move)
    const ply19 = plies[18];
    expect(ply19.playedUci).toBe('c3b5');
    expect(ply19.color).toBe('w');
    // 10.Nxb5 should NOT be a Mistake or Blunder
    expect(['Mistake', 'Blunder']).not.toContain(ply19.class);

    // Ply 33 is 17.Rd8# (White's move, checkmate delivered)
    const ply33 = plies[32];
    expect(ply33.playedUci).toBe('d1d8');
    expect(ply33.color).toBe('w');
    expect(ply33.class).toBe('Best');

    const summary = summarizeGame(plies);
    expect(summary.white.accuracy).toBeGreaterThan(summary.black.accuracy);
    expect(summary.white.acpl).toBeLessThan(summary.black.acpl);
    expect(summary.criticalMoments.length).toBeGreaterThan(0);
  });

  it('Evergreen Game analysis fixture classifies all plies cleanly', () => {
    const fixturePath = path.join(analysisDir, 'evergreen-game.json');
    expect(fs.existsSync(fixturePath)).toBe(true);

    const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
    expect(fixture.engine).toBe('Stockfish 19');
    expect(fixture.depth).toBe(14);
    expect(fixture.multipv).toBe(2);

    const plies: MoveClassification[] = [];

    for (let i = 0; i < fixture.moves.length; i++) {
      const move = fixture.moves[i];
      const beforePos = fixture.positions[i];
      const afterPos = fixture.positions[i + 1];

      const classification = classifyMove(
        {
          fenBefore: move.fenBefore,
          fenAfter: move.fenAfter,
          before: beforePos,
          after: afterPos,
          playedUci: move.uci,
          color: move.color,
          legalMoveCount: move.legalMoveCount,
        },
        move.ply
      );

      plies.push(classification);
    }

    expect(plies.length).toBe(47);

    // Terminal move 24.Bxe7# (ply 47) is checkmate -> Best
    const lastMove = plies[46];
    expect(lastMove.ply).toBe(47);
    expect(lastMove.playedUci).toBe('a3e7');
    expect(lastMove.class).toBe('Best');

    const summary = summarizeGame(plies);
    expect(summary.white.counts.Best).toBeGreaterThan(0);
    expect(summary.criticalMoments.length).toBeGreaterThan(0);
  });

  it('Short Blunder Game flags obvious blunder at known ply', () => {
    const fixturePath = path.join(analysisDir, 'blunder-game.json');
    expect(fs.existsSync(fixturePath)).toBe(true);

    const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
    expect(fixture.engine).toBe('Stockfish 19');

    const plies: MoveClassification[] = [];

    for (let i = 0; i < fixture.moves.length; i++) {
      const move = fixture.moves[i];
      const beforePos = fixture.positions[i];
      const afterPos = fixture.positions[i + 1];

      const classification = classifyMove(
        {
          fenBefore: move.fenBefore,
          fenAfter: move.fenAfter,
          before: beforePos,
          after: afterPos,
          playedUci: move.uci,
          color: move.color,
          legalMoveCount: move.legalMoveCount,
        },
        move.ply
      );

      plies.push(classification);
    }

    expect(plies.length).toBe(7);

    // Ply 6 is 3...Nf6?? blundering checkmate in 1
    const ply6 = plies[5];
    expect(ply6.ply).toBe(6);
    expect(ply6.playedUci).toBe('g8f6');
    expect(ply6.class).toBe('Blunder');

    // Ply 7 is 4.Qxf7# checkmate delivered
    const ply7 = plies[6];
    expect(ply7.ply).toBe(7);
    expect(ply7.playedUci).toBe('h5f7');
    expect(ply7.class).toBe('Best');

    const summary = summarizeGame(plies);
    expect(summary.black.counts.Blunder).toBe(1);
    const blunderPlies = findCriticalPlies(summary, 'blunders');
    expect(blunderPlies).toContain(6);
  });

  it('Classification of a 200-ply game runs in under 50 ms (engine excluded)', () => {
    // Generate 200 synthetic plies from a repeating fixture
    const fixturePath = path.join(analysisDir, 'evergreen-game.json');
    const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));

    const testInputs: Array<{
      move: any;
      before: any;
      after: any;
    }> = [];

    for (let i = 0; i < 200; i++) {
      const srcIdx = i % fixture.moves.length;
      testInputs.push({
        move: fixture.moves[srcIdx],
        before: fixture.positions[srcIdx],
        after: fixture.positions[srcIdx + 1],
      });
    }

    expect(testInputs.length).toBe(200);

    // Warm up JIT
    for (let i = 0; i < testInputs.length; i++) {
      const item = testInputs[i];
      classifyMove(
        {
          fenBefore: item.move.fenBefore,
          fenAfter: item.move.fenAfter,
          before: item.before,
          after: item.after,
          playedUci: item.move.uci,
          color: item.move.color,
          legalMoveCount: item.move.legalMoveCount,
        },
        i + 1
      );
    }

    const startTime = performance.now();
    const plies: MoveClassification[] = [];

    for (let i = 0; i < testInputs.length; i++) {
      const item = testInputs[i];
      const classification = classifyMove(
        {
          fenBefore: item.move.fenBefore,
          fenAfter: item.move.fenAfter,
          before: item.before,
          after: item.after,
          playedUci: item.move.uci,
          color: item.move.color,
          legalMoveCount: item.move.legalMoveCount,
        },
        i + 1
      );
      plies.push(classification);
    }
    const summary = summarizeGame(plies);

    const elapsedMs = performance.now() - startTime;
    console.log(`\n[PERF] 200-ply game classification + summary took: ${elapsedMs.toFixed(2)} ms`);

    expect(elapsedMs).toBeLessThan(50);
    expect(plies.length).toBe(200);
    expect(summary.white.accuracy).toBeDefined();
  });
});
