import Fastify, { FastifyInstance, FastifyReply, FastifyBaseLogger, FastifyError, FastifyServerOptions } from 'fastify';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { z } from 'zod';
import { ChessPosition, terminalEvalWhitePerspective, AnalysisCache, getPositionsToAnalyze, AnalysisPosition, ENGINE_PROFILES } from '@chess/core';
import { EnginePool, AnalysisOrchestrator } from '@chess/engine';
import { randomUUID } from 'crypto';
import type { ServerResponse } from 'http';
import type { Duplex } from 'stream';
import { JobStore, JobEvent } from './jobStore';
import { importRoutes } from './routes/import';
import { playRoutes } from './routes/play';
import { explorerRoutes } from './routes/explorer';
import { getServerConfig, ServerConfig } from './config';
import { metricsRegistry } from './metrics';
import { getErrorReporter } from './errorReporter';
import { SqlitePersistentCache } from './cache-backend';

interface ClientErrorWithCode extends Error {
  code?: string;
}

let pool: EnginePool | null = null;
let orchestrator: AnalysisOrchestrator | null = null;
let jobStore: JobStore | null = null;
let cache: AnalysisCache | null = null;
let cacheBackend: SqlitePersistentCache | null = null;

const sseIpCounts = new Map<string, number>();
const activeSseResponses = new Set<ServerResponse>();
let isShuttingDown = false;

const analyzePositionSchema = z.object({
  fen: z.string(),
  depth: z.number().int().min(1).max(30),
  multipv: z.number().int().min(1).max(5).optional(),
  movetime: z.number().int().min(100).max(10000).optional(),
  profile: z.enum(['quick', 'standard', 'deep', 'max']).optional(),
}).strict();

export function getDefaultDeepDepth(): number {
  try {
    const config = getServerConfig();
    return Math.min(config.MAX_DEPTH_CAP, Math.max(1, config.DEEP_ANALYSIS_DEPTH));
  } catch {
    const envVal = process.env.DEEP_ANALYSIS_DEPTH ? parseInt(process.env.DEEP_ANALYSIS_DEPTH, 10) : 18;
    const maxCap = process.env.MAX_DEPTH_CAP ? parseInt(process.env.MAX_DEPTH_CAP, 10) : 30;
    return Math.min(maxCap, Math.max(1, isNaN(envVal) ? 18 : envVal));
  }
}

const analyzeGameSchema = z.object({
  pgn: z.string().optional(),
  positions: z.array(z.custom<AnalysisPosition>()).optional(),
  depth: z.number().int().min(1).max(30).optional(),
  quickDepth: z.number().int().min(1).max(30).optional(),
  deepDepth: z.number().int().min(1).max(30).optional(),
  multipv: z.number().int().min(1).max(5).optional(),
  profile: z.enum(['quick', 'standard', 'deep', 'max']).optional(),
}).strict();

export const getJobStore = () => jobStore;
export const getOrchestrator = () => orchestrator;
export const getCache = () => cache;
export const getPool = () => pool;
export const getCacheBackend = () => cacheBackend;
export const getActiveSseCount = () => activeSseResponses.size;
export const getSseIpCount = (ip: string) => sseIpCounts.get(ip) || 0;
export const clearSseCounts = () => {
  activeSseResponses.clear();
  sseIpCounts.clear();
};

export function resolveCorsOrigin(origin?: string): string | null {
  const config = getServerConfig();
  const allowedList = config.CORS_ORIGINS.split(',').map(s => s.trim()).filter(Boolean);
  if (allowedList.includes('*')) {
    return '*';
  }
  if (origin && allowedList.includes(origin)) {
    return origin;
  }
  return null;
}

export const PRODUCTION_LOGGER_REDACT = [
  'req.headers.authorization',
  'req.headers.cookie',
  'headers.authorization',
  'headers.cookie',
  'authorization',
  'cookie',
  'token',
  'LICHESS_TOKEN',
  'METRICS_TOKEN',
];

