import { Chess } from 'chess.js';

const chess = new Chess();
try {
  const m = chess.move({ from: 'e2', to: 'e5' });
  console.log('Result of {from: e2, to: e5}:', m);
} catch (e) {
  console.log('Error for e2e5:', e.message);
}

const chess2 = new Chess();
try {
  const m = chess2.move({ from: 'e2', to: 'e4' });
  console.log('Result of {from: e2, to: e4}:', m);
} catch (e) {
  console.log('Error for e2e4:', e.message);
}
