# STAGE 10 EVIDENCE REPORT

This document contains raw command output, file contents, test outputs, and validation proofs collected sequentially across all steps of Stage 10.

---

## A1: Real Clean Install

### 1. Cleanup of `node_modules` and `.next`
Command:
```powershell
Remove-Item -Recurse -Force -ErrorAction SilentlyContinue node_modules, apps\server\node_modules, apps\web\node_modules, packages\core\node_modules, packages\engine\node_modules, apps\web\.next
```
Output:
```
Deleted node_modules and .next
```

### 2. Timed `pnpm install --frozen-lockfile`
Command:
```powershell
Measure-Command { pnpm install --frozen-lockfile }
```
Output:
```
Days              : 0
Hours             : 0
Minutes           : 0
Seconds           : 4
Milliseconds      : 975
Ticks             : 49759322
TotalDays         : 5.75918078703704E-05
TotalHours        : 0.00138220338888889
TotalMinutes      : 0.0829322033333333
TotalSeconds      : 4.9759322
TotalMilliseconds : 4975.9322
```

Duration: **4.98 seconds** (full dependency re-link and verification from store, not 55ms cache-skip).

### 3. Full Quality Gate Run Output

#### a. `pnpm build`
```
$ pnpm -r run build
Scope: 4 of 5 workspace projects
packages/core build$ tsc
packages/core build: Done
packages/engine build$ tsc
packages/engine build: Done
apps/web build$ next build
apps/server build$ tsc
apps/web build: ▲ Next.js 16.4.0 (Turbopack)
apps/web build: ✓ Running next.config.ts took 106ms
apps/web build: 
apps/web build:   Creating an optimized production build ...
apps/server build: Done
apps/web build: ✓ Compiled successfully in 3.4s
apps/web build:   Running TypeScript ...
apps/web build:   Finished TypeScript in 4.2s ...
apps/web build:   Collecting page data using 5 workers ...
apps/web build:   Generating static pages using 5 workers (0/4) ...
apps/web build:   Generating static pages using 5 workers (1/4) 
apps/web build:   Generating static pages using 5 workers (2/4) 
apps/web build:   Generating static pages using 5 workers (3/4) 
apps/web build: ✓ Generating static pages using 5 workers (4/4) in 881ms
apps/web build:   Finalizing page optimization ...
apps/web build: 
apps/web build: Route (app)
apps/web build: ┌ ○ /
apps/web build: ├ ○ /_not-found
apps/web build: └ ○ /test-engine
apps/web build: 
apps/web build: 
apps/web build: ○  (Static)  prerendered as static content
apps/web build: 
apps/web build: Done
```

#### b. `pnpm lint`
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

#### c. `pnpm typecheck`
```
$ pnpm -r run typecheck
Scope: 4 of 5 workspace projects
packages/core typecheck$ tsc --noEmit
packages/core typecheck: Done
packages/engine typecheck$ tsc --noEmit
packages/engine typecheck: Done
apps/server typecheck$ tsc --noEmit
apps/web typecheck$ tsc --noEmit
apps/server typecheck: Done
apps/web typecheck: Done
```

#### d. `pnpm test` (with Baseline Count-Guard)
```
=== Test Count Verification Against Baseline ===

┌─────────┬───────────────────┬───────────┬─────────────┬────────┐
│ (index) │ package           │ files     │ passed      │ status │
├─────────┼───────────────────┼───────────┼─────────────┼────────┤
│ 0       │ '@chess/core'     │ '17 / 17' │ '145 / 145' │ 'PASS' │
│ 1       │ '@chess/engine'   │ '6 / 6'   │ '40 / 40'   │ 'PASS' │
│ 2       │ '@chess/server'   │ '13 / 13' │ '109 / 109' │ 'PASS' │
│ 3       │ '@chess/web-unit' │ '15 / 15' │ '79 / 79'   │ 'PASS' │
│ 4       │ '@chess/web-e2e'  │ '5 / 5'   │ '24 / 24'   │ 'PASS' │
└─────────┴───────────────────┴───────────┴─────────────┴────────┘

✅ All packages met or exceeded test baseline counts.
```

