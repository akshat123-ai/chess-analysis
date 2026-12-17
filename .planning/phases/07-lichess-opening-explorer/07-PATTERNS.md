# Phase 7: Lichess Opening Explorer - Pattern Map

**Mapped:** 2026-12-05
**Files analyzed:** 12 (5 new, 3 modified, 4 possibly modified)
**Analogs found:** 12 / 12

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `apps/server/src/routes/explorer.ts` | route | request-response | `apps/server/src/routes/play.ts` | exact |
| `apps/server/src/cache-backend.ts` (extension) | service | CRUD | `apps/server/src/cache-backend.ts` (SqlitePersistentCache) | exact |
| `apps/server/src/app.ts` | config | request-response | `apps/server/src/app.ts` (lines 450-451) | exact |
| `apps/server/src/config.ts` | config | CRUD | `apps/server/src/config.ts` (lines 38-40) | exact |
| `apps/server/src/importers/config.ts` | config | CRUD | `apps/server/src/importers/config.ts` (lines 14-25) | exact |
| `apps/web/src/components/OpeningExplorerPanel.tsx` | component | request-response | `apps/web/src/components/ImportTab.tsx` | exact |
| `apps/web/src/app/page.tsx` | route | request-response | `apps/web/src/app/page.tsx` (lines 46-49, 84-85) | exact |
| `apps/web/src/store/chessStore.ts` | store | event-driven | `apps/web/src/store/chessStore.ts` (lines 794-832) | role-match |
| `apps/server/test/explorer.test.ts` | test | request-response | `apps/server/test/play.test.ts` | exact |
| `apps/server/test/explorer-cache.test.ts` | test | CRUD | `apps/server/test/importers.test.ts` | exact |
| `apps/web/test/components/OpeningExplorerPanel.test.tsx` | test | request-response | `apps/web/test/components/ImportTab.test.tsx` | exact |
| `apps/web/test/e2e/explorer.spec.ts` | test | event-driven | `apps/web/test/e2e/phase6-review-mode.spec.ts` | exact |

---

## Pattern Assignments

### `apps/server/src/routes/explorer.ts` (route, request-response)

**Analog:** `apps/server/src/routes/play.ts`

**Imports pattern** (lines 1-6):
```typescript
import { FastifyInstance, FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { getPool } from '../app';
import { getErrorReporter } from '../errorReporter';
```

**Zod schema pattern** (lines 7-12):
```typescript
export const playMoveSchema = z.object({
  fen: z.string().min(1),
  strength: z.number().int().min(1320).max(3190),
  movetime: z.number().min(0.2).max(3000),
  depth: z.number().int().min(1).max(30).optional(),
}).strict();
```

**Route registration with rate limit** (lines 14-22):
```typescript
export const playRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.post('/api/play/move', {
    config: {
      rateLimit: {
        max: 120,
        timeWindow: 60000,
      },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
```

**Request validation** (lines 23-26):
```typescript
const parsed = playMoveSchema.safeParse(request.body);
if (!parsed.success) {
  return reply.status(400).send({ error: 'INVALID_REQUEST', details: parsed.error.issues });
}
```

**AbortController on connection close** (lines 74-79):
```typescript
const ac = new AbortController();
reply.raw.on('close', () => {
  if (!reply.raw.writableEnded) {
    ac.abort();
  }
});
```

**Error handling pattern** (lines 138-148):
```typescript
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
```

---

### `apps/server/src/cache-backend.ts` (extension for explorer cache) (service, CRUD)

**Analog:** `apps/server/src/cache-backend.ts` (SqlitePersistentCache class, lines 10-143)

**Class structure** (lines 10-31):
```typescript
export class SqlitePersistentCache implements PersistentCacheBackend {
  private db: DatabaseSync | null = null;
  private writeQueue: Array<{ key: string; value: AnalysisResult; timestamp: number }> = [];
  private processing: boolean = false;
  private readonly maxQueueSize = 5000;
  private readonly flushIntervalMs = 100;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly dbPath: string;
  private readonly isMemory: boolean;

  constructor(cacheDir: string) {
    this.isMemory = cacheDir === ':memory:';
    if (this.isMemory) {
      this.dbPath = ':memory:';
    } else {
      if (!fs.existsSync(cacheDir)) {
        fs.mkdirSync(cacheDir, { recursive: true });
      }
      this.dbPath = `${cacheDir}/chess-cache.sqlite`;
    }
  }
```

