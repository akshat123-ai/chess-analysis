# Stage 9 Evidence

## S0.1 Audit Evidence (Before & After Upgrade)

### 1. `pnpm audit` Before Upgrade (Next.js 16.3.6)
```
8 vulnerabilities found
Severity: 2 low | 4 moderate | 2 high

Advisories:
1. source-map-js (high): event-loop denial of service through indexed source-map section offsets (GHSA-68fv-2mgg-jv7q)
2. next (moderate): Pending `use cache` fill can leak Draft Mode content (GHSA-3w37-wq28-93x7)
3. next (moderate): Cache poisoning of SSG and ISR pages (GHSA-4jqv-mc3x-m676)
4. next (low): Information disclosure in development server MCP endpoint (GHSA-39w2-rjm5-chcv)
5. next (moderate): Information disclosure in App Router metadata image routes (GHSA-f87g-xv8r-7p7x)
6. next (moderate): Cache poisoning in SSG/ISR rendering (GHSA-mcj8-r9mp-w47p)
7. next (high): SSRF in Image Optimization (GHSA-cjq9-62q9-8jv4)
8. esbuild (low): Arbitrary file read when running dev server on Windows (GHSA-g7r4-m6w7-qqqr)
```

### 2. `pnpm audit --prod` Before Upgrade (Next.js 16.3.6)
```
7 vulnerabilities found
Severity: 1 low | 4 moderate | 2 high
(6 Next.js advisories + 1 source-map-js advisory)
```

### 3. Upgrading Next.js to Fixed Version
- Target major: Next 16
- Upgraded `next` in `apps/web/package.json` to `16.4.0` (all 6 Next.js advisories fixed in `>=16.3.8`).
- `eslint-config-next`: Not present in dependencies.

### 4. `pnpm audit` After Upgrade (Next.js 16.4.0)
```
┌─────────────────────┬──────────────────────────────────────────────────────────────────────────────────────────────┐
│ high                │ source-map-js allows event-loop denial of service through indexed source-map section offsets │
├─────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────┤
│ Package             │ source-map-js                                                                                │
├─────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────┤
│ Vulnerable versions │ >=1.0.0 <1.2.2                                                                               │
├─────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────┤
│ Patched versions    │ >=1.2.2                                                                                      │
├─────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────┤
│ Paths               │ packages__core>tsup>postcss-load-config>postcss>source-map-js                                │
│                     │                                                                                              │
│                     │ packages__core>tsup>postcss>source-map-js                                                    │
│                     │                                                                                              │
│                     │ packages__core>vitest>vite>postcss>source-map-js                                             │
├─────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────┤
│ More info           │ https://github.com/advisories/GHSA-68fv-2mgg-jv7q                                            │
└─────────────────────┴──────────────────────────────────────────────────────────────────────────────────────────────┘
┌─────────────────────┬───────────────────────────────────────────────────────────────────────────────────┐
│ low                 │ esbuild allows arbitrary file read when running the development server on Windows │
├─────────────────────┼───────────────────────────────────────────────────────────────────────────────────┤
│ Package             │ esbuild                                                                           │
├─────────────────────┼───────────────────────────────────────────────────────────────────────────────────┤
│ Vulnerable versions │ >=0.27.3 <0.28.1                                                                  │
├─────────────────────┼───────────────────────────────────────────────────────────────────────────────────┤
│ Patched versions    │ >=0.28.1                                                                          │
├─────────────────────┼───────────────────────────────────────────────────────────────────────────────────┤
│ Paths               │ packages__core>tsup>bundle-require>esbuild                                        │
│                     │                                                                                   │
│                     │ packages__core>tsup>esbuild                                                       │
│                     │                                                                                   │
│                     │ packages__core>vitest>vite>esbuild                                                │
├─────────────────────┼───────────────────────────────────────────────────────────────────────────────────┤
│ More info           │ https://github.com/advisories/GHSA-g7r4-m6w7-qqqr                                 │
└─────────────────────┴───────────────────────────────────────────────────────────────────────────────────┘
2 vulnerabilities found
Severity: 1 low | 1 high
```

