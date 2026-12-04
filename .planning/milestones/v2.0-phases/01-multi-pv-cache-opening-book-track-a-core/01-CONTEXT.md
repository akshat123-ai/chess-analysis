# Phase 1: Multi-PV + Cache + Opening Book (Track A Core) — Implementation Context

**Created:** 2026-11-25  
**Phase:** 01  
**Status:** Decisions locked — ready for planning

---

## Overview

This document captures the implementation decisions ("how") for Phase 1, derived from discuss-phase. Downstream agents (researcher, planner, executor) will use this to understand what is decided vs. what still needs exploration.

**SPEC.md** locks *what* and *why* (requirements, boundaries, acceptance criteria).  
**CONTEXT.md** locks *how* (architecture, patterns, integration points).

---

## Decision Summary

| Area | Decision |
|------|----------|
| **R1: Multi-PV** | `multipv` in `AnalysisLimits` + `JobConfig`; UCI allowlist + explicit reset in `NativeStockfishEngine`; SSE streams `variations[]` |
| **R2: Persistent Cache** | Keep `AnalysisCache` sync; add `PersistentCacheBackend` interface; Server: `node:sqlite` + WAL + async write queue (5k cap); Web: IndexedDB wrapper |
| **R3: ECO** | Build-time script from Lichess TSV → generated TS/JSON in `@chess/core/eco`; lazy-loaded subpath export; build-time validation |
| **R4: Deduplication** | In `AnalysisOrchestrator` keyed by `${normFen}|${engineId}|${multipv}`; ref-counted `AbortSignal` set; abort unsubscribes caller only |

---

## R1: Multi-PV Analysis Support — Implementation Decisions

### Type System Changes

**Files to modify:**
- `packages/core/src/types/index.ts` — Add `multipv?: number` to `AnalysisLimits` (JSDoc: `@min 1 @max 5 @default 1`)
- `apps/server/src/jobStore.ts` (or equivalent Zod schema) — Add `multipv` to job config validation with clamp/coerce

### UCI Allowlist & Reset Logic

**Location:** `packages/engine/src/native.ts` → `NativeStockfishEngine.analyze()`

**Allowlisted UCI options (exact Stockfish names):**
- `MultiPV` — **always** explicitly set (clamped 1..5) on every job
- `Hash` — from engine options
- `Threads` — from engine options  
- `UCI_LimitStrength` — from play mode options
- `UCI_Elo` — from play mode options
- `Skill Level` — if used for strength limiting

**Never forward (metadata keys):**
- `jobId`, `retries`, `pass`, `engineId`

**Reset behavior:** Before every `ucinewgame`/`isready`/`go` sequence, explicitly send:
```typescript
this.client!.sendCommand(`setoption name MultiPV value ${clampedMultipv}`);
```
Where `clampedMultipv = Math.min(5, Math.max(1, limits.multipv ?? 1))`. This ensures a job without `multipv` (or `multipv=1`) resets to 1 after a previous `multipv=3` job.

### SSE Streaming

**Keep existing event shape** — `/api/analysis` SSE already emits progress events with `result: AnalysisResult`.  
- `quick` pass: can use `multipv=1` (or requested `multipv` if >= 2 for consistent UI)  
- `deep` pass: uses requested `multipv` (>= 2 preferred for accurate classification)  
- Response already has `variations[]` + mirrored `evaluation`/`pv`/`bestMove` from `variations[0]`

### WASM Live Analysis

`packages/engine/src/wasm.ts` (if exists) needs same UCI allowlist + explicit `MultiPV` reset.

### Acceptance Mapping

| SPEC Acceptance | Implementation Check |
|-----------------|---------------------|
| R1-A1 | `POST /api/analysis?multipv=3` → `variations` length 3 |
| R1-A2 | `multipv=1` (default) → `evaluation`, `bestMove`, `multipv` unchanged |
| R1-A3 | Job `multipv=3` → next job without `multipv` sends `setoption MultiPV 1` |
| R1-A4 | Abort mid-search → rejection `'Job cancelled'`, zero cache writes, clean state |

---

## R2: Persistent Analysis Cache — Implementation Decisions

### Architecture: Sync Core + Async Backend

**Keep `AnalysisCache` in `@chess/core` synchronous** — fast in-memory LRU, no I/O.  
**Add new interface** in `@chess/core` (e.g., `packages/core/src/persistentCache.ts`):