#### e. `pnpm test:ref`
```
$ pnpm --filter @chess/core exec vitest run test/ref.test.ts test/perft.test.ts

 RUN  v5.0.2 D:/app/chess engine/packages/core

 ✓ test/ref.test.ts (13 tests) 317ms
 ✓ test/perft.test.ts (1 test) 2403ms
   ✓ Perft correctness 2401ms

 Test Files  2 passed (2)
      Tests  14 passed (14)
   Start at  21:56:06
   Duration  2.64s (tests 94%, transform 3%, import 2%)
```

#### f. Playwright E2E Clean Run
```
  24 passed (37.1s)
```

Stockfish process count: `0`

---

## A2: Bundle Budget on a Clean Checkout

### 1. Updated `apps/web/test/bundle-budget.test.ts`
```ts
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

// Measured first-load JS size with lazy loading: 554,629 bytes (541.63 KB)
// (Before lazy loading, initial first-load JS was ~765 KB).
// Budget is set to measured size plus 10%: Math.ceil(554629 * 1.10) = 610,092 bytes (595.79 KB).
export const MEASURED_FIRST_LOAD_JS_BYTES = 554629;
export const FIRST_LOAD_JS_BUDGET_BYTES = Math.ceil(MEASURED_FIRST_LOAD_JS_BYTES * 1.10);

describe('Web Bundle Budget Verification', () => {
  const manifestPath = path.resolve(__dirname, '../.next/build-manifest.json');

  beforeAll(() => {
    if (!fs.existsSync(manifestPath)) {
      console.log('[BUNDLE BUDGET] Next.js build manifest missing. Running next build...');
      const webRoot = path.resolve(__dirname, '..');
      execSync('npx next build', {
        cwd: webRoot,
        stdio: 'inherit',
        timeout: 180000,
        env: { ...process.env, NODE_ENV: 'production' },
      });
    }
  }, 180000);

  it('enforces that initial first-load JS for "/" remains under the budget', () => {
    expect(fs.existsSync(manifestPath), 'Next.js build manifest must exist').toBe(true);

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
    const chunks = new Set<string>([
      ...(manifest.rootMainFiles || []),
      ...(manifest.pagesChunkGroupBootstrapParams?.['/page']?.otherChunks || []),
      ...(manifest.polyfillFiles || []),
    ]);

    let totalBytes = 0;
    const chunkDetails: Record<string, number> = {};

    for (const chunk of chunks) {
      const chunkPath = path.resolve(__dirname, '../.next', chunk);
      if (fs.existsSync(chunkPath)) {
        const size = fs.statSync(chunkPath).size;
        totalBytes += size;
        chunkDetails[chunk] = size;
      }
    }

    console.log(
      `[BUNDLE BUDGET] Route "/" first-load JS size: ${(totalBytes / 1024).toFixed(2)} KB (budget: ${(FIRST_LOAD_JS_BUDGET_BYTES / 1024).toFixed(2)} KB)`
    );

    expect(totalBytes).toBeGreaterThan(0);
    expect(
      totalBytes,
      `First-load JS budget exceeded! Route '/' bundle is ${totalBytes} bytes, exceeding budget of ${FIRST_LOAD_JS_BUDGET_BYTES} bytes.`
    ).toBeLessThanOrEqual(FIRST_LOAD_JS_BUDGET_BYTES);
  });
});
```

### 2. Proof on Missing `.next` (Self-Sufficient Build & Test Run)
Execution after `Remove-Item -Recurse -Force apps\web\.next`:
```
 RUN  v5.0.2 D:/app/chess engine/apps/web

▲ Next.js 16.4.0 (Turbopack)
✓ Running next.config.ts took 33ms

  Creating an optimized production build ...
✓ Compiled successfully in 2.6s
  Running TypeScript ...
  Finished TypeScript in 4.0s ...
  Collecting page data using 5 workers ...
  Generating static pages using 5 workers (0/4) ...
  Generating static pages using 5 workers (1/4) 
  Generating static pages using 5 workers (2/4) 
  Generating static pages using 5 workers (3/4) 
✓ Generating static pages using 5 workers (4/4) in 786ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
└ ○ /test-engine

○  (Static)  prerendered as static content

stdout | test/bundle-budget.test.ts > Web Bundle Budget Verification
[BUNDLE BUDGET] Next.js build manifest missing. Running next build...

stdout | test/bundle-budget.test.ts > Web Bundle Budget Verification > enforces that initial first-load JS for "/" remains under the budget
[BUNDLE BUDGET] Route "/" first-load JS size: 541.63 KB (budget: 595.79 KB)

 ✓ test/bundle-budget.test.ts (1 test) 10448ms

 Test Files  1 passed (1)
      Tests  1 passed (1)
   Start at  22:00:16
   Duration  11.67s (tests 91%, environment 7%, setup 2%)
```

