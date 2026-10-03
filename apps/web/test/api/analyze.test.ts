import { describe, it, expect, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '../../src/app/api/analyze/stream/route';

vi.mock('@chess/engine', () => {
  return {
    EnginePool: class {
      init = vi.fn().mockResolvedValue(undefined);
    },
    AnalysisOrchestrator: class {
      async *analyzePositions() {
        yield { position: { fen: 'test' }, result: { evaluation: { kind: 'cp', value: 10 } } };
      }
    }
  };
});

describe('POST /api/analyze/stream', () => {
  it('returns 400 if positions is missing', async () => {
    const req = new NextRequest('http://localhost/api/analyze/stream', {
      method: 'POST',
      body: JSON.stringify({})
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('streams results for valid positions', async () => {
    const req = new NextRequest('http://localhost/api/analyze/stream', {
      method: 'POST',
      body: JSON.stringify({ positions: [{ fen: 'test', ply: 1, moveNumber: 1, colorToMove: 'w' }] })
    });
    
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('text/event-stream');
    
    const reader = res.body?.getReader();
    expect(reader).toBeDefined();
    
    if (reader) {
      const { value } = await reader.read();
      const text = new TextDecoder().decode(value);
      expect(text).toContain('event: start');
      expect(text).toContain('"total":1');
    }
  });
});
