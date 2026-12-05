# Phase 7: Lichess Opening Explorer - Research

**Researched:** 2026-12-04
**Domain:** Lichess Opening Explorer integration via server proxy with offline resilience
**Confidence:** HIGH

## Summary

This phase implements a dedicated Opening Explorer panel accessible via the "More" tab menu. The panel displays next-move win/draw/loss percentages for the current position from two Lichess databases (Masters and Online), with speed filtering, ECO/opening names, click-to-navigate, 350 ms debounce on position changes, 7-day SQLite cache, graceful offline fallback to local ECO book, and Lichess attribution.

**Primary recommendation:** Build `/api/explorer` proxy route in `@chess/server` reusing `SafeFetcher` with a new SQLite cache layer (separate from analysis cache) keyed by `db|normalizedFen|speeds`, then lazy-load `OpeningExplorerPanel` in `@chess/web` with component-local state for database selector, speed pills, and debounced fetch.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Add `explorer` tab (`Opening Explorer`, `data-testid="tab-explorer"`) to `MORE_TABS` alongside Engine, Details, Analysis — keeps PRIMARY_TABS at 444px width.
- **D-02:** Only fetch explorer data when the Explorer panel is active (`isActive`), avoiding unnecessary background API calls.
- **D-03:** Reuse server's existing optional `LICHESS_TOKEN` env var (never leaked to client/logs, redacted via `SECRET_ENV_VARS`); work unauthenticated otherwise (Masters DB still works).
- **D-04:** Add `EXPLORER_BASE_URL` env override (default `https://explorer.lichess.ovh`) in `apps/server/src/config.ts` for E2E/unit tests with local fake upstream.
- **D-05:** Proxy `/api/explorer` through `@chess/server` reusing `SafeFetcher` (serial queue, byte cap, SSRF, 429 backoff) with a 7-day SQLite/in-memory cache keyed by `db|normalizedFen|speeds`.
- **D-06:** 350 ms client-side debounce on position changes + `AbortController` cancellation for in-flight requests.
- **D-07:** Serve 7-day cached SQLite/memory responses seamlessly when offline/429.
- **D-08:** If uncached and Lichess unreachable (offline, 429, 401/5xx), show inline fallback banner (`"Explorer unavailable — using local ECO book"` + **Retry** button) alongside local `@chess/core/eco` opening name/book continuations — never crash or trigger global error banner.
- **D-09:** Compact subtle attribution line inside bottom of `OpeningExplorerPanel` (`"Opening stats via Lichess Explorer"` linking to `https://lichess.org/opening`).
- **D-10:** Compact pill toggle group (`Bullet`, `Blitz`, `Rapid`, `Classical`, default `Blitz + Rapid + Classical`) shown only when `Lichess Online` selected, hidden for `Masters`.
- **D-11:** Persist selected database (`masters` | `lichess`) and speed pills in `localStorage` (`chess.explorerPrefs`).

### the agent's Discretion
- Internal cache key format: `db|normalizedFen|speeds` (where speeds is sorted, comma-joined, empty string for Masters).
- SQLite table schema: new table `explorer_cache` (separate from analysis cache) with columns `key`, `value`, `created_at`, `expires_at`.
- Component structure: `OpeningExplorerPanel` lazy-loaded via `next/dynamic` with `ssr: false`; no new Zustand slice needed (component-local state).
- Debounce implementation: `useDeferredValue` or `useRef` timer + `AbortController` in `useEffect`.
- Fallback banner UX: inline, non-dismissible (Retry button re-fetches), calm styling per UI-SPEC.
- Tests: unit tests for server route (mock SafeFetcher), component tests for panel (mock `/api/explorer`), E2E happy path.