### 3. First-Load JS Size Comparison & Budget Sizing
- **Before Lazy Loading** (commit `3e11ff7` with static `BoardEditor`, `AnalysisPanel`, and `ImportTab`): ~**765 KB**.
- **After Lazy Loading** (current code): **541.63 KB** (554,629 bytes).
- **Enforced Budget**: **595.79 KB** (`Math.ceil(554629 * 1.10)` = 610,092 bytes, measured size + 10%).

---

## A3: Load Test That Measures Engine Work

### 1. Raw Output of `node scripts/load-test.mjs`
```
========================================================
        STOCKFISH ENGINE SERVER LOAD & PERF SUITE       
========================================================
System: 11th Gen Intel(R) Core(TM) i5-11260H @ 2.60GHz (12 logical cores, 15.7 GB RAM)
Platform: win32 (x64)

[1/5] Building server...
$ tsc

[2/5] Starting server subprocess on port 3097
[PASS] Server ready on http://127.0.0.1:3097
Warming up engine pool and heap (15 distinct jobs)...

--- Scenario A: 100 Sequential 40-ply Jobs (Distinct Positions) ---
  Completed 25/100 sequential jobs...
  Completed 50/100 sequential jobs...
  Completed 75/100 sequential jobs...
  Completed 100/100 sequential jobs...
[PASS] Scenario A finished in 518.9s (11.6 jobs/min)
       Node RSS: start 88.4 MB, mid 111.1 MB, end 145.6 MB (growth: 57.20 MB)
       Stockfish WS: start 693.9 MB, mid 730.8 MB, end 737.7 MB
       Total RAM: start 782.3 MB, mid 841.9 MB, end 883.3 MB
       Cache Hit Rate: 7.1% (must stay < 20%)

--- Scenario B: 10 Concurrent 80-ply Jobs (Distinct Positions) ---
[PASS] Scenario B finished in 21.1s (28.4 jobs/min)
       Cache Hit Rate: 0.9% (must stay < 20%)

--- Scenario C: 20 Concurrent SSE Clients on One Job (Event Sequence ID Parity) ---
[ASSERT PASS] All 20 SSE clients received identical event sequence IDs (89 events each).
[PASS] Scenario C finished in 5.3s (20/20 clients completed)

--- Scenario D: Cancel-Storm with Long Deep Jobs (Depth 20) ---
  Created 20 long deep jobs. Waiting 100ms then cancelling 10 mid-flight...
  Successfully sent cancellation for 10 jobs.
  Waiting for remaining jobs to settle to idle...
[PASS] Scenario D finished in 0.7s
       Cancelled count: 10 (assert >= 10)
       Engine stops triggered: 0
       Pool active jobs left: 0, pool busy left: 0
       Stockfish processes running: 3

--- Validating Load Assertions ---
[ASSERT PASS] Zero 5xx errors across all scenarios.
[ASSERT PASS] RSS growth under 80 MB budget (57.20 MB).

========================================================
               PERFORMANCE SUMMARY TABLE                
========================================================
┌────────────┬──────────────┬────────────┬───────────┬───────────┬──────────────────┬────────────┬────────┬────────┬──────────────┬────────────────┬──────────────┬──────────────┬─────────────┬───────────┬───────────┬─────────────────┬───────────────┬───────────────┬────────────────┬──────────────┬───────────────────┬─────────────────────────┬───────────────┬────────────────┬──────────────────────┬────────────────┬──────────────┐
│ (index)    │ totalTimeSec │ jobsPerMin │ p50TtfrMs │ p95TtfrMs │ eventLoopLagP95s │ serverBusy │ errors │ fiveXx │ cacheHitRate │ nodeRssStartMb │ nodeRssMidMb │ nodeRssEndMb │ sfWsStartMb │ sfWsMidMb │ sfWsEndMb │ totalRamStartMb │ totalRamMidMb │ totalRamEndMb │ stockfishCount │ clientsCount │ successfulClients │ identicalEventSequences │ jobsInitiated │ cancelledCount │ engineStopsTriggered │ poolActiveLeft │ poolBusyLeft │
├────────────┼──────────────┼────────────┼───────────┼───────────┼──────────────────┼────────────┼────────┼────────┼──────────────┼────────────────┼──────────────┼──────────────┼─────────────┼───────────┼───────────┼─────────────────┼───────────────┼───────────────┼────────────────┼──────────────┼───────────────────┼─────────────────────────┼───────────────┼────────────────┼──────────────────────┼────────────────┼──────────────┤
│ Scenario A │ '518.9'      │ '11.6'     │ '5053'    │ '6760'    │ '0.032571'       │ 0          │ 0      │ 0      │ '7.1%'       │ '88.4'         │ '111.1'      │ '145.6'      │ '693.9'     │ '730.8'   │ '737.7'   │ '782.3'         │ '841.9'       │ '883.3'       │ 3              │              │                   │                         │               │                │                      │                │              │
│ Scenario B │ '21.1'       │ '28.4'     │ '1059'    │ '21102'   │ '0.032555'       │ 0          │ 0      │ 0      │ '0.9%'       │ '145.7'        │              │ '146.2'      │ '737.7'     │           │ '740.1'   │                 │               │               │ 3              │              │                   │                         │               │                │                      │                │              │
│ Scenario C │ '5.3'        │            │ '0'       │ '0'       │ '0.032555'       │ 0          │        │        │              │                │              │              │             │           │           │                 │               │               │ 3              │ 20           │ 20                │ '20/20 (100%)'          │               │                │                      │                │              │
│ Scenario D │ '0.7'        │            │           │           │                  │            │        │        │              │                │              │              │             │           │           │                 │               │               │ 3              │              │                   │                         │ 20            │ 10             │ 0                    │ 0              │ 0            │
└────────────┴──────────────┴────────────┴───────────┴───────────┴──────────────────┴────────────┴────────┴────────┴──────────────┴────────────────┴──────────────┴──────────────┴─────────────┴───────────┴───────────┴─────────────────┴───────────────┴───────────────┴────────────────┴──────────────┴───────────────────┴─────────────────────────┴───────────────┴────────────────┴──────────────────────┴────────────────┴──────────────┘

[5/5] Shutting down load test server...
Stockfish processes remaining after shutdown: 0
[ASSERT PASS] Zero orphan Stockfish processes left.
```

