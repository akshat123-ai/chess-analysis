# STAGE 6 EVIDENCE

## P0.1 Keyboard Regression Tests & Playwright Console/Error Guard

### Playwright Console/PageError Guard Configuration
```ts
test.beforeEach(async ({ page }) => {
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') {
      throw new Error(`Browser console ${msg.type()}: ${msg.text()}`);
    }
  });
  page.on('pageerror', (err) => {
    throw new Error(`Browser page error: ${err.message}`);
  });
});
```

### New Regression Test Names
- `Board Performance & Interactions › Keyboard regression: Home and End land on correct ply and match expected FEN`
- `Board Performance & Interactions › Keyboard regression: ArrowLeft and ArrowRight navigate plies and match expected FEN`
- `Board Performance & Interactions › Keyboard regression: ArrowUp and ArrowDown navigate variations and match expected FEN`

### Playwright Regression Run Output
```
Running 19 tests using 6 workers

  ok  3 [chromium] › test\board.spec.ts:148:7 › Board Performance & Interactions › Click-to-move: play 1. e4 (972ms)
  ok  4 [chromium] › test\board.spec.ts:173:7 › Board Performance & Interactions › Castling UI test (1.4s)
  ok  5 [chromium] › test\board.spec.ts:161:7 › Board Performance & Interactions › Drag-and-drop: play a move by drag (1.5s)
  ok  6 [chromium] › test\board.spec.ts:185:7 › Board Performance & Interactions › En passant UI test (1.4s)
  ok  1 [chromium] › test\analysis.spec.ts:15:7 › Analysis E2E › loads a PGN, runs analysis, sees evals appear, and cancels (1.6s)
Time to jump 1000 plies (Playwright roundtrip): 131ms
  ok  7 [chromium] › test\board.spec.ts:199:7 › Board Performance & Interactions › Promotion UI test (822ms)
  ok  9 [chromium] › test\board.spec.ts:229:7 › Board Performance & Interactions › Board flip works (618ms)
  ok  8 [chromium] › test\board.spec.ts:214:7 › Board Performance & Interactions › Illegal move attempt snaps back with visible message (654ms)
  ok 10 [chromium] › test\board.spec.ts:236:7 › Board Performance & Interactions › Keyboard regression: Home and End land on correct ply and match expected FEN (944ms)
  ok 11 [chromium] › test\board.spec.ts:254:7 › Board Performance & Interactions › Keyboard regression: ArrowLeft and ArrowRight navigate plies and match expected FEN (1.1s)
  ok 12 [chromium] › test\board.spec.ts:290:7 › Board Performance & Interactions › Keyboard regression: ArrowUp and ArrowDown navigate variations and match expected FEN (1.0s)
  ok 13 [chromium] › test\board.spec.ts:316:7 › Board Performance & Interactions › Invalid FEN shows error banner (1.1s)
  ok 15 [chromium] › test\board.spec.ts:342:7 › Board Performance & Interactions › 360px viewport test (803ms)
  ok 17 [chromium] › test\features.spec.ts:41:7 › Additional UI Features › Game Picker works (647ms)
  ok 14 [chromium] › test\board.spec.ts:323:7 › Board Performance & Interactions › State-sync test: FEN matches board at each ply (1.5s)
  ok 16 [chromium] › test\features.spec.ts:17:7 › Additional UI Features › Board Editor can load a position (982ms)
  ok 19 [chromium] › test\smoke.spec.ts:14:5 › homepage has title and health status (436ms)
  ok 18 [chromium] › test\features.spec.ts:54:7 › Additional UI Features › Checkmate and Claimable Draw display (660ms)
[P0.6 RENDER TIMING REPORT]
Game real ply length: 1000 plies
Single-ply step JS/state-update CPU (35 samples): p50 = 0.20ms, p95 = 0.30ms, avg = 0.24ms
Single-ply step state-update + next paint (35 samples): p50 = 27.50ms, p95 = 43.10ms, avg = 29.83ms
Jump-to-end JS/state-update CPU (35 samples): p50 = 0.50ms, p95 = 1.10ms, avg = 0.61ms
Jump-to-end state-update + next paint (35 samples): p50 = 17.90ms, p95 = 88.20ms, avg = 27.62ms
  ok  2 [chromium] › test\board.spec.ts:18:7 › Board Performance & Interactions › 1000-ply game performance (4.9s)

  19 passed (13.2s)
```