```typescript
export interface PersistentCacheBackend {
  get(key: string, minDepth: number): Promise<AnalysisResult | undefined>;
  set(key: string, result: AnalysisResult): Promise<void>;
  prune(maxEntries: number, maxBytes: number, ttlMs: number): Promise<number>; // returns evicted count
  close(): Promise<void>;
}
```

**Hydration point:** `AnalysisOrchestrator` (or `JobStore`) owns the backend instance. On cache miss, check backend; on cache hit, write-through to backend asynchronously.

### Server SQLite Backend (`apps/server`)

**Use `node:sqlite` (built-in, Node ≥ 22.5.0 / current is v24.15.0)** — avoids native `better-sqlite3` build issues on Windows.

```typescript
import { DatabaseSync } from 'node:sqlite';
```

**Schema:**
```sql
CREATE TABLE IF NOT EXISTS analysis_cache (
  key TEXT PRIMARY KEY,           -- normalizedFen|engineId|multipv
  fen TEXT NOT NULL,              -- normalized 4-field FEN (for debugging/inspection)
  engine_id TEXT NOT NULL,
  multipv INTEGER NOT NULL,
  depth INTEGER NOT NULL,
  result_json TEXT NOT NULL,      -- JSON-serialized AnalysisResult
  created_at INTEGER NOT NULL,    -- epoch ms
  accessed_at INTEGER NOT NULL    -- epoch ms (for LRU)
);
CREATE INDEX IF NOT EXISTS idx_cache_accessed ON analysis_cache(accessed_at);
```

**WAL mode:** `PRAGMA journal_mode = WAL;` on open.

**Async write queue (in `AnalysisOrchestrator` or dedicated writer):**
- In-memory queue: `Array<{key, result, resolve, reject}>`
- Cap: 5,000 pending writes
- Coalesce: if same `key` appears again, keep only the deepest `depth` entry
- Flush: background microtask or `setImmediate` batch writes (transaction per batch)
- Graceful shutdown: on `SIGINT`/`SIGTERM`, drain queue before exit

**Corruption/quarantine:**
```typescript
try {
  this.db = new DatabaseSync(dbPath, { /* options */ });
  this.db.exec('PRAGMA journal_mode = WAL;');
} catch (e) {
  // Corrupt or locked — quarantine
  const quarantinePath = dbPath + '.corrupt.' + Date.now();
  fs.renameSync(dbPath, quarantinePath);
  console.warn('[cache] SQLite corrupt, quarantined to', quarantinePath, '- falling back to in-memory');
  this.backend = new InMemoryFallbackBackend(); // implements PersistentCacheBackend
}
```

**Prune strategy (called periodically or on size threshold):**
```sql
-- Delete expired (30d)
DELETE FROM analysis_cache WHERE created_at < ?;
-- If still over cap, delete oldest accessed
DELETE FROM analysis_cache WHERE key IN (
  SELECT key FROM analysis_cache ORDER BY accessed_at ASC LIMIT ?
);
```

### Web IndexedDB Backend (`apps/web`)

**Thin wrapper** (no external deps, ~50 lines):

```typescript
// packages/core/src/indexedDbCache.ts (or apps/web/src/cache/indexedDb.ts)
export class IndexedDbCache implements PersistentCacheBackend {
  private db: IDBDatabase | null = null;
  private readonly dbName = 'chess-analysis-cache';
  private readonly storeName = 'games';
  // ... open, get, set, prune with QuotaExceededError handling
}
```

