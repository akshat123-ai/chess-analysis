import { test, expect } from 'vitest';
import { buildGameTree } from '../src/pgn.js';
import { ChessPosition } from '../src/position.js';

test('threefold repetition is detected at third occurrence, not second', () => {
  // Start -> Nf3 -> Nf6 -> Ng1 -> Ng8 (Start pos 2nd time) -> Nf3 -> Nf6 -> Ng1 -> Ng8 (Start pos 3rd time)
  const pgn = '1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 Ng8';
  const tree = buildGameTree(pgn);
  
  let current = tree.root;
  expect(current.terminalState).toBe('none'); // Start 1st
  
  current = current.children[0]; console.log('1', current.fenAfter);
  current = current.children[0]; console.log('2', current.fenAfter);
  current = current.children[0]; console.log('3', current.fenAfter);
  current = current.children[0]; console.log('4', current.fenAfter);
  expect(current.terminalState).toBe('none'); // Start 2nd (move 2... Ng8)
  
  current = current.children[0]; console.log('5', current.fenAfter);
  current = current.children[0]; console.log('6', current.fenAfter);
  current = current.children[0]; console.log('7', current.fenAfter);
  current = current.children[0]; console.log('8', current.fenAfter);
  expect(current.terminalState).toBe('draw-repetition'); // Start 3rd (move 4... Ng8)
});

test('threefold repetition is detected via different move orders', () => {
  // 1st: e4 e5
  // 2nd time: e4 e5 (via Nf3 Nc6 Ng1 Nb8)
  // 3rd time: e4 e5 (via Nf3 Nc6 Ng1 Nb8 again)
  const pgn = '1. e4 e5 2. Nf3 Nc6 3. Ng1 Nb8 4. Nf3 Nc6 5. Ng1 Nb8';
  const tree = buildGameTree(pgn);
  
  let current = tree.root;
  // e4 e5
  current = current.children[0];
  current = current.children[0];
  expect(current.terminalState).toBe('none'); // 1st
  
  // 2. Nf3 Nc6 3. Ng1 Nb8
  current = current.children[0];
  current = current.children[0];
  current = current.children[0];
  current = current.children[0];
  expect(current.terminalState).toBe('none'); // 2nd
  
  // 4. Nf3 Nc6 5. Ng1 Nb8
  current = current.children[0];
  current = current.children[0];
  current = current.children[0];
  current = current.children[0];
  expect(current.terminalState).toBe('draw-repetition'); // 3rd
});
