import fs from 'fs';
import path from 'path';
import { classifyMove, MoveClassification } from '../packages/core/src/classification';

const analysisDir = path.resolve(__dirname, '../tests/reference/analysis');

function analyzeFile(filename: string) {
  const fullPath = path.join(analysisDir, filename);
  const fixture = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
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
  }
  return { fixture, plies };
}

// Invariants check on d18
const d18Files = ['opera-game-d18.json', 'evergreen-game-d18.json', 'blunder-game-d18.json'];
console.log('=== INVARIANT CHECKS ON D18 FIXTURES ===');
for (const file of d18Files) {
  const { fixture, plies } = analyzeFile(file);
  console.log(`Checking ${file}: engine=${fixture.engine}, depth=${fixture.depth}, multipv=${fixture.multipv}, plies=${plies.length}`);

  for (let i = 0; i < plies.length; i++) {
    const res = plies[i];
    const move = fixture.moves[i];
    const beforePos = fixture.positions[i];
    const afterPos = fixture.positions[i + 1];

    // 1. Forced mate invariant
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
      if (['Best', 'Great', 'Excellent', 'Good', 'Brilliant'].includes(res.class)) {
        console.error(`FAILED forced mate invariant at ${file} ply ${res.ply}: class=${res.class}`);
      }
    }

    // 2. Great never appears when evalDisagreement is set
    if (res.flags.evalDisagreement) {
      if (res.class === 'Great' || res.class === 'Brilliant') {
        console.error(`FAILED evalDisagreement invariant at ${file} ply ${res.ply}: class=${res.class}`);
      }
    }
  }
}

// 5 Key plies analysis across d14, d18, d20
// Opera: ply 29 (15.Bxd7+), ply 30 (15...Nxd7)
// Evergreen: ply 33 (17.Nf6+), ply 38 (19...Qxf3), ply 40 (20...Nxe7)
const keyPlies = [
  { game: 'opera', ply: 29, label: 'Opera ply 29 (15.Bxd7+)' },
  { game: 'opera', ply: 30, label: 'Opera ply 30 (15...Nxd7)' },
  { game: 'evergreen', ply: 33, label: 'Evergreen ply 33 (17.Nf6+)' },
  { game: 'evergreen', ply: 38, label: 'Evergreen ply 38 (19...Qxf3)' },
  { game: 'evergreen', ply: 40, label: 'Evergreen ply 40 (20...Nxe7)' },
];

const games = {
  opera: {
    d14: analyzeFile('opera-game.json'),
    d18: analyzeFile('opera-game-d18.json'),
    d20: analyzeFile('opera-game-d20.json'),
  },
  evergreen: {
    d14: analyzeFile('evergreen-game.json'),
    d18: analyzeFile('evergreen-game-d18.json'),
    d20: analyzeFile('evergreen-game-d20.json'),
  },
};

console.log('\n=== FIVE KEY PLIES TABLE (DEPTH 14, 18, 20) ===');
console.log('| Game & Ply | Move | Depth | Win% Before | Win% After | Loss | Class | Best Move | Eval Disagreement |');
console.log('|---|---|---|---|---|---|---|---|---|');

for (const kp of keyPlies) {
  const g = games[kp.game as 'opera' | 'evergreen'];
  for (const depth of ['d14', 'd18', 'd20'] as const) {
    const analysis = g[depth];
    const res = analysis.plies[kp.ply - 1];
    const move = analysis.fixture.moves[kp.ply - 1];
    const moveLabel = `${Math.ceil(move.ply / 2)}.${move.color === 'b' ? '..' : ''} ${move.san}`;
    console.log(
      `| ${kp.label} | ${moveLabel} (${move.uci}) | ${depth.toUpperCase()} | ${res.winPctBefore.toFixed(1)}% | ${res.winPctAfter.toFixed(1)}% | ${res.winPctLoss.toFixed(1)}% | ${res.class} | ${res.bestMoveUci || '-'} | ${res.flags.evalDisagreement ? 'Yes' : 'No'} |`
    );
  }
}
