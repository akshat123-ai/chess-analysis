import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp } from '../src/app';
import { FastifyInstance } from 'fastify';

// Mulberry32 PRNG for deterministic fixed-seed fuzzing
function mulberry32(a: number) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('Part 2.2: PGN Route Fuzz Testing (500 Seeded Inputs)', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('handles 500 malformed/oversized/fuzzed inputs without crash, hang, or 500 error', async () => {
    const seed = 133742;
    const rng = mulberry32(seed);

    // Helpers to generate fuzzed content
    const generateRandomAscii = (len: number) => {
      let str = '';
      for (let i = 0; i < len; i++) {
        str += String.fromCharCode(Math.floor(rng() * 128));
      }
      return str;
    };

    const generateRandomBytes = (len: number) => {
      let str = '';
      for (let i = 0; i < len; i++) {
        str += String.fromCharCode(Math.floor(rng() * 256));
      }
      return str;
    };

    const generateDeeplyNested = (depth: number) => {
      let prefix = '';
      let suffix = '';
      for (let i = 0; i < depth; i++) {
        prefix += '( 1. e4 ';
        suffix += ') ';
      }
      return prefix + suffix;
    };

    const generateHugeComment = (len: number) => {
      let comment = '1. e4 {';
      for (let i = 0; i < len; i++) {
        comment += 'A';
      }
      comment += '} e5';
      return comment;
    };

    const generateHugeHeaders = (count: number) => {
      let h = '';
      for (let i = 0; i < count; i++) {
        h += `[Tag${i} "value${i}"]\n`;
      }
      h += '1. e4 e5';
      return h;
    };

    const generateHugeLine = (len: number) => {
      return '1. ' + 'e4 '.repeat(Math.floor(len / 3));
    };

    const fuzzedInputs: string[] = [];

    for (let i = 0; i < 500; i++) {
      const mode = i % 10;
      let input = '';
      switch (mode) {
        case 0:
          // Random ASCII / control characters
          input = generateRandomAscii(10 + Math.floor(rng() * 500));
          break;
        case 1:
          // Binary / UTF-8 noise
          input = generateRandomBytes(20 + Math.floor(rng() * 1000));
          break;
        case 2:
          // Deeply nested variations (up to 80 levels)
          input = generateDeeplyNested(5 + Math.floor(rng() * 75));
          break;
        case 3:
          // Huge comment (exceeding 10,000 char cap)
          input = generateHugeComment(500 + Math.floor(rng() * 15000));
          break;
        case 4:
          // Huge header tag count (exceeding 100 tag cap)
          input = generateHugeHeaders(10 + Math.floor(rng() * 150));
          break;
        case 5:
          // BOM prefix + mixed CRLF
          input = '\uFEFF' + '1. e4\r\n\r\n{comment}\r\n1... e5\r\n' + generateRandomAscii(20);
          break;
        case 6:
          // Control characters (null byte, backspace, escape)
          input = '1. e4 \x00\x01\x02\x1b[31m e5 \x7f 2. Nf3';
          break;
        case 7:
          // Huge single line
          input = generateHugeLine(100 + Math.floor(rng() * 5000));
          break;
        case 8:
          // Truncated PGN syntax
          input = '[Event "Incomplete"]\n[White "Alice"\n1. e4 (1... e5 2. Nf3';
          break;
        case 9:
          // Multi-game bombardment
          input = Array(10 + Math.floor(rng() * 220))
            .fill('1. e4 1-0\n\n')
            .join('');
          break;
      }
      fuzzedInputs.push(input);
    }

    expect(fuzzedInputs).toHaveLength(500);

    for (let idx = 0; idx < fuzzedInputs.length; idx++) {
      const pgn = fuzzedInputs[idx];
      const res = await app.inject({
        method: 'POST',
        url: '/api/import/pgn',
        payload: { pgn },
      });

      // Assert no crash or hang
      expect([200, 400, 413, 422]).toContain(res.statusCode);
      expect(res.statusCode).not.toBe(500);

      const json = JSON.parse(res.body);
      if (res.statusCode !== 200) {
        // Assert stable error code returned
        expect(typeof json.error).toBe('string');
        expect(json.error).toMatch(/^[A-Z0-9_]+$/);
      }
    }
  }, 60000);
});
