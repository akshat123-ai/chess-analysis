import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  classifyMove,
  summarizeGame,
  createClassificationConfig,
  MoveClassification,
} from '../src/index.js';

const analysisDir = path.resolve(__dirname, '../../../tests/reference/analysis');

const FIXTURE_FILES = [
  'opera-game.json',
  'opera-game-d18.json',
  'opera-game-d20.json',
  'evergreen-game.json',
  'evergreen-game-d18.json',
  'evergreen-game-d20.json',
  'blunder-game.json',
  'blunder-game-d18.json',
  'blunder-game-d20.json',
];

function mirrorFen(fen: string): string {
  const parts = fen.split(' ');
  const rows = parts[0].split('/');
  const mirroredRows = rows.reverse().map((row) => {
    let mirrored = '';
    for (const ch of row) {
      if (ch >= '1' && ch <= '8') {
        mirrored += ch;
      } else if (ch === ch.toUpperCase()) {
        mirrored += ch.toLowerCase();
      } else {
        mirrored += ch.toUpperCase();
      }
    }
    return mirrored;
  });

  const activeColor = parts[1] === 'w' ? 'b' : 'w';
  let castling = '';
  if (parts[2] === '-') {
    castling = '-';
  } else {
    for (const c of parts[2]) {
      if (c === 'K') castling += 'k';
      else if (c === 'Q') castling += 'q';
      else if (c === 'k') castling += 'K';
      else if (c === 'q') castling += 'Q';
    }
    castling = castling.split('').sort().join('') || '-';
  }

  let ep = parts[3];
  if (ep !== '-') {
    const file = ep[0];
    const rank = parseInt(ep[1], 10);
    ep = `${file}${9 - rank}`;
  }

  return `${mirroredRows.join('/')} ${activeColor} ${castling} ${ep} ${parts[4]} ${parts[5]}`;
}

function mirrorUci(uci: string): string {
  if (!uci || uci.length < 4) return uci;
  const fromFile = uci[0];
  const fromRank = 9 - parseInt(uci[1], 10);
  const toFile = uci[2];
  const toRank = 9 - parseInt(uci[3], 10);
  const promo = uci.slice(4);
  return `${fromFile}${fromRank}${toFile}${toRank}${promo}`;
}

function mirrorScore(score: any): any {
  if (!score) return score;
  if (score.kind === 'cp') {
    return { kind: 'cp', value: -score.value, depth: score.depth };
  }
  return {
    kind: 'mate',
    value: -score.value,
    matedSide: score.matedSide ? (score.matedSide === 'w' ? 'b' : 'w') : undefined,
    depth: score.depth,
  };
}

function mirrorLines(lines: any[]): any[] {
  if (!lines) return lines;
  return lines.map((l) => ({
    ...l,
    score: mirrorScore(l.score),
    pv: l.pv ? l.pv.map(mirrorUci) : l.pv,
  }));
}

const QUALITY_RANK: Record<string, number> = {
  Best: 6,
  Excellent: 5,
  Good: 4,
  Inaccuracy: 3,
  Mistake: 2,
  Blunder: 1,
};

