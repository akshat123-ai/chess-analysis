# Operations Runbook

> [!WARNING]
> **Container Status**: Docker and compose configs are written but NOT built or run; untested until someone builds them in an environment with Docker installed. There is no git remote configured, so CI has never run, and Docker is not installed on the development host.

This document provides operational runbooks for monitoring, diagnosing, and resolving common production failure modes in the Chess Analysis service.

---

## Observability Dashboard: Key Metrics & Indicators

| Metric Name | Prometheus Type | Healthy Value | Alert Threshold | Description |
|---|---|---|---|---|
| `chess_engine_queue_length` | Gauge | 0–5 | > 10 for 1m | Number of analysis positions awaiting an idle engine worker. |
| `chess_active_jobs` | Gauge | 0–15 | > 18 for 2m | Number of jobs currently being analyzed. |
| `chess_jobs_total{status="failed"}` | Counter | Stable / Low | Rate > 5/min | Total analysis jobs terminating with an unrecoverable failure. |
| `chess_engine_restarts_total` | Counter | 0 | Rate > 1/hr | Stockfish worker crashes and automatic restarts. |
| `chess_engine_crashes_total` | Counter | 0 | Rate > 0/hr | Stockfish unhandled process terminations. |
| `chess_cache_hits_total` | Counter | Increasing | Hit rate < 50% | In-memory evaluation cache effectiveness. |
| `chess_sse_connections_active` | Gauge | Matches users | > 100 | Open Server-Sent Events streams. |
| `process_resident_memory_bytes` | Gauge | 140–200 MB | > 350 MB | Fastify Node.js server resident memory set. |
| `nodejs_eventloop_lag_seconds` | Gauge | < 0.01s (10ms) | > 0.05s (50ms) | V8 event loop latency / thread starvation. |

---

## Incident Runbooks

### Runbook 1: Engine Binary Not Found or Unexecutable

**Symptoms**:
- Container fails to start or healthcheck fails.
- `GET /ready` returns `503 Service Unavailable`.
- Log entry:
  ```json
  {"level":50,"event":"engine_pool_init_failed","err":"spawn /usr/local/bin/stockfish ENOENT","msg":"Engine pool failed to initialize"}
  ```

**Diagnosis**:
1. Check `STOCKFISH_PATH` environment variable.
2. Verify the binary exists and has execute permissions:
   ```bash
   docker compose exec server ls -l /usr/local/bin/stockfish
   docker compose exec server /usr/local/bin/stockfish uci
   ```
3. Check CPU architecture mismatch (e.g. running AVX2 binary on CPU without AVX2).

**Resolution**:
- In Docker: verify the multi-stage build downloaded and extracted the universal Stockfish Linux x86-64 binary with matching SHA-256 checksum.
- On Windows/Host: ensure `STOCKFISH_PATH` points to the native `.exe` binary.

---

### Runbook 2: `/ready` Endpoint Returns 503 Service Unavailable

**Symptoms**:
- Load balancer or orchestrator removes container from routing.
- Response:
  ```json
  {"status":"not ready","reason":"Engine pool not initialized or not responding"}
  ```

**Diagnosis**:
1. Check if the engine pool initialized:
   ```bash
   curl -i http://localhost:3001/ready
   ```
2. Inspect server logs for engine initialization errors or timeout on `isready`:
   ```bash
   docker compose logs --tail=100 server | grep -E "engine|ready"
   ```

**Resolution**:
- If engines became unresponsive due to CPU exhaustion, inspect host CPU load (`top` / Task Manager).
- Restart the container (`docker compose restart server`). Fastify will respawn the engine pool and probe `isready`.

---

### Runbook 3: `SERVER_BUSY` (503) Storms

**Symptoms**:
- Clients receive `503 Service Unavailable` with `Retry-After: 30` header.
- Log entry:
  ```json
  {"level":50,"statusCode":503,"error":"SERVER_BUSY","msg":"Server busy"}
  ```
- Metric `chess_active_jobs` approaches or equals `20` (the global concurrent job cap).

**Diagnosis**:
1. Check current active jobs count:
   ```bash
   curl http://localhost:3001/metrics | grep chess_active_jobs
   ```