### 2. Raw Output of Hardware Tuning Matrix on Unique Positions
Command:
```powershell
node scratch/bench-matrix.mjs
```
Output:
```
--- Benchmarking Pool 1-4 x Threads 1-2 on Unique Positions ---
Testing poolSize=1, threads=1... Done in 5.42s (44.3 jobs/min) | RAM: 322.6 MB (SF: 257.4 MB)
Testing poolSize=1, threads=2... Done in 5.12s (46.9 jobs/min) | RAM: 345.3 MB (SF: 279.1 MB)
Testing poolSize=2, threads=1... Done in 3.07s (78.2 jobs/min) | RAM: 526.8 MB (SF: 467.4 MB)
Testing poolSize=2, threads=2... Done in 2.98s (80.7 jobs/min) | RAM: 583.5 MB (SF: 522.0 MB)
Testing poolSize=3, threads=1... Done in 2.11s (113.5 jobs/min) | RAM: 723.4 MB (SF: 661.1 MB)
Testing poolSize=3, threads=2... Done in 2.44s (98.2 jobs/min) | RAM: 801.8 MB (SF: 739.2 MB)
Testing poolSize=4, threads=1... Done in 2.66s (90.2 jobs/min) | RAM: 926.6 MB (SF: 863.0 MB)
Testing poolSize=4, threads=2... Done in 3.10s (77.4 jobs/min) | RAM: 1033.2 MB (SF: 969.1 MB)

========================================================
      POOL SIZE x THREADS MATRIX COMPARISON TABLE       
========================================================
┌─────────┬──────────┬─────────┬────────────┬─────────────┬────────────┬───────────────┬───────────┬────────────┐
│ (index) │ poolSize │ threads │ totalCores │ durationSec │ jobsPerMin │ stockfishWsMb │ nodeRssMb │ totalRamMb │
├─────────┼──────────┼─────────┼────────────┼─────────────┼────────────┼───────────────┼───────────┼────────────┤
│ 0       │ 1        │ 1       │ 1          │ '5.42'      │ '44.3'     │ '257.4'       │ '65.2'    │ '322.6'    │
│ 1       │ 1        │ 2       │ 2          │ '5.12'      │ '46.9'     │ '279.1'       │ '66.2'    │ '345.3'    │
│ 2       │ 2        │ 1       │ 2          │ '3.07'      │ '78.2'     │ '467.4'       │ '59.4'    │ '526.8'    │
│ 3       │ 2        │ 2       │ 4          │ '2.98'      │ '80.7'     │ '522.0'       │ '61.5'    │ '583.5'    │
│ 4       │ 3        │ 1       │ 3          │ '2.11'      │ '113.5'    │ '661.1'       │ '62.3'    │ '723.4'    │
│ 5       │ 3        │ 2       │ 6          │ '2.44'      │ '98.2'     │ '739.2'       │ '62.6'    │ '801.8'    │
│ 6       │ 4        │ 1       │ 4          │ '2.66'      │ '90.2'     │ '863.0'       │ '63.6'    │ '926.6'    │
│ 7       │ 4        │ 2       │ 8          │ '3.10'      │ '77.4'     │ '969.1'       │ '64.1'    │ '1033.2'   │
└─────────┴──────────┴─────────┴────────────┴─────────────┴────────────┴───────────────┴───────────┴────────────┘
```

