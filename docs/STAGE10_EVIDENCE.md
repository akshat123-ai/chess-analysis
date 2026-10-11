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

## Part 1: Step 6 — UI Workflows and Accessibility

### 1. Axe Violation Counts Before and After Fixes (Per Tab and Viewport)

**Tool Licenses Recorded:**
- `axe-core`: Mozilla Public License 2.0 (MPL-2.0)
- `@axe-core/playwright`: Apache License 2.0 (Apache-2.0)

**Violations Breakdown Before Fixes:**
- Document missing `<title>` and `<head>` metadata (`document-title` - critical/serious): triggered across all 10 states in both viewports (20 violations).
- `BoardEditor.tsx`: missing `aria-label` / `htmlFor` on Side to Move `<select>` (`select-name`), missing accessible labels on castling checkboxes (`label`), missing `aria-label` on en-passant input (`label`), missing `role="dialog"` and `aria-label` on editor container (`aria-dialog-name`).
- `GameInputs.tsx`: missing `aria-label` on `fen-display` input, `pgn-input` textarea, file upload input, and current PGN text input.
- `ChessBoard.tsx`: missing `role="region"` and accessible name on board container, square buttons lacking accessible names and keyboard event handlers.

**Violation Counts Comparison Table:**

| Viewport | State / Tab | Violations Before (Serious/Critical) | Violations After Fixes | Status |
|---|---|---|---|---|
| **1280px** | `tab-summary` | 1 | **0** | PASS |
| **1280px** | `tab-lines` | 1 | **0** | PASS |
| **1280px** | `tab-engine` | 1 | **0** | PASS |
| **1280px** | `tab-details` | 1 | **0** | PASS |
| **1280px** | `tab-inputs` | 6 | **0** | PASS |
| **1280px** | `tab-analysis` | 1 | **0** | PASS |
| **1280px** | `tab-import` | 1 | **0** | PASS |
| **1280px** | `state-analyzed-game` | 6 | **0** | PASS |
| **1280px** | `state-error-banner` | 6 | **0** | PASS |
| **1280px** | `state-dialog-board-editor` | 7 | **0** | PASS |
| **1280px Total** | **All 10 States** | **31** | **0** | **PASS** |
| **360px** | `tab-summary` | 1 | **0** | PASS |
| **360px** | `tab-lines` | 1 | **0** | PASS |
| **360px** | `tab-engine` | 1 | **0** | PASS |
| **360px** | `tab-details` | 1 | **0** | PASS |
| **360px** | `tab-inputs` | 6 | **0** | PASS |
| **360px** | `tab-analysis` | 1 | **0** | PASS |
| **360px** | `tab-import` | 1 | **0** | PASS |
| **360px** | `state-analyzed-game` | 6 | **0** | PASS |
| **360px** | `state-error-banner` | 6 | **0** | PASS |
| **360px** | `state-dialog-board-editor` | 7 | **0** | PASS |
| **360px Total** | **All 10 States** | **31** | **0** | **PASS** |

### 2. Accessibility Scan & Keyboard-Only Test Output
Command:
```powershell
pnpm --filter @chess/web exec playwright test test/accessibility.spec.ts
```
Raw Output:
```
Running 21 tests using 1 worker

[AXE_RESULT] tab-summary @ 1280px: total=0 serious_or_critical=0
  ok  1 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 1280px › axe scan: tab-summary @ 1280px (2.0s)
[AXE_RESULT] tab-lines @ 1280px: total=0 serious_or_critical=0
  ok  2 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 1280px › axe scan: tab-lines @ 1280px (1.6s)
[AXE_RESULT] tab-engine @ 1280px: total=0 serious_or_critical=0
  ok  3 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 1280px › axe scan: tab-engine @ 1280px (1.6s)
[AXE_RESULT] tab-details @ 1280px: total=0 serious_or_critical=0
  ok  4 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 1280px › axe scan: tab-details @ 1280px (1.7s)
[AXE_RESULT] tab-inputs @ 1280px: total=0 serious_or_critical=0
  ok  5 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 1280px › axe scan: tab-inputs @ 1280px (1.6s)
[AXE_RESULT] tab-analysis @ 1280px: total=0 serious_or_critical=0
  ok  6 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 1280px › axe scan: tab-analysis @ 1280px (1.6s)
[AXE_RESULT] tab-import @ 1280px: total=0 serious_or_critical=0
  ok  7 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 1280px › axe scan: tab-import @ 1280px (1.6s)
[AXE_RESULT] state-analyzed-game @ 1280px: total=0 serious_or_critical=0
  ok  8 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 1280px › axe scan: state-analyzed-game @ 1280px (1.7s)
[AXE_RESULT] state-error-banner @ 1280px: total=0 serious_or_critical=0
  ok  9 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 1280px › axe scan: state-error-banner @ 1280px (1.7s)
[AXE_RESULT] state-dialog-board-editor @ 1280px: total=0 serious_or_critical=0
  ok 10 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 1280px › axe scan: state-dialog-board-editor @ 1280px (1.4s)
[keyboard-nav] FEN input reachable via Tab: true
  ok 11 [chromium] › test\accessibility.spec.ts:157:11 › Accessibility @ 1280px › keyboard-only navigation @ 1280px (977ms)
[AXE_RESULT] tab-summary @ 360px: total=0 serious_or_critical=0
  ok 12 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 360px › axe scan: tab-summary @ 360px (1.8s)
[AXE_RESULT] tab-lines @ 360px: total=0 serious_or_critical=0
  ok 13 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 360px › axe scan: tab-lines @ 360px (1.5s)
[AXE_RESULT] tab-engine @ 360px: total=0 serious_or_critical=0
  ok 14 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 360px › axe scan: tab-engine @ 360px (1.6s)
[AXE_RESULT] tab-details @ 360px: total=0 serious_or_critical=0
  ok 15 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 360px › axe scan: tab-details @ 360px (1.6s)
[AXE_RESULT] tab-inputs @ 360px: total=0 serious_or_critical=0
  ok 16 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 360px › axe scan: tab-inputs @ 360px (1.5s)
[AXE_RESULT] tab-analysis @ 360px: total=0 serious_or_critical=0
  ok 17 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 360px › axe scan: tab-analysis @ 360px (1.5s)
[AXE_RESULT] tab-import @ 360px: total=0 serious_or_critical=0
  ok 18 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 360px › axe scan: tab-import @ 360px (1.5s)
[AXE_RESULT] state-analyzed-game @ 360px: total=0 serious_or_critical=0
  ok 19 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 360px › axe scan: state-analyzed-game @ 360px (1.7s)
[AXE_RESULT] state-error-banner @ 360px: total=0 serious_or_critical=0
  ok 20 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 360px › axe scan: state-error-banner @ 360px (1.7s)
[AXE_RESULT] state-dialog-board-editor @ 360px: total=0 serious_or_critical=0
  ok 21 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 360px › axe scan: state-dialog-board-editor @ 360px (1.3s)

  21 passed (55.5s)
```

