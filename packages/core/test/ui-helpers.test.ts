import { describe, it, expect } from 'vitest';
import {
  pvToSan,
  uciToSan,
  uciToSquares,
  formatEvalLabel,
  getEvalWinPercent,
  getPositionDetails,
} from '../src/ui-helpers';

describe('UI Helpers in @chess/core', () => {
  describe('pvToSan', () => {
    it('converts standard moves to SAN', () => {
      const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
      const uci = ['e2e4', 'e7e5', 'g1f3', 'b8c6'];
      const san = pvToSan(fen, uci);
      expect(san).toEqual(['e4', 'e5', 'Nf3', 'Nc6']);
    });

    it('handles castling suffixes (O-O, O-O-O)', () => {
      // White can castle kingside: e1g1
      const fen = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
      const uci = ['e1g1'];
      const san = pvToSan(fen, uci);
      expect(san).toEqual(['O-O']);
    });

    it('handles pawn promotion and check suffix', () => {
      // White pawn on a7 promoting to queen with check: a7a8q
      const fen = '8/P4k2/8/8/8/8/8/4K3 w - - 0 1';
      const uci = ['a7a8q'];
      const san = pvToSan(fen, uci);
      expect(san[0]).toMatch(/^a8=Q/);
    });

    it('handles delivered checkmate suffix (#)', () => {
      // Scholar's mate delivery: Qxf7#
      const fen = 'r1bqkb1r/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 2 4';
      const uci = ['h5f7'];
      const san = pvToSan(fen, uci);
      expect(san).toEqual(['Qxf7#']);
    });

    it('gracefully stops on illegal move', () => {
      const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
      const uci = ['e2e4', 'e2e5']; // e2e5 is impossible after e2e4
      const san = pvToSan(fen, uci);
      expect(san).toEqual(['e4']);
    });
  });

  describe('uciToSquares and uciToSan', () => {
    it('extracts from/to squares from valid UCI', () => {
      expect(uciToSquares('e2e4')).toEqual({ from: 'e2', to: 'e4' });
      expect(uciToSquares('a7a8q')).toEqual({ from: 'a7', to: 'a8' });
    });

    it('returns null for invalid UCI', () => {
      expect(uciToSquares(null)).toBeNull();
      expect(uciToSquares('')).toBeNull();
      expect(uciToSquares('invalid')).toBeNull();
    });

    it('converts single UCI move to SAN', () => {
      const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
      expect(uciToSan(fen, 'e2e4')).toBe('e4');
    });
  });

  describe('formatEvalLabel & getEvalWinPercent', () => {
    it('formats centipawns correctly (+0.35, -1.2)', () => {
      expect(formatEvalLabel({ kind: 'cp', value: 35 })).toBe('+0.35');
      expect(formatEvalLabel({ kind: 'cp', value: -120 })).toBe('-1.2');
      expect(formatEvalLabel({ kind: 'cp', value: 0 })).toBe('0.0');
    });

    it('formats mate correctly (M3, -M2)', () => {
      expect(formatEvalLabel({ kind: 'mate', value: 3 })).toBe('M3');
      expect(formatEvalLabel({ kind: 'mate', value: -2 })).toBe('-M2');
    });

    it('formats terminal states (1-0, 0-1, 0-0)', () => {
      expect(formatEvalLabel(null, 'checkmate')).toBe('1-0');
      expect(formatEvalLabel({ kind: 'mate', value: 0, matedSide: 'w' }, 'checkmate')).toBe('0-1');
      expect(formatEvalLabel(null, 'stalemate')).toBe('0-0');
    });

    it('formats analyzing state when missing eval', () => {
      expect(formatEvalLabel(null, null, true)).toBe('analyzing…');
      expect(formatEvalLabel(null, null, false)).toBe('-');
    });

    it('calculates win percentage correctly', () => {
      expect(getEvalWinPercent({ kind: 'mate', value: 3 })).toBe(100);
      expect(getEvalWinPercent({ kind: 'mate', value: -2 })).toBe(0);
      expect(getEvalWinPercent(null, 'stalemate')).toBe(50);
      expect(getEvalWinPercent({ kind: 'cp', value: 0 })).toBe(50);
      expect(getEvalWinPercent({ kind: 'cp', value: 200 })).toBeGreaterThan(50);
      expect(getEvalWinPercent({ kind: 'cp', value: -200 })).toBeLessThan(50);
    });
  });

  describe('getPositionDetails', () => {
    it('extracts details from starting position', () => {
      const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
      const details = getPositionDetails(fen);
      expect(details.sideToMove).toBe('White');
      expect(details.turn).toBe('w');
      expect(details.moveNumber).toBe(1);
      expect(details.halfmoveClock).toBe(0);
      expect(details.castlingRights).toBe('KQkq');
      expect(details.enPassantSquare).toBe('None');
      expect(details.claimableDraw).toBeNull();
      expect(details.materialBalance.diff).toBe(0);
    });

    it('detects en passant and material imbalance', () => {
      // White is up a queen (+9)
      const fen = 'rnb1kbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1';
      const details = getPositionDetails(fen);
      expect(details.sideToMove).toBe('Black');
      expect(details.turn).toBe('b');
      expect(details.enPassantSquare).toBe('e3');
      expect(details.materialBalance.white).toBe(39);
      expect(details.materialBalance.black).toBe(30);
      expect(details.materialBalance.diff).toBe(9);
    });
  });
});