export function getProductionLoggerConfig(overrides: Record<string, unknown> = {}) {
  const config = getServerConfig();
  return {
    level: config.LOG_LEVEL || 'info',
    redact: [...PRODUCTION_LOGGER_REDACT],
    ...overrides,
  };
}

export const HELMET_SECURITY_HEADERS: Record<string, string> = {
  'cross-origin-opener-policy': 'same-origin',
  // cross-origin: the whole backend is consumed cross-origin by the COI web app
  // (COOP same-origin + COEP credentialless), so every response must be loadable
  // cross-origin or it will be blocked by the embedder policy.
  'cross-origin-resource-policy': 'cross-origin',
  'origin-agent-cluster': '?1',
  'referrer-policy': 'no-referrer',
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
  'x-content-type-options': 'nosniff',
  'x-dns-prefetch-control': 'off',
  'x-download-options': 'noopen',
  'x-frame-options': 'SAMEORIGIN',
  'x-permitted-cross-domain-policies': 'none',
  'x-xss-protection': '0',
};

export function ensureSecurityHeaders(reply: FastifyReply, requestId?: string) {
  if (requestId && !reply.getHeader('x-request-id')) {
    reply.header('x-request-id', requestId);
  }
  for (const [key, value] of Object.entries(HELMET_SECURITY_HEADERS)) {
    if (!reply.getHeader(key)) {
      reply.header(key, value);
    }
  }
}

export interface BuildAppOptions {
  customPool?: EnginePool;
  customOptions?: FastifyServerOptions;
  /** Override cache directory for testing (use ':memory:' for in-memory SQLite) */
  cacheDir?: string;
}