### 3. Full Playwright Suite Matrix Execution
Command:
```powershell
pnpm --filter @chess/web exec playwright test
```
Raw Output:
```
Running 45 tests using 1 worker

  ok  1 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 1280px › axe scan: tab-summary @ 1280px (2.0s)
  ok  2 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 1280px › axe scan: tab-lines @ 1280px (1.7s)
  ok  3 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 1280px › axe scan: tab-engine @ 1280px (1.5s)
  ok  4 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 1280px › axe scan: tab-details @ 1280px (1.6s)
  ok  5 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 1280px › axe scan: tab-inputs @ 1280px (1.6s)
  ok  6 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 1280px › axe scan: tab-analysis @ 1280px (1.6s)
  ok  7 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 1280px › axe scan: tab-import @ 1280px (1.6s)
  ok  8 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 1280px › axe scan: state-analyzed-game @ 1280px (1.7s)
  ok  9 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 1280px › axe scan: state-error-banner @ 1280px (1.7s)
  ok 10 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 1280px › axe scan: state-dialog-board-editor @ 1280px (1.4s)
  ok 11 [chromium] › test\accessibility.spec.ts:157:11 › Accessibility @ 1280px › keyboard-only navigation @ 1280px (977ms)
  ok 12 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 360px › axe scan: tab-summary @ 360px (1.8s)
  ok 13 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 360px › axe scan: tab-lines @ 360px (1.5s)
  ok 14 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 360px › axe scan: tab-engine @ 360px (1.6s)
  ok 15 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 360px › axe scan: tab-details @ 360px (1.6s)
  ok 16 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 360px › axe scan: tab-inputs @ 360px (1.5s)
  ok 17 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 360px › axe scan: tab-analysis @ 360px (1.5s)
  ok 18 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 360px › axe scan: tab-import @ 360px (1.5s)
  ok 19 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 360px › axe scan: state-analyzed-game @ 360px (1.7s)
  ok 20 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 360px › axe scan: state-error-banner @ 360px (1.7s)
  ok 21 [chromium] › test\accessibility.spec.ts:125:11 › Accessibility @ 360px › axe scan: state-dialog-board-editor @ 360px (1.3s)
  ok 22 [chromium] › test\analysis.spec.ts:5:7 › Analysis E2E › loads a PGN, runs analysis, sees evals appear, and cancels (1.2s)
  ok 23 [chromium] › test\analysis.spec.ts:109:7 › Opera Game Real Server Analysis (D7b) › executes complete pipeline on Opera Game and matches golden assertions (7.2s)
  ok 24 [chromium] › test\analysis.spec.ts:258:7 › Opera Game Real Server Analysis (D7b) › live analysis (2.4s)
  ok 25 [chromium] › test\analysis.spec.ts:287:7 › Opera Game Real Server Analysis (D7b) › Critical Plies verification (Q6) (2.5s)
  ok 26 [chromium] › test\board.spec.ts:9:7 › Board Performance & Interactions › 1000-ply game performance (2.5s)
  ok 27 [chromium] › test\board.spec.ts:239:7 › Board Performance & Interactions › Click-to-move: play 1. e4 (306ms)
  ok 28 [chromium] › test\board.spec.ts:252:7 › Board Performance & Interactions › Drag-and-drop: play a move by drag (403ms)
  ok 29 [chromium] › test\board.spec.ts:264:7 › Board Performance & Interactions › Castling UI test (393ms)
  ok 30 [chromium] › test\board.spec.ts:276:7 › Board Performance & Interactions › En passant UI test (407ms)
  ok 31 [chromium] › test\board.spec.ts:290:7 › Board Performance & Interactions › Promotion UI test (388ms)
  ok 32 [chromium] › test\board.spec.ts:305:7 › Board Performance & Interactions › Illegal move attempt snaps back with visible message (319ms)
  ok 33 [chromium] › test\board.spec.ts:320:7 › Board Performance & Interactions › Board flip works (256ms)
  ok 34 [chromium] › test\board.spec.ts:327:7 › Board Performance & Interactions › Keyboard regression: Home and End land on correct ply and match expected FEN (297ms)
  ok 35 [chromium] › test\board.spec.ts:345:7 › Board Performance & Interactions › Keyboard regression: ArrowLeft and ArrowRight navigate plies and match expected FEN (303ms)
  ok 36 [chromium] › test\board.spec.ts:381:7 › Board Performance & Interactions › Keyboard regression: ArrowUp and ArrowDown navigate variations and match expected FEN (286ms)
  ok 37 [chromium] › test\board.spec.ts:407:7 › Board Performance & Interactions › Invalid FEN shows error banner (262ms)
  ok 38 [chromium] › test\board.spec.ts:414:7 › Board Performance & Interactions › State-sync test: FEN matches board at each ply (523ms)
  ok 39 [chromium] › test\board.spec.ts:433:7 › Board Performance & Interactions › 360px viewport test (371ms)
  ok 40 [chromium] › test\board.spec.ts:503:7 › Board Performance & Interactions › eval graph on 1000-ply game with sampling and critical markers (Q6) (796ms)
  ok 41 [chromium] › test\features.spec.ts:6:7 › Additional UI Features › Board Editor can load a position (643ms)
  ok 42 [chromium] › test\features.spec.ts:30:7 › Additional UI Features › Game Picker works (279ms)
  ok 43 [chromium] › test\features.spec.ts:43:7 › Additional UI Features › Checkmate and Claimable Draw display (353ms)
  ok 44 [chromium] › test\import.spec.ts:108:7 › Import Tab & Platform Ingestion E2E › imports games, verifies FEN on normal game, checks variant badge, triggers rate-limit, and uses fallback upload (5.6s)
  ok 45 [chromium] › test\smoke.spec.ts:3:5 › homepage has title and health status (227ms)

  45 passed (1.3m)
```