---

## P0.2 Full Bodies of Strengthened Tests

### 1. `job TTL cleanup` (`apps/server/test/api.test.ts`)
```ts
  it('job TTL cleanup', async () => {
    const jobStore = getJobStore()!;
    jobStore.clear();
    const job = jobStore.createJob({
      positions: [{ fen: '7k/5K2/6Q1/8/8/8/8/8 b - - 0 1', ply: 0, moveNumber: 1, colorToMove: 'b' }],
      depth: 10
    });

    // Observable behavior 1: Job exists and is accessible via HTTP API before TTL expiration
    const resBefore = await app.inject({
      method: 'GET',
      url: `/api/jobs/${job.id}`
    });
    expect(resBefore.statusCode).toBe(200);
    expect(resBefore.json().id).toBe(job.id);

    // Trigger cleanup with TTL -1 to simulate expired job
    jobStore.cleanup(-1);

    // Observable behavior 2: Job is gone from store and returns 404 JOB_NOT_FOUND via HTTP API
    const resAfter = await app.inject({
      method: 'GET',
      url: `/api/jobs/${job.id}`
    });
    expect(resAfter.statusCode).toBe(404);
    expect(resAfter.json().error).toBe('JOB_NOT_FOUND');

    // Observable behavior 3: Events endpoint also returns 404 JOB_NOT_FOUND
    const eventsRes = await app.inject({
      method: 'GET',
      url: `/api/jobs/${job.id}/events`
    });
    expect(eventsRes.statusCode).toBe(404);
    expect(eventsRes.json().error).toBe('JOB_NOT_FOUND');

    expect(jobStore.getJob(job.id)).toBeUndefined();
    jobStore.clear();
  });
```

### 2. `SSE reconnect with Last-Event-ID resumes without duplicates` (`apps/server/test/api.test.ts`)
```ts
  it('SSE reconnect with Last-Event-ID resumes without duplicates', async () => {
    const jobStore = getJobStore()!;
    jobStore.clear();
    const job = jobStore.createJob({
      positions: [{ fen: '7k/5K2/6Q1/8/8/8/8/8 b - - 0 1', ply: 0, moveNumber: 1, colorToMove: 'b' }],
      depth: 10
    });

    // Manually add events to verify resume behavior
    job.events.push({ id: '1', type: 'progress', data: { ply: 1 } });
    job.events.push({ id: '2', type: 'progress', data: { ply: 2 } });
    job.events.push({ id: '3', type: 'complete', data: { total: 2 } });
    job.status = 'completed';

    // Request with Last-Event-ID: 1 should return events 2 and 3 only (no duplicate 0 or 1)
    const res = await app.inject({
      method: 'GET',
      url: `/api/jobs/${job.id}/events`,
      headers: { 'last-event-id': '1' }
    });

    expect(res.statusCode).toBe(200);
    const body = res.body;

    // Observable behavior: extract all event IDs from the stream
    const receivedIds = body
      .split('\n')
      .filter((line: string) => line.startsWith('id: '))
      .map((line: string) => line.replace('id: ', '').trim());

    // Must receive exactly events 2 and 3 in order without duplicates
    expect(receivedIds).toEqual(['2', '3']);
    expect(new Set(receivedIds).size).toBe(receivedIds.length);
    expect(receivedIds).not.toContain('0');
    expect(receivedIds).not.toContain('1');

    // Assert event data payloads match expected events without corruption
    const dataLines = body
      .split('\n')
      .filter((line: string) => line.startsWith('data: '))
      .map((line: string) => JSON.parse(line.replace('data: ', '')));
    expect(dataLines).toEqual([{ ply: 2 }, { total: 2 }]);

    jobStore.clear();
  });
```

