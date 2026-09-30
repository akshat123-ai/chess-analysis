import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { NativeStockfishEngine } from '../src/native';
import path from 'path';

describe('Engine Integration', () => {
  let engine: NativeStockfishEngine;

  beforeAll(async () => {
    process.env.STOCKFISH_PATH = path.resolve(__dirname, '../../../engines/stockfish.exe');
    engine = new NativeStockfishEngine();
    await engine.init();
  });

  afterAll(async () => {
    if (engine) {
      await engine.dispose();
    }
  });

  it('should analyze a white-to-move position', async () => {
    // Start position
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const result = await engine.analyze(fen, { depth: 5 });
    
    expect(result.evaluation).toBeDefined();
    expect(result.evaluation.kind).toBe('cp');
    // Start pos evaluation is usually close to 0, maybe +20 or +30
    expect(result.evaluation.value).toBeGreaterThan(-100);
    expect(result.evaluation.value).toBeLessThan(100);
  });

  it('should analyze a black-to-move position and return white-perspective score', async () => {
    // A position where black is heavily winning, but it's black's turn
    // If black is winning, the score should be negative because it's white's perspective.
    const fen = '7q/8/8/4k3/8/8/8/4K3 b - - 0 1'; // Black has an extra queen, Black's turn
    const result = await engine.analyze(fen, { depth: 5 });
    
    expect(result.evaluation).toBeDefined();
    // In white's perspective, this is a terrible position
    // Either a mate is found or a huge negative cp
    if (result.evaluation.kind === 'cp') {
      expect(result.evaluation.value).toBeLessThan(-300);
    } else {
      // It might find a mate for black
      expect(result.evaluation.value).toBeLessThanOrEqual(0); // mate in -x
    }
  });

  it('should evaluate mirrored pairs with opposite signs and same magnitude', async () => {
    const pairs = [
      ['4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', '4k3/4p3/8/8/8/8/8/4K3 b - - 0 1'],
      ['rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', 'rnbqkbnr/pppp1ppp/8/4p3/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'],
      ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR w KQkq - 0 1', 'rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1'],
      ['4k3/R7/8/8/8/8/8/4K2R w K - 0 1', '4k2r/8/8/8/8/8/r7/4K3 b k - 0 1'],
      ['8/8/8/4k3/8/4K2P/8/8 w - - 0 1', '8/8/4k2p/8/4K3/8/8/8 b - - 0 1']
    ];

    for (let i = 0; i < pairs.length; i++) {
      const [fenW, fenB] = pairs[i];
      console.log(`Analyzing pair ${i} W: ${fenW}`);
      const resW = await engine.analyze(fenW, { depth: 10 });
      console.log(`Result W:`, resW.evaluation);
      console.log(`Analyzing pair ${i} B: ${fenB}`);
      const resB = await engine.analyze(fenB, { depth: 10 });
      console.log(`Result B:`, resB.evaluation);

      expect(resW.evaluation.kind).toBe(resB.evaluation.kind);
      if (resW.evaluation.kind === 'mate') {
        expect(resW.evaluation.value).toBe(-resB.evaluation.value);
      } else {
        // cp should be very close, exactly negative, but engines might have slight asymmetry in search sometimes, so we allow a tolerance.
        expect(resW.evaluation.value).toBeCloseTo(-resB.evaluation.value, -2); // tolerance of 50 cp
      }
    }
  }, 30000);
});