export const buildApp = async (options?: BuildAppOptions): Promise<FastifyInstance> => {
  const config = getServerConfig();
  const customPool = options?.customPool;
  const customOptions = options?.customOptions;
  if (!process.env.STOCKFISH_PATH) {
    process.env.STOCKFISH_PATH = config.STOCKFISH_PATH;
  }

  let loggerConfig: FastifyServerOptions['logger'] = config.NODE_ENV === 'test' ? false : getProductionLoggerConfig();

  if (customOptions?.logger !== undefined) {
    if (customOptions.logger && typeof customOptions.logger === 'object') {
      loggerConfig = getProductionLoggerConfig(customOptions.logger as Record<string, unknown>);
    } else {
      loggerConfig = customOptions.logger;
    }
  }

  const fastify = Fastify({
    logger: loggerConfig,
    trustProxy: config.TRUST_PROXY,
    bodyLimit: config.MAX_BODY_LIMIT,
    connectionTimeout: config.CONNECTION_TIMEOUT_MS,
    requestTimeout: config.REQUEST_TIMEOUT_MS,
    keepAliveTimeout: config.KEEP_ALIVE_TIMEOUT_MS,
    requestIdHeader: false,
    genReqId: (req) => {
      const header = req.headers['x-request-id'];
      if (typeof header === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(header)) {
        return header;
      }
      return randomUUID();
    },
    clientErrorHandler: (err: ClientErrorWithCode, socket: Duplex) => {
      if (err.code === 'ECONNRESET' || socket.destroyed || !socket.writable) {
        return;
      }
      let statusCode = 400;
      let statusMessage = 'Bad Request';
      let error = 'INVALID_REQUEST';
      let message = 'Client Error';

      if (err.code === 'ERR_HTTP_REQUEST_TIMEOUT') {
        statusCode = 408;
        statusMessage = 'Request Timeout';
        error = 'REQUEST_TIMEOUT';
        message = 'Client request timed out';
      } else if (err.code === 'HPE_HEADER_OVERFLOW') {
        statusCode = 431;
        statusMessage = 'Request Header Fields Too Large';
        error = 'HEADER_FIELDS_TOO_LARGE';
        message = 'Exceeded maximum allowed HTTP header size';
      }

      const reqId = randomUUID();
      const body = JSON.stringify({ error, message, statusCode });
      const helmetLines = Object.entries(HELMET_SECURITY_HEADERS).map(([k, v]) => `${k}: ${v}`);
      const headers = [
        `HTTP/1.1 ${statusCode} ${statusMessage}`,
        `Content-Type: application/json; charset=utf-8`,
        `Content-Length: ${Buffer.byteLength(body)}`,
        `Connection: close`,
        `x-request-id: ${reqId}`,
        ...helmetLines,
      ].join('\r\n');

      try {
        socket.write(`${headers}\r\n\r\n${body}`);
      } catch {
        // ignore
      }
      socket.destroy(err);
    },
    ...customOptions,
  });

  if (fastify.server) {
    fastify.server.requestTimeout = config.REQUEST_TIMEOUT_MS;
    fastify.server.headersTimeout = config.HEADERS_TIMEOUT_MS;
    fastify.server.keepAliveTimeout = config.KEEP_ALIVE_TIMEOUT_MS;
    fastify.server.timeout = config.CONNECTION_TIMEOUT_MS;
    if (config.MAX_CONNECTIONS) {
      fastify.server.maxConnections = config.MAX_CONNECTIONS;
    }
  }

  await fastify.register(helmet, {
    contentSecurityPolicy: false,
    // CORP must be cross-origin for COI web app (COOP same-origin + COEP credentialless)
    // to embed the server responses cross-origin without being blocked by embedder policy.
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });

  await fastify.register(rateLimit, {
    global: true,
    max: config.RATE_LIMIT_GLOBAL_MAX,
    timeWindow: config.RATE_LIMIT_WINDOW_MS,
    keyGenerator: (req) => req.ip,
    allowList: (req) => {
      const url = req.url || '';
      return url === '/health' || url === '/ready' || url.startsWith('/health?') || url.startsWith('/ready?');
    },
    errorResponseBuilder: (req, context: { ttl?: number; after?: string | number }) => {
      const retryAfterSec = Math.max(1, Math.ceil((context.ttl || 1000) / 1000));
      return {
        statusCode: 429,
        error: 'RATE_LIMIT',
        message: 'Rate limit exceeded',
        retryAfter: retryAfterSec,
      };
    },
  });

  // Setup pool, cache, orchestrator, and jobStore
  if (customPool) {
    pool = customPool;
    cache = new AnalysisCache(config.CACHE_SIZE);
    orchestrator = new AnalysisOrchestrator(pool, cache);
  } else if (!pool) {
    pool = new EnginePool(config.ENGINE_POOL_SIZE, {
      stockfishPath: config.STOCKFISH_PATH,
      threads: config.effectiveStockfishThreads,
      hash: config.STOCKFISH_HASH,
      numaPolicy: config.STOCKFISH_NUMA_POLICY,
      onEngineSpawn: () => {
        fastify.log.info({ event: 'engine_spawn' }, 'Engine spawned');
      },
      onEngineCrash: (err: unknown) => {
        const error = err as Error;
        fastify.log.error({ event: 'engine_crash', error: error?.message || String(err) }, 'Engine crashed');
      },
      onEngineRestart: () => {
        fastify.log.warn({ event: 'engine_restart', reason: 'crash_recovery' }, 'Engine restarted');
      },
    });
    await pool.init();
    
    // Initialize persistent cache backend
    // In test mode without explicit CACHE_DIR, use in-memory SQLite for isolation
    const cacheDir = options?.cacheDir ?? (config.NODE_ENV === 'test' && !process.env.CACHE_DIR ? ':memory:' : config.CACHE_DIR || '.cache');
    cacheBackend = new SqlitePersistentCache(cacheDir);
    await cacheBackend.init();
    cache = new AnalysisCache(config.CACHE_SIZE, cacheBackend);
    await cache.hydrate();
    
    orchestrator = new AnalysisOrchestrator(pool, cache);
  }

  jobStore = new JobStore(orchestrator!, {
    onJobCreated: (e) => {
      fastify.log.info({
        event: 'job_created',
        jobId: e.jobId,
        totalPositions: e.totalPositions,
        quickDepth: e.quickDepth,
        deepDepth: e.deepDepth,
        ip: e.ip,
      }, 'Job created');
    },
    onQuickPassDone: (e) => {
      fastify.log.info({
        event: 'quick_pass_done',
        jobId: e.jobId,
        durationMs: e.durationMs,
        positionsCount: e.positionsCount,
      }, 'Quick pass completed');
    },
    onDeepPassDone: (e) => {
      fastify.log.info({
        event: 'deep_pass_done',
        jobId: e.jobId,
        durationMs: e.durationMs,
        positionsCount: e.positionsCount,
      }, 'Deep pass completed');
    },
    onJobCompleted: (e) => {
      fastify.log.info({
        event: 'job_completed',
        jobId: e.jobId,
        durationMs: e.durationMs,
        totalPositions: e.totalPositions,
      }, 'Job completed');
    },
    onJobCancelled: (e) => {
      fastify.log.info({
        event: 'job_cancelled',
        jobId: e.jobId,
        durationMs: e.durationMs,
        completedPositions: e.completedPositions,
        totalPositions: e.totalPositions,
      }, 'Job cancelled');
    },
    onJobFailed: (e) => {
      fastify.log.error({
        event: 'job_failed',
        jobId: e.jobId,
        durationMs: e.durationMs,
        error: e.error,
      }, 'Job failed');
    },
  }, {
    jobTtlMs: config.JOB_TTL_MS,
    completedJobTtlMs: Math.min(config.JOB_TTL_MS, 60000),
    maxCompletedJobs: 20,
  });

  // Bind components to metrics registry
  metricsRegistry.bind({
    jobStore,
    enginePool: pool,
    cache,
  });

  fastify.addHook('onRequest', async (request, reply) => {
    const origin = request.headers.origin;
    const allowedHeader = resolveCorsOrigin(origin);
    if (allowedHeader) {
      reply.header('Access-Control-Allow-Origin', allowedHeader);
      reply.header('Vary', 'Origin');
    }
    reply.header('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    reply.header('Access-Control-Allow-Headers', 'Content-Type, Last-Event-ID, X-Request-Id, Authorization');
    if (request.method === 'OPTIONS') {
      return reply.status(204).send();
    }
  });

  fastify.addHook('onSend', async (request, reply) => {
    ensureSecurityHeaders(reply, request.id);
    // Add CORP: cross-origin for API routes to support credentialless COEP on web app
    if (request.url.startsWith('/api/')) {
      reply.header('Cross-Origin-Resource-Policy', 'cross-origin');
    }
  });

  fastify.addHook('onResponse', async (request, reply) => {
    const durationSeconds = reply.elapsedTime / 1000;
    const route = request.routeOptions?.url || request.url.split('?')[0];
    metricsRegistry.recordHttpRequest(route, reply.statusCode, durationSeconds);
  });

  fastify.setErrorHandler((error: FastifyError & { error?: string; retryAfter?: number; headers?: Record<string, string> }, request, reply) => {
    ensureSecurityHeaders(reply, request.id);
    if (fastify.log && typeof fastify.log.error === 'function') {
      fastify.log.error(error);
    }
    const statusCode = error.statusCode || (error.error === 'RATE_LIMIT' || error.code === 'FST_ERR_RATE_LIMIT' ? 429 : 500);
    const isProd = config.NODE_ENV === 'production';

    if (statusCode === 500) {
      getErrorReporter().captureException(error, {
        reqId: request.id,
        route: request.url,
      });
    }

    if (statusCode === 429) {
      if (error.headers) {
        reply.headers(error.headers);
      }
      let retryAfter = 1;
      if (typeof error.retryAfter === 'number') {
        retryAfter = Math.ceil(error.retryAfter);
      } else {
        const headerVal = reply.getHeader('retry-after');
        if (headerVal) {
          retryAfter = Math.ceil(Number(headerVal));
        }
      }
      reply.header('Retry-After', String(retryAfter));
      return reply.status(429).send({
        error: 'RATE_LIMIT',
        message: 'Rate limit exceeded',
        retryAfter,
      });
    }

    if (statusCode === 413 || error.code === 'FST_ERR_CTP_BODY_TOO_LARGE') {
      return reply.status(413).send({
        error: 'PAYLOAD_TOO_LARGE',
        message: 'Request body is too large',
      });
    }

    if (statusCode === 408 || error.code === 'FST_ERR_REQUEST_TIMEOUT') {
      return reply.status(408).send({
        error: 'REQUEST_TIMEOUT',
        message: 'Request timed out',
      });
    }

    let errorCode = error.code || 'INTERNAL_ERROR';
    if (statusCode === 400 && (errorCode === 'FST_ERR_VALIDATION' || errorCode === 'BAD_REQUEST')) {
      errorCode = 'INVALID_REQUEST';
    }

    return reply.status(statusCode).send({
      error: errorCode,
      message: isProd && statusCode === 500 ? 'Internal Server Error' : error.message,
    });
  });

  fastify.setNotFoundHandler((request, reply) => {
    ensureSecurityHeaders(reply, request.id);
    return reply.status(404).send({
      error: 'NOT_FOUND',
      message: `Route ${request.method}:${request.url} not found`,
    });
  });

  await fastify.register(importRoutes);
  await fastify.register(playRoutes);
  await fastify.register(explorerRoutes);

  // 1. GET /health (liveness, no dependencies, exempt from rate limit)
  fastify.get('/health', { config: { rateLimit: false } }, async () => {
    return {
      status: 'ok',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    };
  });

  // 2. GET /ready (200 only when engine pool initialized, exempt from rate limit)
  fastify.get('/ready', { config: { rateLimit: false } }, async (request, reply) => {
    if (!pool) {
      return reply.status(503).send({
        status: 'not_ready',
        reason: 'ENGINE_POOL_UNINITIALIZED',
      });
    }
    const ready = await pool.isReady();
    if (!ready || pool.totalEngines === 0) {
      return reply.status(503).send({
        status: 'not_ready',
        reason: 'NO_ENGINES_AVAILABLE',
      });
    }
    return reply.status(200).send({
      status: 'ready',
      engines: pool.totalEngines,
      available: pool.availableCount,
    });
  });

  // Dedicated endpoint that throws to verify error handler and stack trace suppression in production (gated by ENABLE_TEST_ROUTES)
  if (config.ENABLE_TEST_ROUTES || process.env.ENABLE_TEST_ROUTES === '1') {
    fastify.get('/api/test-error', async () => {
      throw new Error('Simulated internal server failure');
    });
  }

  // 3. GET /metrics (Prometheus text format)
  fastify.get('/metrics', async (request, reply) => {
    if (config.METRICS_TOKEN) {
      const authHeader = request.headers.authorization;
      const expected = `Bearer ${config.METRICS_TOKEN}`;
      if (!authHeader || authHeader !== expected) {
        return reply.status(401).send({ error: 'UNAUTHORIZED' });
      }
    } else {
      const clientIp = config.TRUST_PROXY ? request.ip : request.socket.remoteAddress;
      const isLoopback =
        clientIp === '127.0.0.1' ||
        clientIp === '::1' ||
        clientIp === '::ffff:127.0.0.1' ||
        clientIp === 'localhost';

      if (!isLoopback) {
        return reply.status(403).send({
          error: 'FORBIDDEN',
          message: 'Metrics endpoint only accessible from loopback when METRICS_TOKEN is unset',
        });
      }
    }

    const payload = metricsRegistry.render();
    reply.header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8');
    return reply.send(payload);
  });

  // 4. POST /api/analyze-position
  fastify.post('/api/analyze-position', async (request, reply) => {
    const parsed = analyzePositionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'INVALID_REQUEST' });
    }

    const { fen, depth, multipv, movetime, profile } = parsed.data;

    let pos: ChessPosition;
    try {
      pos = ChessPosition.fromFen(fen);
    } catch {
      return reply.status(400).send({ error: 'INVALID_FEN' });
    }

    const termEval = terminalEvalWhitePerspective(pos);
    if (termEval) {
      return reply.send({ evaluation: termEval });
    }

    // Apply profile settings if provided
    const profileConfig = profile ? ENGINE_PROFILES[profile] : undefined;
    const finalDepth = depth ?? profileConfig?.depth;
    const finalMultipv = multipv ?? profileConfig?.multipv;
    const finalMovetime = movetime ?? profileConfig?.movetimeMs;
    const finalHash = profileConfig?.hashMb;
    const finalThreads = profileConfig?.threads;

    const options: Record<string, string> = { MultiPV: String(finalMultipv || 1) };
    if (finalHash) options.Hash = String(finalHash);
    if (finalThreads) options.Threads = String(finalThreads);

    try {
      const analysis = await pool!.analyze(fen, { depth: finalDepth, movetime: finalMovetime, multipv: finalMultipv }, options);
      return reply.send(analysis);
    } catch (error: unknown) {
      const err = error as Error;
      if (err.message === 'Engine unavailable' || err.message.includes('Queue full')) {
        return reply.status(503).send({ error: 'SERVER_BUSY' });
      }
      getErrorReporter().captureException(error, { reqId: request.id, route: request.url });
      return reply.status(500).send({ error: 'ENGINE_UNAVAILABLE' });
    }
  });

  // 5. POST /api/analyze-game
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
      const profile = parsed.data.profile;
      const profileConfig = profile ? ENGINE_PROFILES[profile] : undefined;
      
      const defaultDeep = getDefaultDeepDepth();
      const hasQuickOrDeep = parsed.data.quickDepth !== undefined || parsed.data.deepDepth !== undefined;
      const isTwoPassByDefault = !parsed.data.depth && !hasQuickOrDeep;

      let quickDepth: number | undefined;
      let deepDepth: number | undefined;
      let singleDepth = parsed.data.depth;

      if (hasQuickOrDeep || isTwoPassByDefault) {
        quickDepth = parsed.data.quickDepth ?? 10;
        deepDepth = parsed.data.deepDepth ?? defaultDeep;
        singleDepth = undefined;
      }

      // Override with profile settings if provided
      const finalQuickDepth = quickDepth ?? profileConfig?.depth;
      const finalDeepDepth = deepDepth ?? profileConfig?.depth;
      const finalMultipv = parsed.data.multipv ?? profileConfig?.multipv;

      const job = jobStore!.createJob({
        positions,
        pgn: parsed.data.pgn,
        depth: singleDepth ?? profileConfig?.depth,
        quickDepth: finalQuickDepth,
        deepDepth: finalDeepDepth,
        multipv: finalMultipv,
        ip
      });
      
      return reply.send({ jobId: job.id });
    } catch (err: unknown) {
      const error = err as Error;
      if (error.message === 'SERVER_BUSY') {
        return reply.status(503).header('Retry-After', '30').send({ error: 'SERVER_BUSY' });
      }
      if (error.message === 'RATE_LIMIT') {
        return reply.status(429).send({ error: 'RATE_LIMIT' });
      }
      getErrorReporter().captureException(err, { reqId: request.id, route: request.url });
      return reply.status(500).send({ error: 'INTERNAL_ERROR' });
    }
  });

  // 6. GET /api/jobs/:id/events (SSE)
  fastify.get<{ Params: { id: string }, Querystring: { lastEventId?: string } }>('/api/jobs/:id/events', async (request, reply) => {
    if (!jobStore) {
      return reply.status(503).send({ error: 'SERVER_BUSY', message: 'Job store not available' });
    }
    const job = jobStore.getJob(request.params.id);
    if (!job) {
      return reply.status(404).send({ error: 'JOB_NOT_FOUND' });
    }

    const ip = request.ip;
    const currentIpSseCount = sseIpCounts.get(ip) || 0;
    if (currentIpSseCount >= config.SSE_MAX_CONCURRENT_PER_IP) {
      return reply.status(503).header('Retry-After', '5').send({
        error: 'SERVER_BUSY',
        message: 'Too many concurrent SSE connections from this IP',
      });
    }

    sseIpCounts.set(ip, currentIpSseCount + 1);
    metricsRegistry.incSseConnections();
    activeSseResponses.add(reply.raw);

    try {
      if (typeof request.raw?.setTimeout === 'function') {
        request.raw.setTimeout(0, () => {});
      }
    } catch {
      // ignore
    }
    try {
      if (typeof reply.raw?.setTimeout === 'function') {
        reply.raw.setTimeout(0, () => {});
      }
    } catch {
      // ignore
    }
    try {
      if (typeof request.raw?.socket?.setTimeout === 'function') {
        request.raw.socket.setTimeout(0);
      }
    } catch {
      // ignore
    }

    reply.raw.setHeader('Content-Type', 'text/event-stream');
    reply.raw.setHeader('Cache-Control', 'no-cache, no-transform');
    reply.raw.setHeader('Connection', 'keep-alive');
    reply.raw.setHeader('X-Accel-Buffering', 'no');
    // CORP: cross-origin for COI web app (COOP same-origin + COEP credentialless)
    reply.raw.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');

    const corsOrigin = resolveCorsOrigin(request.headers.origin as string | undefined);
    if (corsOrigin) {
      reply.raw.setHeader('Access-Control-Allow-Origin', corsOrigin);
      reply.raw.setHeader('Vary', 'Origin');
    }
    reply.raw.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    reply.raw.setHeader('Access-Control-Allow-Headers', 'Content-Type, Last-Event-ID, X-Request-Id');
    // Expose CORP header for cross-origin fetch from COI web app
    reply.raw.setHeader('Access-Control-Expose-Headers', 'Cross-Origin-Resource-Policy');

    const lastEventId = request.headers['last-event-id'] || request.query.lastEventId;
    let startIndex = 0;
    if (lastEventId) {
      const idx = job.events.findIndex(e => String(e.id) === String(lastEventId));
      if (idx !== -1) {
        startIndex = idx + 1;
      }
    }

    const sendEvent = (event: JobEvent) => {
      reply.raw.write(`id: ${event.id}\nevent: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`);
    };

    for (let i = startIndex; i < job.events.length; i++) {
      sendEvent(job.events[i]);
    }
    startIndex = job.events.length;

    let isCleanedUp = false;
    const cleanupSse = () => {
      if (isCleanedUp) return;
      isCleanedUp = true;
      activeSseResponses.delete(reply.raw);
      metricsRegistry.decSseConnections();
      const count = sseIpCounts.get(ip) || 1;
      if (count <= 1) {
        sseIpCounts.delete(ip);
      } else {
        sseIpCounts.set(ip, count - 1);
      }
    };

    if (job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled') {
      cleanupSse();
      reply.raw.end();
      return;
    }

    // SSE Heartbeat timer
    const heartbeatTimer = setInterval(() => {
      try {
        reply.raw.write(': heartbeat\n\n');
      } catch {
        clearInterval(heartbeatTimer);
      }
    }, config.SSE_HEARTBEAT_MS);
    if (heartbeatTimer.unref) heartbeatTimer.unref();

    const pollInterval = setInterval(() => {
      for (let i = startIndex; i < job.events.length; i++) {
        sendEvent(job.events[i]);
      }
      startIndex = job.events.length;
      
      if (job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled') {
        clearInterval(pollInterval);
        clearInterval(heartbeatTimer);
        cleanupSse();
        reply.raw.end();
      }
    }, 100);

    request.raw.on('close', () => {
      clearInterval(pollInterval);
      clearInterval(heartbeatTimer);
      cleanupSse();
      if (jobStore && (job.status === 'running' || job.status === 'pending')) {
        try {
          jobStore.cancelJob(job.id);
        } catch {
          // Ignore errors from cancellation (e.g., engine already stopped)
        }
      }
    });

    reply.raw.on('finish', () => {
      clearInterval(pollInterval);
      clearInterval(heartbeatTimer);
      cleanupSse();
    });

    reply.raw.on('close', () => {
      clearInterval(pollInterval);
      clearInterval(heartbeatTimer);
      cleanupSse();
    });
    
    reply.hijack();
  });

  // 7. GET /api/jobs/:id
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

  // 8. DELETE /api/jobs/:id
  fastify.delete<{ Params: { id: string } }>('/api/jobs/:id', async (request, reply) => {
    const success = jobStore!.cancelJob(request.params.id);
    if (!success) {
      return reply.status(404).send({ error: 'JOB_NOT_FOUND_OR_COMPLETED' });
    }
    return reply.send({ success: true });
  });

  return fastify as unknown as FastifyInstance;
};

