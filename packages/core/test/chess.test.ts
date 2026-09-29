import { expect, test } from 'vitest';
import { Chess } from 'chess.js';

test('chess.move behavior', () => {
  const chess = new Chess();
  try {
    const m = chess.move({ from: 'e2', to: 'e5' });
    console.log('e2e5 returned:', m);
  } catch (e) {
    console.log('e2e5 threw:', e);
  }

  const chess2 = new Chess();
  try {
    const m = chess2.move({ from: 'e2', to: 'e4' });
    console.log('e2e4 returned:', m);
  } catch (e) {
    console.log('e2e4 threw:', e);
  }
  
  const chess3 = new Chess();
  try {
    const m = chess3.move('e2e4', { sloppy: true });
    console.log('string e2e4 returned:', m);
  } catch (e) {
    console.log('string e2e4 threw:', e);
  }
  
  const chess4 = new Chess();
  try {
    const m = chess4.move('e2e5', { sloppy: true });
    console.log('string e2e5 returned:', m);
  } catch (e) {
    console.log('string e2e5 threw:', e);
  }
});