### 5. `pnpm audit --prod` After Upgrade
```
┌─────────────────────┬──────────────────────────────────────────────────────────────────────────────────────────────┐
│ high                │ source-map-js allows event-loop denial of service through indexed source-map section offsets │
├─────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────┤
│ Package             │ source-map-js                                                                                │
├─────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────┤
│ Vulnerable versions │ >=1.0.0 <1.2.2                                                                               │
├─────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────┤
│ Patched versions    │ >=1.2.2                                                                                      │
├─────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────┤
│ Paths               │ apps__web>next>postcss>source-map-js                                                         │
├─────────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────┤
│ More info           │ https://github.com/advisories/GHSA-68fv-2mgg-jv7q                                            │
└─────────────────────┴──────────────────────────────────────────────────────────────────────────────────────────────┘
1 vulnerabilities found
Severity: 1 high
```

### 6. Image Optimization Exposure Proof (`next/image` grep & Next Config)
- **Grep for `next/image`:**
```
$ git grep "next/image" apps/web
(0 results found)
```
- **Next config (`apps/web/next.config.ts`):**
```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@chess/core'],
  images: {
    unoptimized: true,
  },
  env: {
    NEXT_PUBLIC_E2E: process.env.NEXT_PUBLIC_E2E || '',
  },
};

export default nextConfig;
```

### 7. Dependency Trees for Open Tooling Advisories
- `pnpm why source-map-js`:
```
source-map-js@1.2.1
├─┬ css-tree@3.2.1
│ └─┬ @asamuzakjp/dom-selector@9.2.2
│   └─┬ jsdom@30.1.1
│     ├── @chess/web@0.0.0 (devDependencies)
│     └── vitest@5.0.2 (devDependencies)
├─┬ postcss@8.5.23
│ └─┬ next@16.4.0
│   └── @chess/web@0.0.0 (dependencies)
└─┬ postcss@8.5.28
  ├─┬ postcss-load-config@6.0.1
  │ └─┬ tsup@8.5.1
  │   └── @chess/core@0.0.0 (devDependencies)
  └── vite@8.3.1 (devDependencies)
```
- `pnpm why esbuild`:
```
esbuild@0.27.7
├─┬ bundle-require@5.1.0
│ └─┬ tsup@8.5.1
│   └── @chess/core@0.0.0 (devDependencies)
└── vite@8.3.1 (devDependencies)
```
- Both `source-map-js` and `esbuild` are build/test toolchain dependencies; neither processes untrusted runtime network input.
- Revisit date logged in `docs/SECURITY.md`: **2026-11-15**.

## S0.2 Token Safety Test with Real Logger Config

### 1. Production Logger Config (`apps/server/src/app.ts`)
```ts
export const PRODUCTION_LOGGER_REDACT = [
  'req.headers.authorization',
  'req.headers.cookie',
  'headers.authorization',
  'headers.cookie',
  'authorization',
  'cookie',
  'token',
  'LICHESS_TOKEN',
];

export function getProductionLoggerConfig(overrides: Record<string, any> = {}) {
  return {
    level: process.env.LOG_LEVEL || 'info',
    redact: [...PRODUCTION_LOGGER_REDACT],
    ...overrides,
  };
}
```
When `buildApp` is called with custom logger options, it automatically merges with `getProductionLoggerConfig()`, preserving the real redaction configuration while allowing stream and level overrides.

### 2. Updated Token Safety Test (`apps/server/test/importers.test.ts`)
```ts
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
    const tokenApp = await buildApp(undefined, {
      logger: {
        stream: logWritable,
        level: 'debug',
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
```

### 3. Failure Mode Verification (Proof Test Can Fail)
Temporarily added an unredacted log statement (`request.log.info({ leakedToken: process.env.LICHESS_TOKEN }, 'Testing failure leak')`) to verify that the test fails immediately:
```
 FAIL  test/importers.test.ts > Importers with local fake upstream > token safety: sets LICHESS_TOKEN, captures every response body and log line, asserting token never appears in either and upstream receives Authorization only when configured
AssertionError: expected '{"level":30,"time":1791633091697,"pid…' not to contain 'lip_superSecretLichessToken98765'

- Expected
+ Received

- lip_superSecretLichessToken98765
+ {"level":30,"time":1791633091697,"pid":28232,"hostname":"AKSHAT-PC","reqId":"req-1","leakedToken":"lip_superSecretLichessToken98765","msg":"Testing failure leak"}

 ❯ test/importers.test.ts:560:29
    558|       expect(capturedLogs.length).toBeGreaterThan(0);
    559|       for (const logLine of capturedLogs) {
    560|         expect(logLine).not.toContain(SECRET_TOKEN);
       |                             ^
```