**Init with WAL mode** (lines 33-50):
```typescript
async init(): Promise<void> {
  this.db = new DatabaseSync(this.dbPath);
  this.db.exec('PRAGMA journal_mode=WAL;');
  this.db.exec(`
    CREATE TABLE IF NOT EXISTS cache (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      accessed_at INTEGER NOT NULL
    );
  `);
  this.db.exec('CREATE INDEX IF NOT EXISTS idx_accessed_at ON cache(accessed_at);');
  this.startQueueProcessor();
}
```

**Async write queue processor** (lines 53-87):
```typescript
private startQueueProcessor(): void {
  this.flushTimer = setInterval(() => {
    this.processQueue();
  }, this.flushIntervalMs);
  if (this.flushTimer.unref) {
    this.flushTimer.unref();
  }
}

private async processQueue(): Promise<void> {
  if (this.processing || this.writeQueue.length === 0 || !this.db) return;
  this.processing = true;
  try {
    const batch = this.writeQueue.splice(0, this.writeQueue.length);
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO cache (key, value, created_at, accessed_at)
      VALUES (?, ?, ?, ?)
    `);
    const now = Date.now();
    for (const { key, value, timestamp } of batch) {
      const accessedAt = value.evaluation?.depth ? timestamp : now;
      stmt.run(key, JSON.stringify(value), timestamp, accessedAt);
    }
  } catch (err) {
    console.error('[SqlitePersistentCache] Write queue error:', err);
  } finally {
    this.processing = false;
  }
}
```

**Get with LRU update** (lines 89-105):
```typescript
async get(key: string): Promise<AnalysisResult | undefined> {
  if (!this.db) return undefined;
  try {
    const stmt = this.db.prepare('SELECT value, accessed_at FROM cache WHERE key = ?');
    const row = stmt.get(key) as { value: string; accessed_at: number } | undefined;
    if (!row) return undefined;
    const updateStmt = this.db.prepare('UPDATE cache SET accessed_at = ? WHERE key = ?');
    updateStmt.run(Date.now(), key);
    return JSON.parse(row.value) as AnalysisResult;
  } catch {
    return undefined;
  }
}
```

**Set (fire-and-forget enqueue)** (lines 107-114):
```typescript
async set(key: string, value: AnalysisResult): Promise<void> {
  if (this.writeQueue.length >= this.maxQueueSize) {
    this.writeQueue.shift();
  }
  this.writeQueue.push({ key, value, timestamp: Date.now() });
}
```

**Close with flush** (lines 128-143):
```typescript
async close(): Promise<void> {
  if (this.flushTimer) {
    clearInterval(this.flushTimer);
    this.flushTimer = null;
  }
  await this.processQueue();
  if (this.db) {
    this.db.close();
    this.db = null;
  }
}
```

---

### `apps/server/src/app.ts` (config, request-response)

**Analog:** `apps/server/src/app.ts` (lines 12, 450-451)

**Route import** (line 12):
```typescript
import { playRoutes } from './routes/play';
```

**Route registration** (lines 450-451):
```typescript
await fastify.register(importRoutes);
await fastify.register(playRoutes);
```

---

### `apps/server/src/config.ts` (config, CRUD)

**Analog:** `apps/server/src/config.ts` (lines 38-40, 5-6)

**SECRET_ENV_VARS** (line 5):
```typescript
export const SECRET_ENV_VARS = ['LICHESS_TOKEN', 'METRICS_TOKEN'] as const;
```

**Base URL pattern** (lines 38-40):
```typescript
LICHESS_BASE_URL: z.string().url('Must be a valid URL').refine(u => u.startsWith('http://') || u.startsWith('https://'), 'Must use http or https protocol').default('https://lichess.org'),
CHESSCOM_BASE_URL: z.string().url('Must be a valid URL').refine(u => u.startsWith('http://') || u.startsWith('https://'), 'Must use http or https protocol').default('https://api.chess.com'),
LICHESS_TOKEN: z.string().min(1, 'Must not be empty if provided').optional(),
```

---

### `apps/server/src/importers/config.ts` (config, CRUD)

**Analog:** `apps/server/src/importers/config.ts` (lines 14-25)

**getImporterConfig** (lines 14-25):
```typescript
export function getImporterConfig(): ImporterConfig {
  const cfg = getServerConfig();
  return {
    lichessBaseUrl: cfg.LICHESS_BASE_URL,
    chesscomBaseUrl: cfg.CHESSCOM_BASE_URL,
    lichessToken: cfg.LICHESS_TOKEN,
    userAgent: cfg.IMPORT_USER_AGENT,
    maxGames: cfg.IMPORT_MAX_GAMES,
    timeoutMs: cfg.IMPORT_TIMEOUT_MS,
    maxBytes: cfg.IMPORT_MAX_BYTES,
    cacheTtlMs: cfg.IMPORT_CACHE_TTL_MS,
  };
}
```

---

### `apps/web/src/components/OpeningExplorerPanel.tsx` (component, request-response)

**Analog:** `apps/web/src/components/ImportTab.tsx`

**Client directive and imports** (lines 1-6):
```typescript
'use client';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useChessStore } from '../store/chessStore';
import { Download, Upload, AlertCircle, Clock, Play, FileText } from 'lucide-react';
import { getApiBaseUrl } from '../utils/apiUrl';
```

**Component with memo** (lines 39-43):
```typescript
export const ImportTab: React.FC<ImportTabProps> = React.memo(({ onSwitchToInputs, onGameLoaded }) => {
  const loadPgn = useChessStore(s => s.loadPgn);
  const startServerAnalysis = useChessStore(s => s.startServerAnalysis);
  // ... state declarations
```

**Error code messages** (lines 26-37):
```typescript
export const ERROR_CODE_MESSAGES: Record<string, string> = {
  USER_NOT_FOUND: 'User was not found on this platform. Please check the username spelling.',
  GAME_NOT_FOUND: 'Game was not found. Please verify the game ID or URL.',
  UPSTREAM_RATE_LIMITED: 'Rate limit exceeded by the platform.',
  UPSTREAM_UNAVAILABLE: 'Platform service is currently unavailable. Please use the manual PGN fallback below.',
  UPSTREAM_BAD_RESPONSE: 'Platform returned an unexpected response. Please use the manual PGN fallback below.',
  IMPORT_TOO_LARGE: 'Game payload exceeded maximum size limit.',
  IMPORT_TIMEOUT: 'Request timed out while contacting platform. Please try requesting fewer games.',
  INVALID_USERNAME: 'Username format is invalid for this platform.',
  INVALID_GAME_ID: 'Game ID or URL format is invalid.',
  INVALID_REQUEST: 'Invalid request parameters.',
};
```

**Debounced fetch with AbortController** (ImportTab doesn't have debounce but has rate limit countdown; OpeningExplorerPanel needs debounce + AbortController):
```typescript
const abortRef = useRef<AbortController | null>(null);
const debounceRef = useRef<ReturnType<typeof setTimeout>>();

const fetchExplorer = useCallback(async (fen: string) => {
  abortRef.current?.abort();
  const ac = new AbortController();
  abortRef.current = ac;

  setLoading(true);
  setError(null);

  const params = new URLSearchParams({ fen: normalizeFenKey(fen), db });
  if (db === 'lichess' && speeds.length > 0) params.set('speeds', speeds.join(','));
  params.set('moves', '20');
  params.set('topGames', '4');

  try {
    const res = await fetch(`${getApiBaseUrl()}/api/explorer?${params}`, { signal: ac.signal });
    // ... handle response
  } catch (err) {
    if ((err as Error).name === 'AbortError') return;
    // ... error handling
  } finally {
    setLoading(false);
  }
}, [db, speeds]);

useEffect(() => {
  debounceRef.current = setTimeout(() => fetchExplorer(currentFen), 350);
  return () => clearTimeout(debounceRef.current);
}, [currentFen, fetchExplorer]);

useEffect(() => () => abortRef.current?.abort(), []);
```

**Preferences persistence** (ImportTab pattern lines 206-233 with localStorage):
```typescript
const [platform, setPlatform] = useState<'lichess' | 'chesscom'>(() => {
  if (typeof window !== 'undefined') {
    return (localStorage.getItem('chess.importPlatform') as 'lichess' | 'chesscom') || 'lichess';
  }
  return 'lichess';
});

useEffect(() => {
  localStorage.setItem('chess.importPlatform', platform);
}, [platform]);
```

**Design token styling** (line 207+):
```typescript
return (
  <div className="flex flex-col gap-4 text-[var(--text-primary)] w-full min-w-0 max-w-full">
    <div className="flex flex-col gap-1">
      <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
        <Download size={18} className="text-blue-500 dark:text-blue-400" /> Import Games
      </h2>
```

**Conditional render for speed pills** (D-10):
```typescript
{db === 'lichess' && (
  <div className="flex flex-wrap gap-1 mb-3" role="group" aria-label="Speed filter">
    {(['bullet', 'blitz', 'rapid', 'classical'] as const).map(s => (
      <button key={s} onClick={() => setSpeeds(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s])}
        className={`px-2 py-1 text-xs rounded-md transition ${
          speeds.includes(s) ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]'
        }`}>
        {s.charAt(0).toUpperCase() + s.slice(1)}
      </button>
    ))}
  </div>
)}
```

**Inline fallback banner** (D-08):
```typescript
{fallbackMode && (
  <div className="mb-3 p-2 bg-[var(--surface-2)] border border-[var(--surface-border)] rounded-md text-xs">
    <span>Explorer unavailable — using local ECO book</span>
    <button onClick={() => fetchExplorer(currentFen)} className="ml-2 px-2 py-0.5 text-xs bg-[var(--accent)] text-white rounded">
      Retry Connection
    </button>
  </div>
)}
```

**Win% bar with three segments** (D-01, D-05):
```typescript
<div className="flex-1 h-3 bg-[var(--surface-3)] rounded overflow-hidden flex" role="img" aria-label={`White ${m.white}, Draw ${m.draws}, Black ${m.black}`}>
  <div className="bg-[var(--success)]" style={{ width: `${m.white / (m.white + m.draws + m.black) * 100}%` }} />
  <div className="bg-[var(--text-muted)]" style={{ width: `${m.draws / (m.white + m.draws + m.black) * 100}%` }} />
  <div className="bg-[var(--danger)]" style={{ width: `${m.black / (m.white + m.draws + m.black) * 100}%` }} />
</div>
```

**Attribution link** (D-09):
```typescript
<a href="https://lichess.org/opening" target="_blank" rel="noopener noreferrer"
   className="mt-3 text-xs text-[var(--text-muted)] underline-offset-2 hover:text-[var(--text-primary)] transition self-center">
  Opening stats via Lichess Explorer
</a>
```

---

### `apps/web/src/app/page.tsx` (route, request-response)

**Analog:** `apps/web/src/app/page.tsx` (lines 46-49, 84-85)

**Dynamic import with ssr:false** (lines 46-49):
```typescript
const BoardEditor = dynamic(() => import('../components/BoardEditor').then((m) => m.BoardEditor), { ssr: false });
const AnalysisPanel = dynamic(() => import('../components/AnalysisPanel').then((m) => m.AnalysisPanel), { ssr: false });
const ImportTab = dynamic(() => import('../components/ImportTab').then((m) => m.ImportTab), { ssr: false });
const PlayPanel = dynamic(() => import('../components/PlayPanel').then((m) => m.PlayPanel), { ssr: false });
```

**Tab type and arrays** (lines 82-85):
```typescript
type ActiveTab = 'summary' | 'lines' | 'engine' | 'details' | 'inputs' | 'analysis' | 'import' | 'play' | 'review';
const TABS: ActiveTab[] = ['summary', 'lines', 'engine', 'details', 'inputs', 'analysis', 'import', 'play', 'review'];
const PRIMARY_TABS: ActiveTab[] = ['summary', 'lines', 'play', 'import', 'inputs', 'review'];
const MORE_TABS: ActiveTab[] = ['engine', 'details', 'analysis'];
```

**Tab icons and labels** (lines 87-109):
```typescript
const TAB_ICONS: Record<ActiveTab, React.ReactNode> = {
  summary: <BarChart2 size={13} aria-hidden="true" />,
  lines: <GitBranch size={13} aria-hidden="true" />,
  engine: <Cpu size={13} aria-hidden="true" />,
  details: <Info size={13} aria-hidden="true" />,
  inputs: <FileCode size={13} aria-hidden="true" />,
  analysis: <Zap size={13} aria-hidden="true" />,
  import: <Upload size={13} aria-hidden="true" />,
  play: <Swords size={13} aria-hidden="true" />,
  review: <List size={13} aria-hidden="true" />,
};

const TAB_LABELS: Record<ActiveTab, string> = {
  summary: 'Summary',
  lines: 'Lines',
  engine: 'Engine',
  details: 'Details',
  inputs: 'Inputs',
  analysis: 'Full Analysis',
  import: 'Import',
  play: 'Play',
  review: 'Review',
};
```

---

### `apps/web/src/store/chessStore.ts` (store, event-driven)

**Analog:** `apps/web/src/store/chessStore.ts` (lines 794-832)

**goToPath action** (lines 794-812):
```typescript
goToPath: (path: number[]) => {
  const { tree, annotations } = get();
  const node = getNodeAtPath(tree, path);
  if (!node) return;
  set({ currentPath: path, previewFen: undefined });
  // ... update preview, etc.
},
```

**makeMove action** (lines 820-832):
```typescript
makeMove: (sanOrUci: string) => {
  const { tree, currentPath } = get();
  const node = getNodeAtPath(tree, currentPath);
  if (!node) return;
  try {
    const { position: nextPos, san } = node.position.applyMove(sanOrUci);
    // ... create new node, update tree
  } catch {
    // invalid move
  }
},
```

---

### `apps/server/test/explorer.test.ts` (test, request-response)

**Analog:** `apps/server/test/play.test.ts`

**Test setup** (lines 1-31):
```typescript
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { buildApp, disposePool, getPool } from '../src/app';
import { ChessPosition } from '@chess/core';

let app: any;

beforeAll(async () => {
  app = await buildApp();
});

beforeEach(async () => {
  const pool = getPool();
  if (pool) {
    // cleanup queue
  }
});

afterAll(async () => {
  await app.close();
  await disposePool();
});
```

**Valid request test** (lines 34-56):
```typescript
describe('POST /api/play/move - Route Specifications', () => {
  it('valid request: returns legal move, san, next fen, and non-terminal status', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/play/move',
      payload: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        strength: 1500,
        movetime: 200,
      },
    });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.move).toMatch(/^[a-h][1-8][a-h][1-8][qrbn]?$/);
    expect(body.san).toBeTruthy();
    expect(body.fen).toBeTruthy();
    expect(body.isTerminal).toBe(false);
  });