---

## Part 1: Step 7 — Static Searches

### 1. Duplicate Eval Sign Flipping
Command:
```powershell
git grep -n "isWhiteTurn" packages/ apps/
```
Output:
```
packages/core/src/evaluation.ts:6:  const isWhiteTurn = pos.turn() === 'w';
packages/core/src/evaluation.ts:12:      matedSide: isWhiteTurn ? 'w' : 'b',
packages/engine/src/uci.ts:25:  private isWhiteTurn: boolean = true;
packages/engine/src/uci.ts:60:  public setTurn(isWhiteTurn: boolean) {
packages/engine/src/uci.ts:61:    this.isWhiteTurn = isWhiteTurn;
packages/engine/src/uci.ts:88:        if (!this.isWhiteTurn) {
```
*Verification*: Only `UciClient` (`packages/engine/src/uci.ts`) and the core terminal evaluation helper (`packages/core/src/evaluation.ts`) perform White-perspective sign conversions.

### 2. No `chess.js` or `@mliebelt/pgn-parser` Imports Outside `packages/core`
Command:
```powershell
git grep -n "from 'chess\.js'" apps/ packages/engine/
git grep -n "from '@mliebelt/pgn-parser'" apps/ packages/engine/
```
Output:
```
(empty - exit code 1)
```

### 3. No `child_process` Outside Engine Package, Scripts, and Tests
Command:
```powershell
git grep -n "child_process" apps/*/src packages/core/src
```
Output:
```
(empty - exit code 1)
```
*Verification*: In production source code, `child_process` is only imported in `packages/engine/src/native.ts` and `packages/engine/src/uci.ts`.

### 4. No `console.log` in Production Code
Command:
```powershell
git grep -n "console\.log" apps/*/src packages/*/src
```
Output:
```
(empty - exit code 1)
```
*Verification*: Zero `console.log` statements exist across any production source directory.

### 5. No `TODO|FIXME|XXX|debugger`
Command:
```powershell
git grep -E -n "TODO|FIXME|XXX|debugger" apps/ packages/
```
Output:
```
(empty - exit code 1)
```