### 4. Passing Execution Output (After Revert)
```
$ pnpm --filter @chess/server exec vitest run test/importers.test.ts -t "token safety"

 RUN  v5.0.2 D:/app/chess engine/apps/server

 ✓ test/importers.test.ts (29 tests | 28 skipped) 766ms
   ✓ Importers with local fake upstream (19)
     ✓ token safety: sets LICHESS_TOKEN, captures every response body and log line, asserting token never appears in either and upstream receives Authorization only when configured 757ms

 Test Files  1 passed (1)
      Tests  1 passed | 28 skipped (29)
   Start at  17:21:42
   Duration  1.41s
```

## S0.3 Real-Network Run Through Our Own Importer Routes

### 1. Script Execution Output (`scripts/real-network.mjs` via Server Routes)
```
$ pnpm exec tsx scripts/real-network.mjs

--- Real Network Test Through Server Routes (Lichess & Chess.com) ---

[1] GET /api/import/lichess/thibault/games?max=1
{"level":30,"time":1791634414851,"pid":748,"hostname":"AKSHAT-PC","reqId":"req-1","req":{"method":"GET","url":"/api/import/lichess/thibault/games?max=1","host":"localhost:80","remoteAddress":"127.0.0.1"},"msg":"incoming request"}
{"level":30,"time":1791634415412,"pid":748,"hostname":"AKSHAT-PC","reqId":"req-1","res":{"statusCode":200},"responseTime":560.4222,"msg":"request completed"}
HTTP Status: 200
Game Count: 1
Sample Game Summary:
  ID: HK6LnPBQ
  White: PABLO_CALCATERRA (1726)
  Black: thibault (1755)
  Result: 1-0
  Parse Status: valid
  Time Control: 300+3
  Source URL: https://lichess.org/HK6LnPBQ
  Has PGN text: true (length: 2356)

[2] GET /api/import/chesscom/erik/archives
{"level":30,"time":1791634415414,"pid":748,"hostname":"AKSHAT-PC","reqId":"req-2","req":{"method":"GET","url":"/api/import/chesscom/erik/archives","host":"localhost:80","remoteAddress":"127.0.0.1"},"msg":"incoming request"}
{"level":30,"time":1791634415591,"pid":748,"hostname":"AKSHAT-PC","reqId":"req-2","res":{"statusCode":200},"responseTime":177.45720000000006,"msg":"request completed"}
HTTP Status: 200
Archives Count: 232
First 3 Archives: [
  {
    year: 2026,
    month: 10,
    url: 'https://api.chess.com/pub/player/erik/games/2026/10'
  },
  {
    year: 2026,
    month: 9,
    url: 'https://api.chess.com/pub/player/erik/games/2026/09'
  },
  {
    year: 2026,
    month: 8,
    url: 'https://api.chess.com/pub/player/erik/games/2026/08'
  }
]
Latest Archive: {
  year: 2007,
  month: 7,
  url: 'https://api.chess.com/pub/player/erik/games/2007/07'
}

[3] GET /api/import/chesscom/erik/games?year=2024&month=1
{"level":30,"time":1791634415592,"pid":748,"hostname":"AKSHAT-PC","reqId":"req-3","req":{"method":"GET","url":"/api/import/chesscom/erik/games?year=2024&month=1","host":"localhost:80","remoteAddress":"127.0.0.1"},"msg":"incoming request"}
{"level":30,"time":1791634416603,"pid":748,"hostname":"AKSHAT-PC","reqId":"req-3","res":{"statusCode":200},"responseTime":1011.1960999999999,"msg":"request completed"}
HTTP Status: 200
Game Count: 50
Sample Game Summary:
  ID: 100491146681
  White: eperjust (1708)
  Black: erik (1733)
  Result: 1-0
  Parse Status: valid
  Time Control: 60+1
  Source URL: https://www.chess.com/game/live/100491146681
  Has PGN text: true (length: 1992)
```

