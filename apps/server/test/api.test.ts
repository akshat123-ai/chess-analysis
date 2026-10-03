import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { buildApp, disposePool } from '../src/app';
import { EnginePool } from '@chess/engine';

let app: any;

beforeAll(async () => {
  app = await buildApp();
});

afterAll(async () => {
  await app.close();
  await disposePool();
});

describe('POST /api/analyze-position', () => {
  it('should return 400 INVALID_REQUEST for missing FEN', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { depth: 10 }
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_REQUEST');
  });

  it('should return 400 INVALID_REQUEST for depth out of bounds', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', depth: 99 }
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_REQUEST');
  });

  it('should return 400 INVALID_FEN for an invalid FEN string', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: 'invalidfen', depth: 10 }
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_FEN');
  });

  it('FEN with a missing king is rejected before the engine', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: '8/8/8/8/8/8/8/8 w - - 0 1', depth: 10 }
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_FEN'); // @chess/core rejects missing king
  });

  it('should return mate 0 for checkmate (White mated)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      // Fool's mate: White is checkmated, Black just played Qh4#
      payload: { fen: 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3', depth: 10 }
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().evaluation).toMatchObject({
      kind: 'mate',
      value: 0
    });
  });

  it('should return mate 0 for checkmate (Black mated)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      // Scholar's mate: Black is checkmated, White just played Qxf7#
      payload: { fen: 'r1bqk1nr/pppp1Qpp/2n5/2b1p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4', depth: 10 }
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().evaluation).toMatchObject({
      kind: 'mate',
      value: 0
    });
  });

  it('should return 0 cp for stalemate', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: '7k/5K2/6Q1/8/8/8/8/8 b - - 0 1', depth: 10 }
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().evaluation).toMatchObject({
      kind: 'cp',
      value: 0
    });
  });

  it('should return 0 cp for claimable draw (50-move rule)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 100 1', depth: 10 }
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().evaluation).toMatchObject({
      kind: 'cp',
      value: 0
    });
  });
  
  it('should return valid analysis for a valid request', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', depth: 1 }
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().evaluation).toHaveProperty('kind');
    expect(res.json().evaluation).toHaveProperty('value');
  });

  it('proves that checkmate and stalemate bypass the engine completely', async () => {
    // Stub engine that throws if called
    const spy = vi.spyOn(EnginePool.prototype, 'analyze').mockRejectedValue(new Error('Engine should not be called'));

    const checkmateRes = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3', depth: 10 }
    });
    expect(checkmateRes.statusCode).toBe(200);
    expect(checkmateRes.json().evaluation.kind).toBe('mate');

    const stalemateRes = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: '7k/5K2/6Q1/8/8/8/8/8 b - - 0 1', depth: 10 }
    });
    expect(stalemateRes.statusCode).toBe(200);
    expect(stalemateRes.json().evaluation.kind).toBe('cp');
    expect(stalemateRes.json().evaluation.value).toBe(0);

    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe('POST /api/analyze-game', () => {
  it('handles invalid PGN', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: { pgn: 'invalid stuff' }
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_PGN');
  });

  it('handles too many plies', async () => {
    const positions = Array(1001).fill({ fen: 'fen', ply: 1, moveNumber: 1, colorToMove: 'w' });
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: { positions }
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('TOO_MANY_PLIES');
  });

  it('starts job and returns jobId for a valid PGN', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: { pgn: '1. e4' }
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().jobId).toBeDefined();
    
    const jobId = res.json().jobId;
    
    // Now delete it to cleanup
    await app.inject({
      method: 'DELETE',
      url: `/api/jobs/${jobId}`
    });
  });

  it('returns JOB_NOT_FOUND when deleting invalid job', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: `/api/jobs/invalid-id`
    });
    expect(res.statusCode).toBe(404);
    expect(res.json().error).toBe('JOB_NOT_FOUND_OR_COMPLETED');
  });

  it('returns JOB_NOT_FOUND when getting events for invalid job', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/jobs/invalid-id/events`
    });
    expect(res.statusCode).toBe(404);
    expect(res.json().error).toBe('JOB_NOT_FOUND');
  });
});