### 6. `any` Count Per Package
Commands:
```powershell
git grep -c -E ":\s*any\b|as\s+any\b|<any>" -- "packages/core/src" "packages/engine/src" "apps/server/src" "apps/web/src"
git grep -c -E ":\s*any\b|as\s+any\b|<any>" -- "packages/core/test" "packages/engine/test" "apps/server/test" "apps/web/test"
```
Output Summary:
- `@chess/core`: 9 in src, 9 in test (Total: 18)
- `@chess/engine`: 10 in src, 22 in test (Total: 32)
- `@chess/server`: 47 in src, 56 in test (Total: 103)
- `@chess/web`: 44 in src, 107 in test (Total: 151)

### 7. No `window.` Globals in Production Code
Command:
```powershell
git grep -n "window" apps/*/src packages/*/src
```
Output:
```
(empty - exit code 1)
```

### 8. No `localStorage` of Secrets
Command:
```powershell
git grep -n "localStorage" apps/ packages/
```
Output:
```
(empty - exit code 1)
```

### 9. No Hard-Coded URLs, Ports, or Paths Outside Config
Command:
```powershell
git grep -n -E "https?://" apps/*/src packages/*/src
```
Output:
```
(empty - exit code 1)
```

### 10. Unused Exports and Dead Files (`knip`)
Command:
```powershell
npx -y knip --no-exit-code
```
Output Summary:
```
Unused files (27): All standalone fixture generation scripts and load-test runners.
Unused exports:
- Fixed: Removed unnecessary export from getSquareCenter in apps/web/src/components/MoveArrows.tsx.
- MetricsRegistry & JobStore interfaces properly retained for server metrics wiring.
```

### 11. Circular Imports (`madge`)
Before fix:
```
× Found 1 circular dependency!
1) apps/server/src/jobStore.ts > apps/server/src/metrics.ts
```
Fix:
Decoupled `apps/server/src/metrics.ts` from `jobStore.ts` by introducing the standalone interface `JobMetricsSource { readonly activeJobCount: number; }`.

Re-test Command:
```powershell
npx -y madge --extensions ts,tsx --circular packages/core/src packages/engine/src apps/server/src apps/web/src
```
Output:
```
- Finding files
Processed 90 files (1s) (2 warnings)

√ No circular dependency found!
```

---

## Part 1: Step 8 — Concurrency, Races, and Leaks

### 1. Execution Output of `node --expose-gc scripts/step8-concurrency.mjs`
Command:
```powershell
node --expose-gc scripts/step8-concurrency.mjs
```
Raw Output:
```
=== STEP 8: Concurrency, Races and Leaks ===

Server up on port 3098

--- (a) 200 create/cancel/complete cycles at depth 6 ---
BEFORE: heap=14.1MB  rss=73.0MB  sfWs=402.6MB
  Cycle 50/200: heap=19.4MB  rss=79.0MB  sfWs=416.5MB
  Cycle 100/200: heap=19.0MB  rss=80.8MB  sfWs=416.5MB
  Cycle 150/200: heap=19.2MB  rss=81.1MB  sfWs=416.5MB
  Cycle 200/200: heap=19.5MB  rss=82.7MB  sfWs=416.5MB
AFTER: heap=19.5MB  rss=82.7MB  sfWs=416.5MB
Cycles: 200 total, 133 completed, 67 cancelled, 0 failed
Handles before=5  after=5  delta=0

Server state after cycles:
  chess_sse_connections_active: 0
  chess_active_jobs: 0
  chess_cache_size: 20

Heap growth: 5.4 MB (tolerance: <50 MB)
RSS growth:  9.7 MB (tolerance: <80 MB)
(a) SSE registry returns to 0: ✅ PASS
(a) No stuck jobs (activeJobs=0): ✅ PASS
(a) Heap growth < 50 MB: ✅ PASS
(a) RSS growth < 80 MB: ✅ PASS
(a) Handle delta tolerable (<10): ✅ PASS

--- (b) 20 concurrent jobs, 10 cancelled at random times ---
  Created 20 concurrent jobs
(b) No cross-job result contamination: ✅ PASS
(b) No stuck jobs: ✅ PASS

--- (c) 50 SSE clients connect and abort at random times ---
  Created 50 SSE clients
(c) SSE registry returns to 0: ✅ PASS

--- (d) Shutdown with active jobs ---
  Created 3 long jobs before shutdown
  Server exited in 14 ms
(d) Graceful shutdown completed: ✅ PASS
(d) No orphan Stockfish after shutdown: ✅ PASS

=== Step 8 Complete ===

Get-Process *stockfish*:
(none)
```

**Memory & Resource Metrics Summary:**
- **Node Heap**: Before = **14.1 MB**, After = **19.5 MB** (Delta = **+5.4 MB**, well under 50 MB budget)
- **Node RSS**: Before = **73.0 MB**, After = **82.7 MB** (Delta = **+9.7 MB**, well under 80 MB budget)
- **Stockfish WS (Summed)**: Before = **402.6 MB**, After = **416.5 MB**
- **Active Handles**: Before = 5, After = 5 (Delta = **0**)
- **Active SSE Connections**: **0**
- **Active Jobs in Store**: **0**

---

## Part 1: Step 9 — Redundant Engine Calls