### Deferred Ideas (OUT OF SCOPE)
- **P14-F01:** Rating-band and date-range (since/until) filters for Lichess online database.
- **P14-F02:** Per-user Lichess token in settings UI (v3.0 uses shared server-env token).
- Panel history/back navigation (browser back button inside explorer).
- Explorer move preview on hover (show resulting position without committing).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| P14-01 | User can open Opening Explorer panel showing next-move win/draw/loss % for current position | Lichess API returns `white/draws/black` totals per move; UI-SPEC defines three-segment win% bar |
| P14-02 | Explorer offers Masters and Lichess Online databases with speed filter, shows ECO/opening names | `/masters` and `/lichess` endpoints; speed param only on `/lichess`; `opening{eco,name}` in response |
| P14-03 | Clicking explorer move navigates (or plays in play mode) the board | `goToPath` for analysis/review, `makeMove` for play mode — both in chessStore |
| P14-04 | Explorer API calls proxied through `@chess/server` reusing SSRF guard, byte cap, 429 handling; token via server env | `SafeFetcher` + `getServerConfig()` pattern already established in codebase |
| P14-05 | Responses cached (SQLite, 7-day TTL); offline/429/auth failure → cached results or graceful empty state | `SqlitePersistentCache` pattern exists; new `explorer_cache` table with 7-day TTL |
| P14-06 | Rapid position changes debounce explorer requests (no request storm) | 350 ms debounce + AbortController per D-06; `isActive` guard per D-02 |
| P14-07 | Explorer panel displays Lichess attribution per ToS | UI-SPEC copy: `"Opening stats via Lichess Explorer"` link to `https://lichess.org/opening` |
</phase_requirements>

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Opening Explorer data fetch | API / Backend | — | Proxy through server for token security, SSRF, rate-limit, caching |
| Cache storage (7-day) | Database / Storage | API / Backend | SQLite on server; survives restarts, shared across clients |
| UI panel (database selector, speed pills, moves table) | Browser / Client | — | Interactive, component-local state, lazy-loaded |
| Move click → board navigation | Browser / Client | API / Backend | `goToPath`/`makeMove` are client actions; no server round-trip |
| Debounce & request cancellation | Browser / Client | — | Pure client-side UX optimization |
| Offline fallback (local ECO book) | Browser / Client | — | `@chess/core/eco` is bundled; works fully offline |
| Attribution display | Browser / Client | — | Static link in panel footer |
| Preferences persistence | Browser / Client | — | `localStorage` key `chess.explorerPrefs` |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@chess/server` (Fastify) | 5.12.5 | Proxy route `/api/explorer`, SSRF guard, rate limit, caching | Existing monorepo package; reuses `SafeFetcher` |
| `@chess/core` (chess.js + ECO) | workspace:* | Local ECO book fallback (`getOpening`, `detectGameOpening`), `normalizeFenKey` | Zero-dep fallback; lazy subpath; tie-break by fewer plies |
| `node:sqlite` (built-in) | Node 24 | 7-day persistent SQLite cache for explorer responses | No native deps; WAL mode; already used by `SqlitePersistentCache` |
| `zod` | 3.23 | Request validation for `/api/explorer` route | Used in `play.ts`; strict schema enforcement |
| `@chess/web` (Next.js) | 16.4.6 | Lazy-loaded `OpeningExplorerPanel` via `next/dynamic` | App Router; `ssr: false` for client-only panel |
| `zustand` | 5.0.15 | `chessStore` actions (`goToPath`, `makeMove`) | Existing store; no new slice needed |
| `lucide-react` | 1.48.0 | Icons for pills, badges, attribution link | Project icon library |
| Tailwind CSS | 4.3.3 | Styling via design tokens (`--surface-*`, `--accent`, etc.) | No hardcoded hex in v3.0 components |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `@fastify/rate-limit` | 11.2.0 | Per-route rate limiting on `/api/explorer` | Match `play.ts` pattern: `max: 120, timeWindow: 60000` |
| `vitest` | 5.0.2 | Unit/component tests | Mock `SafeFetcher` for server; mock `/api/explorer` for client |
| `playwright` | 1.63.0 | E2E tests | Happy path: open panel, switch DB, click move → board updates |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| New SQLite table `explorer_cache` | Reuse analysis `cache` table | Separate TTL (7d vs 30d), key format differs; cleaner isolation |
| Zustand slice for explorer state | Component-local `useState` | No cross-tab sync needed; simpler; follows D-02 (fetch only when active) |
| `React.lazy` + `Suspense` | `next/dynamic` with `ssr: false` | Next.js docs recommend `next/dynamic` for App Router client components |

**Installation:**
```bash
# No new npm packages required — all from existing monorepo deps or Node built-ins
# Verify node:sqlite availability:
node -e "const s = require('node:sqlite'); console.log('OK:', Object.keys(s).join(', '))"
# Expected: OK: DatabaseSync,StatementSync,Session,constants,backup
```

**Version verification:**
```bash
# Node.js (runtime for node:sqlite)
node --version
# v24.15.0 (includes stable node:sqlite with WAL)

# Fastify
npm view fastify version
# 5.12.5

# Zod
npm view zod version
# 3.23.x