```

**Error code tests** (lines 58-154):
```typescript
  it('invalid FEN returns 400 INVALID_FEN', async () => { ... });
  it('strength cap: < 1320 returns 400 INVALID_REQUEST', async () => { ... });
  it('strength cap: > 3190 returns 400 INVALID_REQUEST', async () => { ... });
  it('movetime cap: < 200ms returns 400 INVALID_REQUEST', async () => { ... });
  it('movetime cap: > 3000ms returns 400 INVALID_REQUEST', async () => { ... });
  it('raw UCI options in request body are rejected with 400 INVALID_REQUEST', async () => { ... });
  it('terminal position (checkmate): answered immediately without engine', async () => { ... });
```

---

### `apps/server/test/explorer-cache.test.ts` (test, CRUD)

**Analog:** `apps/server/test/importers.test.ts`

**Fake upstream server setup** (lines 10-48):
```typescript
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
    process.env.IMPORT_MAX_BYTES = '2048';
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
```

**Rate limit with Retry-After test** (lines 131-161):
```typescript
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

  it('repeated 429 returns UPSTREAM_RATE_LIMITED', async () => { ... });
  it('5xx returns UPSTREAM_UNAVAILABLE', async () => { ... });
  it('timeout returns IMPORT_TIMEOUT', async () => { ... });
  it('oversized response aborts at cap (IMPORT_TOO_LARGE)', async () => { ... });
