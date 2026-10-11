import { parsePgn, UnsupportedVariantError } from '@chess/core';
import { ChesscomArchiveMonth, GameSource, GameSummary, ImportError, ListGamesQuery } from './types';
import { getImporterConfig } from './config';
import { SafeFetcher } from './fetcher';
import { extractPgnHeaders } from './lichess';

export class ChesscomSource implements GameSource {
  readonly name = 'chesscom';

  async listArchives(usernameInput: string): Promise<ChesscomArchiveMonth[]> {
    const config = getImporterConfig();
    const username = usernameInput.trim();
    if (!/^[A-Za-z0-9_-]{3,25}$/.test(username)) {
      throw new ImportError('INVALID_USERNAME', 'Invalid Chess.com username pattern', 400);
    }

    const url = `${config.chesscomBaseUrl}/pub/player/${encodeURIComponent(username)}/games/archives`;
    const fetcher = SafeFetcher.getInstance();
    const { text } = await fetcher.fetch({
      upstreamName: 'chesscom',
      url,
      headers: { Accept: 'application/json' },
      expectedContentType: 'json',
    });

    let data: { archives?: unknown[] };
    try {
      data = JSON.parse(text) as { archives?: unknown[] };
    } catch {
      throw new ImportError('UPSTREAM_BAD_RESPONSE', 'Invalid JSON returned from Chess.com archives', 502);
    }

    if (!data || !Array.isArray(data.archives)) {
      throw new ImportError('UPSTREAM_BAD_RESPONSE', 'Malformed archives payload from Chess.com', 502);
    }

    const archives: ChesscomArchiveMonth[] = [];
    for (const archiveUrl of data.archives) {
      if (typeof archiveUrl !== 'string') continue;
      const match = archiveUrl.match(/\/games\/(\d{4})\/(\d{1,2})$/);
      if (match) {
        archives.push({
          year: parseInt(match[1], 10),
          month: parseInt(match[2], 10),
          url: archiveUrl,
        });
      }
    }

    // Sort descending (newest month first)
    archives.sort((a, b) => b.year !== a.year ? b.year - a.year : b.month - a.month);
    return archives;
  }

  async listGames(query: ListGamesQuery): Promise<GameSummary[]> {
    const config = getImporterConfig();
    const username = query.username.trim();
    if (!/^[A-Za-z0-9_-]{3,25}$/.test(username)) {
      throw new ImportError('INVALID_USERNAME', 'Invalid Chess.com username pattern', 400);
    }

    let year = query.year;
    let month = query.month;

    if (!year || !month) {
      const archives = await this.listArchives(username);
      if (archives.length === 0) {
        return [];
      }
      year = archives[0].year;
      month = archives[0].month;
    }

    if (month < 1 || month > 12) {
      throw new ImportError('INVALID_REQUEST', 'Month must be between 1 and 12', 400);
    }

    const monthStr = String(month).padStart(2, '0');
    const url = `${config.chesscomBaseUrl}/pub/player/${encodeURIComponent(username)}/games/${year}/${monthStr}`;

    const fetcher = SafeFetcher.getInstance();
    const { text } = await fetcher.fetch({
      upstreamName: 'chesscom',
      url,
      headers: { Accept: 'application/json' },
      expectedContentType: 'json',
    });

interface ChesscomRawGame {
  pgn?: string;
  url?: string;
  white?: { username?: string; rating?: number; result?: string };
  black?: { username?: string; rating?: number; result?: string };
  end_time?: number;
  time_control?: string;
}

    let data: { games?: ChesscomRawGame[] };
    try {
      data = JSON.parse(text) as { games?: ChesscomRawGame[] };
    } catch {
      throw new ImportError('UPSTREAM_BAD_RESPONSE', 'Invalid JSON returned from Chess.com monthly games', 502);
    }

    if (!data || !Array.isArray(data.games)) {
      throw new ImportError('UPSTREAM_BAD_RESPONSE', 'Malformed monthly games payload from Chess.com', 502);
    }

    const maxGames = query.max ? Math.min(query.max, config.maxGames) : config.maxGames;
    // Newest games first in the month
    const rawGames: ChesscomRawGame[] = [...data.games].reverse().slice(0, maxGames);

    const summaries: GameSummary[] = [];

    for (let i = 0; i < rawGames.length; i++) {
      const g = rawGames[i];
      const pgn = (g.pgn || '').trim();
      const headers = extractPgnHeaders(pgn);
      const gameUrl = g.url || headers.Link || '';
      const id = gameUrl ? gameUrl.split('/').filter(Boolean).pop() || `game-${i + 1}` : `game-${i + 1}`;

      const whiteName = g.white?.username || headers.White || 'White';
      const whiteRating = g.white?.rating || headers.WhiteElo;
      const blackName = g.black?.username || headers.Black || 'Black';
      const blackRating = g.black?.rating || headers.BlackElo;

      let result = headers.Result || '*';
      if (result === '*' && g.white?.result) {
        if (g.white.result === 'win') result = '1-0';
        else if (g.black?.result === 'win') result = '0-1';
        else result = '1/2-1/2';
      }

      let date = headers.Date || headers.UTCDate || '';
      if (!date && g.end_time) {
        const d = new Date(g.end_time * 1000);
        date = `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${String(d.getUTCDate()).padStart(2, '0')}`;
      }

      let parseStatus: GameSummary['parseStatus'] = 'valid';
      let errorCode: string | undefined;
      let errorMessage: string | undefined;

      if (!pgn) {
        parseStatus = 'unparseable';
        errorCode = 'INVALID_PGN';
        errorMessage = 'Game does not contain PGN text';
      } else {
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
      }

      summaries.push({
        id,
        white: whiteRating ? `${whiteName} (${whiteRating})` : whiteName,
        black: blackRating ? `${blackName} (${blackRating})` : blackName,
        result,
        date: date || '?',
        timeControl: g.time_control || headers.TimeControl || '?',
        sourceUrl: gameUrl || `${config.chesscomBaseUrl}/game/${id}`,
        parseStatus,
        errorCode,
        errorMessage,
        pgn,
      });
    }

    return summaries;
  }

  async getPgn(id: string): Promise<string> {
    // If id is full PGN, return it directly; otherwise look up not directly supported by Chess.com REST API
    throw new ImportError('INVALID_REQUEST', 'Chess.com does not support direct single game ID export via Published-Data API. Use month games.', 400);
  }
}