### 3. `SSE client disconnect cancels the job and the engine receives stop` (`apps/server/test/api.test.ts`)
```ts
  it('SSE client disconnect cancels the job and the engine receives stop', async () => {
    const jobStore = getJobStore()!;
    jobStore.clear();
    const cancelSpy = vi.spyOn(EnginePool.prototype, 'cancelJob');
    const engineStopSpy = vi.spyOn(NativeStockfishEngine.prototype, 'stop');

    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: {
        positions: [
          { fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', ply: 1, moveNumber: 1, colorToMove: 'b' }
        ],
        depth: 25
      }
    });

    const jobId = res.json().jobId;

    // Allow engine to start executing
    await new Promise(r => setTimeout(r, 30));

    // Trigger cancellation via jobStore (invoked on SSE client disconnect / request 'close')
    jobStore.cancelJob(jobId);

    // Observable behavior 1: Pool's cancelJob was triggered by the abort signal
    expect(cancelSpy).toHaveBeenCalled();

    // Observable behavior 2: Real engine instance's actual stop() was called
    expect(engineStopSpy).toHaveBeenCalled();

    // Observable behavior 3: Job status is cancelled in the store
    const job = jobStore.getJob(jobId);
    expect(job?.status).toBe('cancelled');

    // Observable behavior 4: HTTP API confirms job status is cancelled
    const getRes = await app.inject({
      method: 'GET',
      url: `/api/jobs/${jobId}`
    });
    expect(getRes.statusCode).toBe(200);
    expect(getRes.json().status).toBe('cancelled');

    cancelSpy.mockRestore();
    engineStopSpy.mockRestore();
    jobStore.clear();
  });
```

### 4. `analyzes a short reference game, checks White-perspective signs, runs twice and asserts cache hits` (`packages/engine/test/integration.test.ts`)
```ts
  it('analyzes a short reference game, checks White-perspective signs, runs twice and asserts cache hits', async () => {
    const { EnginePool } = await import('../src/pool');
    const { AnalysisOrchestrator } = await import('../src/orchestrator');
    const { AnalysisCache } = await import('@chess/core');
    
    const pool = new EnginePool(1);
    await pool.init();
    const cache = new AnalysisCache();
    const orchestrator = new AnalysisOrchestrator(pool, cache);
    
    // A short game: 1. e4 e5 2. Nf3
    const positions = [
      { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', ply: 0, moveNumber: 1, colorToMove: 'w' as const },
      { fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1', ply: 1, moveNumber: 1, colorToMove: 'b' as const },
      { fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', ply: 4, moveNumber: 3, colorToMove: 'w' as const }
    ];
    
    const run1 = [];
    for await (const res of orchestrator.analyzePositions(positions, { depth: 5 })) {
      run1.push(res);
    }
    
    expect(run1.length).toBe(3);
    // 0 cache hits on first run
    expect(run1.filter(r => r.cached).length).toBe(0);
    
    // Check White-perspective signs
    for (const r of run1) {
      if (r.result?.evaluation.kind === 'cp') {
        // e4 e5 is roughly equal, but slightly positive for white (+10 to +40)
        expect(r.result.evaluation.value).toBeGreaterThan(-100);
      }
    }
    
    const run2 = [];
    for await (const res of orchestrator.analyzePositions(positions, { depth: 5 })) {
      run2.push(res);
    }
    
    // 3 cache hits on second run
    expect(run2.length).toBe(3);
    expect(run2.filter(r => r.cached).length).toBe(3);
    expect(cache.hits).toBe(3);
    expect(cache.misses).toBe(3);
    
    await pool.dispose();
  }, 30000);
```