```

---

### `apps/web/test/components/OpeningExplorerPanel.test.tsx` (test, request-response)

**Analog:** `apps/web/test/components/ImportTab.test.tsx`

**Test setup with mocking** (lines 1-22):
```typescript
import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ImportTab, ERROR_CODE_MESSAGES } from '../../src/components/ImportTab';
import { useChessStore } from '../../src/store/chessStore';

describe('ImportTab Component', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
    useChessStore.setState({
      pgn: '',
      tree: undefined,
      isAnalyzing: false,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    global.fetch = originalFetch;
  });
```

**Render idle state** (lines 24-44):
```typescript
  it('renders in idle state with form and always-visible fallback panel', () => {
    render(<ImportTab />);

    expect(screen.getByTestId('import-platform-select')).toBeInTheDocument();
    expect(screen.getByTestId('import-username-input')).toBeInTheDocument();
    expect(screen.getByTestId('import-max-games')).toBeInTheDocument();
    expect(screen.getByTestId('fetch-games-btn')).toBeInTheDocument();

    expect(screen.getByTestId('import-fallback-panel')).toBeInTheDocument();
    expect(screen.getByText(/Manual PGN Fallback/i)).toBeInTheDocument();
  });
```

**Loading state test** (lines 54-79):
```typescript
  it('shows loading state while fetching games', async () => {
    let resolveFetch: (val: any) => void;
    const fetchPromise = new Promise(resolve => { resolveFetch = resolve; });

    global.fetch = vi.fn().mockImplementation(() => fetchPromise);

    render(<ImportTab />);
    fireEvent.change(screen.getByTestId('import-username-input'), { target: { value: 'testuser' } });
    fireEvent.click(screen.getByTestId('fetch-games-btn'));

    expect(screen.getByTestId('import-loading')).toHaveTextContent('Fetching games...');

    await act(async () => {
      resolveFetch!({ ok: true, status: 200, json: async () => ({ games: [] }) });
    });
  });
```

**Error code coverage** (lines 174-210):
```typescript
  const errorCodes = [
    'USER_NOT_FOUND',
    'GAME_NOT_FOUND',
    'UPSTREAM_RATE_LIMITED',
    'UPSTREAM_UNAVAILABLE',
    'UPSTREAM_BAD_RESPONSE',
    'IMPORT_TOO_LARGE',
    'IMPORT_TIMEOUT',
    'INVALID_USERNAME',
    'INVALID_GAME_ID',
    'INVALID_REQUEST',
  ];

  errorCodes.forEach(code => {
    it(`displays friendly error message for error code ${code}`, async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: code === 'UPSTREAM_RATE_LIMITED' ? 429 : 400,
        headers: new Headers({ 'Retry-After': '60' }),
        json: async () => ({ error: code, message: 'Server message' }),
      });

      render(<ImportTab />);
      fireEvent.change(screen.getByTestId('import-username-input'), { target: { value: 'tester' } });
      fireEvent.click(screen.getByTestId('fetch-games-btn'));

      await waitFor(() => {
        if (code === 'UPSTREAM_RATE_LIMITED') {
          expect(screen.getByTestId('rate-limit-banner')).toBeInTheDocument();
        } else {
          expect(screen.getByTestId('import-error-banner')).toHaveTextContent(ERROR_CODE_MESSAGES[code]);
        }
      });
    });
  });
