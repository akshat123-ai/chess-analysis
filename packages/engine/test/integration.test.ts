import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { NativeStockfishEngine } from '../src/native';
import path from 'path';
import fs from 'fs';
describe('Engine Integration', () => {
  let engine: NativeStockfishEngine;

  beforeAll(async () => {
    process.env.STOCKFISH_PATH = path.resolve(__dirname, '../../../engines/stockfish/stockfish-windows-x86-64-universal.exe');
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
      // It might find a mate for black (negative scoreMate) or matedSide set to 'w'
      const matingSideIsBlack =
        result.evaluation.matedSide === 'w' ||
        (result.evaluation.matedSide === undefined && result.evaluation.value < 0);
      expect(matingSideIsBlack).toBe(true);
    }
  });

  it('should evaluate mirrored pairs with opposite signs and same magnitude', async () => {
    const jsonPath = path.resolve(__dirname, '../../../tests/reference/engine-positions.json');
    const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

    for (const key of Object.keys(data)) {
      const { w: fenW, b: fenB, expected_sign, expected_mate, expected_cp, expected_small_cp } = data[key];
      const resW = await engine.analyze(fenW, { depth: 10 });
      const resB = await engine.analyze(fenB, { depth: 10 });

      expect(resW.evaluation.kind).toBe(resB.evaluation.kind);
      
      if (expected_sign !== undefined) {
        expect(Math.sign(resW.evaluation.value)).toBe(expected_sign);
      }
      
      if (expected_small_cp) {
        expect(resW.evaluation.kind).toBe('cp');
        expect(Math.abs(resW.evaluation.value)).toBeLessThanOrEqual(50);
      }

      if (expected_mate !== undefined) {
        expect(resW.evaluation.kind).toBe('mate');
        // value is Stockfish raw scoreMate (positive = white is mating in N)
        // or 0 with matedSide when it is a terminal position
        if (resW.evaluation.matedSide !== undefined) {
          // terminal checkmate position: side-to-move is mated
          expect(resW.evaluation.matedSide).toBe('w'); // white-perspective: white won
        } else {
          expect(resW.evaluation.value).toBe(expected_mate);
          expect(resB.evaluation.value).toBe(-expected_mate);
        }
      }
      
      if (expected_cp !== undefined) {
        expect(resW.evaluation.kind).toBe('cp');
        expect(resW.evaluation.value).toBe(expected_cp);
        if (expected_cp === 0) {
          expect(resB.evaluation.value).toBe(0);
        } else {
          expect(resB.evaluation.value).toBe(-expected_cp);
        }
      } else if (resW.evaluation.kind === 'mate') {
        expect(resW.evaluation.value).toBe(-resB.evaluation.value);
      } else {
        // cp should be very close, exactly negative, but engines might have slight asymmetry in search sometimes, so we allow a tolerance.
        // We use a tolerance of 50 centipawns (delta 50) because search trees can be slightly asymmetrical and hash tables can cause small variations.
        expect(Math.abs(resW.evaluation.value + resB.evaluation.value)).toBeLessThanOrEqual(50);
      }
    }
  }, 30000);
});
