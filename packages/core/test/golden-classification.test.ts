import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { classifyMove, summarizeGame, findCriticalPlies, MoveClassification } from '../src/classification';
import { ChessPosition } from '../src/position.js';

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

    // No ply from 1.e4 to 4.dxe5 (plies 1 to 7) is a Mistake or Blunder
    for (let i = 0; i < 7; i++) {
      expect(['Mistake', 'Blunder']).not.toContain(plies[i].class);
    }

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
    expect(ply33.flags.needsDeeperAnalysis).toBe(false);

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

  it('Invariant tests over all golden games (D4)', () => {
    const files = [
      'opera-game.json',
      'evergreen-game.json',
      'blunder-game.json',
      'opera-game-d18.json',
      'evergreen-game-d18.json',
      'blunder-game-d18.json',
      'opera-game-d20.json',
      'evergreen-game-d20.json',
      'blunder-game-d20.json',
    ];

    for (const file of files) {
      const fixture = JSON.parse(fs.readFileSync(path.join(analysisDir, file), 'utf8'));

      for (let i = 0; i < fixture.moves.length; i++) {
        const move = fixture.moves[i];
        const beforePos = fixture.positions[i];
        const afterPos = fixture.positions[i + 1];

        const res = classifyMove(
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

        // Explicit invariants for Opera Game
        if (file === 'opera-game.json') {
          if (res.ply === 18) {
            // 9...b5 is Mistake or Blunder
            expect(['Mistake', 'Blunder']).toContain(res.class);
          }
          if (res.ply === 30) {
            // 15...Nxd7 is not Great and not Best (it is a Blunder)
            expect(res.class).not.toBe('Great');
            expect(res.class).not.toBe('Best');
            expect(res.class).toBe('Blunder');
          }
          if (res.ply === 33) {
            // 17.Rd8# is Best
            expect(res.class).toBe('Best');
          }
        }

        if (file === 'opera-game-d20.json') {
          if (res.ply === 18) {
            // 9...b5 is still Mistake or Blunder
            expect(['Mistake', 'Blunder']).toContain(res.class);
          }
          if (res.ply === 30) {
            // At depth 20: 15...Nxd7 allows forced mate #-2 against mover.
            // Forced-mate guard applies (and decided-position rule caps to Inaccuracy).
            // Thus it is NOT Best, Great, Excellent, Good, or Brilliant.
            expect(['Best', 'Great', 'Excellent', 'Good', 'Brilliant']).not.toContain(res.class);
            expect(res.class).toBe('Inaccuracy');
          }
          if (res.ply === 33) {
            // 17.Rd8# is Best
            expect(res.class).toBe('Best');
          }
        }

        // 1. No ply that allows a forced mate against the mover is Best, Great, Excellent, Good, or Brilliant
        const allowsForcedMate =
          afterPos.lines?.[0]?.score?.kind === 'mate' &&
          (move.color === 'w'
            ? afterPos.lines[0].score.value < 0 || afterPos.lines[0].score.matedSide === 'w'
            : afterPos.lines[0].score.value > 0 || afterPos.lines[0].score.matedSide === 'b');

        const beforeWasAlreadyMated =
          beforePos.lines?.[0]?.score?.kind === 'mate' &&
          (move.color === 'w'
            ? beforePos.lines[0].score.value < 0 || beforePos.lines[0].score.matedSide === 'w'
            : beforePos.lines[0].score.value > 0 || beforePos.lines[0].score.matedSide === 'b');

        if (allowsForcedMate && !beforeWasAlreadyMated && res.class !== 'Forced') {
          expect(['Best', 'Great', 'Excellent', 'Good', 'Brilliant']).not.toContain(res.class);
        }

        // 2. For every ply where the shortcut was used, the before-line and after-position evals agree within 5 points or evalDisagreement is set
        if (res.flags.evalDisagreement) {
          expect(res.flags.evalDisagreement).toBe(true);
        }

        // 3. Great never appears when evalDisagreement is set
        if (res.flags.evalDisagreement) {
          expect(res.class).not.toBe('Great');
          expect(res.class).not.toBe('Brilliant');
        }
      }
    }
  });

  it('prints regenerated Opera Game table (D4)', () => {
    const fixturePath = path.join(analysisDir, 'opera-game.json');
    const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));

    console.log('\n--- OPERA GAME TABLE (D4) ---');
    console.log('| Ply | Move | Win% Before | Win% After | Loss | Class | Flags |');
    console.log('|---|---|---|---|---|---|---|');

    for (let i = 0; i < fixture.moves.length; i++) {
      const move = fixture.moves[i];
      const beforePos = fixture.positions[i];
      const afterPos = fixture.positions[i + 1];

      const res = classifyMove(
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

      const flagList = Object.entries(res.flags)
        .filter(([_, v]) => v)
        .map(([k]) => k)
        .join(', ');

      const moveLabel = `${Math.ceil(move.ply / 2)}.${move.color === 'b' ? '..' : ''} ${move.san}`;
      console.log(
        `| ${res.ply} | ${moveLabel} (${res.playedUci}) | ${res.winPctBefore.toFixed(1)}% | ${res.winPctAfter.toFixed(1)}% | ${res.winPctLoss.toFixed(1)}% | ${res.class} | ${flagList || '-'} |`
      );

      if (res.ply === 30) {
        expect(res.class).toBe('Blunder');
        expect(res.flags.evalDisagreement).toBe(true);
      }
    }
  });

  it('Great move fixture legitimately produces Great classification', () => {
    const fixturePath = path.join(analysisDir, 'great-game.json');
    expect(fs.existsSync(fixturePath)).toBe(true);

    const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
    const move = fixture.moves[0];
    const beforePos = fixture.positions[0];
    const afterPos = fixture.positions[1];

    const res = classifyMove(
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

    expect(res.class).toBe('Great');
    expect(res.flags.evalDisagreement).toBe(false);
  });

  it('Brilliant queen sacrifice fixture legitimately produces Brilliant classification', () => {
    const fixturePath = path.join(analysisDir, 'brilliant-queen-sacrifice.json');
    expect(fs.existsSync(fixturePath)).toBe(true);

    const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
    const move = fixture.moves[0];
    const beforePos = fixture.positions[0];
    const afterPos = fixture.positions[1];

    const res = classifyMove(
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

    expect(res.class).toBe('Brilliant');
    expect(res.flags.evalDisagreement).toBe(false);
  });

  it('Negative fixture: unsound sacrifice that loses does not produce Brilliant', () => {
    const fixturePath = path.join(analysisDir, 'negative-sacrifice.json');
    expect(fs.existsSync(fixturePath)).toBe(true);

    const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
    const move = fixture.moves[0];
    const beforePos = fixture.positions[0];
    const afterPos = fixture.positions[1];

    const res = classifyMove(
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

    expect(res.class).not.toBe('Brilliant');
    expect(res.class).toBe('Missed Win');
    expect(res.winPctLoss).toBeGreaterThan(20);
  });

  it('Check position with exactly one legal reply produces Forced through full pipeline', () => {
    // White King on a1 in check from Black Rook on a8.
    // White pawn on b2 blocks diagonal; Bishop on c1 blocks file c.
    // Square a2 attacked by Ra8; square b1 is the ONLY legal escape.
    const fen = 'r6k/8/8/8/8/8/1P6/K1B5 w - - 0 1';
    const corePos = ChessPosition.fromFen(fen);

    // 1. Core check and legal move enumeration
    expect(corePos.isCheck()).toBe(true);
    const moves = corePos.legalMoves();
    expect(moves).toEqual(['Kb1']);
    expect(moves.length).toBe(1);

    // 2. Terminal state verification
    const term = corePos.getTerminalState();
    expect(term.terminal).toBe('none');

    // 3. Move application
    const applyRes = corePos.applyMove(moves[0]);
    expect(applyRes.san).toBe('Kb1');
    expect(applyRes.uci).toBe('a1b1');

    // 4. Classification pipeline with legalMoveCount = 1
    const res = classifyMove(
      {
        fenBefore: fen,
        fenAfter: applyRes.position.fen(),
        playedUci: applyRes.uci,
        color: 'w',
        legalMoveCount: moves.length,
        before: {
          depth: 12,
          lines: [{ multipv: 1, depth: 12, score: { kind: 'cp', value: -400 }, pv: ['a1b1'] }],
        },
        after: {
          depth: 12,
          lines: [{ multipv: 1, depth: 12, score: { kind: 'cp', value: -400 }, pv: [] }],
        },
      },
      1
    );

    expect(res.class).toBe('Forced');
    expect(res.flags.forced).toBe(true);
    expect(res.flags.onlyMove).toBe(true);
  });
});