```

**Rate limit countdown** (lines 212-257):
```typescript
  it('displays rate-limit countdown and decrements timer', async () => {
    vi.useFakeTimers();
    global.fetch = vi.fn().mockResolvedValue({ ... });

    render(<ImportTab />);
    // ... trigger fetch

    expect(screen.getByTestId('rate-limit-countdown')).toHaveTextContent('5s');
    act(() => { vi.advanceTimersByTime(1000); });
    expect(screen.getByTestId('rate-limit-countdown')).toHaveTextContent('4s');
    // ...
  });
```

---

### `apps/web/test/e2e/explorer.spec.ts` (test, event-driven)

**Analog:** `apps/web/test/e2e/phase6-review-mode.spec.ts`

**Test setup and store injection** (lines 19-63):
```typescript
import { test, expect } from '../fixtures';
import type { Page } from '@playwright/test';

interface StoreLike {
  getState: () => Record<string, unknown> & {
    setReviewMode: (patch: object) => void;
    goToPath: (path: number[]) => void;
    exitDrill: () => void;
    makeMove: (sanOrUci: string) => void;
  };
  setState: (patch: object) => void;
}

function useStore(page: Page) {
  return (window as unknown as { useChessStore: StoreLike }).useChessStore;
}

async function gotoApp(page: Page) {
  await page.goto('/');
  await page.waitForSelector('[data-testid="chessboard"]', { state: 'visible' });
  await page.waitForFunction(
    () => Boolean((window as unknown as { useChessStore?: unknown }).useChessStore),
    null,
    { timeout: 15000 }
  );
}

