import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { classifyMove } from '../packages/core/src/classification/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const analysisDir = path.resolve(__dirname, '../tests/reference/analysis');

function printGameTable(fixtureName: string) {
  const fixture = JSON.parse(fs.readFileSync(path.join(analysisDir, fixtureName), 'utf8'));
  console.log(`=== ${fixtureName} ===`);
  console.log('| Ply | Move | Played UCI | Win% Before | Win% After | Loss | Class | Flags |');
  console.log('|---|---|---|---|---|---|---|---|');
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
    const flags = Object.entries(res.flags).filter(([_, v]) => v).map(([k]) => k).join(', ') || '-';
    const moveLabel = `${Math.ceil(move.ply / 2)}.${move.color === 'b' ? '..' : ''} ${move.san}`;
    console.log(
      `| ${res.ply} | ${moveLabel} | ${res.playedUci} | ${res.winPctBefore.toFixed(1)}% | ${res.winPctAfter.toFixed(1)}% | ${res.winPctLoss.toFixed(1)}% | ${res.class} | ${flags} |`
    );
  }
}

printGameTable('opera-game.json');
console.log('');
printGameTable('evergreen-game.json');
