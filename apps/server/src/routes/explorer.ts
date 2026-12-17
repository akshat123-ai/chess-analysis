import { FastifyInstance, FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { getErrorReporter } from '../errorReporter';
import { getImporterConfig } from '../importers/config';
import { SafeFetcher } from '../importers/fetcher';
import { ImportError } from '../importers/types';
import { getCacheBackend } from '../app';
import { SqlitePersistentCache } from '../cache-backend';

export const explorerQuerySchema = z.object({
  fen: z.string().min(1),
  db: z.enum(['masters', 'lichess']),
  speeds: z.string().optional(),
  play: z.string().optional(),
  moves: z.coerce.number().int().min(1).max(50).optional(),
  topGames: z.coerce.number().int().min(0).max(15).optional(),
}).strict();

export const explorerRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.get('/api/explorer', {
    config: {
      rateLimit: {
        max: 120,
        timeWindow: 60000,
      },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = explorerQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'INVALID_REQUEST', details: parsed.error.issues });
    }

    const { fen, db, speeds, play, moves, topGames } = parsed.data;

    // Build cache key: db|normalizedFen|speeds (speeds sorted, empty for masters)
    const cacheKey = SqlitePersistentCache.buildExplorerCacheKey(db, fen, speeds);

    // Check cache first
    const cacheBackend = getCacheBackend();
    if (cacheBackend) {
      const cached = await cacheBackend.getExplorer(cacheKey);
      if (cached !== undefined) {
        return reply.status(200).send(cached);
      }
    }

    const config = getImporterConfig();
    const baseUrl = config.explorerBaseUrl.replace(/\/+$/, '');
    const endpoint = db === 'masters' ? '/masters' : '/lichess';
    const upstreamUrl = `${baseUrl}${endpoint}`;

    const params = new URLSearchParams();
    params.set('fen', fen);
    if (play) params.set('play', play);
    if (moves !== undefined) params.set('moves', String(moves));
    if (topGames !== undefined) params.set('topGames', String(topGames));
    // speeds only applies to lichess db
    if (db === 'lichess' && speeds) {
      params.set('speeds', speeds);
    }

    const fullUrl = `${upstreamUrl}?${params.toString()}`;

    const headers: Record<string, string> = {
      'Accept': 'application/json',
    };
    if (config.lichessToken) {
      headers['Authorization'] = `Bearer ${config.lichessToken}`;
    }

    const ac = new AbortController();
    reply.raw.on('close', () => {
      if (!reply.raw.writableEnded) {
        ac.abort();
      }
    });

    try {
      const result = await SafeFetcher.getInstance().fetch({
        upstreamName: 'lichess-explorer',
        url: fullUrl,
        headers,
        expectedContentType: 'application/json',
        cacheKey: fullUrl,
      });

      const jsonResponse = JSON.parse(result.text);

      // Store in cache
      if (cacheBackend) {
        await cacheBackend.setExplorer(cacheKey, jsonResponse);
      }

      return reply.status(200).send(jsonResponse);
    } catch (error: unknown) {
      const err = error as Error;
      if (err.message === 'Job cancelled' || err.name === 'AbortError') {
        return;
      }

      if (error instanceof ImportError) {
        switch (error.code) {
          case 'UPSTREAM_RATE_LIMITED': {
            const retryAfter = error.retryAfterSeconds || 60;
            return reply.status(429).header('Retry-After', String(retryAfter)).send({
              error: 'UPSTREAM_RATE_LIMITED',
              message: error.message,
              retryAfter,
            });
          }
          case 'UPSTREAM_AUTH_FAILED':
            return reply.status(502).send({ error: 'UPSTREAM_AUTH_FAILED', message: 'Upstream authentication failed' });
          case 'IMPORT_TOO_LARGE':
            return reply.status(413).send({ error: 'IMPORT_TOO_LARGE', message: error.message });
          case 'IMPORT_TIMEOUT':
            return reply.status(504).send({ error: 'IMPORT_TIMEOUT', message: error.message });
          case 'UPSTREAM_UNAVAILABLE':
            // Unexpected upstream 5xx — surface a stable error to the client AND
            // report it so operators see degraded upstream health.
            getErrorReporter().captureException(error, { reqId: request.id, route: request.url });
            return reply.status(502).send({ error: 'UPSTREAM_UNAVAILABLE', message: 'Upstream service unavailable' });
          default:
            break;
        }
      }

      getErrorReporter().captureException(error, { reqId: request.id, route: request.url });
      return reply.status(502).send({ error: 'UPSTREAM_UNAVAILABLE', message: 'Upstream service unavailable' });
    }
  });
};