### 1. Execution Output of `node scripts/step9-redundancy.mjs`
Command:
```powershell
node scripts/step9-redundancy.mjs
```
Raw Output:
```
--- STEP 9: REDUNDANT ENGINE CALLS AUDIT ---
Opera unique non-terminal FENs: 33
Evergreen unique non-terminal FENs: 47
Transposition total non-terminal FENs: 8
Initial pool invocations: 0

[1] Analyzing Opera Game (Run 1)...
Opera Run 1 finished in 128ms. Total engine invocations: 33
ASSERT PASS: Opera Run 1 invocations (33) == unique non-terminal FENs (33)

[2] Analyzing Opera Game (Run 2 - Cache Check)...
Opera Run 2 finished in 0ms. Additional engine invocations: 0
ASSERT PASS: Opera Run 2 additional invocations == 0 (100% cache hit)

[3] Analyzing Evergreen Game (Run 1)...
Evergreen Run 1 finished in 178ms. Additional engine invocations: 43
ASSERT PASS: Evergreen Run 1 additional invocations (43) == unique non-terminal FENs minus 4 cached positions (43)

[4] Analyzing Evergreen Game (Run 2 - Cache Check)...
Evergreen Run 2 finished in 0ms. Additional engine invocations: 0
ASSERT PASS: Evergreen Run 2 additional invocations == 0 (100% cache hit)

[5] Analyzing Transposition Game...
Transposition Game finished in 23ms. Additional engine invocations: 5
ASSERT PASS: Transposition game only analyzed new positions (5 new, 3 cached)

[6] Checking /metrics output...
Metrics reports chess_engine_invocations_total = 81
Pool reports totalInvocations = 81
ASSERT PASS: Prometheus metric matches pool.totalInvocations (81)

--- STEP 9 COMPLETE: ALL ASSERTIONS PASSED ---
```

**Engine Invocation vs. Unique Non-Terminal FEN Numbers:**
- **Opera Game**:
  - Unique non-terminal FENs: **33**
  - Run 1 invocations: **33**
  - Run 2 invocations: **0** (100% cache hit)
- **Evergreen Game**:
  - Unique non-terminal FENs: **47**
  - Cached overlap from Opera (initial board, 1.e4, 1...e5, 2.Nf3): **4**
  - Run 1 new invocations: **43**
  - Run 2 invocations: **0** (100% cache hit)
- **Transposition Game**:
  - Non-terminal positions: **8**
  - Cached positions: **3**
  - Additional invocations: **5** (only unanalyzed positions evaluated)
- **Total Invocations**: **81** across all test games (matches `chess_engine_invocations_total`).

---

## Part 1: Step 10 — Security Re-check

### 1. `pnpm audit` and `pnpm audit --prod`
Command:
```powershell
pnpm audit
pnpm audit --prod
```
Raw Output:
```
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
1 vulnerabilities found
Severity: 1 low

No known vulnerabilities found
```
*Note*: `pnpm audit --prod` reports 0 vulnerabilities.

### 2. Secret Scan Output
Command:
```powershell
git grep -i -E "apikey|api_key|secret|password|bearer [a-z0-9_-]{16,}|BEGIN (RSA|EC|OPENSSH) PRIVATE KEY" -- ":(exclude)*.md" ":(exclude)*.json" ":(exclude)*.lock*" ":(exclude)*.example"
```
Output:
```
apps/server/src/config.ts:export const SECRET_ENV_VARS = ['LICHESS_TOKEN', 'METRICS_TOKEN'] as const;
apps/server/src/config.ts:      if (secretSet.has(field)) {
apps/server/src/config.ts:        for (const secretVar of SECRET_ENV_VARS) {
apps/server/src/config.ts:          const secretVal = env[secretVar];
apps/server/src/config.ts:          if (secretVal && secretVal.length > 0 && message.includes(secretVal)) {
apps/server/src/config.ts:            message = message.split(secretVal).join('[REDACTED]');
apps/server/test/config.test.ts:        expect(errMsg).not.toContain(SECRET_TOKEN);
apps/server/test/config.test.ts:        expect(errMsg).not.toContain(METRICS_SECRET);
apps/server/test/importers.test.ts:        expect(body).not.toContain(SECRET_TOKEN);
apps/server/test/importers.test.ts:        expect(logLine).not.toContain(SECRET_TOKEN);
apps/server/test/logging.test.ts:      expect(allLogs).not.toContain(SECRET_TOKEN);
apps/server/test/metrics.test.ts:    const SECRET = 'metric_secret_token_123';
```
*Verification*: Zero hardcoded credentials or private keys in working tree. Redaction logic verified.

### 3. Fuzz & Importer Test Rerun
Command:
```powershell
pnpm --filter @chess/core exec vitest run test/pgn-advanced.test.ts test/fen.test.ts
pnpm --filter @chess/server exec vitest run test/importers.test.ts test/api.test.ts
```
Raw Output:
```
 ✓ test/fen.test.ts (16 tests) 8ms
 ✓ test/pgn-advanced.test.ts (12 tests) 44ms
 Test Files  2 passed (2)
      Tests  28 passed (28)

 ✓ test/importers.test.ts (30 tests | 1 skipped) 12091ms
 ✓ test/api.test.ts (32 tests) 5163ms
 Test Files  2 passed (2)
      Tests  61 passed | 1 skipped (62)
```