### 3. Container Memory Limits & Sizing Documentation Updates
- Fixed `docs/ENGINE_PERFORMANCE.md` with measured totals: Stockfish 19 working set per worker is ~246 MB; Node.js RSS is ~145 MB; Total for 3 workers under load is **883.3 MB**.
- Fixed `docs/DEPLOYMENT.md` to document empirical memory footprint (883.3 MB) and set container memory limit to **1.5 GB** (`1536M`) with a **1.0 GB** (`1024M`) reservation.
- Fixed `.env.example` with updated sizing notes for `ENGINE_POOL_SIZE`.
- Updated `docker-compose.yml` to set `server` service memory limits: `limits.memory: 1.5G`, `reservations.memory: 1G`.

---

## A4: Bundle Budget Failure Demonstration

### 1. Failure Output on Lowered Budget (`FIRST_LOAD_JS_BUDGET_BYTES = 500 * 1024`)
Command:
```powershell
pnpm --filter @chess/web exec vitest run test/bundle-budget.test.ts
```
Output:
```
 RUN  v5.0.2 D:/app/chess engine/apps/web

stdout | test/bundle-budget.test.ts > Web Bundle Budget Verification > enforces that initial first-load JS for "/" remains under the budget
[BUNDLE BUDGET] Route "/" first-load JS size: 541.63 KB (budget: 500.00 KB)

 ❯ test/bundle-budget.test.ts (1 test | 1 failed) 8ms
   ❯ Web Bundle Budget Verification (1)
     × enforces that initial first-load JS for "/" remains under the budget 6ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  test/bundle-budget.test.ts > Web Bundle Budget Verification > enforces that initial first-load JS for "/" remains under the budget
AssertionError: First-load JS budget exceeded! Route '/' bundle is 554629 bytes, exceeding budget of 512000 bytes.: expected 554629 to be less than or equal to 512000
 ❯ test/bundle-budget.test.ts:58:7
     56|       totalBytes,
     57|       `First-load JS budget exceeded! Route '/' bundle is ${totalBytes…
     58|     ).toBeLessThanOrEqual(FIRST_LOAD_JS_BUDGET_BYTES);
       |       ^
     59|   });
     60| });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


 Test Files  1 failed (1)
      Tests  1 failed (1)
   Start at  22:56:45
   Duration  1.27s (environment 73%, setup 21%, transform 3%, worker 1%, import 1%, tests 1%)

