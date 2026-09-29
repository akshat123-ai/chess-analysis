import { ChessPosition } from '../packages/core/dist/position.js';
const pos = ChessPosition.fromFen('k7/4P3/8/8/8/8/8/4K3 w - - 0 1');
const board = pos.board();
console.log(JSON.stringify(board, null, 2));