### 2. Test Execution Output (When `RUN_NETWORK_TESTS=1`)
```
$ cmd /c "set RUN_NETWORK_TESTS=1&& pnpm --filter @chess/server exec vitest run test/importers.test.ts -t real-network"

 RUN  v5.0.2 D:/app/chess engine/apps/server

 ✓ test/importers.test.ts (30 tests | 29 skipped) 3121ms
   ✓ Real Network Import Tests (RUN_NETWORK_TESTS=1 only) (1)
     ✓ real-network through server routes: lichess and chesscom 3118ms

 Test Files  1 passed (1)
      Tests  1 passed | 29 skipped (30)
   Start at  17:43:16
   Duration  3.73s
```

### 3. Loud Skip Verification (When `RUN_NETWORK_TESTS` is Not Set)
```
$ pnpm --filter @chess/server exec vitest run test/importers.test.ts -t "real-network"

 RUN  v5.0.2 D:/app/chess engine/apps/server

 ↓ test/importers.test.ts (30 tests | 30 skipped)

 Test Files  1 skipped (1)
      Tests  30 skipped (30)
```

### 4. Differences from Documented Behavior in `docs/IMPORTERS.md`
**None.** Live routes matched `docs/IMPORTERS.md` specifications in all aspects:
- Lichess `/api/import/lichess/:username/games`: Status 200, NDJSON/PGN parsed cleanly with full game summary metadata and `parseStatus: 'valid'`.
- Chess.com `/api/import/chesscom/:username/archives`: Status 200, returns complete chronological array of monthly archive URLs.
- Chess.com `/api/import/chesscom/:username/games`: Status 200, parsed monthly archive games array into standard `GameSummary[]` objects with `parseStatus: 'valid'`.

## S0.4 Import E2E Hardening