2. Verify if client traffic spiked or if jobs are abnormally slow (deep analysis depth > 25 on long games).
3. Check `chess_engine_queue_length` to see if worker pool is saturated.

**Resolution**:
- If traffic is legitimate, increase `ENGINE_POOL_SIZE` from 3 to 4 (if CPU permits), or deploy additional server instances behind a load balancer.
- Lower `DEEP_ANALYSIS_DEPTH` (e.g., from 20 to 16) to speed up analysis throughput.
- Ensure clients honor the `Retry-After: 30` backoff header.

---

### Runbook 4: Upstream Rate Limiting (429) from Lichess / Chess.com

**Symptoms**:
- Game import requests return `429 Too Many Requests` or `UPSTREAM_RATE_LIMITED`.
- Log entry:
  ```json
  {"level":40,"event":"import_upstream_rate_limited","upstream":"lichess","status":429,"msg":"Upstream rate limit hit"}
  ```
- Metric `chess_import_upstream_requests_total{upstream="lichess",status="429"}` increments.

**Diagnosis**:
1. Inspect import metrics:
   ```bash
   curl http://localhost:3001/metrics | grep chess_import_upstream_requests_total
   ```
2. Verify if clients are making repeated parallel requests for the same usernames.

**Resolution**:
- Configure `LICHESS_TOKEN` in `.env` to leverage authenticated rate-limit allowances (Lichess grants higher limits to token holders).
- Verify `IMPORT_CACHE_TTL_MS` (default 10 minutes) is caching repeated requests.
- Verify `IMPORT_USER_AGENT` includes contact information per Lichess and Chess.com API policies.

---

### Runbook 5: Memory Growth & Leak Investigation

**Symptoms**:
- Container memory usage grows continuously beyond 300 MB.
- Container killed by Docker OOM killer (`Exit Code 137`).
- Metric `process_resident_memory_bytes` exceeds 350 MB.

**Diagnosis**:
1. Check Prometheus resident memory graph:
   ```bash
   curl http://localhost:3001/metrics | grep process_resident_memory_bytes
   ```
2. Check completed job count in memory (`chess_active_jobs` vs total throughput).
3. Verify that `maxCompletedJobs` is capping terminal jobs at 20.

**Resolution**:
- The server automatically prunes completed jobs past 20 items and purges jobs older than `JOB_TTL_MS`.
- If memory spike occurred due to a massive batch of concurrent SSE connections, check `chess_sse_connections_active`.
- If needed, adjust container memory limit in `docker-compose.yml` (`memory: 1024M`).

---

### Runbook 6: Orphan Stockfish Engine Processes

**Symptoms**:
- High background CPU usage when no analysis jobs are active.
- Process monitor shows multiple detached `stockfish` processes.

**Diagnosis**:
1. On Windows:
   ```powershell
   Get-Process -Name stockfish
   ```
2. On Linux:
   ```bash
   pgrep -a stockfish
   ```
3. Metric check: `chess_active_jobs` is 0 but CPU usage remains elevated.

**Resolution**:
- The engine pool automatically sends `quit` and `SIGKILL` on shutdown and crash recovery.
- If an orphan process remains from an ungraceful host crash:
  - Windows: `Stop-Process -Name stockfish -Force`
  - Linux: `pkill -9 stockfish`
- Restart the server service to restore clean process tracking.

---

### Runbook 7: Graceful Shutdown & Windows Signal Handling

**Platform Signal Nuance**:
On Windows, POSIX signals like `SIGTERM` and `SIGINT` do not exist at the OS kernel level. When running Node.js on Windows:
- Calling `process.kill(pid, 'SIGTERM')` from another process uses the Win32 `TerminateProcess` API, which terminates the target process immediately without executing JavaScript signal handlers.
- Therefore, for subprocess testing and controlled shutdown automation on Windows, graceful shutdown is triggered either via IPC messaging (`child.send('SIGTERM')`), via interactive console Ctrl+C events, or by directly invoking the exported `gracefulShutdown(app, 'SIGTERM')` function.
- In Linux container environments (Docker/Kubernetes), `SIGTERM` signals sent by the container runtime are true POSIX signals and trigger Node's `process.on('SIGTERM')` listener as expected.