async function loadPgn(page: Page, pgn: string) {
  const tabInputs = page.locator('[data-testid="tab-inputs"]');
  await tabInputs.waitFor({ state: 'visible', timeout: 10000 });
  await tabInputs.click();
  await page.locator('[data-testid="pgn-input"]').fill(pgn);
  await page.click('[data-testid="load-pgn-btn"]');
  // ... wait for tree
}

async function injectAnalysis(page: Page) {
  await page.evaluate(() => {
    const store = (window as unknown as { useChessStore: { setState: (patch: object) => void } }).useChessStore;
    store.setState({ /* ... */ });
  });
}
```

---

## Shared Patterns

### Authentication / Token Injection
**Source:** `apps/server/src/importers/lichess.ts` (lines 91-96)
**Apply to:** `apps/server/src/routes/explorer.ts`
```typescript
const headers: Record<string, string> = {
  Accept: 'application/json',
};
if (config.lichessToken) {
  headers.Authorization = `Bearer ${config.lichessToken}`;
}
```

### SafeFetcher Usage
**Source:** `apps/server/src/importers/lichess.ts` (lines 98-104)
**Apply to:** `apps/server/src/routes/explorer.ts`
```typescript
const fetcher = SafeFetcher.getInstance();
const { text } = await fetcher.fetch({
  upstreamName: 'lichess-explorer',
  url: url.toString(),
  headers,
  expectedContentType: 'json',
  cacheKey,
});
```

### Error Reporter
**Source:** `apps/server/src/errorReporter.ts` (lines 8-22, 37-38)
**Apply to:** All server route handlers
```typescript
getErrorReporter().captureException(error, { reqId: request.id, route: request.url });
```

### Zod Validation with Strict Schema
**Source:** `apps/server/src/routes/play.ts` (lines 7-12, 23-26)
**Apply to:** `apps/server/src/routes/explorer.ts`
```typescript
export const explorerQuerySchema = z.object({
  fen: z.string().min(1),
  db: z.enum(['masters', 'lichess']),
  speeds: z.string().optional(),
  play: z.string().optional(),
  moves: z.coerce.number().int().min(1).max(50).optional(),
  topGames: z.coerce.number().int().min(0).max(15).optional(),
}).strict();