### 1. Hardened E2E Test (`apps/web/test/import.spec.ts`)
```ts
import { test, expect } from './fixtures';
import http from 'http';
import { buildApp, disposePool } from '../../server/src/app';
import { resetDefaultRegistry } from '../../server/src/importers';
import fixtures from '../../../tests/reference/fixtures.json';

const FAKE_UPSTREAM_PORT = 3099;
const SERVER_PORT = 3001;

interface UpstreamRequest {
  url: string;
  method: string;
  headers: http.IncomingHttpHeaders;
}

let fakeUpstreamServer: http.Server | null = null;
let backendServer: any = null;
const upstreamRequests: UpstreamRequest[] = [];

test.describe('Import Tab & Platform Ingestion E2E', () => {
  test.beforeAll(async () => {
    upstreamRequests.length = 0;

    // 1. Start fake upstream HTTP server
    fakeUpstreamServer = http.createServer((req, res) => {
      upstreamRequests.push({
        url: req.url || '/',
        method: req.method || 'GET',
        headers: req.headers,
      });

      const url = new URL(req.url || '/', `http://127.0.0.1:${FAKE_UPSTREAM_PORT}`);

      if (url.pathname.includes('rate_limited_user')) {
        res.writeHead(429, {
          'Content-Type': 'text/plain',
          'Retry-After': '5',
        });
        res.end('Rate limit exceeded. Please wait.');
        return;
      }

      if (url.pathname.startsWith('/api/games/user/')) {
        // Return 2 games: Game 1 normal, Game 2 Chess960
        const pgnData = `[Event "Live Chess 1"]
[Site "lichess.org"]
[Date "2025.01.01"]
[White "Alice"]
[Black "Bob"]
[Result "1-0"]
[TimeControl "300+0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 1-0

[Event "Chess960 Match"]
[Site "lichess.org"]
[Date "2025.01.02"]
[White "Charlie"]
[Black "Dave"]
[Result "1/2-1/2"]
[Variant "Chess960"]
[TimeControl "180+2"]

1. e4 e5 1/2-1/2
`;
        res.writeHead(200, { 'Content-Type': 'application/x-chess-pgn' });
        res.end(pgnData);
        return;
      }

      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
    });

    await new Promise<void>((resolve, reject) => {
      fakeUpstreamServer?.listen(FAKE_UPSTREAM_PORT, '127.0.0.1', () => resolve());
      fakeUpstreamServer?.on('error', reject);
    });

    // 2. Point server importer config to fake upstream
    process.env.LICHESS_BASE_URL = `http://127.0.0.1:${FAKE_UPSTREAM_PORT}`;
    process.env.CHESSCOM_BASE_URL = `http://127.0.0.1:${FAKE_UPSTREAM_PORT}`;
    process.env.IMPORT_TIMEOUT_MS = '5000';
    resetDefaultRegistry();

    // 3. Start backend Fastify app (fail clearly on EADDRINUSE, do not swallow)
    backendServer = await buildApp();
    try {
      await backendServer.listen({ port: SERVER_PORT, host: '0.0.0.0' });
    } catch (e: any) {
      if (e.code === 'EADDRINUSE') {
        throw new Error(`Port ${SERVER_PORT} is already in use (EADDRINUSE). Ensure no existing server instance is running before launching E2E tests.`);
      }
      throw e;
    }
  });

  test.afterAll(async () => {
    if (backendServer) {
      await backendServer.close();
      await disposePool();
    }
    if (fakeUpstreamServer) {
      await new Promise<void>(resolve => fakeUpstreamServer?.close(() => resolve()));
    }
  });

  test('imports games, verifies FEN on normal game, checks variant badge, triggers rate-limit, and uses fallback upload', async ({ page }) => {
    test.setTimeout(90000);

    await page.goto('/');

    // 1. Open Import tab
    const importTabBtn = page.locator('[data-testid="tab-import"]');
    await expect(importTabBtn).toBeVisible();
    await importTabBtn.click();

    // Verify fallback panel is visible immediately
    await expect(page.locator('[data-testid="import-fallback-panel"]')).toBeVisible();

    // 2. Fetch games for user 'alice'
    await page.fill('[data-testid="import-username-input"]', 'alice');
    await page.click('[data-testid="fetch-games-btn"]');

    // Wait for games table to appear
    await expect(page.getByText('Found 2 games:')).toBeVisible();

    // 3. Verify Chess960 game has unsupported variant badge and no Load button
    await expect(page.locator('[data-testid="badge-unsupported"]')).toBeVisible();
    await expect(page.locator('[data-testid="load-game-lichess-alice-2"]')).not.toBeVisible();

    // 4. Load the normal game and check board FEN through visible fen-display input
    const loadGame1Btn = page.locator('button[data-testid^="load-game-"]').first();
    await expect(loadGame1Btn).toBeVisible();
    await loadGame1Btn.click();

    // Navigate to the end of the game
    await page.keyboard.press('End');

    // Verify board FEN through the visible [data-testid="fen-display"] input (not through the store)
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(
      'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4'
    );

    // 5. Analyze it and see evals arrive from real Stockfish
    await importTabBtn.click();
    const analyzeGame1Btn = page.locator('button[data-testid^="analyze-game-"]').first();
    await expect(analyzeGame1Btn).toBeVisible();

    // Click Analyze
    await analyzeGame1Btn.click();

    // Switch to Engine tab to observe live server evaluation
    await page.click('[data-testid="tab-engine"]');

    // Expect status line to show analysis running or done
    await expect(page.locator('[data-testid="engine-status-line"]')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('[data-testid="engine-status-line"]')).toHaveText(
      /(quick pass|deep pass|done)/,
      { timeout: 30000 }
    );

    // Assert evals arrived via UI elements (the eval bar label and at least one analysis row), not evaluationsByFen
    await expect(page.locator('[data-testid="eval-bar-label"]')).not.toHaveText('0.0', { timeout: 30000 });
    await expect(page.locator('[data-testid="eval-bar-label"]')).toHaveText(/^[+-]?[0-9]/, { timeout: 30000 });

    await page.click('[data-testid="tab-analysis"]');
    await expect(page.locator('[data-testid="analysis-row-1"]')).toBeVisible({ timeout: 15000 });

    // 6. Trigger rate-limit state and see the countdown
    await importTabBtn.click();
    await page.fill('[data-testid="import-username-input"]', 'rate_limited_user');
    await page.click('[data-testid="fetch-games-btn"]');

    // Expect rate-limit alert and countdown
    await expect(page.locator('[data-testid="rate-limit-banner"]')).toBeVisible();
    await expect(page.locator('[data-testid="rate-limit-countdown"]')).toBeVisible();
    const countdownText = await page.locator('[data-testid="rate-limit-countdown"]').innerText();
    expect(countdownText).toMatch(/^[1-5]s$/);

    // 7. Use the fallback upload with fixture PGN (assert Opera fixture exists, no || fixtures[0] fallback)
    const operaFixture = (fixtures as any[]).find((f: any) => f.name && f.name.includes('Opera'));
    expect(operaFixture).toBeDefined();
    expect(operaFixture?.pgn).toBeDefined();
    const pgnContent = operaFixture!.pgn;

    await page.setInputFiles('[data-testid="fallback-file-input"]', {
      name: 'opera.pgn',
      mimeType: 'text/plain',
      buffer: Buffer.from(pgnContent),
    });

    // Wait for table to update with uploaded game
    await expect(page.getByText('Found 1 game:')).toBeVisible();
    await expect(page.locator('[data-testid="badge-valid"]')).toBeVisible();

    // 8. Assert fake upstream received expected requests (count > 0, expected path, User-Agent set)
    expect(upstreamRequests.length).toBeGreaterThan(0);
    const userGamesReq = upstreamRequests.find(r => r.url.includes('/api/games/user/alice'));
    expect(userGamesReq).toBeDefined();
    expect(userGamesReq?.headers['user-agent']).toBeDefined();
    expect(userGamesReq?.headers['user-agent']).toContain('ChessAnalysisApp');
  });
});
```

### 2. Playwright Test Result
```
$ pnpm --filter @chess/web exec playwright test test/import.spec.ts

