import { test, expect } from 'vitest';
import fc from 'fast-check';
import { ChessPosition } from '../src/position.js';
import { validateFen } from '../src/fen.js';

test('random legal playouts', () => {
  fc.assert(
    fc.property(
      fc.array(fc.integer({ min: 0, max: 200 }), { maxLength: 100 }),
      (moveIndices) => {
        let pos = ChessPosition.fromStart();
        for (const idx of moveIndices) {
          if (pos.getTerminalState() !== 'none') break;
          const moves = pos.legalMoves();
          if (moves.length === 0) break;
          
          const move = moves[idx % moves.length];
          pos = pos.applyMove(move).position;
          
          // FEN must always be valid
          validateFen(pos.fen());
        }
        return true;
      }
    ),
    { numRuns: 100 }
  );
});
