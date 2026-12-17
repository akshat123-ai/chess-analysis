import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import http from 'http';
import { buildApp, disposePool } from '../src/app';
import { SafeFetcher } from '../src/importers/fetcher';
import { getErrorReporter, setErrorReporter, ErrorReporter } from '../src/errorReporter';

// Distinct FENs so every upstream-response test gets a unique cache key and a clean
// entry in the fake upstream request log (the running app's explorer cache is an
// analysis-type backend, so the explorer cache is a no-op here — upstream is hit every time).
const FEN_A = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'; // masters valid
const FEN_B = 'r1bqkb1r/pppp1ppp/2n5/4p3/2B1n3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 0 1'; // lichess + speeds
const FEN_M = 'r1bqk2r/pppp1ppp/2n5/3np3/2B5/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 2'; // masters (no speeds forwarded)
const FEN_T = 'r1b2rk1/pp1nqppp/2p1pn2/3p4/2PP4/2NBPN2/PP3PPP/R2Q1RK1 w - - 0 10'; // token injection
const FEN_R429 = 'r2q1rk1/ppp2ppp/2np1n2/2b1p3/2B1P1b1/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 1 8'; // 429 → 200
const FEN_R429r = 'r1bqk2r/ppp2ppp/2n5/3np3/1bB5/2NP1N2/PPP2PPP/R1BQK2R w KQkq - 0 7'; // repeated 429
const FEN_401 = 'r3r1k1/pp3ppp/2p5/3p4/3q4/1P2P3/P4PPP/R3R1K1 w - - 0 20'; // 401
const FEN_403 = 'r2qk2r/ppp2ppp/2n1bn2/2bpp3/4P3/2PP1N2/PP1NBPPP/R1BQK2R w KQkq - 3 7'; // 403
const FEN_5XX = 'r1bq1rk1/pp2ppbp/2np1np1/8/3NP3/2N1BP2/PPP3PP/R3R1K1 w - - 0 7'; // 5xx
const FEN_TO = 'r1b2rk1/pp1nqppp/2p1pn2/3p4/2PP4/2NBPN2/PP3PPP/R2Q1RK1 b - - 0 10'; // timeout
const FEN_OS = 'r2qkb1r/pp1n1ppp/2p1pn2/3p4/2PP4/2NBPN2/PP3PPP/R1BQK2R b KQkq - 3 7'; // oversized
const FEN_ERR = 'r1b1kb1r/pppp1ppp/5q2/4n3/3QP3/2N5/PPP2PPP/R1BQ1RK1 w KQkq - 1 8'; // error reporter capture

// A canned Lichess explorer payload (subset of the real response schema).
const validExplorer = () =>
  JSON.stringify({
    white: 1200,
    draws: 300,
    black: 900,
    opening: { eco: 'B20', name: 'Sicilian Defense' },
    moves: [
      { uci: 'e2e4', san: 'e4', white: 120, draws: 30, black: 90, averageRating: 2510, eco: 'B20' },
      { uci: 'd2d4', san: 'd4', white: 110, draws: 35, black: 95, averageRating: 2480 },
      { uci: 'c2c4', san: 'c4', white: 100, draws: 40, black: 100, averageRating: 2450 },
    ],
    topGames: [],
    recentGames: [],
  });