Running 1 test using 1 worker

{"level":30,"time":1791634828948,"pid":20536,"hostname":"AKSHAT-PC","msg":"Server listening at http://127.0.0.1:3001"}
{"level":30,"time":1791634828948,"pid":20536,"hostname":"AKSHAT-PC","msg":"Server listening at http://192.168.144.1:3001"}
{"level":30,"time":1791634828948,"pid":20536,"hostname":"AKSHAT-PC","msg":"Server listening at http://169.254.97.193:3001"}
{"level":30,"time":1791634828948,"pid":20536,"hostname":"AKSHAT-PC","msg":"Server listening at http://192.168.29.102:3001"}
{"level":30,"time":1791634829387,"pid":20536,"hostname":"AKSHAT-PC","reqId":"req-1","req":{"method":"GET","url":"/api/import/lichess/alice/games?max=10","host":"localhost:3001","remoteAddress":"127.0.0.1","remotePort":58811},"msg":"incoming request"}
{"level":30,"time":1791634829422,"pid":20536,"hostname":"AKSHAT-PC","reqId":"req-1","res":{"statusCode":200},"responseTime":35.02469999999994,"msg":"request completed"}
{"level":30,"time":1791634829772,"pid":20536,"hostname":"AKSHAT-PC","reqId":"req-2","req":{"method":"OPTIONS","url":"/api/analyze-game","host":"localhost:3001","remoteAddress":"127.0.0.1","remotePort":58811},"msg":"incoming request"}
{"level":30,"time":1791634829773,"pid":20536,"hostname":"AKSHAT-PC","reqId":"req-2","res":{"statusCode":204},"responseTime":0.8974000000002889,"msg":"request completed"}
{"level":30,"time":1791634829774,"pid":20536,"hostname":"AKSHAT-PC","reqId":"req-3","req":{"method":"POST","url":"/api/analyze-game","host":"localhost:3001","remoteAddress":"127.0.0.1","remotePort":58811},"msg":"incoming request"}
{"level":30,"time":1791634829785,"pid":20536,"hostname":"AKSHAT-PC","reqId":"req-3","res":{"statusCode":200},"responseTime":9.995900000000347,"msg":"request completed"}
{"level":30,"time":1791634829790,"pid":20536,"hostname":"AKSHAT-PC","reqId":"req-4","req":{"method":"GET","url":"/api/jobs/7edd114f-6efb-46ce-b91b-aed7be9f5bd6/events","host":"localhost:3001","remoteAddress":"127.0.0.1","remotePort":58811},"msg":"incoming request"}
{"level":30,"time":1791634830117,"pid":20536,"hostname":"AKSHAT-PC","reqId":"req-5","req":{"method":"GET","url":"/api/import/lichess/rate_limited_user/games?max=10","host":"localhost:3001","remoteAddress":"127.0.0.1","remotePort":56797},"msg":"incoming request"}
{"level":30,"time":1791634834120,"pid":20536,"hostname":"AKSHAT-PC","reqId":"req-4","res":{"statusCode":200},"responseTime":4329.7943,"msg":"request completed"}
{"level":50,"time":1791634834128,"pid":20536,"hostname":"AKSHAT-PC","reqId":"req-5","err":"Upstream lichess rate limit exceeded. Retry after 5 seconds.","errorCode":"UPSTREAM_RATE_LIMITED","statusCode":429,"upstream":"lichess","msg":"Upstream import error occurred"}
{"level":30,"time":1791634834129,"pid":20536,"hostname":"AKSHAT-PC","reqId":"req-5","res":{"statusCode":429},"responseTime":4011.6072999999997,"msg":"request completed"}
{"level":30,"time":1791634834680,"pid":20536,"hostname":"AKSHAT-PC","reqId":"req-6","req":{"method":"OPTIONS","url":"/api/import/pgn","host":"localhost:3001","remoteAddress":"127.0.0.1","remotePort":56797},"msg":"incoming request"}
{"level":30,"time":1791634834681,"pid":20536,"hostname":"AKSHAT-PC","reqId":"req-6","res":{"statusCode":204},"responseTime":0.41679999999996653,"msg":"request completed"}
{"level":30,"time":1791634834681,"pid":20536,"hostname":"AKSHAT-PC","reqId":"req-7","req":{"method":"POST","url":"/api/import/pgn","host":"localhost:3001","remoteAddress":"127.0.0.1","remotePort":56797},"msg":"incoming request"}
{"level":30,"time":1791634834692,"pid":20536,"hostname":"AKSHAT-PC","reqId":"req-7","res":{"statusCode":200},"responseTime":10.667599999999766,"msg":"request completed"}
  ok 1 [chromium] › test\import.spec.ts:108:7 › Import Tab & Platform Ingestion E2E › imports games, verifies FEN on normal game, checks variant badge, triggers rate-limit, and uses fallback upload (5.7s)

  1 passed (13.5s)
