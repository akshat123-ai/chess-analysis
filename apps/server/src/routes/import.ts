import { FastifyInstance, FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { parsePgn, UnsupportedVariantError } from '@chess/core';
import {
  getDefaultRegistry,
  ImportError,
  extractLichessGameId,
  splitMultiPgn,
  extractPgnHeaders,
  GameSummary,
  ChesscomSource,
  LichessSource,
} from '../importers';

const lichessUsernameRegex = /^[A-Za-z0-9][A-Za-z0-9_-]{0,28}$/;
const chesscomUsernameRegex = /^[A-Za-z0-9_-]{3,25}$/;

const lichessGamesQuerySchema = z.object({
  max: z.coerce.number().int().min(1).max(200).optional(),
  since: z.coerce.number().int().min(0).optional(),
  until: z.coerce.number().int().min(0).optional(),
  perfType: z.string().max(30).optional(),
});

const chesscomGamesQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  max: z.coerce.number().int().min(1).max(200).optional(),
});

const importPgnBodySchema = z.object({
  pgn: z.string().min(1).max(5242880),
});

import { metricsRegistry } from '../metrics';

export const importRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  const registry = getDefaultRegistry();

  // Helper to send error response with stable code and headers
  const handleImportError = (
    request: FastifyRequest,
    err: unknown,
    reply: FastifyReply,
    upstream?: string
  ) => {
    const error = err as { statusCode?: number; code?: string; message?: string };
    const statusCode = error?.statusCode || (err instanceof ImportError ? err.statusCode : 500);
    if (upstream) {
      metricsRegistry.recordImportUpstream(upstream, statusCode);
    }
    request.log.error(
      {
        event: 'import_error',
        err: error?.message,
        errorCode: error?.code || 'INTERNAL_ERROR',
        statusCode,
        upstream,
      },
      'Upstream import error occurred'
    );
    if (err instanceof ImportError) {
      if (err.retryAfterSeconds) {
        reply.header('Retry-After', String(err.retryAfterSeconds));
      }
      return reply.status(err.statusCode).send({
        error: err.code,
        message: err.message,
        retryAfter: err.retryAfterSeconds,
      });
    }
    return reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: error?.message || 'Unexpected import error',
    });
  };

  // 1. GET /api/import/lichess/:username/games
  fastify.get<{
    Params: { username: string };
    Querystring: { max?: string; since?: string; until?: string; perfType?: string };
  }>('/api/import/lichess/:username/games', async (request, reply) => {
    const username = request.params.username;
    if (!lichessUsernameRegex.test(username)) {
      return reply.status(400).send({
        error: 'INVALID_USERNAME',
        message: 'Username does not match Lichess username rules',
      });
    }

    const queryParse = lichessGamesQuerySchema.safeParse(request.query);
    if (!queryParse.success) {
      return reply.status(400).send({
        error: 'INVALID_REQUEST',
        message: 'Invalid query parameters',
        details: queryParse.error.issues,
      });
    }

    try {
      const source = registry.get('lichess');
      if (!source) {
        return reply.status(500).send({ error: 'SOURCE_UNAVAILABLE' });
      }
      const games = await source.listGames({
        username,
        ...queryParse.data,
      });
      metricsRegistry.recordImportUpstream('lichess', 200);
      request.log.info({ event: 'import_success', upstream: 'lichess', count: games.length }, 'Imported games from Lichess');
      return reply.send({ games });
    } catch (err: unknown) {
      return handleImportError(request, err, reply, 'lichess');
    }
  });

  // 2. GET /api/import/chesscom/:username/archives
  fastify.get<{ Params: { username: string } }>(
    '/api/import/chesscom/:username/archives',
    async (request, reply) => {
      const username = request.params.username;
      if (!chesscomUsernameRegex.test(username)) {
        return reply.status(400).send({
          error: 'INVALID_USERNAME',
          message: 'Username does not match Chess.com username rules',
        });
      }

      try {
        const source = registry.get('chesscom') as ChesscomSource | undefined;
        if (!source || !source.listArchives) {
          return reply.status(500).send({ error: 'SOURCE_UNAVAILABLE' });
        }
        const archives = await source.listArchives(username);
        metricsRegistry.recordImportUpstream('chesscom', 200);
        request.log.info({ event: 'import_success', upstream: 'chesscom', count: archives.length }, 'Imported archives from Chess.com');
        return reply.send({ archives });
      } catch (err: unknown) {
        return handleImportError(request, err, reply, 'chesscom');
      }
    }
  );

  // 3. GET /api/import/chesscom/:username/games
  fastify.get<{
    Params: { username: string };
    Querystring: { year?: string; month?: string; max?: string };
  }>('/api/import/chesscom/:username/games', async (request, reply) => {
    const username = request.params.username;
    if (!chesscomUsernameRegex.test(username)) {
      return reply.status(400).send({
        error: 'INVALID_USERNAME',
        message: 'Username does not match Chess.com username rules',
      });
    }

    const queryParse = chesscomGamesQuerySchema.safeParse(request.query);
    if (!queryParse.success) {
      return reply.status(400).send({
        error: 'INVALID_REQUEST',
        message: 'Invalid query parameters',
        details: queryParse.error.issues,
      });
    }

    try {
      const source = registry.get('chesscom');
      if (!source) {
        return reply.status(500).send({ error: 'SOURCE_UNAVAILABLE' });
      }
      const games = await source.listGames({
        username,
        ...queryParse.data,
      });
      metricsRegistry.recordImportUpstream('chesscom', 200);
      request.log.info({ event: 'import_success', upstream: 'chesscom', count: games.length }, 'Imported games from Chess.com');
      return reply.send({ games });
    } catch (err: unknown) {
      return handleImportError(request, err, reply, 'chesscom');
    }
  });

  // 4. GET /api/import/lichess/game/:gameId
  fastify.get<{ Params: { gameId: string } }>(
    '/api/import/lichess/game/:gameId',
    async (request, reply) => {
      const rawParam = decodeURIComponent(request.params.gameId || '');
      const gameId = extractLichessGameId(rawParam);
      if (!gameId) {
        return reply.status(400).send({
          error: 'INVALID_GAME_ID',
          message: 'Invalid Lichess game ID or pasted URL',
        });
      }

      try {
        const source = registry.get('lichess') as LichessSource | undefined;
        if (!source) {
          return reply.status(500).send({ error: 'SOURCE_UNAVAILABLE' });
        }
        const pgn = await source.getPgn(gameId);
        metricsRegistry.recordImportUpstream('lichess', 200);
        request.log.info({ event: 'import_success', upstream: 'lichess', gameId }, 'Imported game from Lichess');

        let parseStatus: GameSummary['parseStatus'] = 'valid';
        let errorCode: string | undefined;
        let errorMessage: string | undefined;

        try {
          parsePgn(pgn);
        } catch (err: unknown) {
          const error = err as { code?: string; message?: string };
          if (err instanceof UnsupportedVariantError || error.code === 'UNSUPPORTED_VARIANT') {
            parseStatus = 'unsupported variant';
            errorCode = 'UNSUPPORTED_VARIANT';
            errorMessage = error.message || 'Unsupported variant';
          } else {
            parseStatus = 'unparseable';
            errorCode = error.code || 'INVALID_PGN';
            errorMessage = error.message || String(err);
          }
        }

        const headers = extractPgnHeaders(pgn);
        const summary: GameSummary = {
          id: gameId,
          white: headers.White ? `${headers.White}${headers.WhiteElo ? ` (${headers.WhiteElo})` : ''}` : 'White',
          black: headers.Black ? `${headers.Black}${headers.BlackElo ? ` (${headers.BlackElo})` : ''}` : 'Black',
          result: headers.Result || '*',
          date: headers.Date || headers.UTCDate || '?',
          timeControl: headers.TimeControl || '?',
          sourceUrl: headers.Site || `https://lichess.org/${gameId}`,
          parseStatus,
          errorCode,
          errorMessage,
          pgn,
        };

        return reply.send({ game: summary });
      } catch (err: unknown) {
        return handleImportError(request, err, reply, 'lichess');
      }
    }
  );

  // 5. POST /api/import/pgn
  fastify.post('/api/import/pgn', async (request, reply) => {
    const parseResult = importPgnBodySchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        error: 'INVALID_REQUEST',
        message: 'Invalid PGN payload',
        details: parseResult.error.issues,
      });
    }

    const { pgn } = parseResult.data;
    const rawGames = splitMultiPgn(pgn);
    const gamesToProcess = rawGames.length > 0 ? rawGames : [pgn.trim()];

    const summaries: GameSummary[] = [];

    for (let i = 0; i < gamesToProcess.length; i++) {
      const g = gamesToProcess[i];
      if (!g) continue;
      const headers = extractPgnHeaders(g);
      const id = `local-${i + 1}`;

      let parseStatus: GameSummary['parseStatus'] = 'valid';
      let errorCode: string | undefined;
      let errorMessage: string | undefined;

      try {
        parsePgn(g);
      } catch (err: unknown) {
        const error = err as { code?: string; message?: string };
        if (err instanceof UnsupportedVariantError || error.code === 'UNSUPPORTED_VARIANT') {
          parseStatus = 'unsupported variant';
          errorCode = 'UNSUPPORTED_VARIANT';
          errorMessage = error.message || 'Unsupported variant';
        } else {
          parseStatus = 'unparseable';
          errorCode = error.code || 'INVALID_PGN';
          errorMessage = error.message || String(err);
        }
      }

      summaries.push({
        id,
        white: headers.White ? `${headers.White}${headers.WhiteElo ? ` (${headers.WhiteElo})` : ''}` : 'White',
        black: headers.Black ? `${headers.Black}${headers.BlackElo ? ` (${headers.BlackElo})` : ''}` : 'Black',
        result: headers.Result || '*',
        date: headers.Date || headers.UTCDate || '?',
        timeControl: headers.TimeControl || '?',
        sourceUrl: headers.Site || '',
        parseStatus,
        errorCode,
        errorMessage,
        pgn: g,
      });
    }

    return reply.send({ games: summaries });
  });
};