# Next.js
npm view next version
# 16.4.6
```

## Package Legitimacy Audit

> No new external packages are introduced in this phase. All dependencies are either existing monorepo workspace packages or Node.js built-ins (`node:sqlite`). The package legitimacy gate is satisfied by default.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (none — no new installs) | — | — | — | — | — | — |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```mermaid
flowchart LR
    subgraph Client["@chess/web (Browser)"]
        UI[OpeningExplorerPanel<br/>lazy-loaded, isActive guard]
        Store[chessStore<br/>goToPath, makeMove, previewFen]
        Prefs[localStorage<br/>chess.explorerPrefs]
    end

    subgraph Server["@chess/server (Fastify)"]
        Route[GET /api/explorer<br/>Zod validate, rateLimit]
        Fetcher[SafeFetcher<br/>serial queue, byte cap, 429 retry, SSRF]
        Cache[SQLite explorer_cache<br/>7-day TTL, key: db\|normFen\|speeds]
        Lichess[(Lichess Explorer API<br/>https://explorer.lichess.ovh)]
    end

    UI -->|debounced fetch<br/>fen, db, speeds| Route
    Route -->|cache hit?| Cache
    Cache -.->|miss| Fetcher
    Fetcher -->|upstream call<br/>+Bearer token| Lichess
    Lichess -->|JSON| Fetcher
    Fetcher -->|store + return| Cache
    Cache -->|response| Route
    Route -->|JSON| UI
    UI -->|move click| Store
    Store -->|goToPath / makeMove| Board[ChessBoard]
    UI -->|persist| Prefs
    UI -->|attribution| Link[https://lichess.org/opening]
```

**Data flow:**
1. User opens Explorer tab → `OpeningExplorerPanel` mounts (`isActive=true`)
2. Component reads current FEN from `chessStore` (via `previewFen` or current node)
3. Debounced fetch to `/api/explorer?fen=...&db=lichess&speeds=blitz,rapid,classical`
4. Server validates, checks SQLite cache (`explorer_cache`), returns cached or fetches via `SafeFetcher`
5. `SafeFetcher` serializes per upstream (`lichess`), enforces byte cap, handles 429 with `Retry-After`, validates redirects
6. Response cached with 7-day TTL, returned to client
7. Client renders moves table with win% bars, ECO badges, average ratings
8. User clicks a move → `goToPath` (analysis) or `makeMove` (play mode) → board updates
9. Preferences (db, speeds) saved to `localStorage`

### Recommended Project Structure
```
apps/server/src/
├── routes/
│   └── explorer.ts           # NEW: GET /api/explorer route
├── importers/
│   ├── fetcher.ts            # EXISTING: SafeFetcher (reuse)
│   ├── config.ts             # EXISTING: getImporterConfig() — add EXPLORER_BASE_URL
│   └── lichess.ts            # EXISTING: LichessSource pattern (reference)
├── cache-backend.ts          # EXISTING: SqlitePersistentCache (reference pattern)
├── config.ts                 # EXISTING: getServerConfig() — add EXPLORER_BASE_URL
└── app.ts                    # EXISTING: register explorerRoutes

apps/web/src/
├── components/
│   └── OpeningExplorerPanel.tsx  # NEW: lazy-loaded panel
├── store/
│   └── chessStore.ts              # EXISTING: goToPath, makeMove, normalizeFenKey
├── utils/
│   └── apiUrl.ts                  # EXISTING: getApiBaseUrl()
└── app/page.tsx                   # EXISTING: add 'explorer' to MORE_TABS

packages/core/src/eco/
├── index.ts                       # EXISTING: getOpening(fen), detectGameOpening(fens[])
└── eco.ts                         # EXISTING: ECO prefix tree (generated)
```

### Pattern 1: Server Proxy Route (Fastify + Zod + SafeFetcher)
**What:** Reusable route template matching `play.ts` pattern — Zod validation, rate limit, `SafeFetcher` with `AbortController` on connection close, structured error replies.
**When to use:** Any new server route proxying to external APIs with caching and resilience.
**Example:**
```typescript
// apps/server/src/routes/explorer.ts
import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { SafeFetcher } from '../importers/fetcher';
import { getImporterConfig } from '../importers/config';
import { getErrorReporter } from '../errorReporter';

export const explorerQuerySchema = z.object({
  fen: z.string().min(1),
  db: z.enum(['masters', 'lichess']),
  speeds: z.string().optional(), // comma-joined, only for db=lichess
  play: z.string().optional(),
  moves: z.coerce.number().int().min(1).max(50).optional(),
  topGames: z.coerce.number().int().min(0).max(15).optional(),
}).strict();

export const explorerRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.get('/api/explorer', {
    config: {
      rateLimit: { max: 120, timeWindow: 60000 },
    },
  }, async (request, reply) => {
    const parsed = explorerQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'INVALID_REQUEST', details: parsed.error.issues });
    }

    const { fen, db, speeds, play, moves, topGames } = parsed.data;
    const config = getImporterConfig();
    const fetcher = SafeFetcher.getInstance();

    // Build upstream URL
    const baseUrl = config.explorerBaseUrl || 'https://explorer.lichess.ovh';
    const endpoint = db === 'masters' ? '/masters' : '/lichess';
    const url = new URL(`${baseUrl}${endpoint}`);
    url.searchParams.set('fen', fen);
    if (play) url.searchParams.set('play', play);
    if (moves) url.searchParams.set('moves', String(moves));
    if (topGames) url.searchParams.set('topGames', String(topGames));
    if (db === 'lichess' && speeds) url.searchParams.set('speeds', speeds);

    // Cache key: db|normalizedFen|speeds
    const cacheKey = `${db}|${fen}|${speeds || ''}`;

    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (db === 'lichess' && config.lichessToken) {
      headers.Authorization = `Bearer ${config.lichessToken}`;
    }

    const ac = new AbortController();
    reply.raw.on('close', () => {
      if (!reply.raw.writableEnded) ac.abort();
    });

    try {
      const { text } = await fetcher.fetch({
        upstreamName: 'lichess-explorer',
        url: url.toString(),
        headers,
        expectedContentType: 'json',
        cacheKey,
      });
      return reply.send(JSON.parse(text));
    } catch (error: unknown) {
      const err = error as Error & { code?: string; retryAfter?: number; statusCode?: number };
      if (err.name === 'AbortError' || err.code === 'ECONNRESET') return;

      getErrorReporter().captureException(error, { reqId: request.id, route: request.url });

      if (err.code === 'UPSTREAM_RATE_LIMITED' || err.statusCode === 429) {
        const retryAfter = err.retryAfter || 60;
        return reply.status(429).header('Retry-After', String(retryAfter)).send({
          error: 'UPSTREAM_RATE_LIMITED',
          message: `Lichess rate limit exceeded. Retry after ${retryAfter} seconds.`,
          retryAfter,
        });
      }
      if (err.statusCode === 401 || err.statusCode === 403) {
        return reply.status(502).send({ error: 'UPSTREAM_AUTH_FAILED', message: 'Lichess authentication failed' });
      }
      return reply.status(502).send({ error: 'UPSTREAM_UNAVAILABLE', message: 'Lichess Explorer unavailable' });
    }
  });
};
```

### Pattern 2: SQLite Cache Layer (7-day TTL, separate from analysis cache)
**What:** New `explorer_cache` table in the same SQLite file, with async write queue following `SqlitePersistentCache` pattern but shorter TTL (7 days vs 30) and different key format.
**When to use:** Any server-side cached external API responses with different retention needs.
**Example:**
```typescript
// Extend SqlitePersistentCache or create ExplorerCache class
// Key differences from analysis cache:
// - TTL: 7 days (604800000 ms) vs 30 days
// - Key: "db|normalizedFen|speeds" vs "fen|engineId|multipv"
// - No depth-based overwrite logic; always replace on fresh fetch
// - Max entries: 5000 (configurable via EXPLORER_CACHE_MAX_ENTRIES)
```

### Pattern 3: Client Panel with Debounce + AbortController
**What:** React component that fetches only when active, debounces rapid FEN changes (350 ms), cancels in-flight requests, persists preferences.
**When to use:** Any panel that polls/fetches based on rapidly changing position.
**Example:**
```tsx
// apps/web/src/components/OpeningExplorerPanel.tsx
'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useChessStore } from '../store/chessStore';
import { getApiBaseUrl } from '../utils/apiUrl';
import { normalizeFenKey } from '@chess/core';
import { getOpening } from '@chess/core/eco';

