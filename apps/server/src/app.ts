import Fastify from 'fastify';
import { z } from 'zod';
import { ChessPosition } from '@chess/core';
import { EnginePool } from '@chess/engine';
import path from 'path';

let pool: EnginePool | null = null;

const analyzeSchema = z.object({
  fen: z.string(),
  depth: z.number().int().min(1).max(30),
  multipv: z.number().int().min(1).max(5).optional(),
  movetime: z.number().int().min(100).max(10000).optional(),
});

export const buildApp = async () => {
  const fastify = Fastify({ logger: false });

  if (!pool) {
    pool = new EnginePool(2);
    // Ensure stockfish path
    if (!process.env.STOCKFISH_PATH) {
      process.env.STOCKFISH_PATH = path.resolve(__dirname, '../../../engines/stockfish.exe');
    }
    await pool.init();
  }

  fastify.get('/health', async () => {
    return { status: 'ok' };
  });

  fastify.post('/api/analyze-position', async (request, reply) => {
    const parsed = analyzeSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'INVALID_REQUEST' });
    }

    const { fen, depth, multipv, movetime } = parsed.data;

    let pos: ChessPosition;
    try {
      pos = ChessPosition.fromFen(fen);
    } catch {
      return reply.status(400).send({ error: 'INVALID_FEN' });
    }

    // E4: Terminal-position handling
    const { terminal, claimableDraw } = pos.getTerminalState();
    if (terminal === 'checkmate') {
      const isWhiteTurn = pos.turn() === 'w';
      return reply.send({
        evaluation: {
          kind: 'mate',
          value: 0,
          depth: 0,
          pv: [],
          multipv: 1
        }
      });
    } else if (terminal !== 'none' || claimableDraw) {
      return reply.send({
        evaluation: {
          kind: 'cp',
          value: 0,
          depth: 0,
          pv: [],
          multipv: 1
        }
      });
    }

    try {
      const analysis = await pool!.analyze(fen, { depth, movetime }, { MultiPV: (multipv || 1).toString() });
      return reply.send(analysis);
    } catch (error: any) {
      if (error.message === 'Engine unavailable' || error.message.includes('Queue full')) {
        return reply.status(503).send({ error: 'SERVER_BUSY' });
      }
      return reply.status(500).send({ error: 'ENGINE_UNAVAILABLE' });
    }
  });

  return fastify;
};

// Graceful shutdown helper
export const disposePool = async () => {
  if (pool) {
    await pool.dispose();
    pool = null;
  }
};
