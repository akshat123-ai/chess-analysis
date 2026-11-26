import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import http from 'http';
import { SafeFetcher } from '../src/importers/fetcher';
import { LichessSource, extractLichessGameId } from '../src/importers/lichess';
import { ChesscomSource } from '../src/importers/chesscom';
import { buildApp, disposePool } from '../src/app';
import { ImportError } from '../src/importers/types';
import { resetDefaultRegistry } from '../src/importers/registry';

describe('Importers with local fake upstream', () => {
  let fakeServer: http.Server;
  let fakePort: number;
  let fakeHost: string;
  let requestLog: Array<{ method: string; url: string; headers: http.IncomingHttpHeaders }> = [];
  let responseHandler: (req: http.IncomingMessage, res: http.ServerResponse) => void = () => {};

  beforeAll(async () => {
    fakeServer = http.createServer((req, res) => {
      requestLog.push({ method: req.method || '', url: req.url || '', headers: req.headers });
      responseHandler(req, res);
    });

    await new Promise<void>((resolve) => {
      fakeServer.listen(0, '127.0.0.1', () => {
        const addr = fakeServer.address() as any;
        fakePort = addr.port;
        fakeHost = `http://127.0.0.1:${fakePort}`;
        resolve();
      });
    });

    process.env.LICHESS_BASE_URL = fakeHost;
    process.env.CHESSCOM_BASE_URL = fakeHost;
    process.env.IMPORT_USER_AGENT = 'ChessAnalysisTest/1.0';
    process.env.IMPORT_TIMEOUT_MS = '1500';
    process.env.IMPORT_MAX_BYTES = '2048'; // 2KB for easy testing of oversized response
    process.env.IMPORT_CACHE_TTL_MS = '5000';
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => fakeServer.close(() => resolve()));
  });

  beforeEach(() => {
    requestLog = [];
    SafeFetcher.getInstance().reset();
    delete process.env.LICHESS_TOKEN;
  });

  it('Lichess PGN stream with 3 games (one Chess960, one illegal move, one normal)', async () => {
    const normalGame = `[Event "Rated Blitz game"]
[Site "https://lichess.org/abcd1234"]
[Date "2024.01.01"]
[White "Player1"]
[Black "Player2"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 1-0`;

    const chess960Game = `[Event "Rated Chess960 game"]
[Site "https://lichess.org/960game1"]
[Date "2024.01.01"]
[White "Player1"]
[Black "Player2"]
[Result "0-1"]
[Variant "Chess960"]
[FEN "bbqnnrkr/pppppppp/8/8/8/8/PPPPPPPP/BBQNNRKR w HFhf - 0 1"]

1. c4 c5 0-1`;

    const illegalMoveGame = `[Event "Corrupt game"]
[Site "https://lichess.org/corrupt1"]
[Date "2024.01.01"]
[White "Player1"]
[Black "Player2"]
[Result "*"]

1. e4 e5 2. Ke2 Ke7 3. Ke8 0-1`;

    responseHandler = (req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/x-chess-pgn' });
      res.end(`${normalGame}\n\n${chess960Game}\n\n${illegalMoveGame}`);
    };

    const source = new LichessSource();
    const games = await source.listGames({ username: 'testuser' });

    expect(games).toHaveLength(3);
    // Normal game
    expect(games[0].id).toBe('abcd1234');
    expect(games[0].parseStatus).toBe('valid');
    expect(games[0].white).toContain('Player1');
    expect(games[0].black).toContain('Player2');
    expect(games[0].result).toBe('1-0');

    // Chess960 game
    expect(games[1].id).toBe('960game1');
    expect(games[1].parseStatus).toBe('unsupported variant');
    expect(games[1].errorCode).toBe('UNSUPPORTED_VARIANT');

    // Illegal move game
    expect(games[2].id).toBe('corrupt1');
    expect(games[2].parseStatus).toBe('unparseable');
    expect(games[2].errorCode).toBe('INVALID_PGN');
  });

  it('empty user returns empty list', async () => {
    responseHandler = (req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/x-chess-pgn' });
      res.end('');
    };

    const source = new LichessSource();
    const games = await source.listGames({ username: 'emptyuser' });
    expect(games).toEqual([]);
  });

  it('404 returns USER_NOT_FOUND', async () => {
    responseHandler = (req, res) => {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
    };

    const source = new LichessSource();
    await expect(source.listGames({ username: 'missinguser' })).rejects.toMatchObject({
      code: 'USER_NOT_FOUND',
      statusCode: 404,
    });
  });

  it('429 with Retry-After then success', async () => {
    let callCount = 0;
    responseHandler = (req, res) => {
      callCount++;
      if (callCount === 1) {
        res.writeHead(429, { 'Retry-After': '1', 'Content-Type': 'text/plain' });
        res.end('Too Many Requests');
      } else {
        res.writeHead(200, { 'Content-Type': 'application/x-chess-pgn' });
        res.end('[Event "Game"]\n[White "W"]\n[Black "B"]\n[Result "*"]\n1. e4 *');
      }
    };

    const source = new LichessSource();
    const games = await source.listGames({ username: 'retryuser' });
    expect(callCount).toBe(2);
    expect(games).toHaveLength(1);
  });

  it('repeated 429 returns UPSTREAM_RATE_LIMITED', async () => {
    responseHandler = (req, res) => {
      res.writeHead(429, { 'Retry-After': '10', 'Content-Type': 'text/plain' });
      res.end('Too Many Requests');
    };

    const source = new LichessSource();
    await expect(source.listGames({ username: 'spamuser' })).rejects.toMatchObject({
      code: 'UPSTREAM_RATE_LIMITED',
      statusCode: 429,
    });
  });

  it('5xx returns UPSTREAM_UNAVAILABLE', async () => {
    responseHandler = (req, res) => {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Service Unavailable');
    };

    const source = new LichessSource();
    await expect(source.listGames({ username: 'erroruser' })).rejects.toMatchObject({
      code: 'UPSTREAM_UNAVAILABLE',
      statusCode: 502,
    });
  });

  it('timeout returns IMPORT_TIMEOUT', async () => {
    responseHandler = (req, res) => {
      // Do not respond within 1500ms
    };

    const source = new LichessSource();
    await expect(source.listGames({ username: 'slowuser' })).rejects.toMatchObject({
      code: 'IMPORT_TIMEOUT',
      statusCode: 504,
    });
  });

  it('oversized response aborts at cap (IMPORT_TOO_LARGE)', async () => {
    responseHandler = (req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/x-chess-pgn' });
      // Send 5000 bytes when max cap is 2048
      const chunk = Buffer.alloc(1000, 'a');
      for (let i = 0; i < 5; i++) {
        res.write(chunk);
      }
      res.end();
    };

    const source = new LichessSource();
    await expect(source.listGames({ username: 'hugeuser' })).rejects.toMatchObject({
      code: 'IMPORT_TOO_LARGE',
      statusCode: 413,
    });
  });

  it('redirect to foreign host is rejected', async () => {
    responseHandler = (req, res) => {
      res.writeHead(302, { Location: 'https://evil.attacker.com/steal' });
      res.end();
    };

    const source = new LichessSource();
    await expect(source.listGames({ username: 'redirectuser' })).rejects.toMatchObject({
      code: 'UPSTREAM_UNAVAILABLE',
      statusCode: 502,
    });
  });

  it('wrong content type returns UPSTREAM_BAD_RESPONSE', async () => {
    responseHandler = (req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end('<html><body>Error Page</body></html>');
    };

    const source = new LichessSource();
    await expect(source.listGames({ username: 'htmluser' })).rejects.toMatchObject({
      code: 'UPSTREAM_BAD_RESPONSE',
      statusCode: 502,
    });
  });

  it('malformed PGN syntax is marked unparseable with INVALID_PGN', async () => {
    responseHandler = (req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/x-chess-pgn' });
      res.end('[Event "Malformed"\n[White "Alice"\n1. e4 {unclosed comment');
    };

    const source = new LichessSource();
    const games = await source.listGames({ username: 'malformeduser' });
    expect(games).toHaveLength(1);
    expect(games[0].parseStatus).toBe('unparseable');
    expect(games[0].errorCode).toBe('INVALID_PGN');
  });

  it('Chess.com archives, month games, empty month, 404, 410, bad JSON', async () => {
    const source = new ChesscomSource();

    // 1. Archives list
    responseHandler = (req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        archives: [
          `${fakeHost}/pub/player/magnuscarlsen/games/2023/10`,
          `${fakeHost}/pub/player/magnuscarlsen/games/2023/11`,
        ],
      }));
    };
    const archives = await source.listArchives('magnuscarlsen');
    expect(archives).toHaveLength(2);
    expect(archives[0].year).toBe(2023);
    expect(archives[0].month).toBe(11); // sorted newest first

    // 2. Month games
    SafeFetcher.getInstance().reset();
    responseHandler = (req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        games: [
          {
            url: 'https://www.chess.com/game/live/12345678',
            pgn: '[Event "Live Chess"]\n[White "magnuscarlsen"]\n[Black "hikaru"]\n[Result "1-0"]\n1. e4 e5 1-0',
            time_control: '180+2',
            white: { username: 'magnuscarlsen', rating: 2800, result: 'win' },
            black: { username: 'hikaru', rating: 2800, result: 'checkmated' },
          },
        ],
      }));
    };
    const games = await source.listGames({ username: 'magnuscarlsen', year: 2023, month: 11 });
    expect(games).toHaveLength(1);
    expect(games[0].id).toBe('12345678');
    expect(games[0].result).toBe('1-0');
    expect(games[0].parseStatus).toBe('valid');

    // 3. Empty month
    SafeFetcher.getInstance().reset();
    responseHandler = (req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ games: [] }));
    };
    const emptyGames = await source.listGames({ username: 'magnuscarlsen', year: 2023, month: 10 });
    expect(emptyGames).toEqual([]);

    // 4. 404 on archives
    SafeFetcher.getInstance().reset();
    responseHandler = (req, res) => {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end('{}');
    };
    await expect(source.listArchives('nonexistentuser')).rejects.toMatchObject({
      code: 'USER_NOT_FOUND',
      statusCode: 404,
    });

    // 5. 410 Gone
    SafeFetcher.getInstance().reset();
    responseHandler = (req, res) => {
      res.writeHead(410, { 'Content-Type': 'application/json' });
      res.end('{}');
    };
    await expect(source.listArchives('closedaccount')).rejects.toMatchObject({
      code: 'USER_NOT_FOUND',
      statusCode: 404,
    });

    // 6. Bad JSON
    SafeFetcher.getInstance().reset();
    responseHandler = (req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{ invalid json');
    };
    await expect(source.listArchives('magnuscarlsen')).rejects.toMatchObject({
      code: 'UPSTREAM_BAD_RESPONSE',
      statusCode: 502,
    });
  });

  it('Chess.com repeated 429 returns UPSTREAM_RATE_LIMITED', async () => {
    responseHandler = (req, res) => {
      res.writeHead(429, { 'Retry-After': '10', 'Content-Type': 'application/json' });
      res.end('{}');
    };

    const source = new ChesscomSource();
    await expect(source.listArchives('spamuser')).rejects.toMatchObject({
      code: 'UPSTREAM_RATE_LIMITED',
      statusCode: 429,
    });
  });

  it('serial-queue prevents parallel upstream hits', async () => {
    let activeCalls = 0;
    let maxConcurrent = 0;

    responseHandler = async (req, res) => {
      activeCalls++;
      if (activeCalls > maxConcurrent) maxConcurrent = activeCalls;
      await new Promise(r => setTimeout(r, 80));
      activeCalls--;
      res.writeHead(200, { 'Content-Type': 'application/x-chess-pgn' });
      res.end('[Event "G"]\n1. e4 *');
    };

    const source = new LichessSource();
    // Fire two different usernames concurrently
    await Promise.all([
      source.listGames({ username: 'user1' }),
      source.listGames({ username: 'user2' }),
    ]);

    expect(maxConcurrent).toBe(1);
  });

  it('in-flight dedupe shares single upstream call for identical concurrent requests', async () => {
    let callCount = 0;
    responseHandler = async (req, res) => {
      callCount++;
      await new Promise(r => setTimeout(r, 60));
      res.writeHead(200, { 'Content-Type': 'application/x-chess-pgn' });
      res.end('[Event "G"]\n1. e4 *');
    };

    const source = new LichessSource();
    const [res1, res2] = await Promise.all([
      source.listGames({ username: 'dedupeuser' }),
      source.listGames({ username: 'dedupeuser' }),
    ]);

    expect(callCount).toBe(1);
    expect(res1).toHaveLength(1);
    expect(res2).toHaveLength(1);
  });

  it('cache hit reuses stored response without touching upstream', async () => {
    let callCount = 0;
    responseHandler = (req, res) => {
      callCount++;
      res.writeHead(200, { 'Content-Type': 'application/x-chess-pgn' });
      res.end('[Event "G"]\n1. e4 *');
    };

    const source = new LichessSource();
    await source.listGames({ username: 'cacheuser' });
    expect(callCount).toBe(1);

    // Immediate second call should hit cache
    await source.listGames({ username: 'cacheuser' });
    expect(callCount).toBe(1);
  });

  it('headers sent: User-Agent, Accept, and Lichess token sent only when configured and never leaked', async () => {
    responseHandler = (req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/x-chess-pgn' });
      res.end('[Event "G"]\n1. e4 *');
    };

    const source = new LichessSource();
    // 1. Without token
    await source.listGames({ username: 'notoken' });
    const req1 = requestLog[0];
    expect(req1.headers['user-agent']).toBe('ChessAnalysisTest/1.0');
    expect(req1.headers['accept']).toBe('application/x-chess-pgn');
    expect(req1.headers['authorization']).toBeUndefined();

    // 2. With token
    SafeFetcher.getInstance().reset();
    process.env.LICHESS_TOKEN = 'lip_secretToken12345';
    await source.listGames({ username: 'withtoken' });
    const req2 = requestLog[1];
    expect(req2.headers['authorization']).toBe('Bearer lip_secretToken12345');
  });

  it('extractLichessGameId parses valid, trailing slash, /black, and rejects foreign hosts and bad lengths', () => {
    expect(extractLichessGameId('q7ZvsdUF')).toBe('q7ZvsdUF');
    expect(extractLichessGameId('q7ZvsdUF0123')).toBe('q7ZvsdUF'); // 12-char with ply
    expect(extractLichessGameId('https://lichess.org/q7ZvsdUF')).toBe('q7ZvsdUF');
    expect(extractLichessGameId('https://lichess.org/q7ZvsdUF/')).toBe('q7ZvsdUF');
    expect(extractLichessGameId('https://lichess.org/q7ZvsdUF/black')).toBe('q7ZvsdUF');
    expect(extractLichessGameId('https://lichess.org/q7ZvsdUF#20')).toBe('q7ZvsdUF');

    // Rejections
    expect(extractLichessGameId('https://chess.com/q7ZvsdUF')).toBeNull();
    expect(extractLichessGameId('https://evil.com/q7ZvsdUF')).toBeNull();
    expect(extractLichessGameId('q7ZvsdU')).toBeNull(); // 7 chars
    expect(extractLichessGameId('q7ZvsdUF12345')).toBeNull(); // 13 chars
    expect(extractLichessGameId('')).toBeNull();
    expect(extractLichessGameId('invalid!!!')).toBeNull();
  });

  it('token safety: sets LICHESS_TOKEN, captures every response body and log line, asserting token never appears in either and upstream receives Authorization only when configured', async () => {
    const SECRET_TOKEN = 'lip_superSecretLichessToken98765';
    process.env.LICHESS_TOKEN = SECRET_TOKEN;

    const capturedLogs: string[] = [];
    const { Writable } = await import('stream');
    const logWritable = new Writable({
      write(chunk, encoding, callback) {
        capturedLogs.push(chunk.toString());
        callback();
      },
    });

    // Build the app with production logger configuration, overriding ONLY output stream and level 'debug'
    const tokenApp = await buildApp({
      customOptions: {
        logger: {
          stream: logWritable,
          level: 'debug',
        },
      },
    });

    try {
      // 1. Upstream configured response for success (200)
      responseHandler = (req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/x-chess-pgn' });
        res.end('[Event "Game"]\n[White "W"]\n[Black "B"]\n[Result "*"]\n1. e4 *');
      };

      const res1 = await tokenApp.inject({
        method: 'GET',
        url: '/api/import/lichess/testuser/games',
      });
      expect(res1.statusCode).toBe(200);

      // Upstream received Authorization header when token configured
      expect(requestLog.length).toBeGreaterThan(0);
      const upstreamReqWithToken = requestLog[requestLog.length - 1];
      expect(upstreamReqWithToken.headers['authorization']).toBe(`Bearer ${SECRET_TOKEN}`);

      // 2. Upstream error case (404)
      SafeFetcher.getInstance().reset();
      responseHandler = (req, res) => {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('User not found');
      };
      const res2 = await tokenApp.inject({
        method: 'GET',
        url: '/api/import/lichess/nonexistent/games',
      });
      expect(res2.statusCode).toBe(404);

      // 3. Fake upstream echoing Authorization header and URL in 401 response body
      SafeFetcher.getInstance().reset();
      responseHandler = (req, res) => {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          error: 'Unauthorized',
          authHeader: req.headers['authorization'],
          requestedUrl: req.url,
        }));
      };
      const res401 = await tokenApp.inject({
        method: 'GET',
        url: '/api/import/lichess/user401/games',
      });
      expect(res401.statusCode).toBe(502);

      // 4. Fake upstream echoing Authorization header and URL in 403 response body
      SafeFetcher.getInstance().reset();
      responseHandler = (req, res) => {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          error: 'Forbidden',
          authHeader: req.headers['authorization'],
          requestedUrl: req.url,
        }));
      };
      const res403 = await tokenApp.inject({
        method: 'GET',
        url: '/api/import/lichess/user403/games',
      });
      expect(res403.statusCode).toBe(502);

      // 5. Fake upstream echoing Authorization header and URL in 500 response body
      SafeFetcher.getInstance().reset();
      responseHandler = (req, res) => {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end(`Internal Server Error: auth=${req.headers['authorization']} url=${req.url}`);
      };
      const res500 = await tokenApp.inject({
        method: 'GET',
        url: '/api/import/lichess/user500/games',
      });
      expect(res500.statusCode).toBe(502);

      // 6. Without token configured
      delete process.env.LICHESS_TOKEN;
      SafeFetcher.getInstance().reset();
      responseHandler = (req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/x-chess-pgn' });
        res.end('[Event "Game"]\n[White "W"]\n[Black "B"]\n[Result "*"]\n1. e4 *');
      };
      const res3 = await tokenApp.inject({
        method: 'GET',
        url: '/api/import/lichess/anotheruser/games',
      });
      expect(res3.statusCode).toBe(200);

      // Upstream did not receive Authorization header when token not configured
      const upstreamReqNoToken = requestLog[requestLog.length - 1];
      expect(upstreamReqNoToken.headers['authorization']).toBeUndefined();

      // Assert token never appears in ANY client response body
      const allResponseBodies = [res1.body, res2.body, res3.body, res401.body, res403.body, res500.body];
      for (const body of allResponseBodies) {
        expect(body).not.toContain(SECRET_TOKEN);
      }

      // Assert token never appears in ANY server log line (including upstream-error lines)
      expect(capturedLogs.length).toBeGreaterThan(0);
      for (const logLine of capturedLogs) {
        expect(logLine).not.toContain(SECRET_TOKEN);
      }
    } finally {
      delete process.env.LICHESS_TOKEN;
      await tokenApp.close();
    }
  });
});

