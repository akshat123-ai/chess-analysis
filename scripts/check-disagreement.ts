import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { classifyMove } from '../packages/core/src/classification/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const analysisDir = path.resolve(__dirname, '../tests/reference/analysis');

for (const file of ['opera-game-d20.json', 'evergreen-game-d20.json', 'blunder-game-d20.json']) {
  const fixture = JSON.parse(fs.readFileSync(path.join(analysisDir, file), 'utf8'));
  const plies = [];
  for (let i = 0; i < fixture.moves.length; i++) {
    const m = fixture.moves[i];
    const c = classifyMove({
      fenBefore: m.fenBefore,
      fenAfter: m.fenAfter,
      before: fixture.positions[i],
      after: fixture.positions[i + 1],
      playedUci: m.uci,
      color: m.color,
      legalMoveCount: m.legalMoveCount
    }, m.ply);
    if (c.flags.evalDisagreement) {
      plies.push(m.ply);
    }
  }
  console.log(file, 'evalDisagreement plies:', plies);
}