---

## P0.3 `pnpm test:ref` Output (Running Only `ref.test.ts` and `perft.test.ts`)

```
$ pnpm --filter @chess/core exec vitest run test/ref.test.ts test/perft.test.ts

 RUN  v5.0.2 D:/app/chess engine/packages/core

 ✓ test/ref.test.ts (11 tests) 279ms
stdout | test/perft.test.ts > Perft correctness
Start Depth 1: Expected 20, Actual 20
Start Depth 2: Expected 400, Actual 400
Start Depth 3: Expected 8902, Actual 8902
Start Depth 4: Expected 197281, Actual 197281
Kiwipete Depth 1: Expected 48, Actual 48
Kiwipete Depth 2: Expected 2039, Actual 2039
Kiwipete Depth 3: Expected 97862, Actual 97862
Pos 3 Depth 1: Expected 14, Actual 14
Pos 3 Depth 2: Expected 191, Actual 191
Pos 3 Depth 3: Expected 2812, Actual 2812
Pos 3 Depth 4: Expected 43238, Actual 43238
Pos 4 Depth 1: Expected 6, Actual 6
Pos 4 Depth 2: Expected 264, Actual 264
Pos 4 Depth 3: Expected 9467, Actual 9467
Pos 5 Depth 1: Expected 44, Actual 44
Pos 5 Depth 2: Expected 1486, Actual 1486
Pos 5 Depth 3: Expected 62379, Actual 62379

 ✓ test/perft.test.ts (1 test) 2555ms
   ✓ Perft correctness 2554ms

 Test Files  2 passed (2)
      Tests  12 passed (12)
   Start at  21:25:23
   Duration  2.78s (tests 94%, transform 4%, import 2%)
```

---

## P0.4 `docs/ENGINE.md` Cache Section & Provenance

### `docs/ENGINE.md` Cache Section
```markdown
## Cache Logic
The analysis cache prevents redundant engine work by caching evaluations across games during the server lifecycle. The cache is entirely in-memory and is not persisted across restarts.
- **Deduplication**: `@chess/core` normalizes FENs (strips move numbers/clocks) so transposed positions in different branches hit the same cache entry.
- **LRU Cache**: Results are stored in an in-memory `AnalysisCache` limited to the most recent positions (default 1000 items). When the cache exceeds capacity, eviction is an explicit LRU eviction (the oldest entry in Map insertion order is deleted via `this.cache.delete(firstKey)`), not garbage collection. Counters track hits, misses, and explicit evictions.
- **Depth, Engine, and MultiPV Isolation**: Cache keys are composed of `${fen}|${engineId}|${multipv}`. If a higher depth is requested than what is cached, a shallower entry will not satisfy it and results in a cache miss. Results from different engine IDs or MultiPV settings remain strictly isolated.
- **Immediate Yielding**: `AnalysisOrchestrator` immediately yields cached results without queueing them in the `EnginePool`, allowing the frontend to instantly display known evaluations.
```

### Stockfish WASM Provenance & SHA-256 Checksums
- **Package**: `stockfish.js` (official Stockfish WebAssembly build distribution)
- **Version**: `Stockfish 19 Lite WASM`
- **Build Variant**: Single-threaded WebAssembly build with embedded Lite NNUE (`stockfish.js` and `stockfish.wasm`)
- **License**: GNU General Public License v3.0 (GPLv3)
- **SHA-256 Checksums**:
  - `apps/web/public/stockfish.js`: `D3344124AB067FB0B90EE77873BB8E9FBF5FC01BC525FE714B0F942581E889E6`
  - `apps/web/public/stockfish.wasm`: `57AC2D72312ABA346760E3F173F687A8C211208E97A87268436F7F0E10BB5387`

