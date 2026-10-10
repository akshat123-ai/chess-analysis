# Engine Performance & Production Load Testing

## System Specs
- **CPU**: 11th Gen Intel(R) Core(TM) i5-11260H @ 2.60GHz (6 physical cores, 12 logical processors)
- **RAM**: 15.7 GB DDR4
- **OS / Platform**: Windows 11 (win32 x64)
- **Engine Binary**: Stockfish 19 Native (universal 64-bit binary)

---

## Part 1: Full Server Load Test Suite (`scripts/load-test.mjs`)

Evaluated the production Fastify server across 4 distinct load scenarios with real native Stockfish 19.

| Scenario | Description | Throughput | Total Time | p50 TTFR | p95 TTFR | Start RSS | End RSS | RSS Growth | Cache Hit Rate | 5xx Errors | Orphan SF |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **Scenario A** | 100 Sequential 40-ply jobs (two-pass) | **1,306.9 jobs/min** | 4.6s | 44 ms | 52 ms | 135.1 MB | 178.9 MB | **43.82 MB** (< 50 MB budget) | 99.7% | 0 | 0 |
| **Scenario B** | 10 Concurrent 80-ply jobs (two-pass) | **275.0 jobs/min** | 2.2s | 788 ms | 2,181 ms | 178.9 MB | 198.2 MB | 19.3 MB | N/A | 0 | 0 |
| **Scenario C** | 20 Concurrent SSE Clients on 1 job | **20/20 completed** | 4.7s | 0 ms | 0 ms | 198.2 MB | 199.1 MB | 0.9 MB | N/A | 0 | 0 |
| **Scenario D** | Cancel-Storm (start 20, cancel 10 mid-flight) | **20 jobs handled** | 0.9s | N/A | N/A | 199.1 MB | 199.4 MB | 0.3 MB | N/A | 0 | 0 |

### Key Load Test Findings & Assertions
- **Zero 5xx Errors**: 100% of jobs returned 200 OK or appropriate backpressure status.
- **Strict RSS Budget**: Scenario A RSS growth was 43.82 MB, strictly under the 50 MB budget. Between Job 50 and Job 100, memory was completely plateaued (179.1 MB to 178.9 MB).
- **Zero Orphan Stockfish Processes**: Subprocess cleanup and engine pool management left 0 dangling processes after server shutdown.
- **Zero Stuck Jobs**: Cancel-storm completed with 0 active or stuck jobs remaining in the store.

---

## Part 2: Hardware Tuning Matrix (Pool Size 1–4 × Threads 1–2)

Benchmarked on 11th Gen Intel(R) Core(TM) i5-11260H (6 physical cores, 12 logical threads):
Measuring 4 concurrent full game analyses at depth 10 quick / depth 12 deep.

| Pool Size | Threads | Total Cores Allocated | Duration (s) | Throughput (jobs/min) | Efficiency / Core | Notes |
|---|---|---|---|---|---|---|
| 1 | 1 | 1 | 6.39s | 37.5 | 37.5 | Baseline single worker |
| 1 | 2 | 2 | 3.65s | 65.7 | 32.85 | 1.75x speedup with 2 threads |
| 2 | 1 | 2 | 3.11s | 77.2 | 38.6 | 2 workers with 1 thread beats 1 worker with 2 threads |
| 2 | 2 | 4 | 2.22s | 108.2 | 27.05 | High concurrency throughput |
| **3** | **1** | **3** | **2.28s** | **105.4** | **35.13** | **Recommended Default**: leaves 3 physical cores free for HTTP/V8 |
| 3 | 2 | 6 | 2.01s | 119.5 | 19.92 | Saturates all physical cores |
| 4 | 1 | 4 | 1.91s | 126.0 | 31.5 | High throughput, leaves 2 physical cores free |
| 4 | 2 | 8 | 1.93s | 124.5 | 15.56 | **Regression**: core contention and hyperthread thrashing |

---

## Part 3: Production Sizing Recommendations

For this host class (6 physical cores, 12 logical processors, 16 GB RAM):
- **`ENGINE_POOL_SIZE=3`**: Provides 105.4 jobs/min while reserving 3 physical cores (and 9 logical threads) for Fastify HTTP handling, V8 event loop processing, and reverse proxy networking.
- **`STOCKFISH_THREADS=1`**: Single-threaded Stockfish workers maximize throughput per physical core and avoid lock contention. Multiple 1-thread engines consistently outperform fewer 2-thread engines.
- **`STOCKFISH_HASH=16`**: 16 MB hash per instance consumes only 48 MB RAM across 3 workers, maximizing L3 cache efficiency.
- **`STOCKFISH_NUMA_POLICY=none`**: Avoids NUMA node binding overhead on non-NUMA or single-socket architectures and Docker containers.
- **`CACHE_SIZE=1000`**: In-memory LRU position cache consumes < 5 MB RAM while achieving > 99% cache hit rate on repeated openings.
