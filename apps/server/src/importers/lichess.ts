import { parsePgn, UnsupportedVariantError } from '@chess/core';
import { GameSource, GameSummary, ImportError, ListGamesQuery } from './types';
import { getImporterConfig } from './config';
import { SafeFetcher } from './fetcher';

export function extractLichessGameId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[A-Za-z0-9]{8}$/.test(trimmed)) {
    return trimmed;
  }
  if (/^[A-Za-z0-9]{12}$/.test(trimmed)) {
    return trimmed.slice(0, 8);
  }
  try {
    const parsed = new URL(trimmed);
    const validHosts = ['lichess.org', 'www.lichess.org'];
    const config = getImporterConfig();
    try {
      const configHost = new URL(config.lichessBaseUrl).hostname;
      if (configHost && !validHosts.includes(configHost)) {
        validHosts.push(configHost);
      }
    } catch {
      // ignore
    }

    if (!validHosts.includes(parsed.hostname.toLowerCase())) {
      return null;
    }

    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length === 0) return null;
    const firstPart = parts[0];
    if (/^[A-Za-z0-9]{8}$/.test(firstPart)) {
      return firstPart;
    }
    if (/^[A-Za-z0-9]{12}$/.test(firstPart)) {
      return firstPart.slice(0, 8);
    }
    return null;
  } catch {
    return null;
  }
}

export function splitMultiPgn(pgnText: string): string[] {
  const normalized = pgnText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const games: string[] = [];
  const parts = normalized.split(/(?=\n?\[Event\s)/);
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.length > 0 && trimmed.startsWith('[Event')) {
      games.push(trimmed);
    }
  }
  return games;
}

export function extractPgnHeaders(pgn: string): Record<string, string> {
  const headers: Record<string, string> = {};
  const regex = /\[([A-Za-z0-9_]+)\s+"([^"]*)"\]/g;
  let match;
  while ((match = regex.exec(pgn)) !== null) {
    headers[match[1]] = match[2];
  }
  return headers;
}

export class LichessSource implements GameSource {
  readonly name = 'lichess';

  async listGames(query: ListGamesQuery): Promise<GameSummary[]> {
    const config = getImporterConfig();
    const username = query.username.trim();
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,28}$/.test(username)) {
      throw new ImportError('INVALID_USERNAME', 'Invalid Lichess username pattern', 400);
    }

    const params = new URLSearchParams();
    const maxGames = query.max ? Math.min(query.max, config.maxGames) : config.maxGames;
    params.set('max', String(maxGames));
    if (query.perfType) params.set('perfType', query.perfType);
    if (query.since) params.set('since', String(query.since));
    if (query.until) params.set('until', String(query.until));
    params.set('clocks', 'true');
    params.set('evals', 'true');
    params.set('opening', 'true');

    const url = `${config.lichessBaseUrl}/api/games/user/${encodeURIComponent(username)}?${params.toString()}`;

    const headers: Record<string, string> = {
      Accept: 'application/x-chess-pgn',
    };
    if (config.lichessToken) {
      headers.Authorization = `Bearer ${config.lichessToken}`;
    }

    const fetcher = SafeFetcher.getInstance();
    const { text } = await fetcher.fetch({
      upstreamName: 'lichess',
      url,
      headers,
      expectedContentType: 'pgn',
    });

    const rawGames = splitMultiPgn(text);
    const summaries: GameSummary[] = [];

    for (let i = 0; i < rawGames.length; i++) {
      const pgn = rawGames[i];
      const headers = extractPgnHeaders(pgn);
      const site = headers.Site || '';
      let id = site.split('/').filter(Boolean).pop() || `game-${i + 1}`;
      if (id.length > 8) id = id.slice(0, 8);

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

      summaries.push({
        id,
        white: headers.White ? `${headers.White}${headers.WhiteElo ? ` (${headers.WhiteElo})` : ''}` : 'White',
        black: headers.Black ? `${headers.Black}${headers.BlackElo ? ` (${headers.BlackElo})` : ''}` : 'Black',
        result: headers.Result || '*',
        date: headers.Date || headers.UTCDate || '?',
        timeControl: headers.TimeControl || '?',
        sourceUrl: site || `${config.lichessBaseUrl}/${id}`,
        parseStatus,
        errorCode,
        errorMessage,
        pgn,
      });
    }

    return summaries;
  }

  async getPgn(idOrUrl: string): Promise<string> {
    const config = getImporterConfig();
    const gameId = extractLichessGameId(idOrUrl);
    if (!gameId) {
      throw new ImportError('INVALID_GAME_ID', 'Invalid Lichess game ID or URL', 400);
    }

    const url = `${config.lichessBaseUrl}/game/export/${gameId}?clocks=true&evals=true&opening=true`;
    const headers: Record<string, string> = {
      Accept: 'application/x-chess-pgn',
    };
    if (config.lichessToken) {
      headers.Authorization = `Bearer ${config.lichessToken}`;
    }

    const fetcher = SafeFetcher.getInstance();
    const { text } = await fetcher.fetch({
      upstreamName: 'lichess',
      url,
      headers,
      expectedContentType: 'pgn',
      isGameLookup: true,
    });

    return text;
  }
}