```

## S0.5 Stop Test Not Vacuous

### 1. Updated Live-Analysis Stop Test (`apps/web/test/analysis.spec.ts`)
```ts
    // 4. Assert: Stop halts updates (Q7)
    await page.click('[data-testid="tab-engine"]');

    // Assert __liveWasmMsgCount is a number and greater than 0 before pressing Stop
    const msgCountBeforeStop = await page.evaluate(() => (window as any).__liveWasmMsgCount);
    expect(typeof msgCountBeforeStop).toBe('number');
    expect(msgCountBeforeStop).toBeGreaterThan(0);

    const stopBtn = page.locator('[data-testid="stop-live-wasm-btn"]');
    await stopBtn.click();
    await expect(page.locator('[data-testid="start-live-wasm-btn"]')).toBeVisible();

    // Record depth text, eval text, and message counter exposed when NEXT_PUBLIC_E2E === '1'
    const depthAfterStop = await page.locator('[data-testid="live-wasm-depth"]').textContent();
    const evalAfterStop = await page.locator('[data-testid="live-wasm-eval"]').textContent();
    expect(depthAfterStop).toBeTruthy();
    expect(evalAfterStop).toBeTruthy();
    const msgCountAfterStop = await page.evaluate(() => (window as any).__liveWasmMsgCount);
    expect(typeof msgCountAfterStop).toBe('number');
    expect(msgCountAfterStop).toBeGreaterThanOrEqual(msgCountBeforeStop);

    // Wait 1.5 s
    await page.waitForTimeout(1500);

    // Assert depth and eval text did not change
    await expect(page.locator('[data-testid="live-wasm-depth"]')).toHaveText(depthAfterStop!);
    await expect(page.locator('[data-testid="live-wasm-eval"]')).toHaveText(evalAfterStop!);

    // Assert no new WASM worker messages arrived after 1.5 s (unchanged)
    const msgCountLater = await page.evaluate(() => (window as any).__liveWasmMsgCount);
    expect(msgCountLater).toBe(msgCountAfterStop);
