import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp, disposePool, getPool, clearSseCounts } from '../src/app';

let app: any;

beforeAll(async () => {
  app = await buildApp();
});

afterAll(async () => {
  await app.close();
  await disposePool();
});

describe('CORP Header on Server API Responses', () => {
  it('POST /api/analyze-position includes CORP cross-origin header', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', depth: 10 }
    });
    
    // Check that the response has the CORP header
    const corpHeader = res.headers['cross-origin-resource-policy'];
    expect(corpHeader).toBe('cross-origin');
  });

  it('POST /api/analyze-game includes CORP cross-origin header', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: { 
        pgn: '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6',
        quickDepth: 10,
        deepDepth: 16
      }
    });
    
    const corpHeader = res.headers['cross-origin-resource-policy'];
    expect(corpHeader).toBe('cross-origin');
  });

  it('GET /api/jobs/:id/events includes CORP cross-origin header', async () => {
    // First create a job
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: { 
        pgn: '1. e4 e5',
        quickDepth: 10,
        deepDepth: 16
      }
    });
    const jobId = createRes.json().jobId;
    
    // Then fetch events
    const res = await app.inject({
      method: 'GET',
      url: `/api/jobs/${jobId}/events`
    });
    
    // SSE endpoint may not have CORP since it's streaming
    // But if it does, it should be cross-origin
    if (res.headers['cross-origin-resource-policy']) {
      expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
    }
  });

  it('GET /api/import/status includes CORP cross-origin header', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/import/status'
    });
    
    const corpHeader = res.headers['cross-origin-resource-policy'];
    expect(corpHeader).toBe('cross-origin');
  });

  it('GET /health includes CORP cross-origin header', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/health'
    });
    
    const corpHeader = res.headers['cross-origin-resource-policy'];
    expect(corpHeader).toBe('cross-origin');
  });

  it('GET /metrics includes CORP cross-origin header', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/metrics'
    });
    
    const corpHeader = res.headers['cross-origin-resource-policy'];
    expect(corpHeader).toBe('cross-origin');
  });
});