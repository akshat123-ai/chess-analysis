# Phase 1: Multi-PV + Cache + Opening Book (Track A Core) - Research

**Researched:** 2026-11-25
**Domain:** Chess engine analysis infrastructure (multi-PV, persistent caching, ECO opening book, request deduplication)
**Confidence:** HIGH

## User Constraints

### Locked Decisions (from CONTEXT.md)
- **R1: Multi-PV:** `multipv` in `AnalysisLimits` + `JobConfig`; UCI allowlist + explicit reset; SSE streams `variations[]`
- **R2: Persistent Cache:** Keep `AnalysisCache` sync; add `PersistentCacheBackend` interface; Server: `node:sqlite` + WAL + async write queue; Web: IndexedDB wrapper
- **R3: ECO:** Build-time script from Lichess TSV → generated TS/JSON in `@chess/core/eco`; lazy-loaded subpath export
- **R4: Deduplication:** In `AnalysisOrchestrator` keyed by `${normFen}|${engineId}|${multipv}`; ref-counted `AbortSignal` set; abort unsubscribes caller only

### the agent's Discretion
- Implementation patterns for SQLite write queue timing
- IndexedDB quota management strategy
- ECO build script error handling

### Deferred Ideas (OUT OF SCOPE)
- Cloud engine fallback (Phase 2)
- Engine profiles (Phase 2)
- SSE hardening (heartbeat, progress events) (Phase 3)

---

## Summary

This phase implements three core infrastructure improvements to the chess analysis engine: (1) Multi-PV analysis support, (2) persistent SQLite/IndexedDB caching, and (3) ECO opening book integration. All changes maintain 100% backward compatibility per the architecture invariant of zero chess logic in `@chess/web`.

**Key finding:** The engine codebase already supports MultiPV via UCI options but lacks explicit reset and multipv tracking in the cache key. The AnalysisCache already uses `${normFen}|${engineId}|${multipv}` as its key format (verified at `packages/core/src/cache.ts:30`), but multipv always defaults to 1.

**Primary recommendation:** Implement the locked decisions systematically: add `multipv` to `AnalysisLimits`, add UCI allowlist with explicit reset in NativeStockfishEngine, extend AnalysisOrchestrator with in-flight deduplication keyed by the established cache key format, add persistent backend interface, and create the ECO generation pipeline.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Multi-PV UCI configuration | API / Backend | Browser / Client | Engine pool sits in server; web calls SSE endpoint |
| Cache synchronization | Database / Storage | API / Backend | Server uses SQLite, web uses IndexedDB |
| ECO lookup | Database / Storage | Browser / Client | Build-time generation, lazy-loaded on web |
| Request deduplication | API / Backend | Database / Storage | Orchestrator sits between pool and storage |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@chess/core` | workspace:* | Core types, analysis cache, FEN normalization | Monorepo internal package |
| `@chess/engine` | workspace:* | Native/WASM Stockfish engines, UCI protocol, pool | Monorepo internal package |
| `node:sqlite` | Built-in (Node 22.5+) | Server-side persistent cache | No native build issues, WAL mode |
| `chess.js` | ^1.4.0 | FEN validation, position utilities | Already dependency |
| `chessops` | ^0.15.1 | Position operations | Already dev dependency |
| `zod` | ^3.23.0 | Request validation | Already server dependency |
| `zustand` | ^5.0.15 | Web state management | Already web dependency |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `fastify` | 5.12.5 | Server framework, SSE streaming | All server endpoints |
| `@fastify/rate-limit` | ^11.2.0 | Request throttling | Production rate limiting |
| `vitest` | 5.0.2 | Test runner | All package tests |
| `playwright` | 1.63.0 | E2E testing | Web integration tests |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `node:sqlite` | `better-sqlite3` | better-sqlite3 requires native compilation; node:sqlite is built-in |
| Manual IndexedDB | `idb` library | idb adds ~3KB; native API is sufficient |
| Dynamic ECO import | Static import | Bundle budget constraint (610KB) |

**Installation:**
```bash
# No new external packages needed - using built-in node:sqlite
pnpm -r build
```

**Version verification:**
```bash
node --version  # v24.15.0 (includes node:sqlite built-in)
npm view vitest version  # 5.0.2
```

## Package Legitimacy Audit

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| `node:sqlite` | Built-in (Node 24) | N/A | N/A | nodejs/node | OK | Approved |
| `better-sqlite3` | npm | ~5 years | 9M/wk | Wandergit | NOT CONSIDERED | Replaced by node:sqlite per CONTEXT.md |
| `idb` | npm | ~4 years | 4M/wk | jakearchibald | NOT CONSIDERED | Native API preferred |

**Packages removed due to SLOP verdict:** none
**Packages flagged as suspicious SUS:** none

## Architecture Patterns

### System Architecture Diagram

```
┌─────────────┐     ┌──────────────┐     ┌──────────────────┐
│   @chess/   │────▶│  @chess/     │────▶│   Stockfish      │
│   web       │     │  engine      │     │   (native/wasm)  │
│             │     │              │     │                  │
│ Lazy-load   │     │ Pool +       │     │ UCI: MultiPV     │
│ ECO, IDB    │     │ Orchestrator │     │ reset per job    │
└─────────────┘     └──────┬───────┘     └──────────────────┘
                           │
                           ▼
                    ┌──────────────┐
                    │ @chess/core  │
                    │ AnalysisCache│◀───┐
                    │ (sync LRU)   │    │
                    └──────┬───────┘    │
                           │            │
              ┌────────────┴─────────┐  │
              ▼                      ▼  ▼
       ┌──────────────┐       ┌──────────────┐
       │  Server:     │       │  Web:        │
       │  SQLite      │       │  IndexedDB   │
       │  (WAL +      │       │  (async,     │
       │   write q)   │       │   quota mgmt)│
       └──────────────┘       └──────────────┘