// In handler:
const parsed = explorerQuerySchema.safeParse(request.query);
if (!parsed.success) {
  return reply.status(400).send({ error: 'INVALID_REQUEST', details: parsed.error.issues });
}
```

### Rate Limit Configuration
**Source:** `apps/server/src/routes/play.ts` (lines 15-21)
**Apply to:** `apps/server/src/routes/explorer.ts`
```typescript
fastify.get('/api/explorer', {
  config: {
    rateLimit: {
      max: 120,
      timeWindow: 60000,
    },
  },
}, async (request, reply) => { ... });
```

### Design Tokens (No Hardcoded Colors)
**Source:** `apps/web/src/components/ImportTab.tsx` (line 207+)
**Apply to:** `apps/web/src/components/OpeningExplorerPanel.tsx`
```typescript
// Use CSS variables:
// var(--surface-1), var(--surface-2), var(--surface-3), var(--surface-border)
// var(--surface-hover), var(--text-primary), var(--text-secondary), var(--text-muted)
// var(--accent), var(--success), var(--danger)
```

### Lazy Loading with next/dynamic (ssr:false)
**Source:** `apps/web/src/app/page.tsx` (lines 46-49)
**Apply to:** `apps/web/src/app/page.tsx` (add OpeningExplorerPanel)
```typescript
const OpeningExplorerPanel = dynamic(
  () => import('../components/OpeningExplorerPanel').then((m) => m.OpeningExplorerPanel),
  { ssr: false }
);
```

### FEN Normalization
**Source:** `packages/core/src/cache.ts` (lines 3-9)
**Apply to:** Cache key generation in server and client
```typescript
function normalizeFenKey(fen: string): string {
  const parts = fen.trim().split(/\s+/);
  if (parts.length >= 4) {
    return parts.slice(0, 4).join(' ');
  }
  return fen;
}
```

### Local ECO Fallback
**Source:** `packages/core/src/eco/index.ts` (lines 71-91)
**Apply to:** `apps/web/src/components/OpeningExplorerPanel.tsx` (fallback mode)
```typescript
import { getOpening } from '@chess/core/eco';