Error: ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL

  × "pnpm recursive exec" failed in D:\app\chess engine\apps\web
```

### 2. Passing Output on Revert (`FIRST_LOAD_JS_BUDGET_BYTES = Math.ceil(554629 * 1.10)`)
Command:
```powershell
pnpm --filter @chess/web exec vitest run test/bundle-budget.test.ts
```
Output:
```
 RUN  v5.0.2 D:/app/chess engine/apps/web

stdout | test/bundle-budget.test.ts > Web Bundle Budget Verification > enforces that initial first-load JS for "/" remains under the budget
[BUNDLE BUDGET] Route "/" first-load JS size: 541.63 KB (budget: 595.79 KB)

 ✓ test/bundle-budget.test.ts (1 test) 5ms

 Test Files  1 passed (1)
      Tests  1 passed (1)
   Start at  22:57:04
   Duration  1.13s (environment 77%, setup 17%, transform 3%, worker 2%, import 1%, tests 1%)
```

---

## A5: WASM Deferral Verification

### 1. Documented Line Numbers & Mechanism in `apps/web/test/analysis.spec.ts`
Located in `apps/web/test/analysis.spec.ts`, test block `Opera Game Real Server Analysis (D7b)` -> test `'live analysis'`:
- **Line 262–264**: Registers a Playwright network listener before navigating to the app:
  ```ts
  const requestedUrls: string[] = [];
  page.on('request', (req) => requestedUrls.push(req.url()));
  ```
- **Line 265**: Executes `await page.goto('/')` to load the initial page, scripts, styles, and assets.
- **Line 268**: Explicitly asserts that **before any user interaction**, no Stockfish engine scripts or WASM binaries were fetched across the network:
  ```ts
  expect(requestedUrls.some((u) => u.includes('stockfish.js') || u.includes('stockfish.wasm'))).toBe(false);
  ```
- **Line 271–279**: User enters a position FEN, switches to the Engine tab, and clicks the "Start Live Analysis" button (`[data-testid="start-live-wasm-btn"]`).
- **Line 281–284**: Asserts that only upon that explicit user interaction does the browser initiate fetching the WASM engine:
  ```ts
  await expect.poll(
    () => requestedUrls.some((u) => u.includes('stockfish.js')),
    { timeout: 10000 }
  ).toBe(true);
  ```

### 2. Raw Playwright Test Run Output
Command:
```powershell
pnpm --filter @chess/web exec playwright test test/analysis.spec.ts -g "live analysis"
```
Output:
```
[WebServer] $ next build
[WebServer] $ next start -p 3000
[WebServer] ⚠ "next start" does not work with "output: standalone" configuration. Use "node .next/standalone/server.js" instead.

Running 1 test using 1 worker

{"level":30,"time":1791653412642,"pid":19364,"hostname":"AKSHAT-PC","event":"engine_spawn","msg":"Engine spawned"}
{"level":30,"time":1791653412989,"pid":19364,"hostname":"AKSHAT-PC","event":"engine_spawn","msg":"Engine spawned"}
{"level":30,"time":1791653413005,"pid":19364,"hostname":"AKSHAT-PC","msg":"Server listening at http://127.0.0.1:3001"}
{"level":30,"time":1791653413005,"pid":19364,"hostname":"AKSHAT-PC","msg":"Server listening at http://192.168.144.1:3001"}
{"level":30,"time":1791653413005,"pid":19364,"hostname":"AKSHAT-PC","msg":"Server listening at http://192.168.29.79:3001"}
{"level":30,"time":1791653413005,"pid":19364,"hostname":"AKSHAT-PC","msg":"Server listening at http://169.254.97.193:3001"}
{"level":30,"time":1791653413005,"pid":19364,"hostname":"AKSHAT-PC","msg":"Server listening at http://192.168.29.102:3001"}
  ok 1 [chromium] › test\analysis.spec.ts:258:7 › Opera Game Real Server Analysis (D7b) › live analysis (2.4s)

  1 passed (11.8s)