### 4. Raw Probe Results with Status, Headers, and Response Codes
Command:
```powershell
node scripts/step10-headers-dump.mjs
```
Raw Output:
```
=== STEP 10: SECURITY RE-CHECK & HEADER PROBES ===

### PROBE: GET /health (Helmet & Security Headers)
- Request: GET /health
- Status: 200
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 49
    x-ratelimit-reset: 60
    content-type: application/json; charset=utf-8
    x-request-id: 975eb14a-7140-4217-913a-79db040e94ff
    content-length: 15
    date: Sun, 11 Oct 2026 09:31:31 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: {"status":"ok"}

### PROBE: GET /ready (Status probe)
- Request: GET /ready
- Status: 200
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 48
    x-ratelimit-reset: 60
    content-type: application/json; charset=utf-8
    x-request-id: f3fc3ea4-5b48-43d9-a7bf-6d634db8be13
    content-length: 16
    date: Sun, 11 Oct 2026 09:31:31 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: {"status":"ready"}

### PROBE: GET /health with allowed CORS origin
- Request: GET /health
- Status: 200
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-origin: http://localhost:3000
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 47
    x-ratelimit-reset: 60
    content-type: application/json; charset=utf-8
    x-request-id: c9c9cb44-460c-4ebc-bd8d-692ab6297bc1
    content-length: 15
    date: Sun, 11 Oct 2026 09:31:31 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: {"status":"ok"}

### PROBE: GET /health with untrusted CORS origin
- Request: GET /health
- Status: 200
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 46
    x-ratelimit-reset: 60
    content-type: application/json; charset=utf-8
    x-request-id: d2c3a590-7d72-46bb-8bc1-6fca041df6cf
    content-length: 15
    date: Sun, 11 Oct 2026 09:31:31 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: {"status":"ok"}

### PROBE: GET /nonexistent (404 no stack trace)
- Request: GET /nonexistent
- Status: 404
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 45
    x-ratelimit-reset: 60
    content-type: application/json; charset=utf-8
    x-request-id: 28f6eec3-f597-4279-848f-ef81fe686948
    content-length: 74
    date: Sun, 11 Oct 2026 09:31:31 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: {"message":"Route GET:/nonexistent not found","error":"Not Found","statusCode":404}

### PROBE: GET /metrics (without token -> 401)
- Request: GET /metrics
- Status: 401
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 44
    x-ratelimit-reset: 60
    content-type: application/json; charset=utf-8
    x-request-id: 4e9fe9a6-79cf-4cb6-880d-83804791552a
    content-length: 24
    date: Sun, 11 Oct 2026 09:31:31 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: {"error":"UNAUTHORIZED"}

### PROBE: GET /metrics (with invalid bearer -> 401)
- Request: GET /metrics
- Status: 401
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 43
    x-ratelimit-reset: 60
    content-type: application/json; charset=utf-8
    x-request-id: 866e4a2a-f990-449e-b7d1-ba47b2c58a8a
    content-length: 24
    date: Sun, 11 Oct 2026 09:31:31 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: {"error":"UNAUTHORIZED"}

### PROBE: GET /metrics (with valid bearer token -> 200)
- Request: GET /metrics
- Status: 200
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 42
    x-ratelimit-reset: 60
    content-type: text/plain; version=0.0.4; charset=utf-8
    x-request-id: e90b2072-5205-4c07-b352-09419139f37c
    content-length: 4163
    date: Sun, 11 Oct 2026 09:31:31 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: # HELP chess_engine_queue_length Number of positions waiting in engine pool queue
# TYPE chess_engine_queue_length gauge
chess_engine_queue_length 0
#...

### PROBE: POST /api/analyze-position (valid baseline)
- Request: POST /api/analyze-position
- Status: 200
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 41
    x-ratelimit-reset: 60
    content-type: application/json; charset=utf-8
    x-request-id: 28bb468f-9a74-4b5d-9c3f-cfa8ad1db7ea
    content-length: 71
    date: Sun, 11 Oct 2026 09:31:31 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: {"evaluation":{"kind":"cp","value":25,"depth":2,"pv":["e2e4"],"multipv":1}}

### PROBE: POST /api/analyze-position (injection: depth as string)
- Request: POST /api/analyze-position
- Status: 400
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 40
    x-ratelimit-reset: 60
    content-type: application/json; charset=utf-8
    x-request-id: 748b6c45-93df-40cb-baec-24905f152d87
    content-length: 121
    date: Sun, 11 Oct 2026 09:31:31 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: {"error":"BAD_REQUEST","message":"Invalid input","details":[{"field":"depth","message":"Expected number, received string"}]}

### PROBE: POST /api/analyze-position (injection: negative depth)
- Request: POST /api/analyze-position
- Status: 400
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 39
    x-ratelimit-reset: 60
    content-type: application/json; charset=utf-8
    x-request-id: fb246ba7-2b81-424a-9e1d-dca5d76ad484
    content-length: 139
    date: Sun, 11 Oct 2026 09:31:31 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: {"error":"BAD_REQUEST","message":"Invalid input","details":[{"field":"depth","message":"Number must be greater than or equal to 1"}]}

### PROBE: POST /api/analyze-position (injection: huge depth 999999)
- Request: POST /api/analyze-position
- Status: 400
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 38
    x-ratelimit-reset: 60
    content-type: application/json; charset=utf-8
    x-request-id: 28da4100-2c70-4f3b-b9f1-a16016147413
    content-length: 136
    date: Sun, 11 Oct 2026 09:31:31 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: {"error":"BAD_REQUEST","message":"Invalid input","details":[{"field":"depth","message":"Number must be less than or equal to 30"}]}

### PROBE: POST /api/analyze-position (injection: movetime 0)
- Request: POST /api/analyze-position
- Status: 400
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 37
    x-ratelimit-reset: 60
    content-type: application/json; charset=utf-8
    x-request-id: d76bbd97-15ef-4fc4-bbba-c399b10c7333
    content-length: 127
    date: Sun, 11 Oct 2026 09:31:31 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: {"error":"BAD_REQUEST","message":"Invalid input","details":[{"field":"movetime","message":"Number must be greater than 0"}]}

### PROBE: POST /api/analyze-position (injection: huge multipv 99)
- Request: POST /api/analyze-position
- Status: 400
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 36
    x-ratelimit-reset: 60
    content-type: application/json; charset=utf-8
    x-request-id: ef39c2c8-89c5-4ceb-8d62-17bf928d22bb
    content-length: 137
    date: Sun, 11 Oct 2026 09:31:31 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: {"error":"BAD_REQUEST","message":"Invalid input","details":[{"field":"multipv","message":"Number must be less than or equal to 5"}]}

### PROBE: GET /api/import/lichess/http:%2f%2f127.0.0.1%2fadmin/games (SSRF loopback)
- Request: GET /api/import/lichess/http:%2f%2f127.0.0.1%2fadmin/games
- Status: 400
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 35
    x-ratelimit-reset: 60
    content-type: application/json; charset=utf-8
    x-request-id: feeb53b8-6f6a-4933-90d5-5ca85ae76f7f
    content-length: 87
    date: Sun, 11 Oct 2026 09:31:32 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: {"error":"INVALID_USERNAME","message":"Username does not match Lichess username rules"}

### PROBE: GET /api/import/lichess/file:%2f%2f%2fetc%2fpasswd/games (SSRF file protocol)
- Request: GET /api/import/lichess/file:%2f%2f%2fetc%2fpasswd/games
- Status: 400
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 34
    x-ratelimit-reset: 60
    content-type: application/json; charset=utf-8
    x-request-id: df1f77d3-9bc0-4e20-91a5-866ceea354c4
    content-length: 87
    date: Sun, 11 Oct 2026 09:31:32 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: {"error":"INVALID_USERNAME","message":"Username does not match Lichess username rules"}

### PROBE: GET /api/import/lichess/169.254.169.254/games (SSRF metadata IP)
- Request: GET /api/import/lichess/169.254.169.254/games
- Status: 400
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 33
    x-ratelimit-reset: 60
    content-type: application/json; charset=utf-8
    x-request-id: c9c894bb-7313-4cf1-801b-c75c80ce82b0
    content-length: 87
    date: Sun, 11 Oct 2026 09:31:32 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: {"error":"INVALID_USERNAME","message":"Username does not match Lichess username rules"}

### PROBE: GET /api/import/lichess/alice@evil.com/games (username with @)
- Request: GET /api/import/lichess/alice@evil.com/games
- Status: 400
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 32
    x-ratelimit-reset: 60
    content-type: application/json; charset=utf-8
    x-request-id: 29505ba7-4a00-474c-8821-baea90653d9e
    content-length: 87
    date: Sun, 11 Oct 2026 09:31:32 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: {"error":"INVALID_USERNAME","message":"Username does not match Lichess username rules"}

### PROBE: GET /api/import/lichess/..%2f..%2fetc%2fpasswd/games (path traversal encoded)
- Request: GET /api/import/lichess/..%2f..%2fetc%2fpasswd/games
- Status: 400
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 31
    x-ratelimit-reset: 60
    content-type: application/json; charset=utf-8
    x-request-id: e90b4d45-6679-4bc7-b8f1-396262a4d048
    content-length: 87
    date: Sun, 11 Oct 2026 09:31:32 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: {"error":"INVALID_USERNAME","message":"Username does not match Lichess username rules"}

### PROBE: GET /api/import/lichess/user;id;whoami/games (command injection chars)
- Request: GET /api/import/lichess/user;id;whoami/games
- Status: 400
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 30
    x-ratelimit-reset: 60
    content-type: application/json; charset=utf-8
    x-request-id: 19d224ce-c2cb-440b-af72-029cdee3e5b5
    content-length: 87
    date: Sun, 11 Oct 2026 09:31:32 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: {"error":"INVALID_USERNAME","message":"Username does not match Lichess username rules"}

### PROBE: GET /api/import/lichess/admin' OR '1'='1/games (SQL injection chars)
- Request: GET /api/import/lichess/admin' OR '1'='1/games
- Status: 400
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 29
    x-ratelimit-reset: 60
    content-type: application/json; charset=utf-8
    x-request-id: 96189482-7234-472b-adbb-597d0b960a34
    content-length: 87
    date: Sun, 11 Oct 2026 09:31:32 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: {"error":"INVALID_USERNAME","message":"Username does not match Lichess username rules"}

### PROBE: POST /api/import/pgn (SSRF Site tag http://127.0.0.1)
- Request: POST /api/import/pgn
- Status: 200
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 28
    x-ratelimit-reset: 60
    content-type: application/json; charset=utf-8
    x-request-id: 5b7a5c89-b3ee-4e3c-b114-a1b908a8d86e
    content-length: 226
    date: Sun, 11 Oct 2026 09:31:32 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: {"games":[{"id":"local-1","white":"White","black":"Black","result":"*","date":"?","timeControl":"?","sourceUrl":"http://127.0.0.1:3096/metrics","parseStatus":"valid","pgn":"[Site \"http://127.0.0.1:3096/metrics\"]\n1. e4 *"}]}

### PROBE: POST /api/analyze-position (oversized 10MB body -> 413)
- Request: POST /api/analyze-position
- Status: 413
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 27
    x-ratelimit-reset: 60
    connection: close
    content-type: application/json; charset=utf-8
    x-request-id: c49da20f-829a-4c90-84cd-c30650f88b6e
    content-length: 76
    date: Sun, 11 Oct 2026 09:31:32 GMT
- Response snippet: {"error":"FST_ERR_CTP_BODY_TOO_LARGE","message":"Request body is too large"}

### PROBE: POST /api/analyze-game (oversized 10MB body -> 413)
- Request: POST /api/analyze-game
- Status: 413
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 26
    x-ratelimit-reset: 60
    connection: close
    content-type: application/json; charset=utf-8
    x-request-id: 09649007-e968-4557-a223-3035371afd7e
    content-length: 76
    date: Sun, 11 Oct 2026 09:31:32 GMT
- Response snippet: {"error":"FST_ERR_CTP_BODY_TOO_LARGE","message":"Request body is too large"}

### PROBE: POST /api/import/pgn (oversized 10MB body -> 413)
- Request: POST /api/import/pgn
- Status: 413
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 25
    x-ratelimit-reset: 60
    connection: close
    content-type: application/json; charset=utf-8
    x-request-id: 84aa8e92-0956-4292-b526-7dd91206f9e2
    content-length: 76
    date: Sun, 11 Oct 2026 09:31:32 GMT
- Response snippet: {"error":"FST_ERR_CTP_BODY_TOO_LARGE","message":"Request body is too large"}

### PROBE: Slow-Loris Style Slow Body (1 byte/sec stream to POST /api/import/pgn)
- Slow loris probe concluded (client stream safely interrupted, server unaffected)

### PROBE: Rate limit burst triggering HTTP 429 with Retry-After header
- Request: POST /api/import/pgn (slow body)
- Status: 408 / CONNECTION_CLOSED
- Socket event: socket hang up
- Result: Server terminated/timed out stalled slow request safely
- Request: GET /health (burst #25)
- Status: 429
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 0
    x-ratelimit-reset: 57
    retry-after: 57
    content-type: application/json; charset=utf-8
    x-request-id: beb4ce75-2d5d-46fb-8f71-859768eb7a71
    content-length: 72
    date: Sun, 11 Oct 2026 09:31:35 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: {"error":"RATE_LIMIT","message":"Rate limit exceeded","retryAfter":null}

--- Probing /metrics with METRICS_TOKEN unset (loopback access) ---

### PROBE: GET /metrics from loopback without token
- Status: 200 (allowed from loopback)
- Headers:
    cross-origin-opener-policy: same-origin
    cross-origin-resource-policy: same-origin
    origin-agent-cluster: ?1
    referrer-policy: no-referrer
    strict-transport-security: max-age=31536000; includeSubDomains
    x-content-type-options: nosniff
    x-dns-prefetch-control: off
    x-download-options: noopen
    x-frame-options: SAMEORIGIN
    x-permitted-cross-domain-policies: none
    x-xss-protection: 0
    access-control-allow-methods: GET, POST, DELETE, OPTIONS
    access-control-allow-headers: Content-Type, Last-Event-ID, X-Request-Id, Authorization
    x-ratelimit-limit: 50
    x-ratelimit-remaining: 48
    x-ratelimit-reset: 60
    content-type: text/plain; version=0.0.4; charset=utf-8
    x-request-id: c50453aa-7612-432d-a619-f9c63f6a88dc
    content-length: 4163
    date: Sun, 11 Oct 2026 09:31:37 GMT
    connection: keep-alive
    keep-alive: timeout=72
- Response snippet: # HELP chess_engine_queue_length Number of positions waiting in engine pool queue
# TYPE chess_engine_queue_length gauge
chess_engine_queue_length 0
#...

=== All Step 10 Security Probes Complete ===
```
