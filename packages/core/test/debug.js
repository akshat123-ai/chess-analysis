import { parse } from '@mliebelt/pgn-parser';
const tree = parse('1. e4 $1 e5 {[%eval 0.35] [%clk 0:10:00]}', { startRule: 'games' });
console.log(JSON.stringify(tree[0].moves, null, 2));