describe('Route Tests for Import API', () => {
  let app: any;

  beforeAll(async () => {
    process.env.NODE_ENV = 'production';
    process.env.CORS_ORIGINS = 'http://localhost:3000,http://test.domain.com';
    app = await buildApp();
  });

  afterAll(async () => {
    await app.close();
    await disposePool();
  });

  it('rejects invalid username patterns', async () => {
    // Lichess: invalid characters
    const res1 = await app.inject({
      method: 'GET',
      url: '/api/import/lichess/bad%20username!/games',
    });
    expect(res1.statusCode).toBe(400);
    expect(res1.json().error).toBe('INVALID_USERNAME');

    // Chess.com: too short (less than 3 chars)
    const res2 = await app.inject({
      method: 'GET',
      url: '/api/import/chesscom/ab/archives',
    });
    expect(res2.statusCode).toBe(400);
    expect(res2.json().error).toBe('INVALID_USERNAME');
  });

  it('rejects month out of bounds (month 13)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/import/chesscom/validuser/games?year=2023&month=13',
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_REQUEST');
  });

  it('rejects max over cap (> 200)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/import/lichess/validuser/games?max=999',
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_REQUEST');
  });

  it('rejects foreign host in pasted game url', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/import/lichess/game/${encodeURIComponent('https://evil.com/q7ZvsdUF')}`,
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_GAME_ID');
  });

  it('rejects invalid game ID (bad length or characters)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/import/lichess/game/abc',
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_GAME_ID');
  });

  it('helmet security headers present in responses', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/health',
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers['x-dns-prefetch-control']).toBe('off');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('CORS allowlist allows configured origin and rejects disallowed', async () => {
    // Allowed origin
    const resAllowed = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { origin: 'http://localhost:3000' },
    });
    expect(resAllowed.headers['access-control-allow-origin']).toBe('http://localhost:3000');

    // Disallowed origin
    const resDenied = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { origin: 'http://malicious-site.com' },
    });
    expect(resDenied.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('production mode error handler never leaks stack traces', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: 'invalid fen format', depth: 10 },
    });
    expect(res.statusCode).toBe(400);
    const body = res.json();
    expect(body.stack).toBeUndefined();
    expect(body.error).toBe('INVALID_FEN');
  });

  it('route rate limit returns 429 with Retry-After header when rate limit is exceeded', async () => {
    const prevLimit = process.env.RATE_LIMIT_GLOBAL_MAX;
    process.env.RATE_LIMIT_GLOBAL_MAX = '2';
    try {
      const rateLimitedApp = await buildApp();
      try {
        const res1 = await rateLimitedApp.inject({ method: 'GET', url: '/api/jobs/test-rate-1' });
        expect(res1.statusCode).toBe(404);
        const res2 = await rateLimitedApp.inject({ method: 'GET', url: '/api/jobs/test-rate-2' });
        expect(res2.statusCode).toBe(404);
        const res3 = await rateLimitedApp.inject({ method: 'GET', url: '/api/jobs/test-rate-3' });
        expect(res3.statusCode).toBe(429);
        expect(res3.headers['retry-after']).toBeDefined();
        expect(res3.json().error).toBe('RATE_LIMIT');
        expect(typeof res3.json().retryAfter).toBe('number');
        // Verify /health is exempt and still returns 200
        const healthRes = await rateLimitedApp.inject({ method: 'GET', url: '/health' });
        expect(healthRes.statusCode).toBe(200);
      } finally {
        await rateLimitedApp.close();
      }
    } finally {
      if (prevLimit !== undefined) {
        process.env.RATE_LIMIT_GLOBAL_MAX = prevLimit;
      } else {
        delete process.env.RATE_LIMIT_GLOBAL_MAX;
      }
    }
  });

  it('POST /api/import/pgn parses pasted and uploaded PGNs with valid, unsupported variant, and unparseable states', async () => {
    const pgn = `[Event "Game 1"]
[White "W1"]
[Black "B1"]
[Result "1-0"]
1. e4 e5 1-0

[Event "Game 2"]
[Variant "Atomic"]
[White "W2"]
[Black "B2"]
[Result "0-1"]
1. Nf3 0-1

[Event "Game 3"]
[White "W3"]
[Black "B3"]
[Result "*"]
1. e4 e5 2. Qh5 Ke7 3. Ke8 *`;

    const res = await app.inject({
      method: 'POST',
      url: '/api/import/pgn',
      payload: { pgn },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.games).toHaveLength(3);
    expect(body.games[0].parseStatus).toBe('valid');
    expect(body.games[1].parseStatus).toBe('unsupported variant');
    expect(body.games[1].errorCode).toBe('UNSUPPORTED_VARIANT');
    expect(body.games[2].parseStatus).toBe('unparseable');
    expect(body.games[2].errorCode).toBe('INVALID_PGN');
  });
});

describe('Real Network Import Tests (RUN_NETWORK_TESTS=1 only)', () => {
  const isNetworkEnabled = process.env.RUN_NETWORK_TESTS?.trim() === '1';

  beforeAll(() => {
    if (!isNetworkEnabled) {
      console.log('SKIPPING NETWORK TESTS: RUN_NETWORK_TESTS is not set to 1');
    }
  });

  it.runIf(isNetworkEnabled)('real-network through server routes: lichess and chesscom', async () => {
    delete process.env.LICHESS_BASE_URL;
    delete process.env.CHESSCOM_BASE_URL;
    delete process.env.IMPORT_MAX_BYTES;
    delete process.env.IMPORT_TIMEOUT_MS;
    resetDefaultRegistry();

    const netApp = await buildApp();
    try {
      const res1 = await netApp.inject({
        method: 'GET',
        url: '/api/import/lichess/thibault/games?max=1',
      });
      expect(res1.statusCode).toBe(200);
      const json1 = JSON.parse(res1.body);
      expect(json1.games.length).toBeGreaterThanOrEqual(1);
      expect(json1.games[0].parseStatus).toBe('valid');

      const res2 = await netApp.inject({
        method: 'GET',
        url: '/api/import/chesscom/erik/archives',
      });
      expect(res2.statusCode).toBe(200);
      const json2 = JSON.parse(res2.body);
      expect(Array.isArray(json2.archives)).toBe(true);

      const res3 = await netApp.inject({
        method: 'GET',
        url: '/api/import/chesscom/erik/games?year=2024&month=1',
      });
      expect(res3.statusCode).toBe(200);
      const json3 = JSON.parse(res3.body);
      expect(json3.games.length).toBeGreaterThanOrEqual(1);
      expect(json3.games[0].parseStatus).toBe('valid');
    } finally {
      await netApp.close();
    }
  }, 30000);
});