describe('GET /api/explorer — validation & integration (fake upstream)', () => {
  let fakeServer: http.Server;
  let fakeHost: string;
  let app: any;
  let requestLog: Array<{ method: string; url: string; headers: http.IncomingHttpHeaders }> = [];
  let responseHandler: (req: http.IncomingMessage, res: http.ServerResponse) => void;

  beforeAll(async () => {
    responseHandler = (req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(validExplorer());
    };

    fakeServer = http.createServer((req, res) => {
      requestLog.push({ method: req.method || '', url: req.url || '', headers: req.headers });
      responseHandler(req, res);
    });

    await new Promise<void>((resolve) => {
      fakeServer.listen(0, '127.0.0.1', () => {
        const addr = fakeServer.address() as { port: number };
        fakeHost = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    // Point the explorer proxy at the fake host. Keep the byte cap small so the
    // oversized test trips, timeout short, and disable SafeFetcher's in-memory
    // cache (TTL 0) so every request deterministically reaches the fake upstream.
    process.env.EXPLORER_BASE_URL = fakeHost;
    process.env.IMPORT_TIMEOUT_MS = '1500';
    process.env.IMPORT_MAX_BYTES = '2048';
    process.env.IMPORT_CACHE_TTL_MS = '0';
    process.env.IMPORT_USER_AGENT = 'ChessExplorerTest/1.0';

    app = await buildApp();
  });

  beforeEach(() => {
    requestLog = [];
    SafeFetcher.getInstance().reset();
    delete process.env.LICHESS_TOKEN;
    // Default to a valid 200 so any request that reaches upstream succeeds unless
    // the test overrides responseHandler.
    responseHandler = (req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(validExplorer());
    };
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => fakeServer.close(() => resolve()));
    await app.close();
    await disposePool();
  });

  // --- Request validation (rejected before the fetcher is ever called) ---

  it('missing fen returns 400 INVALID_REQUEST', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/explorer?db=masters',
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_REQUEST');
    expect(requestLog).toHaveLength(0); // upstream never contacted
  });

  it('empty fen returns 400 INVALID_REQUEST (Zod min(1))', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/explorer?fen=&db=masters`,
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_REQUEST');
  });

  it('invalid db value returns 400 INVALID_REQUEST (enum violation)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/explorer?fen=${encodeURIComponent(FEN_A)}&db=fish`,
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_REQUEST');
  });

  it('moves below range returns 400 INVALID_REQUEST', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/explorer?fen=${encodeURIComponent(FEN_A)}&db=masters&moves=0`,
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_REQUEST');
  });

  it('moves above range returns 400 INVALID_REQUEST', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/explorer?fen=${encodeURIComponent(FEN_A)}&db=masters&moves=51`,
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_REQUEST');
  });

  it('topGames above range returns 400 INVALID_REQUEST', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/explorer?fen=${encodeURIComponent(FEN_A)}&db=masters&topGames=16`,
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_REQUEST');
  });

  it('unknown query params are rejected (strict schema)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/explorer?fen=${encodeURIComponent(FEN_A)}&db=masters&bogus=1`,
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_REQUEST');
  });

  // --- Integration with the fake upstream ---

  it('valid masters request returns 200 with a moves array (white/draws/black/san/uci/averageRating)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/explorer?fen=${encodeURIComponent(FEN_A)}&db=masters&moves=20&topGames=4`,
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(Array.isArray(body.moves)).toBe(true);
    expect(body.moves[0]).toMatchObject({ san: 'e4', uci: 'e2e4', white: 120, draws: 30, black: 90, averageRating: 2510 });
    expect(body.opening.eco).toBe('B20');
    // Exactly one upstream call, against /masters
    expect(requestLog).toHaveLength(1);
    expect(requestLog[0].url).toContain('/masters');
    expect(requestLog[0].url).toContain('fen=');
  });

  it('valid lichess request with speeds forwards the speeds param to upstream', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/explorer?fen=${encodeURIComponent(FEN_B)}&db=lichess&speeds=blitz,rapid`,
    });
    expect(res.statusCode).toBe(200);
    expect(requestLog).toHaveLength(1);
    const upstreamUrl = new URL(`http://x${requestLog[0].url}`);
    expect(upstreamUrl.pathname).toBe('/lichess');
    expect(upstreamUrl.searchParams.get('speeds')).toBe('blitz,rapid');
    expect(upstreamUrl.searchParams.get('fen')).toBe(FEN_B);
  });

  it('masters request does not forward the speeds param (speeds only applies to lichess)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/explorer?fen=${encodeURIComponent(FEN_M)}&db=masters&speeds=blitz`,
    });
    expect(res.statusCode).toBe(200);
    const upstreamUrl = new URL(`http://x${requestLog[0].url}`);
    expect(upstreamUrl.pathname).toBe('/masters');
    expect(upstreamUrl.searchParams.get('speeds')).toBeNull();
  });

  it('injects Authorization: Bearer <token> only when LICHESS_TOKEN is configured', async () => {
    // Without a token: no Authorization header reaches upstream
    let res = await app.inject({
      method: 'GET',
      url: `/api/explorer?fen=${encodeURIComponent(FEN_T)}&db=masters`,
    });
    expect(res.statusCode).toBe(200);
    expect(requestLog[0].headers['authorization']).toBeUndefined();

    // With a token: Bearer header is sent
    process.env.LICHESS_TOKEN = 'lip_explorerSecret123';
    SafeFetcher.getInstance().reset();
    requestLog = [];
    res = await app.inject({
      method: 'GET',
      url: `/api/explorer?fen=${encodeURIComponent(FEN_T)}&db=masters`,
    });
    expect(res.statusCode).toBe(200);
    expect(requestLog[0].headers['authorization']).toBe('Bearer lip_explorerSecret123');
  });

  it('429 with Retry-After then success: route retries and returns 200', async () => {
    let calls = 0;
    responseHandler = (req, res) => {
      calls++;
      if (calls === 1) {
        res.writeHead(429, { 'Retry-After': '1', 'Content-Type': 'application/json' });
        res.end('{}');
      } else {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(validExplorer());
      }
    };

    const res = await app.inject({
      method: 'GET',
      url: `/api/explorer?fen=${encodeURIComponent(FEN_R429)}&db=masters`,
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().moves).toHaveLength(3);
    expect(calls).toBe(2); // one 429 then one 200
  }, 8000);

  it('repeated 429 returns 429 UPSTREAM_RATE_LIMITED with a Retry-After header', async () => {
    responseHandler = (req, res) => {
      res.writeHead(429, { 'Retry-After': '2', 'Content-Type': 'application/json' });
      res.end('{}');
    };

    const res = await app.inject({
      method: 'GET',
      url: `/api/explorer?fen=${encodeURIComponent(FEN_R429r)}&db=masters`,
    });
    expect(res.statusCode).toBe(429);
    expect(res.json().error).toBe('UPSTREAM_RATE_LIMITED');
    expect(res.headers['retry-after']).toBeDefined();
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
  }, 10000);

  it('401 from upstream returns 502 UPSTREAM_AUTH_FAILED', async () => {
    responseHandler = (req, res) => {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end('{}');
    };
    const res = await app.inject({
      method: 'GET',
      url: `/api/explorer?fen=${encodeURIComponent(FEN_401)}&db=masters`,
    });
    expect(res.statusCode).toBe(502);
    expect(res.json().error).toBe('UPSTREAM_AUTH_FAILED');
  });

  it('403 from upstream returns 502 UPSTREAM_AUTH_FAILED', async () => {
    responseHandler = (req, res) => {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end('{}');
    };
    const res = await app.inject({
      method: 'GET',
      url: `/api/explorer?fen=${encodeURIComponent(FEN_403)}&db=masters`,
    });
    expect(res.statusCode).toBe(502);
    expect(res.json().error).toBe('UPSTREAM_AUTH_FAILED');
  });

  it('5xx from upstream returns 502 UPSTREAM_UNAVAILABLE', async () => {
    responseHandler = (req, res) => {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end('{}');
    };
    const res = await app.inject({
      method: 'GET',
      url: `/api/explorer?fen=${encodeURIComponent(FEN_5XX)}&db=masters`,
    });
    expect(res.statusCode).toBe(502);
    expect(res.json().error).toBe('UPSTREAM_UNAVAILABLE');
  });

  it('upstream timeout returns 504 IMPORT_TIMEOUT', async () => {
    responseHandler = () => {
      // Never respond — the SafeFetcher aborts after IMPORT_TIMEOUT_MS (1500ms)
    };
    const res = await app.inject({
      method: 'GET',
      url: `/api/explorer?fen=${encodeURIComponent(FEN_TO)}&db=masters`,
    });
    expect(res.statusCode).toBe(504);
    expect(res.json().error).toBe('IMPORT_TIMEOUT');
  }, 8000);

  it('oversized response (over the byte cap) returns 413 IMPORT_TOO_LARGE', async () => {
    responseHandler = (req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      const chunk = 'a'.repeat(500);
      for (let i = 0; i < 10; i++) res.write(chunk); // 5000 bytes > 2048 cap
      res.end();
    };
    const res = await app.inject({
      method: 'GET',
      url: `/api/explorer?fen=${encodeURIComponent(FEN_OS)}&db=masters`,
    });
    expect(res.statusCode).toBe(413);
    expect(res.json().error).toBe('IMPORT_TOO_LARGE');
  });

  it('captures the exception via the error reporter for 5xx upstream failures', async () => {
    const captured: unknown[] = [];
    const recorder: ErrorReporter = {
      captureException: (err, ctx) => {
        captured.push({ err, ctx });
      },
    };
    const previous = getErrorReporter();
    setErrorReporter(recorder);
    try {
      responseHandler = (req, res) => {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end('{}');
      };
      const res = await app.inject({
        method: 'GET',
        url: `/api/explorer?fen=${encodeURIComponent(FEN_ERR)}&db=masters`,
      });
      expect(res.statusCode).toBe(502);
      expect(captured.length).toBeGreaterThanOrEqual(1);
      const firstErr = captured[0] as { err: { code?: string } };
      expect(firstErr.err.code).toBe('UPSTREAM_UNAVAILABLE');
    } finally {
      setErrorReporter(previous);
    }
  });
});

