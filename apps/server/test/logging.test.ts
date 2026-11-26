import { describe, it, expect, vi } from 'vitest';
import { Writable } from 'stream';
import { buildApp } from '../src/app';

describe('Structured Logging and Request IDs', () => {
  it('honors valid incoming X-Request-Id header and echoes it on response', async () => {
    const fakePool: any = {
      init: async () => {},
      dispose: async () => {},
      isReady: async () => true,
      totalEngines: 1,
      availableCount: 1,
    };
    const app = await buildApp({ customPool: fakePool });
    try {
      const customId = 'req-client-trace-12345';
      const res = await app.inject({
        method: 'GET',
        url: '/health',
        headers: { 'x-request-id': customId },
      });
      expect(res.statusCode).toBe(200);
      expect(res.headers['x-request-id']).toBe(customId);
    } finally {
      await app.close();
    }
  });

  it('generates a fresh UUID when X-Request-Id is missing or invalid', async () => {
    const fakePool: any = {
      init: async () => {},
      dispose: async () => {},
      isReady: async () => true,
      totalEngines: 1,
      availableCount: 1,
    };
    const app = await buildApp({ customPool: fakePool });
    try {
      // 1. Missing header
      const res1 = await app.inject({ method: 'GET', url: '/health' });
      expect(res1.statusCode).toBe(200);
      const id1 = res1.headers['x-request-id'];
      expect(typeof id1).toBe('string');
      expect((id1 as string).length).toBeGreaterThanOrEqual(10);

      // 2. Invalid header with disallowed characters
      const res2 = await app.inject({
        method: 'GET',
        url: '/health',
        headers: { 'x-request-id': 'bad<script>alert(1)</script>' },
      });
      const id2 = res2.headers['x-request-id'];
      expect(typeof id2).toBe('string');
      expect(id2).not.toContain('<script>');
    } finally {
      await app.close();
    }
  });

  it('captures job lifecycle events and asserts complete absence of PGN text and secrets', async () => {
    const SECRET_TOKEN = 'secret_super_token_999';
    process.env.LICHESS_TOKEN = SECRET_TOKEN;

    const logLines: string[] = [];
    const logWritable = new Writable({
      write(chunk, encoding, callback) {
        logLines.push(chunk.toString());
        callback();
      },
    });

    const fakePool: any = {
      init: async () => {},
      dispose: async () => {},
      isReady: async () => true,
      totalEngines: 1,
      availableCount: 1,
      queueLength: 0,
      analyze: vi.fn().mockImplementation(async (fen: string, limits: any) => ({
        evaluation: { kind: 'cp', value: 45, depth: limits.depth || 10, pv: ['e2e4'] },
        depth: limits.depth || 10,
        multipv: 1,
      })),
    };

    const app = await buildApp({
      customPool: fakePool,
      customOptions: {
        logger: {
          stream: logWritable,
          level: 'info',
        },
      },
    });

    try {
      const PGN_STRING = '[Event "Super Secret Match"]\n[White "Kasparov"]\n[Black "Deep Blue"]\n1. e4 c5 2. Nf3 d6 *';

      const postRes = await app.inject({
        method: 'POST',
        url: '/api/analyze-game',
        payload: { pgn: PGN_STRING },
      });
      expect(postRes.statusCode).toBe(200);

      // Allow background analysis to complete
      await new Promise(resolve => setTimeout(resolve, 400));

      const allLogs = logLines.join('\n');

      // 1. Verify structured lifecycle events exist
      expect(allLogs).toContain('"event":"job_created"');
      expect(allLogs).toContain('"event":"job_completed"');

      // 2. Assert NO PGN text appears in ANY log line
      expect(allLogs).not.toContain('Super Secret Match');
      expect(allLogs).not.toContain('Kasparov');
      expect(allLogs).not.toContain('Deep Blue');
      expect(allLogs).not.toContain('1. e4 c5 2. Nf3 d6');

      // 3. Assert NO secret token appears in logs
      expect(allLogs).not.toContain(SECRET_TOKEN);

      // 4. Expected 4xx errors do not log raw stack traces
      const badRes = await app.inject({
        method: 'POST',
        url: '/api/analyze-position',
        payload: { fen: 'invalid-fen-syntax', depth: 10 },
      });
      expect(badRes.statusCode).toBe(400);

      const combinedLogs = logLines.join('\n');
      expect(combinedLogs).not.toContain('at ChessPosition.fromFen');
    } finally {
      delete process.env.LICHESS_TOKEN;
      await app.close();
    }
  });
});
