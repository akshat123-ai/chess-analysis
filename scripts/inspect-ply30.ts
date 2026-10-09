import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { classifyMove } from '../packages/core/src/classification/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const analysisDir = path.resolve(__dirname, '../tests/reference/analysis');

function inspectPly30(fixtureFile: string) {
  const fixture = JSON.parse(fs.readFileSync(path.join(analysisDir, fixtureFile), 'utf8'));
  const move = fixture.moves[29];
  const res = classifyMove(
    {
      fenBefore: move.fenBefore,
      fenAfter: move.fenAfter,
      before: fixture.positions[29],
      after: fixture.positions[30],
      playedUci: move.uci,
      color: move.color,
      legalMoveCount: move.legalMoveCount,
    },
    30
  );
  return {
    fixtureFile,
    beforeScore: fixture.positions[29].lines[0].score,
    afterScore: fixture.positions[30].lines[0].score,
    winPctBefore: res.winPctBefore,
    winPctAfter: res.winPctAfter,
    winPctLoss: res.winPctLoss,
    class: res.class,
    flags: res.flags,
  };
}

console.log('Depth 14:', inspectPly30('opera-game.json'));
console.log('Depth 20:', inspectPly30('opera-game-d20.json'));