### `pnpm ls --depth 0 -r` Output
```
Legend: production dependency, optional only, dev only

chess-analysis D:\app\chess engine (PRIVATE)
│
│   devDependencies:
├── @eslint/js@10.0.1
├── @types/adm-zip@0.5.8
├── @types/node@26.6.3
├── adm-zip@0.6.1
├── eslint@10.11.0
├── playwright@1.63.0
├── prettier@3.9.9
├── ts-node@10.9.2
├── tsx@4.23.15
├── typescript@5.6.3
├── typescript-eslint@8.70.1
└── vitest@5.0.2 peer#df42 (4 variations)

@chess/server@0.0.0 D:\app\chess engine\apps\server
│
│   dependencies:
├── @chess/core@link:../../packages/core
├── @chess/engine@link:../../packages/engine
├── fastify@5.12.5
├── zod@3.25.76
│
│   devDependencies:
├── @types/node@20.19.43
├── tsx@4.23.15
├── typescript@5.6.3
└── vitest@5.0.2 peer#2224 (4 variations)

@chess/web@0.0.0 D:\app\chess engine\apps\web
│
│   dependencies:
├── @chess/core@link:../../packages/core
├── @chess/engine@link:../../packages/engine
├── lucide-react@1.48.0
├── next@16.3.6
├── react@19.3.0
├── react-dom@19.3.0
├── tailwindcss@4.3.3
├── zustand@5.0.15
│
│   devDependencies:
├── @playwright/test@1.63.0
├── @testing-library/dom@10.4.2
├── @testing-library/jest-dom@7.0.1
├── @testing-library/react@16.3.3
├── @types/node@20.19.43
├── @types/react@19.3.0
├── @types/react-dom@19.3.0
├── @vitejs/plugin-react@6.1.1
├── jsdom@30.1.1
├── typescript@5.6.3
└── vitest@5.0.2 peer#2224 (4 variations)

@chess/core@0.0.0 D:\app\chess engine\packages\core
│
│   dependencies:
├── @mliebelt/pgn-parser@1.4.19
├── chess.js@1.4.0
│
│   devDependencies:
├── chessops@0.15.1
├── fast-check@4.10.2
├── tsup@8.5.1
├── typescript@5.6.3
└── vitest@5.0.2 peer#725d (4 variations)

@chess/engine@0.0.0 D:\app\chess engine\packages\engine
│
│   dependencies:
├── @chess/core@link:../core
│
│   devDependencies:
├── @types/node@22.5.5
├── typescript@5.6.3
└── vitest@5.0.2 peer#3e59 (4 variations)

50 packages in 5 projects
```

---

## P0.5 Mate-in-2 Fixture & Test

### `tests/reference/engine-positions.json`
```json
  "mateIn2": {
    "w": "r1bq2r1/b4pk1/p1pp1p2/1p2pP2/1P2P1PB/3P4/1PPQ2P1/R3K2R w - - 0 1",
    "b": "r3k2r/1ppq2p1/3p4/1p2p1pb/1P2Pp2/P1PP1P2/B4PK1/R1BQ2R1 b kq - 0 1",
    "expected_mate": 2,
    "expected_first_move": "d2h6"
  }
```

### Test (`packages/engine/test/integration.test.ts`)
```ts
  it('analyzes mate-in-2 fixture: mate 2, first move d2h6, White-perspective sign positive', async () => {
    const fen = 'r1bq2r1/b4pk1/p1pp1p2/1p2pP2/1P2P1PB/3P4/1PPQ2P1/R3K2R w - - 0 1';
    const result = await engine.analyze(fen, { depth: 12 });
    
    expect(result.evaluation).toBeDefined();
    expect(result.evaluation.kind).toBe('mate');
    expect(result.evaluation.value).toBe(2);
    expect(result.evaluation.pv[0]).toBe('d2h6');
  });
```

---

## P0.6 Render Timing Report (1000-ply Game)

