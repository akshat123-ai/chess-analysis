import { FastifyInstance, FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { ChessPosition } from '@chess/core';
import { getPool } from '../app';
import { getErrorReporter } from '../errorReporter';

export const playMoveSchema = z.object({
  fen: z.string().min(1),
  strength: z.number().int().min(1320).max(3190),
  movetime: z.number().min(0.2).max(3000),
  depth: z.number().int().min(1).max(30).optional(),
}).strict();

export const playRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.post('/api/play/move', {
    config: {
      rateLimit: {
        max: 120,
        timeWindow: 60000,
      },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = playMoveSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'INVALID_REQUEST', details: parsed.error.issues });
    }

    const { fen, strength, movetime, depth } = parsed.data;
    const movetimeMs = Math.round(movetime <= 10 ? movetime * 1000 : movetime);
    if (movetimeMs < 200 || movetimeMs > 3000) {
      return reply.status(400).send({
        error: 'INVALID_REQUEST',
        message: 'movetime must be between 0.2s and 3.0s (200ms - 3000ms)',
      });
    }

    let pos: ChessPosition;
    try {
      pos = ChessPosition.fromFen(fen);
    } catch {
      return reply.status(400).send({ error: 'INVALID_FEN' });
    }

    // Terminal check without engine
    const term = pos.getTerminalState();
    const isAlreadyTerminal = term.terminal !== 'none' || pos.isDraw();
    if (isAlreadyTerminal) {
      let result = '1/2-1/2';
      let reason: string = term.terminal !== 'none' ? term.terminal : 'draw';
      if (pos.isCheckmate()) {
        result = pos.turn() === 'w' ? '0-1' : '1-0';
        reason = 'checkmate';
      } else if (pos.isStalemate()) {
        reason = 'stalemate';
      } else if (pos.isInsufficientMaterial()) {
        reason = 'insufficient';
      }

      return reply.status(200).send({
        move: null,
        san: null,
        fen,
        isTerminal: true,
        result,
        reason,
      });
    }

    const pool = getPool();
    if (!pool) {
      return reply.status(503).send({ error: 'ENGINE_UNAVAILABLE' });
    }

    const ac = new AbortController();
    reply.raw.on('close', () => {
      if (!reply.raw.writableEnded) {
        ac.abort();
      }
    });

    const isMaxStrength = strength >= 3190;
    const limits: { movetime: number; depth?: number } = { movetime: movetimeMs };
    if (depth !== undefined) {
      limits.depth = depth;
    }
    const engineOptions: Record<string, string> = isMaxStrength
      ? { UCI_LimitStrength: 'false' }
      : {
          UCI_LimitStrength: 'true',
          UCI_Elo: strength.toString(),
        };

    try {
      const result = await pool.analyze(
        fen,
        limits,
        engineOptions,
        ac.signal
      );

      const uciMove = result.bestMove || result.evaluation.pv[0];
      if (!uciMove) {
        return reply.status(500).send({ error: 'ENGINE_UNAVAILABLE', message: 'Engine returned no move' });
      }

      // Apply engine move through @chess/core
      const { position: nextPos, san } = pos.applyMove(uciMove);
      const nextTerm = nextPos.getTerminalState();
      const isTerminal = nextTerm.terminal !== 'none' || nextPos.isDraw();

      let gameResult: string | undefined;
      let reason: string | undefined;
      if (isTerminal) {
        gameResult = '1/2-1/2';
        reason = nextTerm.terminal !== 'none' ? nextTerm.terminal : 'draw';
        if (nextPos.isCheckmate()) {
          gameResult = nextPos.turn() === 'w' ? '0-1' : '1-0';
          reason = 'checkmate';
        } else if (nextPos.isStalemate()) {
          reason = 'stalemate';
        } else if (nextPos.isInsufficientMaterial()) {
          reason = 'insufficient';
        }
      }

      return reply.status(200).send({
        move: uciMove,
        san,
        fen: nextPos.fen(),
        isTerminal,
        result: gameResult,
        reason,
        eval: result.evaluation ? {
          kind: result.evaluation.kind,
          value: result.evaluation.value,
        } : undefined,
      });
    } catch (error: unknown) {
      const err = error as Error;
      if (err.message === 'Job cancelled') {
        return;
      }
      if (err.message === 'Engine unavailable' || err.message.includes('Queue full')) {
        return reply.status(503).send({ error: 'SERVER_BUSY' });
      }
      getErrorReporter().captureException(error, { reqId: request.id, route: request.url });
      return reply.status(503).send({ error: 'ENGINE_UNAVAILABLE' });
    }
  });
};
