import { describe, it, expect, beforeEach, vi } from 'vitest';
import { buildSharePayload, parseSharePayload, buildShareUrlWithDegradation, type SharePayload } from '../src/share';

describe('share.ts', () => {
  const basePayload = {
    pgn: '[Event "Test"]\n1. e4 e5 2. Nf3 Nc6 *',
    ply: 4,
    summary: undefined,
  };

  describe('buildSharePayload', () => {
    it('returns a non-empty compressed string', async () => {
      const payload: SharePayload = { v: 1, ...basePayload };
      const result = await buildSharePayload(payload);
      expect(result).toBeTruthy();
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });

    it('produces different output for different payloads', async () => {
      const p1 = await buildSharePayload({ v: 1, pgn: 'a', ply: 1 });
      const p2 = await buildSharePayload({ v: 1, pgn: 'b', ply: 2 });
      expect(p1).not.toBe(p2);
    });
  });

  describe('parseSharePayload', () => {
    it('round-trips a valid payload', async () => {
      const original: SharePayload = { v: 1, pgn: '1. e4 e5 *', ply: 2 };
      const compressed = await buildSharePayload(original);
      const parsed = await parseSharePayload('#s=' + compressed);
      expect(parsed).toEqual(original);
    });

    it('includes optional fields in round-trip', async () => {
      const original: SharePayload = {
        v: 1,
        pgn: '1. e4 *',
        ply: 1,
        ann: { 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1': { arrows: [], highlights: [] } },
        summary: { white: { accuracy: 90, acpl: 5, counts: {} as any }, black: { accuracy: 85, acpl: 8, counts: {} as any }, criticalMoments: [] },
      };
      const compressed = await buildSharePayload(original);
      const parsed = await parseSharePayload('#s=' + compressed);
      expect(parsed).toEqual(original);
    });

    it('returns null for empty hash', async () => {
      expect(await parseSharePayload('')).toBeNull();
    });

    it('returns null for hash without #s= prefix', async () => {
      expect(await parseSharePayload('#other=abc')).toBeNull();
    });

    it('returns null for invalid base64-like content', async () => {
      expect(await parseSharePayload('#s=!!!not-valid-base64!!')).toBeNull();
    });

    it('returns null for wrong version', async () => {
      const bad: SharePayload = { v: 2 as unknown as 1, pgn: '1. e4 *', ply: 1 };
      const compressed = await buildSharePayload(bad);
      expect(await parseSharePayload('#s=' + compressed)).toBeNull();
    });

    it('returns null for missing pgn', async () => {
      const payload = { v: 1, ply: 1 } as unknown as SharePayload;
      const compressed = await buildSharePayload(payload);
      expect(await parseSharePayload('#s=' + compressed)).toBeNull();
    });

    it('returns null for missing ply', async () => {
      const payload = { v: 1, pgn: '1. e4 *' } as unknown as SharePayload;
      const compressed = await buildSharePayload(payload);
      expect(await parseSharePayload('#s=' + compressed)).toBeNull();
    });

    it('returns null for non-object parsed payload', async () => {
      // Test that primitives like numbers, strings, arrays return null
      const { compressToEncodedURIComponent } = await import('lz-string');
      const compressed = compressToEncodedURIComponent(JSON.stringify('not an object'));
      expect(await parseSharePayload('#s=' + compressed)).toBeNull();
    });

    it('returns null for null parsed payload', async () => {
      const { compressToEncodedURIComponent } = await import('lz-string');
      const compressed = compressToEncodedURIComponent(JSON.stringify(null));
      expect(await parseSharePayload('#s=' + compressed)).toBeNull();
    });
  });

  describe('buildShareUrlWithDegradation', () => {
    it('returns url under maxUrlLength for a short game', async () => {
      const result = await buildShareUrlWithDegradation(basePayload, 2000);
      expect(result.url).toBeTruthy();
      expect(result.url.length).toBeLessThanOrEqual(2000);
      expect(result.tooLong).toBe(false);
      expect(result.degraded).toBe(false);
    });

    it('falls back to degraded when full payload exceeds limit', async () => {
      // A very long PGN to force degradation
      const longPgn = '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O '.repeat(50);
      const result = await buildShareUrlWithDegradation({ pgn: longPgn, ply: 20 }, 500);
      expect(result.url.length).toBeLessThanOrEqual(500);
    });

    it('strips summary when full payload with summary exceeds limit', async () => {
      const longSummary = 'x'.repeat(2000); // Large summary
      const payload = {
        pgn: '1. e4 e5 *',
        ply: 2,
        summary: { white: { accuracy: 90, acpl: 5, counts: {} }, black: { accuracy: 85, acpl: 8, counts: {} }, criticalMoments: [] } as any,
      };
      // Use a small maxUrlLength to force degradation
      const result = await buildShareUrlWithDegradation(payload, 100);
      expect(result.url.length).toBeLessThanOrEqual(100);
      expect(result.degraded).toBe(true);
      expect(result.tooLong).toBe(false);
    });

    it('strips summary then ann when both exceed limit', async () => {
      // Create a payload with both large summary and large ann
      const largeAnn: Record<string, { arrows: any[]; highlights: any[] }> = {};
      for (let i = 0; i < 50; i++) {
        largeAnn[`fen${i}`] = { arrows: [{ from: 'e2', to: 'e4', color: '--accent' }], highlights: [{ square: 'e4', color: '--success', shape: 'ring' }] };
      }
      const payload = {
        pgn: '1. e4 e5 *',
        ply: 2,
        summary: { white: { accuracy: 90, acpl: 5, counts: {} }, black: { accuracy: 85, acpl: 8, counts: {} }, criticalMoments: [] } as any,
        ann: largeAnn,
      };
      const result = await buildShareUrlWithDegradation(payload, 200);
      expect(result.url.length).toBeLessThanOrEqual(200);
      expect(result.degraded).toBe(true);
      expect(result.tooLong).toBe(false);
    });

    it('returns tooLong when PGN alone exceeds maxUrlLength', async () => {
      const veryLongPgn = '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O '.repeat(100);
      const result = await buildShareUrlWithDegradation({ pgn: veryLongPgn, ply: 40 }, 500);
      expect(result.tooLong).toBe(true);
      expect(result.url).toBe('');
      expect(result.degraded).toBe(true);
    });

    it('handles SSR (no window) gracefully', async () => {
      // Mock typeof window === 'undefined'
      const originalWindow = global.window;
      delete (global as any).window;

      try {
        const result = await buildShareUrlWithDegradation({ pgn: '1. e4 e5 *', ply: 2 }, 2000);
        // Should still return a valid URL (just without the origin prefix)
        expect(result.url).toBeTruthy();
        expect(result.url.startsWith('#s=')).toBe(true);
        expect(result.tooLong).toBe(false);
      } finally {
        global.window = originalWindow;
      }
    });
  });
});