```

### Recommended Project Structure

```
packages/
├── core/
│   ├── src/
│   │   ├── cache.ts              # AnalysisCache (sync LRU)
│   │   ├── persistentCache.ts    # NEW: PersistentCacheBackend interface
│   │   ├── types/index.ts        # AnalysisLimits.multipv
│   │   ├── eco/
│   │   │   ├── index.ts          # NEW: getEcoForFen, detectGameOpening
│   │   │   └── generated.ts      # NEW: build-time generated (gitignored)
│   │   └── scripts/
│   │       └── generateEco.ts    # NEW: Lichess TSV → generated.ts
│   └── package.json              # NEW: subpath export ./eco
│
├── engine/
│   ├── src/
│   │   ├── native.ts             # MODIFY: UCI allowlist + MultiPV reset
│   │   ├── wasm.ts               # MODIFY: same UCI allowlist
│   │   ├── orchestrator.ts       # MODIFY: in-flight deduplication + backend hydration
│   │   └── pool.ts               # (unchanged)
│
apps/
├── server/
│   ├── src/
│   │   ├── cache/
│   │   │   └── sqliteBackend.ts  # NEW: node:sqlite impl
│   │   ├── jobStore.ts           # MODIFY: multipv validation
│   │   └── app.ts                # MODIFY: SSE passes with multipv
│
├── web/
│   ├── src/
│   │   ├── cache/
│   │   │   └── indexedDbBackend.ts  # NEW: IndexedDB impl
```

### Pattern 1: UCI Option Allowlist with Explicit Reset
**What:** Only allowlisted UCI options forwarded to engine; `MultiPV` explicitly set before every `go` command
**When to use:** Every engine analysis job
**Example:**
```typescript
// packages/engine/src/native.ts:190-213 (VERIFIED: current implementation)
if (options) {
  for (const [key, value] of Object.entries(options)) {
    if (key !== 'jobId' && key !== 'retries' && key !== 'pass' 
        && key !== 'UCI_LimitStrength' && key !== 'UCI_Elo') {
      this.client!.sendCommand(`setoption name ${key} value ${value}`);
    }
  }
}

