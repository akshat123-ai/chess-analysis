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
  expect(current.claimableDraw).toBe('threefold'); // Start 3rd (move 4... Ng8)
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
  console.log('first occurrence fen:', current.fenAfter);
  expect(current.terminalState).toBe('none'); // 1st
  
  // 2. Nf3 Nc6 3. Ng1 Nb8
  current = current.children[0];
  current = current.children[0];
  current = current.children[0];
  current = current.children[0];
  console.log('second occurrence fen:', current.fenAfter);
  expect(current.terminalState).toBe('none'); // 2nd
  
  // 4. Nf3 Nc6 5. Ng1 Nb8
  current = current.children[0];
  current = current.children[0];
  current = current.children[0];
  current = current.children[0];
  expect(current.claimableDraw).toBe('threefold'); // 3rd
});

test('sibling variation branches do not pollute each other\'s counts', () => {
  // Mainline: 1. Nf3 Nf6 2. Ng1 Ng8 (2nd occurrence)
  // Variation 1 at move 3: 3. Nf3 Nf6 4. Ng1 Ng8 (3rd occurrence in this line)
  // Variation 2 at move 3: 3. Nc3 Nc6 4. Nb1 Nb8 (3rd occurrence of start position in this line? NO! 1. Nf3 Nf6 2. Ng1 Ng8 -> start pos (2). 3. Nc3 Nc6 4. Nb1 Nb8 -> start pos (3). So it IS a repetition in Variation 2 as well).
  // Wait, I need a variation that does NOT repeat.
  // Variation 2: 3. e4 e5 (not a repetition)
  
  const pgn = `1. Nf3 Nf6 2. Ng1 Ng8 
3. Nf3 (3. e4 e5) 3... Nf6 4. Ng1 Ng8`;

  const tree = buildGameTree(pgn);
  const root = tree.root;
  // 1. Nf3 Nf6 2. Ng1 Ng8
  const m1 = root.children[0]; // Nf3
  const m2 = m1.children[0]; // Nf6
  const m3 = m2.children[0]; // Ng1
  const m4 = m3.children[0]; // Ng8
  
  expect(m4.terminalState).toBe('none'); // 2nd occurrence of start pos
  
  // Variation 3. e4 e5
  const v1 = m4.children[1]; // e4
  const v2 = v1.children[0]; // e5
  expect(v2.terminalState).toBe('none'); // not a repetition
  
  // Mainline 3. Nf3 Nf6 4. Ng1 Ng8
  const m5 = m4.children[0]; // Nf3
  const m6 = m5.children[0]; // Nf6
  const m7 = m6.children[0]; // Ng1
  const m8 = m7.children[0]; // Ng8
  expect(m8.claimableDraw).toBe('threefold');
});

test('positions differing only in castling rights do not count as repeats', () => {
  // 1. e4 e5 2. Bc4 Bc5 3. Nf3 Nf6 4. O-O (White loses castling rights, but is now in O-O state, not starting position of the pieces).
  // Wait, let's just move a rook and move it back.
  // 1. h4 a5 2. Rh3 Ra6 3. Rh1 Ra8 4. h5 a4 5. Rh3 Ra6 6. Rh1 Ra8
  // After move 3... Ra8, the pieces are back to their starting position except h4, a5. But castling rights for both sides are GONE.
  // So it is NOT identical to the position after 1... a5 (where they had castling rights).
  
  // Let's do:
  // Position 1: 1. h4 a5 
  // Position 2: 2. Rh3 Ra6 3. Rh1 Ra8 (Wait, Rh1 loses castling rights. So not a repeat of Pos 1)
  // Position 3: 4. Rh3 Ra6 5. Rh1 Ra8 (THIS is a repeat of Pos 2, because castling rights are already lost in both Pos 2 and Pos 3).
  // We need to verify that it doesn't count Pos 1 as a repeat. Thus after 5. Rh1 Ra8, it's only the 2nd occurrence of the castling-lost position, NOT the 3rd.
  
  const pgn = '1. h4 a5 2. Rh3 Ra6 3. Rh1 Ra8 4. Rh3 Ra6 5. Rh1 Ra8';
  const tree = buildGameTree(pgn);
  
  let current = tree.root;
  while(current.children.length > 0) {
    current = current.children[0];
  }
  
  // It has only occurred TWICE with lost castling rights (after move 3 and move 5).
  // The position after move 1 had castling rights, so it is different.
  expect(current.terminalState).toBe('none');
});
