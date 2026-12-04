# Phase 1: Multi-PV + Cache + Opening Book (Track A Core) - Pattern Map

**Mapped:** 2026-11-25
**Files analyzed:** 18 new & modified files
**Analogs found:** 12 / 18

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `packages/core/src/types/index.ts` | model | CRUD | `packages/core/src/cache.ts` | exact |
| `packages/core/src/persistentCache.ts` | service | CRUD | `packages/core/src/cache.ts` | role-match |
| `packages/core/src/eco/index.ts` | service | request-response | `packages/core/src/classification/index.ts` | role-match |
| `packages/core/src/eco/generated.ts` | model | file-I/O | `packages/core/src/cache.ts` | partial |
| `packages/core/scripts/generateEco.ts` | utility | transform | `scripts/*.ts` | role-match |
| `packages/engine/src/native.ts` | service | request-response | `packages/engine/src/native.ts` (existing) | exact |
| `packages/engine/src/orchestrator.ts` | service | event-driven | `packages/engine/src/orchestrator.ts` (existing) | exact |
| `packages/engine/src/wasm.ts` | service | request-response | `packages/engine/src/native.ts` | role-match |
| `apps/server/src/jobStore.ts` | service | request-response | `apps/server/src/jobStore.ts` (existing) | exact |
| `apps/server/src/config.ts` | config | CRUD | `apps/server/src/config.ts` (existing) | exact |
| `apps/server/src/app.ts` | controller | request-response | `apps/server/src/app.ts` (existing) | exact |
| `apps/server/src/cache/sqliteBackend.ts` | service | CRUD | `packages/core/src/cache.ts` | role-match |
| `apps/web/src/cache/indexedDbBackend.ts` | service | CRUD | N/A - no IndexedDB backend exists | no-analog |

## Pattern Assignments

### `packages/core/src/types/index.ts` (model, CRUD)

**Analog:** `packages/core/src/types/index.ts` (existing, lines 1-78)

**Modify `AnalysisLimits` interface** (lines 16-20):
```typescript
export interface AnalysisLimits {
  depth?: number;
  movetime?: number;
  nodes?: number;
  multipv?: number;  // Add this field
}
```

**Core pattern:** Add optional field with JSDoc comment for min/max validation (context from CONTEXT.md lines 32-34).

---

### `packages/core/src/persistentCache.ts` (service, CRUD)

**Analog:** `packages/core/src/cache.ts` lines 1-100

**Imports pattern** (lines 1-2):
```typescript
import { AnalysisResult } from './types';
```

**Interface pattern** (from CONTEXT.md lines 87-94):
```typescript
export interface PersistentCacheBackend {
  get(key: string, minDepth: number): Promise<AnalysisResult | undefined>;
  set(key: string, result: AnalysisResult): Promise<void>;
  prune(maxEntries: number, maxBytes: number, ttlMs: number): Promise<number>;
  close(): Promise<void>;
}
```

**Error handling pattern** (from cache.ts line 36-40):
```typescript
if (depth < minDepth) {
  this.misses++;
  return undefined;
}
```

---

### `packages/core/src/eco/index.ts` (service, request-response)

**Analog:** `packages/core/src/classification/index.ts` (lines 1-7)

**Exports pattern** (lines 1-7):
```typescript
export * from './types';
export * from './winPercent';
export * from './config';
// ... other exports
```

**Pattern:** Use barrel export pattern to expose public API functions.

---

### `packages/core/src/eco/generated.ts` (model, file-I/O)

**Analog:** `packages/core/src/cache.ts` structure (lines 11-26)

**Map structure pattern** (from CONTEXT.md lines 206-240):
```typescript
export interface EcoEntry {
  code: string;
  name: string;
  moves: string;
  ply: number;
}

export const ecoMap: Map<string, EcoEntry> = new Map([...]);

export function getEcoForFen(fen: string): EcoEntry | null {
  const norm = normalizeFenKey(fen);
  return ecoMap.get(norm) ?? null;
}

export function detectGameOpening(fens: string[]): (EcoEntry & { ply: number }) | null {
  // ...
}
```

**Cache key normalization** (lines 3-9 from cache.ts):
```typescript
function normalizeFenKey(fen: string): string {
  const parts = fen.trim().split(/\s+/);
  return parts.length >= 4 ? parts.slice(0, 4).join(' ') : fen;
}
```

---

### `packages/core/scripts/generateEco.ts` (utility, transform)

**Analog:** `scripts/*.ts` files in the project root

**Script structure pattern** (from `scripts/generate-review-report.ts`):
```typescript
import path from 'path';
import fs from 'fs';

export async function main() {
  // Download/process TSV files
  // Parse rows
  // Generate TypeScript module
  // Write to output file
}

if (require.main === module) {
  main().catch(console.error);
}
```

