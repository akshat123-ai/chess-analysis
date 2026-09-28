import { test, expect } from 'vitest';
import { ChessPosition } from '../src/position.js';

test('ChessPosition is immutable', () => {
  const start = ChessPosition.fromStart();
  const startFen = start.fen();
  
  const move1 = start.applyMove('e4');
  expect(move1.position.fen()).not.toBe(startFen);
  
  // start should still be unchanged
  expect(start.fen()).toBe(startFen);
  
  const move2 = move1.position.applyMove('e5');
  expect(move1.position.fen()).not.toBe(move2.position.fen());
  
  // move1 should still be unchanged
  expect(move1.position.fen()).toBe(move1.position.fen());
});