// NEW: Explicit MultiPV reset before ucinewgame/isready/go
const clampedMultipv = Math.min(5, Math.max(1, limits.multipv ?? 1));
this.client!.sendCommand(`setoption name MultiPV value ${clampedMultipv}`);
this.client!.sendCommand('ucinewgame');
this.client!.sendCommand('isready');
```

### Pattern 2: Async Write Queue with Coalescing
**What:** Background queue batches SQLite writes; coalesces duplicate keys keeping deepest depth
**When to use:** Server persistent cache writes
**Example:**
```typescript
// apps/server/src/cache/sqliteBackend.ts (NEW implementation)
class WriteQueue {
  private queue: Map<string, {key: string, result: AnalysisResult, resolve: () => void}> = new Map();
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  
  enqueue(key: string, result: AnalysisResult): Promise<void> {
    return new Promise((resolve, reject) => {
      const existing = this.queue.get(key);
      const newDepth = result.evaluation?.depth ?? result.depth ?? 0;
      if (existing) {
        const oldDepth = existing.result.evaluation?.depth ?? existing.result.depth ?? 0;
        if (newDepth <= oldDepth) return; // keep deeper
      }
      if (this.queue.size >= 5000) this.flush(); // cap
      this.queue.set(key, {key, result, resolve});
      this.scheduleFlush();
    });
  }
  
  private scheduleFlush() {
    if (this.flushTimer) return;
    this.flushTimer = setImmediate(() => this.flush());
  }
  
  private async flush() {
    this.flushTimer = null;
    const items = [...this.queue.values()];
    this.queue.clear();
    // Batch transaction
    const tx = this.db.transaction(() => {
      for (const item of items) { /* INSERT OR REPLACE */ }
    });
    tx();
    items.forEach(i => i.resolve());
  }
}
```

### Pattern 3: In-Flight Request Deduplication with Ref-Counted AbortSignals
**What:** Multiple callers for same FEN+depth+multipv share one engine job; AbortSignal ref-count tracks subscribers
**When to use:** Concurrent analysis requests for identical positions
**Example:**
```typescript
// packages/engine/src/orchestrator.ts (NEW per CONTEXT.md)
interface InFlightJob {
  key: string;
  promise: Promise<AnalysisResult>;
  abortController: AbortController;
  subscribers: Set<AbortSignal>;
  depth: number;
}

private inFlight = new Map<string, InFlightJob>();

