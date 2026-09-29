import { parsePgn } from '../packages/core/dist/pgn.js';
const pgn = `[SetUp "1"]\n[FEN "k7/4P3/8/8/8/8/8/4K3 w - - 0 1"]\n*`;
const trees = parsePgn(pgn);
console.log(trees[0].root.fenAfter);
