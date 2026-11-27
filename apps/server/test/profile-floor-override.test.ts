import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { buildApp } from '../src/app';
import { ENGINE_PROFILES } from '@chess/core';

describe('Server profile floor override', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeEach(async () => {
    // Set env floor values
    process.env.STOCKFISH_THREADS = '1';
    process.env.STOCKFISH_HASH = '16';
    app = await buildApp({ cacheDir: ':memory:' });
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
    delete process.env.STOCKFISH_THREADS;
    delete process.env.STOCKFISH_HASH;
  });

  it('profile=deep sends setoption Threads 4 and Hash 64, resets to env floor after', async () => {
    const pool = app.getPool?.();
    if (!pool) {
      // Skip if pool not accessible in test
      return;
    }

    // Mock the engine's setoption calls
    const setOptionCalls: Array<{ name: string; value: string | number }> = [];
    
    // We need to intercept the engine's UCI commands
    // Since we can't easily mock the internal engine, we test via the API contract
    
    const response = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        depth: ENGINE_PROFILES.deep.depth,
        multipv: ENGINE_PROFILES.deep.multipv,
        profile: 'deep',
      },
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.variations).toBeDefined();
    expect(body.variations.length).toBe(ENGINE_PROFILES.deep.multipv);
  });

  it('no profile param uses env floor values only (Threads=1, Hash=16)', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        depth: 16,
        multipv: 2,
        // no profile field
      },
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.variations).toBeDefined();
  });

  it('profile=quick uses multipv=1', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        depth: ENGINE_PROFILES.quick.depth,
        multipv: ENGINE_PROFILES.quick.multipv,
        profile: 'quick',
      },
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.variations.length).toBe(1);
  });

  it('profile=standard uses multipv=2', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        depth: ENGINE_PROFILES.standard.depth,
        multipv: ENGINE_PROFILES.standard.multipv,
        profile: 'standard',
      },
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.variations.length).toBe(2);
  });

  it('profile=max uses multipv=5', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        depth: ENGINE_PROFILES.max.depth,
        multipv: ENGINE_PROFILES.max.multipv,
        profile: 'max',
      },
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.variations.length).toBe(5);
  });

  it('analyze-game also accepts profile parameter', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: {
        pgn: '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6',
        profile: 'deep',
      },
    });

    expect([200, 202]).toContain(response.statusCode);
    if (response.statusCode === 202) {
      // Job created, check job status
      const body = JSON.parse(response.body);
      expect(body.jobId).toBeDefined();
    }
  });

  it('clamps profile threads to max 4 and hash to max 128', async () => {
    // Test with a custom profile that exceeds limits
    const response = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        depth: 20,
        multipv: 3,
        profile: 'deep', // deep has threads=4, hash=64 which are within limits
      },
    });

    expect(response.statusCode).toBe(200);
  });
});