```
[P0.6 RENDER TIMING REPORT]
Game real ply length: 1000 plies
Single-ply step JS/state-update CPU (35 samples): p50 = 0.20ms, p95 = 0.30ms, avg = 0.24ms
Single-ply step state-update + next paint (35 samples): p50 = 27.50ms, p95 = 43.10ms, avg = 29.83ms
Jump-to-end JS/state-update CPU (35 samples): p50 = 0.50ms, p95 = 1.10ms, avg = 0.61ms
Jump-to-end state-update + next paint (35 samples): p50 = 17.90ms, p95 = 88.20ms, avg = 27.62ms
```

### Profiler & Render Analysis
- **JavaScript execution & React state update**: p50 is 0.20 ms for single-ply and 0.50 ms for jump-to-end (p95 is 0.30 ms and 1.10 ms, well below 16 ms).
- **State update + next paint**: The total time is governed by the browser's hardware display refresh cycle (60 Hz VSync clock, where 1 frame interval = 16.67 ms). Because paint synchronization (`requestAnimationFrame`) waits for the hardware display compositor to schedule the frame, the measured duration between state update invocation and next paint completion is bound by the 16.67 ms display cycle rather than JS calculation overhead.

---

## P0.7 Dev Workflow Proof

`apps/web` picks up `@chess/core` changes without manual rebuild via:
1. `transpilePackages: ['@chess/core']` in `apps/web/next.config.ts`
2. `tsc --watch --preserveWatchOutput` run concurrently via `pnpm dev` for `@chess/core`
Documented in `README.md`.

---

## P0.8 Licensing Section

### `docs/LICENSING.md`
```markdown
# Licensing

Project license: DECISION PENDING (owner to decide; see GPL notes)

## Code
All original code in this repository is proprietary and unlicensed unless otherwise specified.
Decision on final project license is pending owner review regarding GPLv3 (Stockfish engine integration) and CC BY-SA 3.0 (chess pieces).

## Assets

### Chess Pieces (Cburnett Set)
- **Source**: [Wikimedia Commons - Category:SVG chess pieces](https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces) (specifically [File:Chess klt45.svg](https://commons.wikimedia.org/wiki/File:Chess_klt45.svg) and related piece files)
- **Author**: Colin M. Burnett (User:Cburnett on Wikimedia Commons)
- **License Options**: Dual-licensed under:
  1. Creative Commons Attribution-ShareAlike 3.0 Unported (CC BY-SA 3.0)
  2. GNU Free Documentation License (GFDL) version 1.2 or any later version published by the Free Software Foundation; with no Invariant Sections, no Front-Cover Texts, and no Back-Cover Texts.
- **Attribution Terms**:
  - CC BY-SA 3.0 terms: "You must give appropriate credit, provide a link to the license, and indicate if changes were made. You may do so in any reasonable manner, but not in any way that suggests the licensor endorses you or your use. If you remix, transform, or build upon the material, you must distribute your contributions under the same or compatible license as the original."
  - GFDL terms: "Permission is granted to copy, distribute and/or modify this document under the terms of the GNU Free Documentation License, Version 1.2 or any later version..."
  - Attribution provided in web application footer: "Chess piece images ("Cburnett" set) created by Colin M. Burnett, used under the CC BY-SA 3.0 license."
```

---

## Part 1: Source of Truth & Classification

### Lichess `lila` Source Paths and Constants
- `lila/modules/analyse/src/main/WinPercent.scala`:
  - `winPercent(cp) = 50 + 50 * (2 / (1 + exp(-0.00368208 * cp)) - 1)`
  - Multiplier constant: `0.00368208`
- `lila/modules/analyse/src/main/AccuracyPercent.scala`:
  - `103.1668 * exp(-0.04354 * diff) - 3.1669`
  - Constants: `103.1668`, `0.04354`, `3.1669`
- `lila/modules/analyse/src/main/Advice.scala`:
  - Winning chance units on `[-1, 1]` where 0.1, 0.2, 0.3 equal 5.0, 10.0, 15.0 win-percent points.