export const gracefulShutdown = async (server?: FastifyInstance, signal: string = 'SIGTERM'): Promise<void> => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  const config = getServerConfig();

  const logger = server?.log;
  logger?.info({ event: 'shutdown_initiated', signal }, `Graceful shutdown initiated (${signal})`);

  const forceTimeout = setTimeout(() => {
    logger?.error({ event: 'shutdown_timeout' }, 'Graceful shutdown timed out, force exiting');
    process.exit(1);
  }, config.SHUTDOWN_TIMEOUT_MS);
  if (forceTimeout.unref) forceTimeout.unref();

  try {
    // 1. Broadcast error/shutdown event to all active SSE connections and end them
    for (const res of activeSseResponses) {
      try {
        res.write('event: error\ndata: {"error":"SHUTDOWN","message":"Server is shutting down"}\n\n');
        res.end();
      } catch {
        // Ignore closed socket write errors
      }
      try {
        if (typeof res.destroy === 'function') {
          res.destroy();
        }
      } catch {
        // Ignore
      }
    }
    activeSseResponses.clear();
    sseIpCounts.clear();

    // 2. Cancel all jobs and dispose pool
    await disposePool();

    // 3. Close server to stop accepting new requests and terminate remaining connections
    if (server) {
      try {
        if (server.server) {
          const httpServer = server.server as unknown as {
            closeIdleConnections?: () => void;
            closeAllConnections?: () => void;
          };
          httpServer.closeIdleConnections?.();
          httpServer.closeAllConnections?.();
        }
      } catch {
        // Ignore
      }
      await server.close().catch(() => {});
    }

    logger?.info({ event: 'shutdown_complete' }, 'Graceful shutdown complete');
    clearTimeout(forceTimeout);
    process.exit(0);
  } catch (err: unknown) {
    const error = err as Error;
    logger?.error({ event: 'shutdown_error', error: error?.message }, 'Error during shutdown');
    clearTimeout(forceTimeout);
    process.exit(1);
  }
};

export const setupGracefulShutdown = (server: FastifyInstance) => {
  const handler = (sig: string) => () => {
    gracefulShutdown(server, sig).catch(() => process.exit(1));
  };
  process.on('SIGTERM', handler('SIGTERM'));
  process.on('SIGINT', handler('SIGINT'));
};

export const disposePool = async () => {
  clearSseCounts();
  if (jobStore) {
    jobStore.dispose();
    jobStore = null;
  }
  if (pool) {
    await pool.dispose();
    pool = null;
  }
  if (cacheBackend) {
    await cacheBackend.close();
    cacheBackend = null;
  }
  orchestrator = null;
  cache = null;
};