const opening = await getOpening(fen);
if (opening) {
  // Build minimal continuation data from local book
  setData(buildLocalFallback(opening));
}
```

### localStorage Preferences
**Source:** `apps/web/src/components/ImportTab.tsx` (lines 43, 206-233)
**Apply to:** `apps/web/src/components/OpeningExplorerPanel.tsx`
```typescript
const [db, setDb] = useState<'masters' | 'lichess'>(() => {
  if (typeof window !== 'undefined') {
    return (JSON.parse(localStorage.getItem('chess.explorerPrefs') || '{}').db as 'masters' | 'lichess') || 'masters';
  }
  return 'masters';
});

useEffect(() => {
  localStorage.setItem('chess.explorerPrefs', JSON.stringify({ db, speeds }));
}, [db, speeds]);
```

---

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| (none) | - | - | All files have strong analogs in the existing codebase |

---

## Metadata

**Analog search scope:** 
- `apps/server/src/routes/*.ts`
- `apps/server/src/importers/*.ts`
- `apps/server/src/cache-backend.ts`
- `apps/server/src/app.ts`
- `apps/server/src/config.ts`
- `apps/server/test/*.ts`
- `apps/web/src/components/*.tsx`
- `apps/web/src/app/page.tsx`
- `apps/web/src/store/chessStore.ts`
- `apps/web/test/components/*.test.tsx`
- `apps/web/test/e2e/*.spec.ts`
- `packages/core/src/eco/*.ts`
- `packages/core/src/cache.ts`

**Files scanned:** ~35
**Pattern extraction date:** 2026-12-05

---

## PATTERN MAPPING COMPLETE

**Phase:** 7 - Lichess Opening Explorer
**Files classified:** 12
**Analogs found:** 12 / 12

### Coverage
- Files with exact analog: 12
- Files with role-match analog: 0
- Files with no analog: 0

### Key Patterns Identified
- All server routes use Fastify plugin async + Zod strict schema + rate limit config + AbortController on connection close
- SafeFetcher handles serial queue, in-flight dedup, byte cap, 429 retry with Retry-After, SSRF redirect validation, in-memory cache
- SqlitePersistentCache uses WAL mode, async write queue (5k batch), corruption quarantine, LRU via accessed_at
- Client components use 'use client', React.memo, useState/useEffect/useRef/useCallback, design tokens (CSS variables), localStorage for preferences
- Lazy loading via next/dynamic with { ssr: false } for all heavy tab panels
- Tab system uses ActiveTab union type, PRIMARY_TABS/MORE_TABS arrays, TAB_ICONS/TAB_LABELS records
- Error handling uses structured error codes (UPSTREAM_RATE_LIMITED, UPSTREAM_AUTH_FAILED, UPSTREAM_UNAVAILABLE) with friendly messages
- Tests use vitest for unit/component, Playwright for E2E, fake upstream HTTP server for integration tests

### File Created
`D:/app/Chess App/chess engine/.planning/phases/07-lichess-opening-explorer/07-PATTERNS.md`

### Ready for Planning
Pattern mapping complete. Planner can now reference analog patterns in PLAN.md files.