**On `QuotaExceededError`:**
1. Evict oldest games (by `accessed_at`) up to ~10% of capacity
2. Retry once
3. If still fails → log debug warning, fail silently (don't crash UI)

**Capacity:** 200 games or 50 MB, 30-day TTL.

### Acceptance Mapping

| SPEC Acceptance | Implementation Check |
|-----------------|---------------------|
| R2-A1 | Server restart → SQLite serves cached positions; client reload → IndexedDB serves games |
| R2-A2 | Repeat analysis same pos/depth → cache hit < 50ms (in-memory + async backend) |
| R2-A3 | Depth 18 stored; depth 10 write ignored; `minDepth=20` → miss |
| R2-A4 | >50k entries or >100MB or >30d TTL → LRU/TTL eviction |
| R2-A5 | Corrupt DB / full queue / QuotaExceeded → fallback to in-memory, no crash, warning logged |

---

## R3: ECO Opening Book — Implementation Decisions

### Dataset Source & Generation

**Source:** Lichess `chess-openings` repository — CC0, ~3,000+ openings  
**Files:** `a.tsv` through `e.tsv` (ECO codes A00–E99)  
**Build-time script:** `packages/core/scripts/generateEco.ts` (run via `pnpm build:core` or `prepare`)

**Generation steps:**
1. Download/extract TSV files (or vendor them in repo)
2. Parse each row: `ECO`, `Name`, `Moves` (PGN), optionally `FEN`/`EPD`
3. For each opening, play the moves from startpos to get final position FEN
4. Normalize FEN to 4 fields (piece placement, active color, castling, en passant)
5. Skip malformed rows (log warning, continue)
6. Build `Map<string, EcoEntry>`: key = normalized FEN
7. Tie-break for same FEN: prefer **fewer plies** (more canonical mainline) → then first sorted ECO code
8. Emit as generated TypeScript module: `packages/core/src/eco/generated.ts`

**Generated module structure:**
```typescript
// @chess/core/eco/generated.ts
export interface EcoEntry {
  code: string;      // e.g., "C41"
  name: string;      // e.g., "Philidor Defense"
  moves: string;     // PGN moves from startpos, e.g., "e4 e5 Nf3 d6"
  ply: number;       // half-moves from startpos to this position
}

export const ecoMap: Map<string, EcoEntry> = new Map([
  ["rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -", { code: "C41", name: "Philidor Defense", moves: "e4 e5 Nf3 d6", ply: 6 }],
  // ... ~3000 entries
]);

export function getEcoForFen(fen: string): EcoEntry | null {
  const norm = normalizeFenKey(fen); // 4 fields
  return ecoMap.get(norm) ?? null;
}

export function detectGameOpening(fens: string[]): (EcoEntry & { ply: number }) | null {
  let best: (EcoEntry & { ply: number }) | null = null;
  for (let i = 0; i < fens.length; i++) {
    const entry = getEcoForFen(fens[i]);
    if (entry && (!best || entry.ply > best.ply)) {
      best = { ...entry, ply: i + 1 }; // ply in game (1-indexed)
    }
  }
  return best;
}

function normalizeFenKey(fen: string): string {
  const parts = fen.trim().split(/\s+/);
  return parts.length >= 4 ? parts.slice(0, 4).join(' ') : fen;
}
```

### Bundle Budget Protection (Critical)

**Do NOT import `ecoMap` in `packages/core/src/index.ts` (main entry point).**  
**Instead:** Export via dedicated subpath in `package.json`:

```json
// packages/core/package.json
{
  "exports": {
    ".": "./src/index.ts",
    "./eco": "./src/eco/index.ts",
    "./eco/generated": "./src/eco/generated.ts"
  }
}
```

**Web usage:** Lazy-load only when needed:
```typescript
// apps/web/src/features/opening/openingDetector.ts
let ecoModule: typeof import('@chess/core/eco') | null = null;
export async function getEcoForFen(fen: string) {
  if (!ecoModule) ecoModule = await import('@chess/core/eco');
  return ecoModule.getEcoForFen(fen);
}
```

This keeps initial bundle unchanged; budget test (`apps/web/test/bundle-budget.test.ts` cap: 610,092 bytes) passes.

### Acceptance Mapping

| SPEC Acceptance | Implementation Check |
|-----------------|---------------------|
| R3-A1 | `getEcoForFen` returns correct ECO for test positions (Opera C41, Evergreen C52, Najdorf B90, Ruy Lopez C60-C99) |
| R3-A2 | Invalid/unknown FEN → `null`, zero throws |
| R3-A3 | `detectGameOpening` returns deepest match for full game mainline |
| R3-A4 | `pnpm build` + bundle budget test → zero regression |
| R3-A5 | ECO lookup < 1ms/ply (unit test with `performance.now()`) |

---

## R4: Request Deduplication — Implementation Decisions

### Location: `AnalysisOrchestrator`

**Why Orchestrator?** It sits above `EnginePool` and is shared by `JobStore` (server) and any direct callers. It has visibility into all in-flight requests regardless of origin.

### Key Structure

```typescript
// packages/engine/src/orchestrator.ts
interface InFlightJob {
  key: string;                          // ${normFen}|${engineId}|${multipv}
  promise: Promise<AnalysisResult>;
  abortController: AbortController;
  subscribers: Set<AbortSignal>;        // ref-count via AbortSignal
  depth: number;                        // requested depth for this job
}

private inFlight = new Map<string, InFlightJob>();
```

### Deduplication Logic

```typescript
async analyze(fen: string, limits: AnalysisLimits, engineId: string, signal?: AbortSignal): Promise<AnalysisResult> {
  const key = `${normalizeFenKey(fen)}|${engineId}|${limits.multipv ?? 1}`;
  const existing = this.inFlight.get(key);
  
  if (existing && existing.depth >= (limits.depth ?? Infinity)) {
    // Can satisfy from in-flight job — subscribe
    return new Promise((resolve, reject) => {
      const subscriberAbort = new AbortController();
      existing.subscribers.add(subscriberAbort.signal);
      
      // If caller aborts, unsubscribe only this caller
      signal?.addEventListener('abort', () => {
        existing.subscribers.delete(subscriberAbort.signal);
        reject(new Error('Job cancelled'));
      });
      
      existing.promise.then(resolve, reject);
    });
  }
  
  // New job needed
  const controller = new AbortController();
  const promise = this.enginePool.analyze(fen, limits, { 
    engineId, 
    signal: controller.signal 
  });
  
  const job: InFlightJob = { key, promise, abortController: controller, subscribers: new Set(), depth: limits.depth ?? 0 };
  this.inFlight.set(key, job);
  
  try {
    const result = await promise;
    return result;
  } finally {
    // Cleanup: if subscribers remain, they'll get the result; else remove
    if (job.subscribers.size === 0) {
      this.inFlight.delete(key);
    }
  }
}
```

### Abort Behavior

- **Caller aborts:** Remove only that caller's `AbortSignal` from `subscribers`; resolve/reject that caller's promise with `'Job cancelled'`
- **Underlying job aborted:** Only when `subscribers.size === 0` (all callers unsubscribed) → call `enginePool.stop()` or let it complete naturally
- **Job completes:** All subscribers receive the same `AnalysisResult`; then if `subscribers.size === 0`, remove from `inFlight`

### Acceptance Mapping

| SPEC Acceptance | Implementation Check |
|-----------------|---------------------|
| R4-A4 | Concurrent duplicate request: caller A aborts, caller B receives full result |

---

## Cross-Cutting Concerns

### Testing Strategy

- **Unit tests** for each new function/module (vitest)
- **Integration tests** for cache backend (server SQLite, web IndexedDB)
- **E2E tests** for Multi-PV SSE API and opening detection
- **Existing tests** must remain green (baseline: core:174, engine:40, server:131, web-unit:79, web-e2e:149)

### Performance Budgets

- SSE first frame < 500ms
- Cache hit < 50ms  
- ECO lookup < 1ms/ply
- Web bundle: no regression (610,092 bytes cap)

### Dependencies Added

| Package | Dependency | Type |
|---------|------------|------|
| `@chess/server` | `node:sqlite` (built-in) | Runtime |
| `@chess/core` | None (ECO generated as source) | Build-time only |
| `@chess/web` | None (native IndexedDB) | — |

---

## Files to Create / Modify (Preview for Planner)

### New Files
- `packages/core/src/persistentCache.ts` — `PersistentCacheBackend` interface
- `packages/core/src/eco/index.ts` — Public ECO API (`getEcoForFen`, `detectGameOpening`)
- `packages/core/src/eco/generated.ts` — Generated at build (gitignored or committed)
- `packages/core/scripts/generateEco.ts` — Build script
- `apps/server/src/cache/sqliteBackend.ts` — SQLite implementation
- `apps/web/src/cache/indexedDbBackend.ts` — IndexedDB implementation

### Modified Files
- `packages/core/src/types/index.ts` — `AnalysisLimits.multipv`
- `packages/engine/src/native.ts` — UCI allowlist, explicit MultiPV reset
- `packages/engine/src/orchestrator.ts` — In-flight deduplication, backend hydration
- `packages/engine/src/wasm.ts` — Same UCI allowlist (if used)
- `apps/server/src/jobStore.ts` (or Zod schema) — `multipv` validation
- `apps/server/src/app.ts` — SSE passes with `multipv`
- `packages/core/package.json` — Subpath export for `./eco`

---

## Deferred / Out of Scope (Per SPEC)

- Cloud engine fallback (Phase 2)
- Engine profiles (Phase 2)
- Opening Explorer UI (Track B, Phase 4+)
- Game review mode, eval graph, annotations (Milestone 2)
- Shareable URLs (Phase 6)
- SSE hardening (heartbeat, progress events) (Phase 3)

---

## Next Steps

1. **`/gsd-plan-phase 1`** — Create detailed `PLAN.md` with task breakdown, dependencies, wave parallelization
2. **`/gsd-execute-phase 1`** — Execute implementation per plan
3. **`/gsd-verify-work 1`** — Validate against acceptance criteria

---

*CONTEXT.md locked — downstream agents can proceed without further user clarification.*