---

### `packages/engine/src/native.ts` (service, request-response) - UCI Allowlist

**Existing file - modify lines 183-189 and add MultiPV reset**

**UCI allowlist pattern** (lines 51-50 from CONTEXT.md):
```typescript
// Never forward (metadata keys):
// - jobId, retries, pass, engineId

// Allowlisted UCI options (exact Stockfish names):
// - MultiPV — always explicitly set (clamped 1..5) on every job
// - Hash — from engine options
// - Threads — from engine options
// - UCI_LimitStrength — from play mode options
// - UCI_Elo — from play mode options
// - Skill Level — if used for strength limiting
```

**Reset behavior pattern** (lines 52-56 from CONTEXT.md):
```typescript
this.client!.sendCommand(`setoption name MultiPV value ${clampedMultipv}`);
Where clampedMultipv = Math.min(5, Math.max(1, limits.multipv ?? 1));
```

**Core analyze pattern** (lines 159-213 from existing native.ts):
```typescript
public async analyze(fen: string, limits: AnalysisLimits, options?: Record<string, string>): Promise<AnalysisResult> {
  if (!this.client) {
    throw new Error('Engine not initialized');
  }
  if (this.client.isAnalyzing()) {
    throw new Error('Engine is currently analyzing');
  }
  // ... position setup
  // ... UCI command sequence
}
```

---

### `packages/engine/src/orchestrator.ts` (service, event-driven) - Deduplication

**Existing file - add deduplication logic**

**In-flight job interface pattern** (lines 291-301 from CONTEXT.md):
```typescript
interface InFlightJob {
  key: string;                          // ${normFen}|${engineId}|${multipv}
  promise: Promise<AnalysisResult>;
  abortController: AbortController;
  subscribers: Set<AbortSignal>;
  depth: number;
}

private inFlight = new Map<string, InFlightJob>();
```

**Deduplication logic pattern** (lines 306-346 from CONTEXT.md):
```typescript
async analyze(fen: string, limits: AnalysisLimits, engineId: string, signal?: AbortSignal): Promise<AnalysisResult> {
  const key = `${normalizeFenKey(fen)}|${engineId}|${limits.multipv ?? 1}`;
  const existing = this.inFlight.get(key);
  
  if (existing && existing.depth >= (limits.depth ?? Infinity)) {
    // Can satisfy from in-flight job — subscribe
    return new Promise((resolve, reject) => {
      const subscriberAbort = new AbortController();
      existing.subscribers.add(subscriberAbort.signal);
      
      signal?.addEventListener('abort', () => {
        existing.subscribers.delete(subscriberAbort.signal);
        reject(new Error('Job cancelled'));
      });
      
      existing.promise.then(resolve, reject);
    });
  }
  
  // New job needed
  const controller = new AbortController();
  const promise = this.enginePool.analyze(fen, limits, { engineId, signal: controller.signal });
  
  const job: InFlightJob = { key, promise, abortController: controller, subscribers: new Set(), depth: limits.depth ?? 0 };
  this.inFlight.set(key, job);
  
  try {
    const result = await promise;
    return result;
  } finally {
    if (job.subscribers.size === 0) {
      this.inFlight.delete(key);
    }
  }
}
```

---

### `packages/engine/src/wasm.ts` (service, request-response) - MultiPV

**Analog:** `packages/engine/src/native.ts` lines 1-240

**HandleInfo pattern** (lines 44-47 from existing wasm.ts):
```typescript
private handleInfo(info: UciInfo) {
  if (!this.currentAnalysisResolve) return;
  this.currentInfo = info;
}
```

**MultiPV support needed:** Add `currentInfosByMultipv` Map (like native.ts line 20) and variations array in result.

**Analyze pattern** (lines 87-117 from existing wasm.ts):
```typescript
public async analyze(fen: string, limits: AnalysisLimits, options?: Record<string, string>): Promise<AnalysisResult> {
  if (!this.client || !this.worker) {
    throw new Error('Engine not initialized');
  }
  if (this.client.isAnalyzing()) {
    throw new Error('Engine is currently analyzing');
  }
  // ...
}
```

---

### `apps/server/src/jobStore.ts` (service, request-response) - multipv validation

**Existing file - modify JobConfig interface**

**JobConfig extension pattern** (lines 20-27 from existing):
```typescript
export interface JobConfig {
  positions: AnalysisPosition[];
  pgn?: string;
  depth?: number;
  quickDepth?: number;
  deepDepth?: number;
  multipv?: number;  // Add this field
  ip?: string;
}
```

**Schema validation pattern** (from apps/server/src/app.ts lines 30-35):
```typescript
const analyzePositionSchema = z.object({
  fen: z.string(),
  depth: z.number().int().min(1).max(30),
  multipv: z.number().int().min(1).max(5).optional(),
  movetime: z.number().int().min(100).max(10000).optional(),
}).strict();
```

