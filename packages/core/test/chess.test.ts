import { expect, test } from 'vitest';
import { Chess } from 'chess.js';

test('chess.move behavior: legal and illegal moves', () => {
  const chess = new Chess();
  
  // Illegal pawn move from e2 to e5 should throw
  expect(() => {
    chess.move({ from: 'e2', to: 'e5' });
  }).toThrow();

  // Legal move e2 to e4 should succeed
  const chess2 = new Chess();
  const m = chess2.move({ from: 'e2', to: 'e4' });
  expect(m).toBeDefined();
  expect(m.san).toBe('e4');
  expect(m.from).toBe('e2');
  expect(m.to).toBe('e4');

  // String move e2e4 should succeed
  const chess3 = new Chess();
  const m3 = chess3.move('e2e4');
  expect(m3).toBeDefined();
  expect(m3.san).toBe('e4');

  // String invalid move e2e5 should throw
  const chess4 = new Chess();
  expect(() => {
    chess4.move('e2e5');
  }).toThrow();
});