```

### 2. Playwright Test Output
```
$ pnpm --filter @chess/web exec playwright test test/analysis.spec.ts -g "live analysis"

Running 1 test using 1 worker

{"level":30,"time":1791634969968,"pid":29440,"hostname":"AKSHAT-PC","msg":"Server listening at http://127.0.0.1:3001"}
{"level":30,"time":1791634969968,"pid":29440,"hostname":"AKSHAT-PC","msg":"Server listening at http://192.168.144.1:3001"}
{"level":30,"time":1791634969968,"pid":29440,"hostname":"AKSHAT-PC","msg":"Server listening at http://169.254.97.193:3001"}
{"level":30,"time":1791634969968,"pid":29440,"hostname":"AKSHAT-PC","msg":"Server listening at http://192.168.29.102:3001"}
  ok 1 [chromium] › test\analysis.spec.ts:258:7 › Opera Game Real Server Analysis (D7b) › live analysis (2.3s)

  1 passed (10.3s)
```

### 3. Playwright WebServer Configuration (`apps/web/playwright.config.ts`)
The `NEXT_PUBLIC_E2E` flag is set exclusively for the test webServer build environment:
```ts
  webServer: {
    command: 'pnpm run build && pnpm run start',
    url: 'http://localhost:3000',
    timeout: 120000,
    reuseExistingServer: !process.env.CI,
    env: {
      NEXT_PUBLIC_E2E: '1',
    },
  }
```

### 4. Production Build Grep Proof (`apps/web/.next/static`)
Running a normal production build (`pnpm --filter @chess/web run build`) with default unset `NEXT_PUBLIC_E2E`:
```
$ git grep --no-index "__liveWasmMsgCount" apps/web/.next/static
(0 matches)

$ git grep --no-index "useChessStore" apps/web/.next/static
(0 matches)

$ powershell -Command "Get-ChildItem -Path apps/web/.next/static -Recurse -File | Select-String -Pattern '__liveWasmMsgCount', 'useChessStore'"
(0 matches)
```
Neither `window.__liveWasmMsgCount` nor `window.useChessStore` leaks into normal production builds.

## S0.6 Docs and Evidence Corrections

### 1. Opera Ply 29 Correction (`15.Bxd7+`, not `15.Qb3`)
- Corrected move notation in `scripts/q4-analysis.ts`:
  - `label: 'Opera ply 29 (15.Bxd7+)'`
- Corrected historical evidence tables in `docs/STAGE8B_EVIDENCE.md` and `docs/STAGE8C_EVIDENCE.md`:
  - `| Opera ply 29 (15.Bxd7+) | 15. Bxd7+ (b5d7) | ... |`
- Verified `docs/CLASSIFICATION.md` lines 199-201 already document `15. Bxd7+` correctly.

### 2. Render-Time Note Added to `docs/PROGRESS.md`
Added to Stage 8 Part 0 in `docs/PROGRESS.md`:
> Note on Render-Time Measurements: The Stage 7 render-time regression (36.5 ms and 54.6 ms) did not reproduce when re-running commit `b488e1f` three times (paint p95 about 19 ms), so paint timings are noise-dominated by the display refresh and the render counters and long-task counts are the real signals. Raw outputs of the three runs for both commits are preserved under `docs/history/perf/`.

### 3. Preserved Raw Outputs under `docs/history/perf/`
Saved complete, verbatim raw test run outputs:
- `docs/history/perf/b488e1f.txt`: All 3 runs of 1000-ply and Opera benchmarks on commit `b488e1f`.
- `docs/history/perf/head.txt`: All 3 runs of 1000-ply and Opera benchmarks on commit `HEAD`.






