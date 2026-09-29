import { Chess } from '../packages/core/node_modules/chess.js/dist/chess.js';
const chess = new Chess('k7/4P3/8/8/8/8/8/4K3 w - - 0 1');
chess.move('e8=Q');
console.log(chess.fen());
