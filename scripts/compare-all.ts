import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { classifyMove } from '../packages/core/src/classification/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const analysisDir = path.resolve(__dirname, '../tests/reference/analysis');

const games = [
  { name: 'Opera Game', f14: 'opera-game.json', f20: 'opera-game-d20.json' },
  { name: 'Evergreen Game', f14: 'evergreen-game.json', f20: 'evergreen-game-d20.json' },
  { name: 'Short Blunder Game', f14: 'blunder-game.json', f20: 'blunder-game-d20.json' },
];

for (const g of games) {
  const d14 = JSON.parse(fs.readFileSync(path.join(analysisDir, g.f14), 'utf8'));
  const d20 = JSON.parse(fs.readFileSync(path.join(analysisDir, g.f20), 'utf8'));
  console.log(`\n=== ${g.name} Differences (d14 vs d20) ===`);
  for (let i = 0; i < d14.moves.length; i++) {
    const m = d14.moves[i];
    const c14 = classifyMove(
      {
        fenBefore: m.fenBefore,
        fenAfter: m.fenAfter,
        before: d14.positions[i],
        after: d14.positions[i + 1],
        playedUci: m.uci,
        color: m.color,
        legalMoveCount: m.legalMoveCount,
      },
      m.ply
    );
    const c20 = classifyMove(
      {
        fenBefore: m.fenBefore,
        fenAfter: m.fenAfter,
        before: d20.positions[i],
        after: d20.positions[i + 1],
        playedUci: m.uci,
        color: m.color,
        legalMoveCount: m.legalMoveCount,
      },
      m.ply
    );

    if (c14.class !== c20.class || c14.flags.evalDisagreement !== c20.flags.evalDisagreement) {
      console.log(
        `Ply ${m.ply} (${m.san}): d14=${c14.class} (loss=${c14.winPctLoss.toFixed(1)}%, disagr=${c14.flags.evalDisagreement}) | d20=${c20.class} (loss=${c20.winPctLoss.toFixed(1)}%, disagr=${c20.flags.evalDisagreement})`
      );
    }
  }
}
