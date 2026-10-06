import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { classifyMove, MoveClassification } from '../packages/core/src/classification';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const analysisDir = path.resolve(__dirname, '../tests/reference/analysis');

function classifyGame(fixture: any): MoveClassification[] {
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
  return plies;
}

function runComparison() {
  const games = [
    { name: 'Opera Game', f14: 'opera-game.json', f20: 'opera-game-d20.json' },
    { name: 'Evergreen Game', f14: 'evergreen-game.json', f20: 'evergreen-game-d20.json' },
    { name: 'Short Blunder Game', f14: 'blunder-game.json', f20: 'blunder-game-d20.json' },
  ];

  console.log('=== DEPTH SENSITIVITY COMPARISON (DEPTH 14 vs DEPTH 20) ===\n');

  for (const game of games) {
    const data14 = JSON.parse(fs.readFileSync(path.join(analysisDir, game.f14), 'utf8'));
    const data20 = JSON.parse(fs.readFileSync(path.join(analysisDir, game.f20), 'utf8'));

    const plies14 = classifyGame(data14);
    const plies20 = classifyGame(data20);

    console.log(`### ${game.name}: Plies with evalDisagreement`);
    console.log('| Ply | Move | Depth 14 evalDisagreement | Depth 20 evalDisagreement | Depth 14 Class | Depth 20 Class |');
    console.log('|---|---|---|---|---|---|');

    for (let i = 0; i < plies14.length; i++) {
      const p14 = plies14[i];
      const p20 = plies20[i];
      const hasDisagreement = p14.flags.evalDisagreement || p20.flags.evalDisagreement;
      if (hasDisagreement) {
        const move = data14.moves[i];
        const moveLabel = `${Math.ceil(p14.ply / 2)}.${p14.color === 'b' ? '..' : ''} ${move.san}`;
        console.log(
          `| ${p14.ply} | ${moveLabel} | ${Boolean(p14.flags.evalDisagreement)} | ${Boolean(p20.flags.evalDisagreement)} | ${p14.class} | ${p20.class} |`
        );
      }
    }
    console.log('');
  }

  // Key targeted plies
  console.log('### Specific Target Plies Classification Comparison');
  console.log('| Game | Ply | Move | Depth 14 Class | Depth 20 Class | Depth 14 Loss | Depth 20 Loss |');
  console.log('|---|---|---|---|---|---|---|');

  const opera14 = classifyGame(JSON.parse(fs.readFileSync(path.join(analysisDir, 'opera-game.json'), 'utf8')));
  const opera20 = classifyGame(JSON.parse(fs.readFileSync(path.join(analysisDir, 'opera-game-d20.json'), 'utf8')));
  const evergreen14 = classifyGame(JSON.parse(fs.readFileSync(path.join(analysisDir, 'evergreen-game.json'), 'utf8')));
  const evergreen20 = classifyGame(JSON.parse(fs.readFileSync(path.join(analysisDir, 'evergreen-game-d20.json'), 'utf8')));

  // Opera ply 29 (15.Bxd7+)
  const op29_14 = opera14[28];
  const op29_20 = opera20[28];
  console.log(`| Opera Game | 29 | 15. Bxd7+ | ${op29_14.class} | ${op29_20.class} | ${op29_14.winPctLoss.toFixed(1)}% | ${op29_20.winPctLoss.toFixed(1)}% |`);

  // Opera ply 30 (15...Nxd7)
  const op30_14 = opera14[29];
  const op30_20 = opera20[29];
  console.log(`| Opera Game | 30 | 15... Nxd7 | ${op30_14.class} | ${op30_20.class} | ${op30_14.winPctLoss.toFixed(1)}% | ${op30_20.winPctLoss.toFixed(1)}% |`);

  // Evergreen ply 33 (17.Nf6+)
  const eg33_14 = evergreen14[32];
  const eg33_20 = evergreen20[32];
  console.log(`| Evergreen Game | 33 | 17. Nf6+ | ${eg33_14.class} | ${eg33_20.class} | ${eg33_14.winPctLoss.toFixed(1)}% | ${eg33_20.winPctLoss.toFixed(1)}% |`);

  // Evergreen ply 38 (19...Qxf3)
  const eg38_14 = evergreen14[37];
  const eg38_20 = evergreen20[37];
  console.log(`| Evergreen Game | 38 | 19... Qxf3 | ${eg38_14.class} | ${eg38_20.class} | ${eg38_14.winPctLoss.toFixed(1)}% | ${eg38_20.winPctLoss.toFixed(1)}% |`);

  // Evergreen ply 40 (20...Nxe7)
  const eg40_14 = evergreen14[39];
  const eg40_20 = evergreen20[39];
  console.log(`| Evergreen Game | 40 | 20... Nxe7 | ${eg40_14.class} | ${eg40_20.class} | ${eg40_14.winPctLoss.toFixed(1)}% | ${eg40_20.winPctLoss.toFixed(1)}% |`);
}

runComparison();
