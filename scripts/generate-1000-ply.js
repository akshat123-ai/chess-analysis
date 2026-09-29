const fs = require('fs');
let pgn = '[Event "Synthetic 1000-ply"]\n\n';
for (let i = 0; i < 250; i++) {
  pgn += (2*i + 1) + '. Nf3 Nf6 ' + (2*i + 2) + '. Ng1 Ng8 ';
}
pgn += '1/2-1/2';
const p = 'tests/reference/fixtures.json';
const f = JSON.parse(fs.readFileSync(p, 'utf8'));
f.push({ name: 'Synthetic 1000-ply', pgn, terminalState: 'fivefold-repetition', finalFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 100 251', source: 'Generated' });
fs.writeFileSync(p, JSON.stringify(f, null, 2));
