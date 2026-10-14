# Engine Performance & Production Load Testing

## System Specs
- **CPU**: 11th Gen Intel(R) Core(TM) i5-11260H @ 2.60GHz (6 physical cores, 12 logical processors)
- **RAM**: 15.7 GB DDR4
- **OS / Platform**: Windows 11 (win32 x64)
- **Engine Binary**: Stockfish 19 Native (universal 64-bit binary)

---

## Part 1: Full Server Load Test Suite (`scripts/load-test.mjs`)

Evaluated the production Fastify server across 4 distinct load scenarios with real native Stockfish 19 using seeded unique games generated with `@chess/core`.

| Scenario | Description | Throughput | Total Time | p50 TTFR | p95 TTFR | Node RSS (Start / Mid / End) | SF WorkingSet (Start / Mid / End) | Total Stack RAM | Cache Hit Rate | 5xx | Orphan SF |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **Scenario A** | 100 Sequential 40-ply jobs (distinct positions) | **11.6 jobs/min** | 518.9s | 5,053 ms | 6,760 ms | 88.4 / 111.1 / 145.6 MB | 693.9 / 730.8 / 737.7 MB | **883.3 MB** | **7.1%** (< 20%) | 0 | 0 |
| **Scenario B** | 10 Concurrent 80-ply jobs (distinct positions) | **28.4 jobs/min** | 21.1s | 1,059 ms | 21,102 ms | 145.7 / - / 146.2 MB | 737.7 / - / 740.1 MB | **886.3 MB** | **0.9%** (< 20%) | 0 | 0 |
| **Scenario C** | 20 Concurrent SSE Clients on 1 job | **20/20 completed (100% event sequence ID parity)** | 5.3s | 0 ms | 0 ms | 146.2 MB | 740.1 MB | **886.3 MB** | N/A | 0 | 0 |
| **Scenario D** | Cancel-Storm with Depth 20 (Start 20, cancel 10 mid-flight) | **10 cancelled mid-flight, 0 stuck** | 0.7s | N/A | N/A | 146.2 MB | 740.1 MB | **886.3 MB** | N/A | 0 | 0 |

### Key Load Test Findings & Assertions
- **Distinct Positions & Engine Evaluation**: Positions generated from seeded random playouts ensured real neural network engine evaluation work was executed on every position. Cache hit rate remained at 7.1% (Scenario A) and 0.9% (Scenario B), strictly below the 20% limit.
- **SSE Stream Parity**: All 20 clients in Scenario C received the exact identical sequence of 89 SSE event sequence IDs.
- **Graceful Mid-Flight Cancellation**: In Scenario D, 10 deep jobs (depth 20) were successfully cancelled mid-flight (`cancelledCount >= 10`), with the engine pool returning cleanly to idle (0 active, 0 busy).
- **Zero 5xx Errors**: 100% of jobs returned 200 OK or appropriate backpressure status.
- **Zero Orphan Stockfish Processes**: Subprocess cleanup and engine pool management left 0 dangling processes after server shutdown.

---

## Part 2: Hardware Tuning Matrix (Pool Size 1–4 × Threads 1–2)

Benchmarked on 11th Gen Intel(R) Core(TM) i5-11260H (6 physical cores, 12 logical threads):
Measuring 4 concurrent full game analyses at depth 10 quick / depth 12 deep on **unique positions**:

| Pool Size | Threads | Total Cores Allocated | Duration (s) | Throughput (jobs/min) | Stockfish WS (MB) | Node RSS (MB) | Total RAM (MB) | Notes |
|---|---|---|---|---|---|---|---|---|
| 1 | 1 | 1 | 5.42s | 44.3 | 257.4 | 65.2 | 322.6 | Baseline single worker |
| 1 | 2 | 2 | 5.12s | 46.9 | 279.1 | 66.2 | 345.3 | Modest multi-thread gain |
| 2 | 1 | 2 | 3.07s | 78.2 | 467.4 | 59.4 | 526.8 | 2 workers beat 1 worker with 2 threads |
| 2 | 2 | 4 | 2.98s | 80.7 | 522.0 | 61.5 | 583.5 | High concurrency throughput |
| **3** | **1** | **3** | **2.11s** | **113.5** | **661.1** | **62.3** | **723.4** | **PEAK THROUGHPUT**: leaves 3 physical cores free for HTTP/V8 |
| 3 | 2 | 6 | 2.44s | 98.2 | 739.2 | 62.6 | 801.8 | Saturates all physical cores |
| 4 | 1 | 4 | 2.66s | 90.2 | 863.0 | 63.6 | 926.6 | High throughput, leaves 2 physical cores free |
| 4 | 2 | 8 | 3.10s | 77.4 | 969.1 | 64.1 | 1033.2 | Regression: core contention and thread scheduling thrashing |

---

## Part 3: Production Sizing & Container Memory Guidance

Based on measured totals (Node.js RSS + Stockfish NNUE WorkingSet):
- **Historical Correction**: Early architectural documentation estimated total server stack memory at **under 250 MB RAM** (assuming 3 workers × 16 MB TT hash = 48 MB, plus ~150 MB Node). Empirical measurements from W8 drills and load testing reveal that Stockfish 19 with embedded NNUE weights and runtime tables uses ~183 MB working set per idle worker, measuring **~550 to 580 MB for 3 engines** at startup, plateauing at **~665 MB** during search, plus **Node.js Fastify RSS at ~80 to 84 MB** (and up to ~145 MB under heavy cache/queue residency).
- **Stockfish 19 Memory per Worker**: ~**183–246 MB** working set depending on search activity.
- **Node.js Fastify Memory**: ~**80–145 MB** RSS depending on queue depth and cache residency.
- **Recommended Configuration**:
  - `ENGINE_POOL_SIZE=3`, `STOCKFISH_THREADS=1`:
    - **Throughput**: 113.5 jobs/min peak.
    - **Total Measured Memory**: ~**750 MB at search plateau** (Stockfish 665 MB + Node 84 MB), up to ~**883 MB under 100-job load**.
    - **Container Memory Limit**: **1.5 GB** (`1536M`) with **1.0 GB** (`1024M`) reservation for pool 3.
  - `ENGINE_POOL_SIZE=2`, `STOCKFISH_THREADS=1`:
    - **Total Measured Memory**: ~**450–585 MB**.
    - **Container Memory Limit**: **1.0 GB** (`1024M`) with **512 MB** reservation.