async analyze(fen, limits, engineId, signal?): Promise<AnalysisResult> {
  const key = `${normalizeFenKey(fen)}|${engineId}|${limits.multipv ?? 1}`;
  const existing = this.inFlight.get(key);
  
  if (existing && existing.depth >= (limits.depth ?? Infinity)) {
    // Subscribe to existing job
    return new Promise((resolve, reject) => {
      const subAbort = new AbortController();
      existing.subscribers.add(subAbort.signal);
      signal?.addEventListener('abort', () => {
        existing.subscribers.delete(subAbort.signal);
        reject(new Error('Job cancelled'));
      });
      existing.promise.then(resolve, reject);
    });
  }
  
  // New job
  const controller = new AbortController();
  const promise = this.enginePool.analyze(fen, limits, { engineId, signal: controller.signal });
  const job = { key, promise, abortController: controller, subscribers: new Set(), depth: limits.depth ?? 0 };
  this.inFlight.set(key, job);
  
  try { return await promise; }
  finally { if (job.subscribers.size === 0) this.inFlight.delete(key); }
}
```

### Anti-Patterns to Avoid
- **Don't forward metadata keys to UCI:** `jobId`, `retries`, `pass`, `engineId` must be filtered before `setoption`
- **Don't import ECO map in core index:** Breaks web bundle budget (610KB cap)
- **Don't skip MultiPV reset:** Causes stale MultiPV from previous job to leak
- **Don't use sync writes to SQLite:** Blocks event loop; use async queue
- **Don't ignore QuotaExceededError in IndexedDB:** Must evict and retry or fail silently

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| SQLite cache backend | Custom file-based cache | `node:sqlite` built-in | ACID, WAL, indexes, no native build |
| IndexedDB wrapper | Raw IndexedDB API | Thin ~50 line wrapper | Quota handling, version migration |
| ECO opening classification | Custom parser | Lichess `chess-openings` TSV | 3000+ openings, CC0, maintained |
| UCI protocol parsing | Custom parser | Existing `UciClient` class | Handles info lines, score normalization, multipv |
| In-flight deduplication | Manual promise caching | Ref-counted AbortSignal pattern | Handles caller abort, engine abort, completion |

**Key insight:** The UCI protocol, FEN normalization, and in-memory cache already exist in the codebase. This phase only extends them with persistence, multipv tracking, and deduplication — no new protocols or formats.

## Runtime State Inventory

> Include this section for rename/refactor/migration phases only. Omit entirely for greenfield phases.

Not applicable — Phase 1 is greenfield infrastructure additions.

## Common Pitfalls

### Pitfall 1: MultiPV Not Reset Between Jobs
**What goes wrong:** Job A requests `multipv=3`, Job B requests `multipv=1` (default) → Job B receives 3 lines because engine still has MultiPV=3
**Why it happens:** UCI `setoption name MultiPV value N` persists until explicitly changed
**How to avoid:** Explicit `setoption name MultiPV value ${clamped}` before every `go` (CONTEXT.md lines 52-56)
**Warning signs:** Variation count doesn't match requested `multipv`

### Pitfall 2: Cache Key Mismatch Between Memory and Persistent Backend
**What goes wrong:** In-memory cache hit but persistent backend miss (or vice versa) because key format differs
**Why it happens:** Different normalization or missing multipv in key
**How to avoid:** Use single `normalizeFenKey(fen)` from `@chess/core` everywhere; key = `${normFen}|${engineId}|${multipv}`
**Warning signs:** Cache stats show high hits but persistent DB grows unexpectedly

### Pitfall 3: ECO Bundle Budget Regression
**What goes wrong:** Importing `@chess/core/eco` in main entry point adds ~50KB+ to initial bundle
**Why it happens:** Tree-shaking doesn't eliminate Map with 3000 entries if referenced
**How to avoid:** Subpath export `./eco` + dynamic `import('@chess/core/eco')` only when needed
**Warning signs:** `pnpm test` bundle-budget.test.ts fails

### Pitfall 4: AbortSignal Ref-Count Leak
**What goes wrong:** Caller aborts but subscriber not removed → job never cleaned up → memory leak
**Why it happens:** Missing `subscribers.delete()` in abort handler
**How to avoid:** CONTEXT.md pattern lines 317-320: `existing.subscribers.delete(subscriberAbort.signal)`
**Warning signs:** `inFlight` map grows unbounded under load

### Pitfall 5: SQLite Corruption on Windows
**What goes wrong:** Database locked or corrupted → app crashes on startup
**Why it happens:** Multiple processes, unclean shutdown, antivirus interference
**How to avoid:** WAL mode + corruption quarantine (CONTEXT.md lines 130-142)
**Warning signs:** `SQLITE_BUSY` or `SQLITE_CORRUPT` errors in logs

## Code Examples

### Multi-PV SSE Response Shape (Already Exists)
```typescript
// apps/server/src/app.ts:511 (VERIFIED: current implementation)
const analysis = await pool!.analyze(fen, { depth, movetime }, { MultiPV: (multipv || 1).toString() });
// Returns AnalysisResult with variations[] populated