export const OpeningExplorerPanel: React.FC = () => {
  const { tree, currentPath, previewFen, playMode, goToPath, makeMove } = useChessStore();
  const [db, setDb] = useState<'masters' | 'lichess'>(() => {
    if (typeof window !== 'undefined') {
      return (JSON.parse(localStorage.getItem('chess.explorerPrefs') || '{}').db as 'masters' | 'lichess') || 'masters';
    }
    return 'masters';
  });
  const [speeds, setSpeeds] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      return JSON.parse(localStorage.getItem('chess.explorerPrefs') || '{}').speeds || ['blitz', 'rapid', 'classical'];
    }
    return ['blitz', 'rapid', 'classical'];
  });
  const [data, setData] = useState<ExplorerResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fallbackMode, setFallbackMode] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  // Current FEN (preview or actual position)
  const node = useChessStore((s) => s.currentPath.length > 0 ? getNodeAtPath(s.tree, s.currentPath) : s.tree.root);
  const currentFen = previewFen || node?.fenAfter || node?.fenBefore || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  // Persist preferences
  useEffect(() => {
    localStorage.setItem('chess.explorerPrefs', JSON.stringify({ db, speeds }));
  }, [db, speeds]);

  // Debounced fetch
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
      if (!res.ok) {
        if (res.status === 429) throw Object.assign(new Error('rate limited'), { statusCode: 429 });
        if (res.status === 401 || res.status === 403) throw Object.assign(new Error('auth failed'), { statusCode: res.status });
        throw Object.assign(new Error('upstream error'), { statusCode: res.status });
      }
      const json = await res.json();
      setData(json);
      setFallbackMode(false);
    } catch (err: unknown) {
      if ((err as Error).name === 'AbortError') return;
      setError('Explorer unavailable — using local ECO book');
      setFallbackMode(true);
      // Try local ECO fallback
      const opening = await getOpening(fen);
      if (opening) {
        // Build minimal continuation data from local book
        setData(buildLocalFallback(opening));
      }
    } finally {
      setLoading(false);
    }
  }, [db, speeds]);

  useEffect(() => {
    debounceRef.current = setTimeout(() => fetchExplorer(currentFen), 350);
    return () => clearTimeout(debounceRef.current);
  }, [currentFen, fetchExplorer]);

  // Cleanup on unmount
  useEffect(() => () => abortRef.current?.abort(), []);

  const handleMoveClick = (uci: string) => {
    if (playMode.active) makeMove(uci);
    else goToPath([...currentPath, /* child index for uci */]);
  };

  // Render per UI-SPEC: database selector pills, speed pills (lichess only), moves table with win% bar, ECO badge, attribution
  return (
    <div className="flex flex-col h-full p-4 bg-[var(--surface-1)]">
      {/* DB selector pills */}
      <div className="flex gap-1 mb-3" role="radiogroup" aria-label="Database">
        {(['masters', 'lichess'] as const).map(d => (
          <button key={d} onClick={() => setDb(d)} className={`px-2 py-1 text-xs rounded-md transition ${
            db === d ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]'
          }`}>{d === 'masters' ? 'Masters' : 'Lichess Online'}</button>
        ))}
      </div>

      {/* Speed pills (lichess only) */}
      {db === 'lichess' && (
        <div className="flex flex-wrap gap-1 mb-3" role="group" aria-label="Speed filter">
          {(['bullet', 'blitz', 'rapid', 'classical'] as const).map(s => (
            <button key={s} onClick={() => setSpeeds(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s])}
              className={`px-2 py-1 text-xs rounded-md transition ${
                speeds.includes(s) ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]'
              }`}>{s.charAt(0).toUpperCase() + s.slice(1)}</button>
          ))}
        </div>
      )}

      {/* Fallback banner */}
      {fallbackMode && (
        <div className="mb-3 p-2 bg-[var(--surface-2)] border border-[var(--surface-border)] rounded-md text-xs">
          <span>Explorer unavailable — using local ECO book</span>
          <button onClick={() => fetchExplorer(currentFen)} className="ml-2 px-2 py-0.5 text-xs bg-[var(--accent)] text-white rounded">
            Retry Connection
          </button>
        </div>
      )}

      {/* Moves table / loading skeletons */}
      {loading && !data ? (
        <div className="space-y-2 flex-1 overflow-auto">
          {[1,2,3,4].map(i => <div key={i} className="h-8 bg-[var(--surface-2)] animate-pulse rounded" />)}
        </div>
      ) : data ? (
        <div className="space-y-1 flex-1 overflow-auto" role="list" aria-label="Opening moves">
          {data.moves.map((m, i) => (
            <button
              key={`${m.uci}-${i}`}
              onClick={() => handleMoveClick(m.uci)}
              className="w-full text-left p-2 rounded hover:bg-[var(--surface-hover)] transition flex items-center gap-2"
              role="listitem"
            >
              <span className="font-mono text-sm w-10">{m.san}</span>
              {/* Win% bar: three segments */}
              <div className="flex-1 h-3 bg-[var(--surface-3)] rounded overflow-hidden flex" role="img" aria-label={`White ${m.white}, Draw ${m.draws}, Black ${m.black}`}>
                <div className="bg-[var(--success)]" style={{ width: `${m.white / (m.white + m.draws + m.black) * 100}%` }} />
                <div className="bg-[var(--text-muted)]" style={{ width: `${m.draws / (m.white + m.draws + m.black) * 100}%` }} />
                <div className="bg-[var(--danger)]" style={{ width: `${m.black / (m.white + m.draws + m.black) * 100}%` }} />
              </div>
              <span className="text-xs text-[var(--text-muted)] w-16 text-right">{m.averageRating}</span>
              {m.opening?.eco && (
                <span className="px-1.5 py-0.5 text-xs bg-[var(--surface-2)] text-[var(--primary)] rounded border border-[var(--surface-border)] truncate max-w-[80px]" title={m.opening.name}>
                  {m.opening.eco}
                </span>
              )}
            </button>
          ))}
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-[var(--text-muted)] text-sm">
          No opening data available
        </div>
      )}

      {/* Attribution */}
      <a href="https://lichess.org/opening" target="_blank" rel="noopener noreferrer"
         className="mt-3 text-xs text-[var(--text-muted)] underline-offset-2 hover:text-[var(--text-primary)] transition self-center">
        Opening stats via Lichess Explorer
      </a>
    </div>
  );
};
```

### Anti-Patterns to Avoid
- **Don't fetch when panel inactive:** Violates D-02; wastes Lichess quota and client bandwidth.
- **Don't skip AbortController:** Without it, rapid arrow-key stepping creates request storm (violates P14-06).
- **Don't hardcode colors:** Use design tokens (`var(--success)`, `var(--danger)`, `var(--accent)`) per UI-SPEC.
- **Don't expose Lichess token to client:** Token only in server env via `SECRET_ENV_VARS` (D-03).
- **Don't use global error banner for explorer failures:** Inline fallback per D-08.
- **Don't block SSR with explorer panel:** Lazy-load with `ssr: false` (bundle budget NFR1-02).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| HTTP client with retry, byte cap, SSRF guard | Custom `fetch` wrapper | `SafeFetcher` (existing) | Handles serial queue, in-flight dedup, streaming cap, 429 `Retry-After`, redirect validation — battle-tested in importers |
| SQLite cache with async writes, WAL, LRU/TTL eviction | Custom cache class | Extend `SqlitePersistentCache` pattern | Already handles corruption quarantine, write queue backpressure, graceful shutdown flush |
| ECO opening book with prefix tree + tie-break | Custom opening detection | `@chess/core/eco` (`getOpening`, `detectGameOpening`) | 3865 openings, 8802 tree nodes, lazy-loaded, tie-break by fewer plies |
| Debounced fetch with cancellation | `setTimeout` + flag | `AbortController` + 350 ms timer in `useEffect` | Properly cancels in-flight; no race conditions on rapid updates |
| Lazy-loaded client panel | Dynamic `import()` + `Suspense` manually | `next/dynamic(() => import(...), { ssr: false })` | Next.js 16.4 blessed pattern; code-splits; avoids SSR hydration mismatch |

**Key insight:** The entire server-side resilience stack (SSRF, byte cap, 429 backoff, caching) already exists in `SafeFetcher`. The SQLite cache pattern exists in `SqlitePersistentCache`. The local ECO fallback exists in `@chess/core/eco`. This phase is **composition, not invention** — wire existing pieces together per the 11 locked decisions.

## Runtime State Inventory

> Not a rename/refactor/migration phase — no string replacement or rebranding. This is a greenfield feature addition. **No runtime state inventory required.**

## Common Pitfalls

### Pitfall 1: Request Storm on Arrow-Key Navigation
**What goes wrong:** User holds arrow key to step through moves; hundreds of `/api/explorer` requests fire, hitting Lichess rate limit (20/min) and clogging server queue.
**Why it happens:** No debounce, no `AbortController`, no `isActive` guard.
**How to avoid:** 350 ms debounce (D-06) + `AbortController` cancellation + only fetch when `activeTab === 'explorer'` (D-02).
**Warning signs:** Server logs show rapid repeated calls to `/api/explorer` from same IP; `UPSTREAM_RATE_LIMITED` errors spike.

### Pitfall 2: Lichess Token Leak to Client
**What goes wrong:** `LICHESS_TOKEN` appears in client bundle or network tab.
**Why it happens:** Accidentally passing token via `NEXT_PUBLIC_` env or including in client fetch headers.
**How to avoid:** Token only in server `process.env.LICHESS_TOKEN`; injected in `SafeFetcher` headers server-side; `SECRET_ENV_VARS` redacts from logs (D-03).
**Warning signs:** Token visible in browser devtools Network tab or React DevTools props.

### Pitfall 3: Cache Key Collision Between Databases
**What goes wrong:** Masters and Lichess responses overwrite each other in cache.
**Why it happens:** Cache key omits `db` or `speeds` segment.
**How to avoid:** Key format `db|normalizedFen|speeds` (speeds sorted, comma-joined, empty for Masters).
**Warning signs:** Switching DB selector shows stale data from other DB.

### Pitfall 4: Bundle Budget Breach
**What goes wrong:** First-load JS exceeds 610,092 B (currently ~443 KB, ~167 KB headroom).
**Why it happens:** `OpeningExplorerPanel` not lazy-loaded, or imports heavy deps (e.g., `chart.js`, `date-fns`).
**How to avoid:** `next/dynamic` with `ssr: false`; no new runtime deps; panel only loads when user clicks "More → Opening Explorer".
**Warning signs:** `pnpm test:bundle-budget` fails; bundle analyzer shows explorer chunk in main bundle.

### Pitfall 5: SQLite Corruption on Windows
**What goes wrong:** `SQLITE_BUSY` or `SQLITE_CORRUPT` errors; cache becomes unusable.
**Why it happens:** Concurrent writes without WAL, or process crash mid-write.
**How to avoid:** Use `node:sqlite` with `PRAGMA journal_mode=WAL` (already in `SqlitePersistentCache`); async write queue; on corruption, quarantine and fall back to in-memory (pattern in `cache-backend.ts:139`).
**Warning signs:** `SQLITE_BUSY` or `SQLITE_CORRUPT` in server logs; cache reads return `undefined` unexpectedly.

## Code Examples

### Verified: Server Route Registration (apps/server/src/app.ts)
```typescript
// Source: apps/server/src/app.ts lines 450-451
await fastify.register(importRoutes);
await fastify.register(playRoutes);
// ADD:
import { explorerRoutes } from './routes/explorer';
// ...
await fastify.register(explorerRoutes);
```

### Verified: Tab Registration (apps/web/src/app/page.tsx)
```typescript
// Source: apps/web/src/app/page.tsx lines 84-85
const PRIMARY_TABS: ActiveTab[] = ['summary', 'lines', 'play', 'import', 'inputs', 'review'];
const MORE_TABS: ActiveTab[] = ['engine', 'details', 'analysis'];
// ADD 'explorer' to MORE_TABS:
const MORE_TABS: ActiveTab[] = ['engine', 'details', 'analysis', 'explorer'];
const TAB_ICONS: Record<ActiveTab, React.ReactNode> = {
  // ... add explorer icon
  explorer: <Search size={13} aria-hidden="true" />,
};
const TAB_LABELS: Record<ActiveTab, string> = {
  // ...
  explorer: 'Opening Explorer',
};
// ActiveTab type must include 'explorer':
type ActiveTab = 'summary' | 'lines' | 'engine' | 'details' | 'inputs' | 'analysis' | 'import' | 'play' | 'review' | 'explorer';
```

### Verified: Lazy Load Pattern (apps/web/src/app/page.tsx lines 46-49)
```typescript
// Source: apps/web/src/app/page.tsx
const BoardEditor = dynamic(() => import('../components/BoardEditor').then((m) => m.BoardEditor), { ssr: false });
const AnalysisPanel = dynamic(() => import('../components/AnalysisPanel').then((m) => m.AnalysisPanel), { ssr: false });
const ImportTab = dynamic(() => import('../components/ImportTab').then((m) => m.ImportTab), { ssr: false });
const PlayPanel = dynamic(() => import('../components/PlayPanel').then((m) => m.PlayPanel), { ssr: false });
// ADD:
const OpeningExplorerPanel = dynamic(() => import('../components/OpeningExplorerPanel').then((m) => m.OpeningExplorerPanel), { ssr: false });
```

### Verified: Local ECO Fallback (packages/core/src/eco/index.ts lines 71-91)
```typescript
// Source: packages/core/src/eco/index.ts
export async function getOpening(fen: string): Promise<(OpeningInfo & { ply: number }) | null> {
  await getTree();
  let normFen: string;
  try {
    normFen = normalizeFenKey(fen);
  } catch {
    return null;
  }
  return fenMapCache!.get(normFen) || null;
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Direct client → Lichess API calls | Server proxy via `SafeFetcher` | This phase | Token security, SSRF guard, rate-limit compliance, caching |
| No cache / in-memory only | 7-day SQLite persistent cache | This phase | Offline resilience, survives restarts, shared across clients |
| Manual debounce with flags | `AbortController` + 350 ms timer | React 18 / modern fetch | Proper cancellation, no race conditions |
| Hardcoded colors in components | Design tokens (CSS variables) | v3.0 (Tailwind 4) | Theme parity, accessibility, no hex in v3.0 components |

**Deprecated/outdated:**
- `better-sqlite3` npm package — replaced by built-in `node:sqlite` (Node 22.5+)
- `React.lazy` + `Suspense` for Next.js App Router — use `next/dynamic` per docs
- Global error banners for non-critical feature failures — inline fallbacks per UX-SPEC

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `node:sqlite` `DatabaseSync` API is stable in Node 24.15.0 | Standard Stack | If API changes, cache layer breaks — but Node 24 LTS is stable |
| A2 | Lichess rate limit ~20 req/min per IP/token holds in production | Common Pitfalls | If lower, 350 ms debounce + cache may be insufficient; add client-side rate awareness |
| A3 | `OpeningExplorerPanel` lazy-loaded chunk stays within 167 KB headroom | Bundle Budget | If chunk >167 KB, NFR1-02 fails; monitor via `pnpm test:bundle-budget` |
| A4 | Local ECO book (`@chess/core/eco`) covers enough positions for usable fallback | Fallback UI | If coverage poor, fallback shows empty — but 3865 openings is substantial |
| A5 | `normalizeFenKey` from `@chess/core` matches Lichess FEN normalization | Cache Key | If mismatch, cache misses; verified by existing importer usage |

## Open Questions (RESOLVED)

1. **Cache eviction policy for explorer_cache**
   - What we know: Analysis cache uses LRU by `accessed_at` with 50k cap / 30d TTL.
   - What's unclear: Explorer cache cap (5000? 10000?) and whether LRU is needed or simple TTL sweep suffices.
   - **RESOLVED:** Start with 5000 entries, 7-day TTL, simple `DELETE WHERE expires_at < now()` on init + periodic; add LRU if needed. (Adopted in Plan 01-T3)

2. **Exact `speeds` parameter format for Lichess API**
   - What we know: Spec says `type: array, items: $ref: Speed.yaml` (enum: bullet, blitz, rapid, classical).
   - What's unclear: Whether comma-joined `blitz,rapid,classical` is correct or space-separated.
   - **RESOLVED:** Comma-joined per `URLSearchParams` behavior; test with fake upstream in unit tests. (Adopted in Plan 01-T1 route query params)

3. **Play mode move click: `makeMove` expects SAN or UCI?**
   - What we know: `makeMove(sanOrUci: string)` accepts both per `chessStore.ts:823`.
   - What's unclear: Explorer API returns `uci` field; should we pass UCI or convert to SAN?
   - **RESOLVED:** Pass `uci` directly — `makeMove` handles both via `addMove` in core. (Adopted in Plan 02-T1 / Plan 03-T3 click handler)

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|-------------|-----------|---------|----------|
| Node.js | `node:sqlite`, server runtime | ✓ | v24.15.0 | — |
| `node:sqlite` | SQLite cache | ✓ | built-in | In-memory Map (SafeFetcher default) |
| Fastify | Server proxy route | ✓ | 5.12.5 | — |
| Zod | Request validation | ✓ | 3.23.x | — |
| Next.js 16.4 | Client lazy loading | ✓ | 16.4.6 | — |
| Lichess Explorer API | Upstream data | ✓ | — | Local ECO book (bundled) |
| Stockfish WASM | Not required for this phase | — | — | — |

**Missing dependencies with no fallback:** none
**Missing dependencies with fallback:** none

## Validation Architecture

> Nyquist validation enabled (no `workflow.nyquist_validation: false` in config).

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 5.0.2 (unit/component), Playwright 1.63.0 (E2E) |
| Config file | `apps/server/vitest.config.ts`, `apps/web/vitest.config.ts`, `apps/web/playwright.config.ts` |
| Quick run command | `pnpm --filter @chess/server test` / `pnpm --filter @chess/web test:unit` |
| Full suite command | `pnpm test` (runs all packages + `check-test-counts.mjs`) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|--------------|
| P14-01 | Panel opens, shows win/draw/loss % for current position | component | `pnpm --filter @chess/web test:unit -- OpeningExplorerPanel` | ❌ Wave 0 |
| P14-02 | Switch DB (Masters/Lichess), speed filter works, ECO names show | component | `pnpm --filter @chess/web test:unit -- OpeningExplorerPanel` | ❌ Wave 0 |
| P14-03 | Click move → board navigates (analysis) or plays (play mode) | component + E2E | `pnpm --filter @chess/web test:e2e -- explorer` | ❌ Wave 0 |
| P14-04 | Proxy route uses SafeFetcher, token from env, never leaked | unit | `pnpm --filter @chess/server test -- explorer.test.ts` | ❌ Wave 0 |
| P14-05 | 7-day SQLite cache works; offline → cached or fallback | unit + integration | `pnpm --filter @chess/server test -- explorer-cache.test.ts` | ❌ Wave 0 |
| P14-06 | 350 ms debounce + AbortController prevents request storm | component | `pnpm --filter @chess/web test:unit -- OpeningExplorerPanel` | ❌ Wave 0 |
| P14-07 | Attribution link present in panel footer | component | `pnpm --filter @chess/web test:unit -- OpeningExplorerPanel` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `pnpm --filter @chess/server test --reporter=dot && pnpm --filter @chess/web test:unit --reporter=dot`
- **Per wave merge:** `pnpm test` (full suite across all 4 packages)
- **Phase gate:** Full suite green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `apps/server/test/explorer.test.ts` — covers P14-04 (route validation, SafeFetcher mock, token injection, error codes)
- [ ] `apps/server/test/explorer-cache.test.ts` — covers P14-05 (SQLite cache 7d TTL, key format, hit/miss, corruption fallback)
- [ ] `apps/web/test/components/OpeningExplorerPanel.test.tsx` — covers P14-01,02,03,06,07 (mock `/api/explorer`, debounce, move click, fallback)
- [ ] `apps/web/test/e2e/explorer.spec.ts` — covers P14-01 through P14-07 happy path (open panel, switch DB, click move)
- [ ] Framework install: none (Vitest/Playwright already in deps)

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | — (no user auth in this phase; server env token only) |
| V3 Session Management | no | — |
| V4 Access Control | no | — |
| V5 Input Validation | yes | Zod strict schema on `/api/explorer` query params (`explorerQuerySchema`) |
| V6 Cryptography | no | — (no crypto; HTTPS to Lichess enforced by `fetch`) |
| V7 Error Handling | yes | Structured error codes (`UPSTREAM_RATE_LIMITED`, `UPSTREAM_AUTH_FAILED`, `UPSTREAM_UNAVAILABLE`); no stack traces in production |
| V9 Communication Security | yes | HTTPS to `explorer.lichess.ovh`; `SECRET_ENV_VARS` redacts token from logs |
| V10 Malicious Code | yes | `SafeFetcher` SSRF guard (redirect hostname validation), byte cap (5MB), 429 backoff |
| V11 Business Logic | yes | Rate limit 120/min on `/api/explorer`; 7-day cache TTL; debounce prevents abuse |

### Known Threat Patterns for This Stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| SSRF via redirect to internal host | Tampering | `SafeFetcher` manual redirect + hostname allowlist (already implemented) |
| Upstream response too large (DoS) | Denial of Service | `SafeFetcher` streaming byte cap (configurable, default 5MB) |
| Lichess rate limit exhaustion | Denial of Service | Client debounce (350ms) + server rate limit (120/min) + 7-day cache |
| Token leakage via logs/error messages | Information Disclosure | `SECRET_ENV_VARS` redaction in `getServerConfig()` + `PRODUCTION_LOGGER_REDACT` |
| Cache poisoning via crafted FEN | Tampering | Zod validation + `normalizeFenKey` + parameterized SQLite queries |
| XSS via opening name in ECO badge | Cross-Site Scripting | React auto-escapes; `truncate` + `title` for long names; no `dangerouslySetInnerHTML` |

## Sources

### Primary (HIGH confidence)
- [CITED: github.com/lichess-org/api/blob/master/doc/specs/tags/openingexplorer/lichess.yaml] — /lichess endpoint spec (params, OAuth2, response schema ref)
- [CITED: github.com/lichess-org/api/blob/master/doc/specs/tags/openingexplorer/masters.yaml] — /masters endpoint spec (params, anonymous OK)
- [CITED: github.com/lichess-org/api/blob/master/doc/specs/schemas/OpeningExplorerLichess.yaml] — Response schema: white/draws/black, moves[], opening{eco,name}, topGames, recentGames, history
- [CITED: github.com/lichess-org/api/blob/master/doc/specs/schemas/OpeningExplorerMasters.yaml] — Response schema: white/draws/black, moves[], opening{eco,name}, topGames
- [CITED: github.com/lichess-org/api/blob/master/doc/specs/schemas/OpeningExplorerOpening.yaml] — Opening object: eco, name
- [VERIFIED: apps/server/src/importers/fetcher.ts:32-101] — SafeFetcher class (serial queue, in-flight dedup, byte cap, 429 Retry-After, SSRF, in-memory cache)
- [VERIFIED: apps/server/src/importers/config.ts:14-25] — getImporterConfig() returns lichessToken, lichessBaseUrl, cacheTtlMs
- [VERIFIED: apps/server/src/config.ts:5-12, 38-40] — SECRET_ENV_VARS includes LICHESS_TOKEN; LICHESS_BASE_URL pattern
- [VERIFIED: apps/server/src/routes/play.ts:14-149] — Route template: Zod schema, rateLimit, getPool(), AbortController on close
- [VERIFIED: apps/server/src/cache-backend.ts:1-143] — SqlitePersistentCache with WAL, async write queue (5k), corruption quarantine
- [VERIFIED: apps/web/src/app/page.tsx:46-49, 84-85] — Dynamic import pattern + tab registration (PRIMARY_TABS/MORE_TABS)
- [VERIFIED: apps/web/src/store/chessStore.ts:794-832] — goToPath, makeMove actions
- [VERIFIED: packages/core/src/eco/index.ts:71-91] — getOpening(fen) local ECO fallback
- [VERIFIED: nodejs.org/docs/latest-v24.x/api/sqlite.html] — node:sqlite API (DatabaseSync, StatementSync, WAL)

### Secondary (MEDIUM confidence)
- [CITED: node_modules/next/dist/docs/01-app/02-guides/lazy-loading.md] — next/dynamic with ssr:false pattern for App Router

### Tertiary (LOW confidence)
- None — all critical paths verified from authoritative sources

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all packages verified in codebase or Node built-ins
- Architecture: HIGH — patterns directly sourced from existing codebase files
- Pitfalls: HIGH — derived from known failure modes in similar integrations
- Lichess API: HIGH — fetched from official GitHub specs

**Research date:** 2026-12-04
**Valid until:** 2027-01-04 (30 days — Lichess API stable, Node 24 LTS)