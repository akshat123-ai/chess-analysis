import Fastify from 'fastify';
import { z } from 'zod';
import { ChessPosition, terminalEvalWhitePerspective, AnalysisCache, getPositionsToAnalyze } from '@chess/core';
import { EnginePool, AnalysisOrchestrator } from '@chess/engine';
import path from 'path';
import { JobStore } from './jobStore';

let pool: EnginePool | null = null;
let orchestrator: AnalysisOrchestrator | null = null;
let jobStore: JobStore | null = null;
let cache: AnalysisCache | null = null;

const analyzePositionSchema = z.object({
  fen: z.string(),
  depth: z.number().int().min(1).max(30),
  multipv: z.number().int().min(1).max(5).optional(),
  movetime: z.number().int().min(100).max(10000).optional(),
});

const analyzeGameSchema = z.object({
  pgn: z.string().optional(),
  positions: z.array(z.any()).optional(),
  depth: z.number().int().min(1).max(30).optional().default(12),
  quickDepth: z.number().int().min(1).max(30).optional(),
  deepDepth: z.number().int().min(1).max(30).optional(),
});

export const getJobStore = () => jobStore;
export const getOrchestrator = () => orchestrator;
export const getCache = () => cache;
export const getPool = () => pool;

export const buildApp = async (customPool?: EnginePool) => {
  const fastify = Fastify({ logger: false, trustProxy: true });

  if (customPool) {
    pool = customPool;
    cache = new AnalysisCache();
    orchestrator = new AnalysisOrchestrator(pool, cache);
    jobStore = new JobStore(orchestrator);
  } else if (!pool) {
    pool = new EnginePool(2);
    // Ensure stockfish path
    if (!process.env.STOCKFISH_PATH) {
      process.env.STOCKFISH_PATH = path.resolve(__dirname, '../../../engines/stockfish/stockfish.exe');
    }
    await pool.init();
    cache = new AnalysisCache();
    orchestrator = new AnalysisOrchestrator(pool, cache);
    jobStore = new JobStore(orchestrator);
  }

  fastify.addHook('onRequest', async (request, reply) => {
    reply.header('Access-Control-Allow-Origin', '*');
    reply.header('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    reply.header('Access-Control-Allow-Headers', 'Content-Type, Last-Event-ID');
    if (request.method === 'OPTIONS') {
      return reply.status(204).send();
    }
  });

  fastify.get('/health', async () => {
    return { status: 'ok' };
  });

  fastify.post('/api/analyze-position', async (request, reply) => {
    const parsed = analyzePositionSchema.safeParse(request.body);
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

    // Only true terminals skip the engine. Claimable draws return null and proceed to engine.
    const termEval = terminalEvalWhitePerspective(pos);
    if (termEval) {
      return reply.send({ evaluation: termEval });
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

  fastify.post('/api/analyze-game', async (request, reply) => {
    const parsed = analyzeGameSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'INVALID_REQUEST' });
    }

    let positions = parsed.data.positions;
    if (!positions && parsed.data.pgn) {
      try {
        positions = getPositionsToAnalyze(parsed.data.pgn);
      } catch {
        return reply.status(400).send({ error: 'INVALID_PGN' });
      }
    }

    if (!positions || positions.length === 0) {
      return reply.status(400).send({ error: 'INVALID_REQUEST', message: 'No positions to analyze' });
    }
    
    if (positions.length > 1000) {
      return reply.status(400).send({ error: 'TOO_MANY_PLIES', message: 'Cannot analyze more than 1000 plies at once' });
    }

    try {
      const ip = request.ip;
      const job = jobStore!.createJob({
        positions: positions as any,
        pgn: parsed.data.pgn,
        depth: parsed.data.depth,
        quickDepth: parsed.data.quickDepth,
        deepDepth: parsed.data.deepDepth,
        ip
      });
      
      return reply.send({ jobId: job.id });
    } catch (err: any) {
      if (err.message === 'SERVER_BUSY') {
        return reply.status(503).header('Retry-After', '30').send({ error: 'SERVER_BUSY' });
      }
      if (err.message === 'RATE_LIMIT') {
        return reply.status(429).send({ error: 'RATE_LIMIT' });
      }
      return reply.status(500).send({ error: 'INTERNAL_ERROR' });
    }
  });

  fastify.get<{ Params: { id: string }, Querystring: { lastEventId?: string } }>('/api/jobs/:id/events', async (request, reply) => {
    const job = jobStore!.getJob(request.params.id);
    if (!job) {
      return reply.status(404).send({ error: 'JOB_NOT_FOUND' });
    }

    reply.raw.setHeader('Content-Type', 'text/event-stream');
    reply.raw.setHeader('Cache-Control', 'no-cache');
    reply.raw.setHeader('Connection', 'keep-alive');
    reply.raw.setHeader('Access-Control-Allow-Origin', '*');
    reply.raw.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    reply.raw.setHeader('Access-Control-Allow-Headers', 'Content-Type, Last-Event-ID');

    const lastEventId = request.headers['last-event-id'] || request.query.lastEventId;
    let startIndex = 0;
    if (lastEventId) {
      const idx = job.events.findIndex(e => String(e.id) === String(lastEventId));
      if (idx !== -1) {
        startIndex = idx + 1;
      }
    }

    const sendEvent = (event: any) => {
      reply.raw.write(`id: ${event.id}\nevent: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`);
    };

    for (let i = startIndex; i < job.events.length; i++) {
      sendEvent(job.events[i]);
    }
    startIndex = job.events.length;

    if (job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled') {
      reply.raw.end();
      return;
    }

    const pollInterval = setInterval(() => {
      for (let i = startIndex; i < job.events.length; i++) {
        sendEvent(job.events[i]);
      }
      startIndex = job.events.length;
      
      if (job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled') {
        clearInterval(pollInterval);
        reply.raw.end();
      }
    }, 100);

    request.raw.on('close', () => {
      clearInterval(pollInterval);
      if (job.status === 'running' || job.status === 'pending') {
        jobStore!.cancelJob(job.id);
      }
    });
    
    // Fastify handles the reply as hijacked when we use raw
    reply.hijack();
  });

  fastify.get<{ Params: { id: string } }>('/api/jobs/:id', async (request, reply) => {
    const job = jobStore!.getJob(request.params.id);
    if (!job) {
      return reply.status(404).send({ error: 'JOB_NOT_FOUND' });
    }
    return reply.send({
      id: job.id,
      status: job.status,
      totalPositions: job.totalPositions,
      completedPositions: job.completedPositions,
      results: job.results,
      classification: job.classification,
      summary: job.summary
    });
  });

  fastify.delete<{ Params: { id: string } }>('/api/jobs/:id', async (request, reply) => {
    const success = jobStore!.cancelJob(request.params.id);
    if (!success) {
      return reply.status(404).send({ error: 'JOB_NOT_FOUND_OR_COMPLETED' });
    }
    return reply.send({ success: true });
  });

  return fastify;
};

export const disposePool = async () => {
  if (jobStore) {
    jobStore.dispose();
    jobStore = null;
  }
  if (pool) {
    await pool.dispose();
    pool = null;
  }
  orchestrator = null;
  cache = null;
};