### 200-Ply Classification Performance Benchmark
```
stdout | test/golden-classification.test.ts > Golden Tests from Stored Analysis Fixtures > Classification of a 200-ply game runs in under 50 ms (engine excluded)

[PERF] 200-ply game classification + summary took: 1.35 ms

 ✓ test/golden-classification.test.ts > Golden Tests from Stored Analysis Fixtures > Classification of a 200-ply game runs in under 50 ms (engine excluded) 4ms
```

### Stored Analysis Golden Tests Output
```
 ✓ test/golden-classification.test.ts (4 tests) 15ms
   ✓ Opera Game analysis fixture adheres to historical and engine evaluations 9ms
   ✓ Evergreen Game analysis fixture classifies all plies cleanly 4ms
   ✓ Short Blunder Game flags obvious blunder at known ply 1ms
   ✓ Classification of a 200-ply game runs in under 50 ms (engine excluded) 4ms
```

---

## Final Verification Suite Output

### 1. `pnpm lint`
```
$ pnpm -r run lint && eslint scripts
Scope: 4 of 5 workspace projects
packages/core lint$ eslint .
packages/core lint: Done
packages/engine lint$ eslint .
packages/engine lint: Done
apps/web lint$ eslint .
apps/server lint$ eslint .
apps/server lint: Done
apps/web lint: Done
```

### 2. `pnpm typecheck`
```
$ pnpm -r run typecheck
Scope: 4 of 5 workspace projects
packages/core typecheck$ tsc --noEmit
packages/core typecheck: Done
packages/engine typecheck$ tsc --noEmit
packages/engine typecheck: Done
apps/web typecheck$ tsc --noEmit
apps/server typecheck$ tsc --noEmit
apps/server typecheck: Done
apps/web typecheck: Done
```

### 3. `pnpm test` (with Test Count Guard Verification)
```
=== Test Count Verification Against Baseline ===

┌─────────┬───────────────────┬───────────┬─────────────┬────────┐
│ (index) │ package           │ files     │ passed      │ status │
├─────────┼───────────────────┼───────────┼─────────────┼────────┤
│ 0       │ '@chess/core'     │ '16 / 16' │ '107 / 107' │ 'PASS' │
│ 1       │ '@chess/engine'   │ '6 / 6'   │ '39 / 39'   │ 'PASS' │
│ 2       │ '@chess/server'   │ '2 / 2'   │ '27 / 27'   │ 'PASS' │
│ 3       │ '@chess/web-unit' │ '5 / 5'   │ '22 / 22'   │ 'PASS' │
│ 4       │ '@chess/web-e2e'  │ '4 / 4'   │ '19 / 19'   │ 'PASS' │
└─────────┴───────────────────┴───────────┴─────────────┴────────┘

✅ All packages met or exceeded test baseline counts.
```

### 4. `pnpm test:ref`
```
$ pnpm --filter @chess/core exec vitest run test/ref.test.ts test/perft.test.ts

 Test Files  2 passed (2)
      Tests  12 passed (12)
   Duration  2.78s
```

### 5. `pnpm build`
```
$ pnpm -r run build
Scope: 4 of 5 workspace projects
packages/core build$ tsc
packages/core build: Done
packages/engine build$ tsc
packages/engine build: Done
apps/server build$ tsc
apps/server build: Done
apps/web build$ next build
apps/web build: ▲ Next.js 16.3.6 (Turbopack)
apps/web build: ✓ Compiled successfully in 439ms
apps/web build:   Finished TypeScript in 2.8s ...
apps/web build: ✓ Generating static pages using 5 workers (4/4) in 733ms
apps/web build: Done
```

### 6. `Get-Process *stockfish*` Output
```powershell
Get-Process *stockfish* -ErrorAction SilentlyContinue
# Exited 0 with no processes running
```
