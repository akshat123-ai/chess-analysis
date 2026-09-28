import { parse } from '@mliebelt/pgn-parser';
const tree = parse('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 {Good move} {[%clk 0:10:00]}', { startRule: 'games' });
console.log(JSON.stringify(tree[0].moves.slice(-1), null, 2));