describe('Fast Engine-Free Classification Drills', () => {
  it('verifies 100% color-symmetry across all 9 golden fixtures (D14, D18, D20)', () => {
    for (const file of FIXTURE_FILES) {
      const fixture = JSON.parse(fs.readFileSync(path.join(analysisDir, file), 'utf8'));

      const originalPlies: MoveClassification[] = [];
      const mirroredPlies: MoveClassification[] = [];

      for (let i = 0; i < fixture.moves.length; i++) {
        const move = fixture.moves[i];
        const beforePos = fixture.positions[i];
        const afterPos = fixture.positions[i + 1];

        const origClass = classifyMove(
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
        originalPlies.push(origClass);

        const mirroredColor = move.color === 'w' ? 'b' : 'w';
        const mirroredClass = classifyMove(
          {
            fenBefore: mirrorFen(move.fenBefore),
            fenAfter: mirrorFen(move.fenAfter),
            before: {
              fen: mirrorFen(beforePos.fen),
              depth: beforePos.depth,
              lines: mirrorLines(beforePos.lines),
            },
            after: {
              fen: mirrorFen(afterPos.fen),
              depth: afterPos.depth,
              lines: mirrorLines(afterPos.lines),
            },
            playedUci: mirrorUci(move.uci),
            color: mirroredColor,
            legalMoveCount: move.legalMoveCount,
          },
          move.ply
        );
        mirroredPlies.push(mirroredClass);

        expect(mirroredClass.class).toBe(origClass.class);
        expect(mirroredClass.flags.forced).toBe(origClass.flags.forced);
        expect(mirroredClass.flags.needsDeeperAnalysis).toBe(origClass.flags.needsDeeperAnalysis);
      }

      const origSummary = summarizeGame(originalPlies);
      const mirrSummary = summarizeGame(mirroredPlies);

      expect(Math.abs(mirrSummary.white.accuracy - origSummary.black.accuracy)).toBeLessThan(0.01);
      expect(Math.abs(mirrSummary.black.accuracy - origSummary.white.accuracy)).toBeLessThan(0.01);
    }
  });

  it('verifies core classification invariants over all golden fixtures', () => {
    for (const file of FIXTURE_FILES) {
      const fixture = JSON.parse(fs.readFileSync(path.join(analysisDir, file), 'utf8'));
      const plies: MoveClassification[] = [];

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
        plies.push(res);

        // Invariant: loss never negative
        expect(res.winPctLoss).toBeGreaterThanOrEqual(0);

        // Invariant: Forced only when legalMoveCount === 1
        if (res.class === 'Forced') {
          expect(move.legalMoveCount).toBe(1);
        }

        // Invariant: Great never with evalDisagreement
        if (res.class === 'Great') {
          expect(res.flags.evalDisagreement).toBe(false);
        }

        // Invariant: Terminal plies never flagged needsDeeperAnalysis
        if (i === fixture.moves.length - 1 && file.includes('blunder')) {
          expect(res.flags.needsDeeperAnalysis).toBe(false);
        }

        // Invariant: No move allowing forced mate against mover is Best/Great/Excellent/Good/Brilliant
        const afterTop = afterPos.lines?.[0];
        if (afterTop?.score?.kind === 'mate') {
          const isMateAgainstMover =
            move.color === 'w'
              ? afterTop.score.value < 0 || afterTop.score.matedSide === 'w'
              : afterTop.score.value > 0 || afterTop.score.matedSide === 'b';
          const beforeTop = beforePos.lines?.[0];
          const beforeWasMated =
            beforeTop?.score?.kind === 'mate' &&
            (move.color === 'w'
              ? beforeTop.score.value < 0 || beforeTop.score.matedSide === 'w'
              : beforeTop.score.value > 0 || beforeTop.score.matedSide === 'b');

          if (isMateAgainstMover && !beforeWasMated && res.class !== 'Forced') {
            expect(['Best', 'Great', 'Excellent', 'Good', 'Brilliant']).not.toContain(res.class);
          }
        }
      }

      // Invariant: Accuracy within 0 to 100
      const summary = summarizeGame(plies);
      expect(summary.white.accuracy).toBeGreaterThanOrEqual(0);
      expect(summary.white.accuracy).toBeLessThanOrEqual(100);
      expect(summary.black.accuracy).toBeGreaterThanOrEqual(0);
      expect(summary.black.accuracy).toBeLessThanOrEqual(100);
    }
  });

  it('demonstrates live config sensitivity when modifying thresholds', () => {
    const fixture = JSON.parse(
      fs.readFileSync(path.join(analysisDir, 'opera-game.json'), 'utf8')
    );

    function runWithConfig(cfg: any): MoveClassification[] {
      const plies: MoveClassification[] = [];
      for (let i = 0; i < fixture.moves.length; i++) {
        const move = fixture.moves[i];
        plies.push(
          classifyMove(
            {
              fenBefore: move.fenBefore,
              fenAfter: move.fenAfter,
              before: fixture.positions[i],
              after: fixture.positions[i + 1],
              playedUci: move.uci,
              color: move.color,
              legalMoveCount: move.legalMoveCount,
            },
            move.ply,
            cfg
          )
        );
      }
      return plies;
    }

    const baseline = runWithConfig(createClassificationConfig());

    // 1. Changing enableEquivalent
    const noEquiv = runWithConfig(createClassificationConfig({ enableEquivalent: false }));
    const diffEquiv = noEquiv.filter((p, i) => p.class !== baseline[i].class).length;
    expect(diffEquiv).toBeGreaterThan(0);

    // 2. Changing goodLoss
    const tightGood = runWithConfig(createClassificationConfig({ goodLoss: 1.5 }));
    const diffGood = tightGood.filter((p, i) => p.class !== baseline[i].class).length;
    expect(diffGood).toBeGreaterThan(0);

    // 3. Changing mistakeLoss
    const tightMistake = runWithConfig(createClassificationConfig({ mistakeLoss: 8.0 }));
    const diffMistake = tightMistake.filter((p, i) => p.class !== baseline[i].class).length;
    expect(diffMistake).toBeGreaterThan(0);
  });
});
