const { ChessPosition } = require('./packages/core/dist/position.js');
const pos = ChessPosition.fromFen('k7/4P3/8/8/8/8/8/4K3 w - - 0 1');
console.log('Legal moves:', pos.legalMoves());
const to = 'e8';
const isLegal = pos.legalMoves().some(m => m.includes(`${to}=`) || m.includes(`${to[0]}x${to}=`) || (m.replace(/[+#]/,'') === to));
console.log('isLegal:', isLegal);