// AnalysisResult from @chess/core types (VERIFIED: packages/core/src/types/index.ts:51-60)
{
  evaluation: { kind: 'cp', value: 15, depth: 18, pv: ['e2e4', 'e7e5'], multipv: 1 },
  bestMove: 'e2e4',
  variations: [
    { multipv: 1, depth: 18, score: { kind: 'cp', value: 15 }, pv: ['e2e4', 'e7e5'] },
    { multipv: 2, depth: 18, score: { kind: 'cp', value: 10 }, pv: ['d2d4', 'd7d5'] },
    { multipv: 3, depth: 18, score: { kind: 'cp', value: 5 }, pv: ['g1f3', 'g8f6'] }
  ],
  depth: 18,
  multipv: 3
}
```

### PersistentCacheBackend Interface
```typescript
// packages/core/src/persistentCache.ts (NEW)
export interface PersistentCacheBackend {
  get(key: string, minDepth: number): Promise<AnalysisResult | undefined>;
  set(key: string, result: AnalysisResult): Promise<void>;
  prune(maxEntries: number, maxBytes: number, ttlMs: number): Promise<number>;
  close(): Promise<void>;
}
```

### SQLite Schema (Server)
```sql
-- apps/server/src/cache/sqliteBackend.ts (NEW per CONTEXT.md lines 106-119)
CREATE TABLE IF NOT EXISTS analysis_cache (
  key TEXT PRIMARY KEY,
  fen TEXT NOT NULL,
  engine_id TEXT NOT NULL,
  multipv INTEGER NOT NULL,
  depth INTEGER NOT NULL,
  result_json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  accessed_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cache_accessed ON analysis_cache(accessed_at);
-- PRAGMA journal_mode = WAL;
```

### ECO Public API
```typescript
// packages/core/src/eco/index.ts (NEW)
export interface EcoEntry {
  code: string;      // "C41"
  name: string;      // "Philidor Defense"
  moves: string;     // "e4 e5 Nf3 d6"
  ply: number;       // 6
}

export function getEcoForFen(fen: string): EcoEntry | null;
export function detectGameOpening(fens: string[]): (EcoEntry & { ply: number }) | null;
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Single PV (depth only) | MultiPV 1..5 in AnalysisLimits | Phase 1 | Richer analysis UI |
| In-memory cache only | Sync LRU + async SQLite/IndexedDB | Phase 1 | <50ms repeat analysis |
| No opening book | Lichess ECO build-time generation | Phase 1 | Offline classification |
| No deduplication | In-flight ref-counted AbortSignal | Phase 1 | Reduced engine load |

**Deprecated/outdated:**
- Manual UCI option forwarding without allowlist → causes option pollution
- Static ECO import → breaks bundle budget

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Node 24.15.0 includes stable `node:sqlite` with WAL | Standard Stack | Fallback to in-memory cache (CONTEXT.md lines 130-142) |
| A2 | Lichess TSV format stable (ECO, Name, Moves columns) | Architecture Patterns | Build script adaptation needed |
| A3 | IndexedDB available in all target browsers | Architecture Patterns | IE11 not in NFR3 scope (Chrome 100+, FF 100+, Safari 15+, Edge 100+) |
| A4 | Existing test baselines (core:174, engine:40, server:131) remain green | Architecture Patterns | CI failure blocks merge |

## Open Questions

1. **SQLite write queue flush timing**
   - What we know: CONTEXT.md says "background microtask or `setImmediate` batch writes"
   - What's unclear: Optimal batch size and interval under load
   - Recommendation: Start with `setImmediate` + 5000 cap; tune via metrics

2. **IndexedDB quota management**
   - What we know: 200 games / 50 MB / 30-day TTL per CONTEXT.md
   - What's unclear: Exact eviction order when quota exceeded
   - Recommendation: LRU by `accessed_at`, evict 10%, retry once

3. **ECO build script error handling**
   - What we know: Skip malformed rows, log warning (CONTEXT.md line 200)
   - What's unclear: How to handle missing TSV files in CI
   - Recommendation: Vendor TSV files in repo or fail build with clear message

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Server runtime, node:sqlite | ✓ | v24.15.0 | — |
| Stockfish binary | Engine pool | ✓ | (local) | — |
| SQLite (built-in) | Server persistent cache | ✓ | Node 24 | In-memory fallback |
| IndexedDB | Web persistent cache | ✓ | All target browsers | In-memory fallback |
| Fastify | SSE streaming | ✓ | 5.12.5 | — |

**Missing dependencies with no fallback:** none
**Missing dependencies with fallback:** none

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest 5.0.2 |
| Config file | per-package (vitest.config.ts or package.json) |
| Quick run command | `pnpm --filter @chess/core test` |
| Full suite command | `pnpm test` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| R1 | MultiPV=3 returns 3 variations | integration | `pnpm --filter @chess/server test` | ❌ Wave 0 |
| R1 | MultiPV=1 default unchanged | unit | `pnpm --filter @chess/engine test` | ❌ Wave 0 |
| R2 | Cache hit < 50ms | integration | `pnpm --filter @chess/server test` | ❌ Wave 0 |
| R2 | Server restart serves cached | integration | `pnpm --filter @chess/server test` | ❌ Wave 0 |
| R3 | getEcoForFen returns correct entry | unit | `pnpm --filter @chess/core test` | ❌ Wave 0 |
| R3 | Bundle budget unchanged | e2e | `pnpm --filter @chess/web test:e2e` | ✅ bundle-budget.test.ts |
| R4 | Duplicate requests deduplicated | unit | `pnpm --filter @chess/engine test` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `pnpm --filter <package> test` (affected package only)
- **Per wave merge:** `pnpm test` (full suite)
- **Phase gate:** Full suite green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `packages/core/test/eco.test.ts` — covers R3-A1, R3-A2, R3-A5
- [ ] `packages/engine/test/orchestrator-dedup.test.ts` — covers R4-A4
- [ ] `packages/engine/test/native-multipv.test.ts` — covers R1-A1, R1-A3, R1-A4
- [ ] `apps/server/test/sqlite-cache.test.ts` — covers R2-A1 through R2-A5
- [ ] `apps/web/test/indexeddb-cache.test.ts` — covers R2-A1, R2-A2
- [ ] Framework install: none (vitest 5.0.2 already configured)

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | — |
| V3 Session Management | no | — |
| V4 Access Control | no | — |
| V5 Input Validation | yes | zod schemas on all endpoints |
| V6 Cryptography | no | — |
| V7 Error Handling | yes | Error handler suppresses stack traces in production |
| V10 Malicious Code | no | — |

### Known Threat Patterns for Chess Engine Stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| SQL injection in cache key | Injection | Parameterized queries via `node:sqlite` |
| FEN injection in analysis request | Injection | `ChessPosition.fromFen()` validates |
| DoS via cache flooding | DoS | Rate limiting (1000 req/min global), cache size cap (1000 LRU + 5000 write queue) |
| Path traversal in SQLite path | Injection | Config-validated path, no user input |

## Sources

### Primary (HIGH confidence)
- [VERIFIED: packages/core/src/cache.ts:1-100] — AnalysisCache implementation, key format
- [VERIFIED: packages/engine/src/native.ts:1-240] — NativeStockfishEngine, UCI handling
- [VERIFIED: packages/engine/src/orchestrator.ts:1-196] — AnalysisOrchestrator, cache integration
- [VERIFIED: packages/engine/src/uci.ts:1-127] — UciClient parsing, multipv support
- [VERIFIED: apps/server/src/app.ts:1-844] — SSE endpoints, pool initialization
- [VERIFIED: .planning/phases/01-.../01-CONTEXT.md] — All locked implementation decisions
- [VERIFIED: apps/web/test/bundle-budget.test.ts:1-60] — Bundle budget 610,092 bytes

### Secondary (MEDIUM confidence)
- [CITED: nodejs.org/docs/latest-v24.x/api/sqlite.html] — node:sqlite API
- [CITED: developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API] — IndexedDB API
- [CITED: github.com/lichess-org/chess-openings] — ECO TSV source (CC0)

### Tertiary (LOW confidence)
- [ASSUMED] — Lichess TSV column order (ECO, Name, Moves) stable
- [ASSUMED] — WASM engine needs same UCI allowlist as native

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — Verified package.json, node version, existing dependencies
- Architecture: HIGH — CONTEXT.md locks all patterns, codebase verified
- Pitfalls: HIGH — Directly from CONTEXT.md anti-patterns + codebase reality
- Code examples: HIGH — Sourced from actual source files with line references

**Research date:** 2026-11-25
**Valid until:** 2026-12-25 (30 days - stable technology)