---

### `apps/server/src/config.ts` (config, CRUD) - Additional cache settings

**Existing file - add cache-related config**

**Config schema pattern** (lines 7-54 from existing):
```typescript
const rawConfigSchema = z.object({
  // ... existing fields
  CACHE_SIZE: z.coerce.number().int().min(10).max(50000).default(1000),
  // Add near CACHE_SIZE:
  SQLITE_CACHE_MAX_ENTRIES: z.coerce.number().int().min(1000).max(500000).default(50000),
  SQLITE_CACHE_TTL_MS: z.coerce.number().int().min(86400000).max(2592000000).default(2592000000), // 30 days
}).strict();
```

---

### `apps/server/src/app.ts` (controller, request-response) - SSE with multipv

**Existing file - modify SSE endpoint**

**SSE streaming pattern** (lines 653-655 from existing):
```typescript
const sendEvent = (event: JobEvent) => {
  reply.raw.write(`id: ${event.id}\nevent: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`);
};
```

**Job config with multipv pattern** (lines 191-196):
```typescript
const multipv = parseInt(options?.MultiPV || options?.multipv || '1', 10) || 1;
```

---

### `apps/server/src/cache/sqliteBackend.ts` (service, CRUD) - NEW FILE

**Analog:** `packages/core/src/cache.ts` combined with database pattern

**Database imports pattern** (from CONTEXT.md line 103):
```typescript
import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import fs from 'fs';
```

**Schema definition pattern** (lines 107-118 from CONTEXT.md):
```typescript
const SCHEMA = `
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
`;
```

**Corruption handling pattern** (lines 131-141 from CONTEXT.md):
```typescript
try {
  this.db = new DatabaseSync(dbPath, { /* options */ });
  this.db.exec('PRAGMA journal_mode = WAL;');
} catch (e) {
  const quarantinePath = dbPath + '.corrupt.' + Date.now();
  fs.renameSync(dbPath, quarantinePath);
  console.warn('[cache] SQLite corrupt, quarantined to', quarantinePath, '- falling back to in-memory');
  this.backend = new InMemoryFallbackBackend();
}
```

---

### `apps/web/src/cache/indexedDbBackend.ts` (service, CRUD) - NEW FILE

**Analog:** Service wrapper pattern from CONTEXT.md lines 154-166

**IndexedDB wrapper pattern**:
```typescript
export class IndexedDbCache implements PersistentCacheBackend {
  private db: IDBDatabase | null = null;
  private readonly dbName = 'chess-analysis-cache';
  private readonly storeName = 'games';
  
  async open(): Promise<void> {
    // Open database with version
  }
  
  async get(key: string, minDepth: number): Promise<AnalysisResult | undefined> {
    // Get from IndexedDB
  }
  
  async set(key: string, result: AnalysisResult): Promise<void> {
    // Store in IndexedDB with QuotaExceededError handling
  }
}
```

---

## Shared Patterns

### Authentication/Authorization
**Source:** N/A - No authentication required per spec (R4 lines 93-106)

### Error Handling
**Source:** `packages/core/src/errors.ts` lines 1-30
**Apply to:** All new files
```typescript
export class ChessError extends Error {
  constructor(public code: string, message: string) {
    super(message);
    this.name = 'ChessError';
  }
}
```

### Cache Key Normalization
**Source:** `packages/core/src/cache.ts` lines 3-9
**Apply to:** All cache-related files
```typescript
function normalizeFenKey(fen: string): string {
  const parts = fen.trim().split(/\s+/);
  return parts.length >= 4 ? parts.slice(0, 4).join(' ') : fen;
}
```

### UCI Command Pattern
**Source:** `packages/engine/src/uci.ts` lines 113-118
**Apply to:** native.ts, wasm.ts
```typescript
public sendCommand(cmd: string) {
  if (cmd.startsWith('go ')) {
    this.analyzingState = true;
  }
  this.sender(`${cmd}\n`);
}
```

### Async Iterator Pattern
**Source:** `packages/engine/src/orchestrator.ts` lines 68-141
**Apply to:** orchestrator.ts
```typescript
public async *analyzePositions(...): AsyncGenerator<OrchestratorResult, void, unknown> {
  // Yield results as they complete
}
```

---

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `apps/web/src/cache/indexedDbBackend.ts` | service | CRUD | IndexedDB backend implementation is entirely new to this codebase |

---

## Metadata

**Analog search scope:** `packages/core/src/`, `packages/engine/src/`, `apps/server/src/`, `apps/web/src/`
**Files scanned:** 35 source files + 15 test files
**Pattern extraction date:** 2026-11-25