describe('GET /api/explorer — route rate limit (120/min)', () => {
  let app: any;

  beforeAll(async () => {
    // Keep the global limiter well above the per-route cap so only the 120/min
    // per-route limit trips on the 121st request.
    process.env.RATE_LIMIT_GLOBAL_MAX = '1000';
    app = await buildApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('allows 120 rapid requests then rate-limits the 121st', async () => {
    const codes: number[] = [];
    for (let i = 0; i < 120; i++) {
      // Invalid (no query) → 400, but still counted by the per-route limiter.
      codes.push((await app.inject({ method: 'GET', url: '/api/explorer' })).statusCode);
    }
    expect(codes).not.toContain(429);

    const r121 = await app.inject({ method: 'GET', url: '/api/explorer' });
    expect(r121.statusCode).toBe(429);
    expect(r121.headers['retry-after']).toBeDefined();
    expect(r121.json().error).toBe('RATE_LIMIT');
  }, 20000);
});

describe('GET /api/explorer — SafeFetcher unit mock', () => {
  let app: any;

  beforeAll(async () => {
    app = await buildApp();
  });

  afterAll(async () => {
    await app.close();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.LICHESS_TOKEN;
  });

  it('forwards fen, endpoint, expected content-type, and cacheKey to SafeFetcher', async () => {
    const spy = vi.spyOn(SafeFetcher.getInstance(), 'fetch').mockResolvedValue({
      text: validExplorer(),
      contentType: 'application/json',
    });

    const res = await app.inject({
      method: 'GET',
      url: `/api/explorer?fen=${encodeURIComponent(FEN_A)}&db=masters&moves=20&topGames=4`,
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().moves).toHaveLength(3);

    expect(spy).toHaveBeenCalledTimes(1);
    const arg = spy.mock.calls[0][0];
    expect(arg.upstreamName).toBe('lichess-explorer');
    expect(arg.expectedContentType).toBe('application/json');
    expect(arg.url).toContain('/masters');
    expect(arg.url).toContain('fen=');
    expect(arg.cacheKey).toBe(arg.url); // route caches by the full upstream URL
  });

  it('builds the Authorization header from LICHESS_TOKEN and sets the Accept header', async () => {
    process.env.LICHESS_TOKEN = 'lip_unitMockToken';
    const spy = vi.spyOn(SafeFetcher.getInstance(), 'fetch').mockResolvedValue({
      text: validExplorer(),
      contentType: 'application/json',
    });

    const res = await app.inject({
      method: 'GET',
      url: `/api/explorer?fen=${encodeURIComponent(FEN_B)}&db=lichess&speeds=bullet`,
    });
    expect(res.statusCode).toBe(200);

    const arg = spy.mock.calls[0][0];
    expect(arg.headers.Authorization).toBe('Bearer lip_unitMockToken');
    expect(arg.headers.Accept).toBe('application/json');
    expect(arg.url).toContain('/lichess');
    expect(arg.url).toContain('speeds=bullet');
  });
});