```

---

## A6: Clean-Check Quality Gate & Final Commit

### 1. `pnpm lint` Tail
Command:
```powershell
pnpm lint
```
Output:
```
$ pnpm -r run lint && eslint scripts
Scope: 4 of 5 workspace projects
packages/core lint$ eslint .
packages/core lint: Done
packages/engine lint$ eslint .
packages/engine lint: Done
apps/server lint$ eslint .
apps/web lint$ eslint .
apps/server lint: Done
apps/web lint: Done
```

### 2. `pnpm typecheck` Tail
Command:
```powershell
pnpm typecheck
```
Output:
```
$ pnpm -r run typecheck
Scope: 4 of 5 workspace projects
packages/core typecheck$ tsc --noEmit
packages/core typecheck: Done
packages/engine typecheck$ tsc --noEmit
packages/engine typecheck: Done
apps/server typecheck$ tsc --noEmit
apps/web typecheck$ tsc --noEmit
apps/server typecheck: Done
apps/web typecheck: Done
```

### 3. `pnpm test` Output (Count-Guard Verification)
Command:
```powershell
pnpm test
```
Output:
```
=== Test Count Verification Against Baseline ===

┌─────────┬───────────────────┬───────────┬─────────────┬────────┐
│ (index) │ package           │ files     │ passed      │ status │
├─────────┼───────────────────┼───────────┼─────────────┼────────┤
│ 0       │ '@chess/core'     │ '17 / 17' │ '145 / 145' │ 'PASS' │
│ 1       │ '@chess/engine'   │ '6 / 6'   │ '40 / 40'   │ 'PASS' │
│ 2       │ '@chess/server'   │ '13 / 13' │ '109 / 109' │ 'PASS' │
│ 3       │ '@chess/web-unit' │ '15 / 15' │ '79 / 79'   │ 'PASS' │
│ 4       │ '@chess/web-e2e'  │ '5 / 5'   │ '24 / 24'   │ 'PASS' │
└─────────┴───────────────────┴───────────┴─────────────┴────────┘

✅ All packages met or exceeded test baseline counts.
```

### 4. `pnpm test:ref` Tail
Command:
```powershell
pnpm test:ref
```
Output:
```
$ pnpm --filter @chess/core exec vitest run test/ref.test.ts test/perft.test.ts

 RUN  v5.0.2 D:/app/chess engine/packages/core

 ✓ test/ref.test.ts (13 tests) 285ms
 ✓ test/perft.test.ts (1 test) 2341ms
   ✓ Perft correctness 2340ms

 Test Files  2 passed (2)
      Tests  14 passed (14)
   Start at  23:07:08
   Duration  2.55s (tests 94%, transform 3%, import 2%)
```

### 5. `pnpm build` Tail
Command:
```powershell
pnpm build
```
Output:
```
$ pnpm -r run build
Scope: 4 of 5 workspace projects
packages/core build$ tsc
packages/core build: Done
packages/engine build$ tsc
packages/engine build: Done
apps/server build$ tsc
apps/web build: next build
apps/web build: ▲ Next.js 16.4.0 (Turbopack)
apps/web build: ✓ Running next.config.ts took 37ms
apps/web build:   Creating an optimized production build ...
apps/web build: ✓ Compiled successfully in 408ms
apps/web build:   Running TypeScript ...
apps/server build: Done
apps/web build:   Finished TypeScript in 2.1s ...
apps/web build:   Collecting page data using 5 workers ...
apps/web build:   Generating static pages using 5 workers (0/4) ...
apps/web build: ✓ Generating static pages using 5 workers (4/4) in 686ms
apps/web build:   Finalizing page optimization ...
apps/web build: Route (app)
apps/web build: ┌ ○ /
apps/web build: ├ ○ /_not-found
apps/web build: └ ○ /test-engine
apps/web build: ○  (Static)  prerendered as static content
apps/web build: Done
```

### 6. Stockfish Process Lingering Count
Command:
```powershell
powershell -Command "[System.Diagnostics.Process]::GetProcessesByName('stockfish').Count; exit 0"
```
Output:
```
0
```

---





