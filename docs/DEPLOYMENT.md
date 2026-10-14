# Deployment Guide

This guide covers deploying the Chess Analysis application in production, including local standalone runs, containerized deployments with Docker Compose, reverse proxy configuration, resource sizing, monitoring, and scale-out architecture.

---

## 1. Local Production Run

### Prerequisites
- Node.js >= 20.x and pnpm >= 9.x
- Stockfish 19 executable located at `./engines/stockfish/stockfish.exe` (Windows) or `/usr/local/bin/stockfish` (Linux)

### Build & Run
```bash
# 1. Install dependencies
pnpm install --frozen-lockfile

# 2. Build all workspaces
pnpm run build

# 3. Start the server (port 3001)
pnpm --filter @chess/server run start

# 4. Start the web frontend (port 3000)
pnpm --filter @chess/web run start
```

---

## 2. Docker & Docker Compose Deployment

> [!WARNING]
> **Build & Test Status**: Docker and Docker Compose files are written but NOT built or run; untested until someone builds them in an environment with Docker installed. There is no git remote configured, so CI has never run, and Docker is not installed on the development host.

The project includes production-ready Dockerfiles for both services and a unified `docker-compose.yml` with an Nginx reverse proxy.

### Architecture Overview
```
+-----------------------------------------------------------+
|                      Client Browser                       |
+-----------------------------------------------------------+
                             | :80
                             v
+-----------------------------------------------------------+
|                  Nginx Reverse Proxy                      |
|            (docker/nginx.conf, port 80)                   |
+-----------------------------------------------------------+
         | /api/*, /health, /ready            | /*
         v                                    v
+--------------------------+       +------------------------+
|      @chess/server       |       |       @chess/web       |
|  (Node.js + Stockfish 19)|       | (Next.js Standalone)   |
|   Internal Port 3001     |       |   Internal Port 3000   |
+--------------------------+       +------------------------+
```

### Running with Docker Compose
```bash
# Start all services in the background
docker compose up -d

# Check service health
docker compose ps

# View logs
docker compose logs -f server
```

For local port publishing overrides, copy and use `docker-compose.override.example.yml`:
```bash
cp docker-compose.override.example.yml docker-compose.override.yml
docker compose up -d
```

---

## 3. Environment Variables Reference

All environment variables are validated at startup with strict Zod schemas in `apps/server/src/config.ts`.

| Variable | Type | Default | Description & Operational Effect |
|---|---|---|---|
| `PORT` | number (1–65535) | `3001` | TCP port the Fastify server listens on. |
| `HOST` | string | `0.0.0.0` | Network interface to bind to (`0.0.0.0` inside containers). |
| `CORS_ORIGINS` | string | `http://localhost:3000` | Comma-separated allowed HTTP origins for CORS headers. |
| `LOG_LEVEL` | enum | `info` | Logging verbosity (`fatal`, `error`, `warn`, `info`, `debug`, `trace`, `silent`). |
| `STOCKFISH_PATH` | string | `./engines/stockfish/stockfish.exe` (Win) / `/usr/local/bin/stockfish` (Linux) | Path to native Stockfish 19 engine binary. |
| `ENGINE_POOL_SIZE` | number (1–32) | `3` | Number of concurrent Stockfish engine child processes in the pool. |
| `STOCKFISH_THREADS` | number (1–64) | `1` | CPU threads per engine instance (capped to CPU core limit). |
| `STOCKFISH_HASH` | number (1–16384) | `16` | Transposition table memory in MB per engine worker. |
| `STOCKFISH_NUMA_POLICY` | string | `none` | NUMA memory allocation policy (`none` recommended for containers). |
| `DEEP_ANALYSIS_DEPTH` | number (10–30) | `18` | Default search depth for deep second-pass analysis. |
| `MAX_DEPTH_CAP` | number (10–50) | `30` | Upper limit cap for user-requested analysis depth. |
| `MAX_BODY_LIMIT` | number (bytes) | `5242880` (5 MB) | Maximum incoming HTTP request body size. |
| `REQUEST_TIMEOUT_MS` | number (ms) | `15000` (15s) | Server request timeout for non-SSE requests. |
| `HEADERS_TIMEOUT_MS` | number (ms) | `16000` (16s) | Node HTTP server headers timeout. |
| `CONNECTION_TIMEOUT_MS` | number (ms) | `15000` (15s) | Node HTTP server connection timeout. |
| `KEEP_ALIVE_TIMEOUT_MS` | number (ms) | `10000` (10s) | HTTP keep-alive timeout between requests. |
| `MAX_CONNECTIONS` | number (optional) | *unset* | Maximum simultaneous TCP connections accepted by the HTTP server. |
| `ENABLE_TEST_ROUTES` | enum (0/1) | `0` | Controls test-only routes (e.g. `/api/test-error`); returns 404 in production. |
| `JOB_TTL_MS` | number (ms) | `300000` (5 min) | Time before completed/expired analysis jobs are purged from memory. |
| `CACHE_SIZE` | number | `1000` | Maximum capacity of LRU in-memory position cache. |
| `RATE_LIMIT_GLOBAL_MAX`| number | `1000` | Maximum requests permitted per IP per rate-limit window. |
| `RATE_LIMIT_WINDOW_MS` | number (ms) | `60000` (1 min) | Sliding rate-limit window duration in milliseconds. |
| `SSE_HEARTBEAT_MS` | number (ms) | `15000` (15s) | Interval between SSE keepalive heartbeat comments (`: heartbeat\n\n`). |
| `SSE_MAX_CONCURRENT_PER_IP`| number | `5` | Maximum simultaneous open SSE connections per IP address. |
| `IMPORT_MAX_GAMES` | number (1–200) | `50` | Maximum games allowed in a single import request from Lichess/Chess.com. |
| `IMPORT_TIMEOUT_MS` | number (ms) | `10000` (10s) | Upstream HTTP request timeout for game imports. |
| `IMPORT_MAX_BYTES` | number (bytes) | `5242880` (5 MB) | Maximum bytes read from upstream import APIs. |
| `IMPORT_CACHE_TTL_MS` | number (ms) | `600000` (10 min) | Upstream import response cache duration. |
| `IMPORT_USER_AGENT` | string | `ChessAnalysisApp/1.0 (...)` | User-Agent string sent to Lichess and Chess.com APIs. |
| `LICHESS_BASE_URL` | url | `https://lichess.org` | Base URL for Lichess API calls. |
| `CHESSCOM_BASE_URL` | url | `https://api.chess.com` | Base URL for Chess.com API calls. |
| `LICHESS_TOKEN` | string (optional) | *unset* | Optional OAuth token for Lichess API (redacted from all logs/responses). |
| `METRICS_TOKEN` | string (optional) | *unset* | Bearer token required to access `/metrics` when exposed non-locally. |
| `TRUST_PROXY` | boolean / string | `true` | Enables reading client IP from `X-Forwarded-For` when behind reverse proxy. |
| `SHUTDOWN_TIMEOUT_MS`| number (ms) | `5000` (5s) | Maximum time allowed for graceful shutdown before force-terminating. |
| `NODE_ENV` | enum | `development` | Runtime mode: `development`, `production`, or `test`. |

---

## 4. Resource Sizing Guidance (Host: 6 Cores, 16 GB RAM)

Empirical load benchmarks conducted on an 11th Gen Intel i5-11260H (6 cores, 12 threads, 16 GB RAM) demonstrated the following throughput characteristics:

```
Pool Size 1, Threads 1 ->  37.5 jobs/min
Pool Size 2, Threads 1 ->  77.2 jobs/min
Pool Size 3, Threads 1 -> 105.4 jobs/min  <-- RECOMMENDED PRODUCTION DEFAULT
Pool Size 4, Threads 1 -> 126.0 jobs/min
Pool Size 4, Threads 2 -> 124.5 jobs/min  <-- Core contention / hyperthread thrashing
```

### Production Configuration for 6 Cores / 16 GB RAM
```env
ENGINE_POOL_SIZE=3
STOCKFISH_THREADS=1
STOCKFISH_HASH=16
STOCKFISH_NUMA_POLICY=none
CACHE_SIZE=1000
```

### Sizing Justification
1. **Core Allocation**: 3 Stockfish worker processes with 1 thread each reserve exactly 3 physical cores. This leaves 3 physical cores and 9 logical threads fully available for Fastify HTTP processing, V8 garbage collection, Nginx reverse proxy routing, and OS scheduling.
2. **Throughput**: Achieves **105.4 full game analyses per minute** (over 1,300 jobs/min for cached openings).
3. **Memory Footprint (Empirically Measured)**:
   - **Historical Correction**: Earlier architectural documentation hypothesized total stack memory under 250 MB RAM (assuming 3 x 16 MB TT hash + 150 MB Node). Real empirical measurements in W8 concurrency drills and load tests demonstrate that Stockfish 19 embedded NNUE weights and runtime tables require ~183 MB working set per idle engine, starting at **~550 to 580 MB for 3 engines** (plateauing at **~665 MB under search**) plus **Node.js RSS of ~80 to 84 MB** (reaching ~145 MB under peak 100-job bursts). Total stack memory is **~750 MB at search plateau** (Stockfish 665 MB plus Node 84 MB) and up to **~883 MB under the 100-job load**.
   - Container memory limit: Configured to **1.5 GB** (`1536M`) with a **1.0 GB** (`1024M`) reservation in `docker-compose.yml` for pool size 3, leaving ample safety margin. For a 2-engine pool, a 1.0 GB limit with 512 MB reservation suffices.

---

## 5. Reverse Proxy, TLS, and SSE Buffering

When running behind Nginx, Caddy, or Cloudflare, **Server-Sent Events (SSE) buffering must be disabled**:

### Nginx Configuration (`docker/nginx.conf`)
```nginx
location /api/ {
    proxy_pass http://server:3001;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;

    # Critical for SSE: disable response buffering
    proxy_buffering off;
    proxy_cache off;
    proxy_read_timeout 3600s;
}
```

### Caddy Alternative
```caddy
reverse_proxy /api/* server:3001 {
    flush_interval -1
}
```

### Response Headers
The server automatically transmits anti-buffering headers on every SSE stream:
- `X-Accel-Buffering: no` (disables buffering in Nginx)
- `Cache-Control: no-cache, no-transform` (prevents compression/intermediary caching)
- Periodic heartbeat comments (`: heartbeat\n\n` every 15s) to keep TCP state active through firewalls.

---

## 6. Observability: Log Shipping & Metrics Scraping

### Log Shipping
The server emits structured Pino JSON logs to `stdout`:
```json
{"level":30,"time":1791642407231,"pid":27852,"reqId":"073ec5cc-25b5...","req":{"method":"GET","url":"/health"},"msg":"incoming request"}
```
- Secrets (`LICHESS_TOKEN`, `METRICS_TOKEN`) and PGN text are permanently redacted.
- Forward container `stdout` using Vector, FluentBit, or Promtail to centralized log aggregation (Grafana Loki, Datadog, Elasticsearch).

### Metrics Scraping
Prometheus metrics are served at `GET /metrics`:
- **When `METRICS_TOKEN` is set**: Requires `Authorization: Bearer <METRICS_TOKEN>`.
- **When `METRICS_TOKEN` is unset**: Allowed only from loopback IP (`127.0.0.1` / `::1`).

Example Prometheus scrape config:
```yaml
scrape_configs:
  - job_name: 'chess-server'
    scrape_interval: 15s
    static_configs:
      - targets: ['server:3001']
    bearer_token: '${METRICS_TOKEN}'
```

---

## 7. State, Backup, & Disaster Recovery

> [!WARNING]
> **No Database Architecture**:
> The server is entirely stateless with in-memory execution. Analysis job states, position cache, and SSE subscriber sessions exist exclusively in volatile RAM.
> **All active and completed analysis jobs are lost when the server restarts.**

- **Backups**: There is no database or persistent volume requiring backups.
- **Disaster Recovery**: Simply restart or replace the container. Completed analyses are stored locally in the user's web browser (IndexedDB / localStorage / Zustand state).

---

## 8. Graceful Upgrades & Scale-Out Path

### Single-Instance Upgrades
1. Send `SIGTERM` to the running container (`docker compose stop -t 10`).
2. Fastify stops accepting new HTTP connections, broadcasts a shutdown SSE event, cancels pending jobs, and cleanly shuts down Stockfish child processes within `SHUTDOWN_TIMEOUT_MS`.
3. Start the updated container.

### Horizontal Scale-Out Path (Multi-Instance Architecture)
To scale beyond a single host without breaking SSE streams and caches, the following architecture should be adopted:

```
                        +----------------------+
                        |   Global L7 Load     |
                        |      Balancer        |
                        +----------------------+
                          /        |         \
                         /         |          \
                 +-------+     +-------+    +-------+
                 | Node 1|     | Node 2|    | Node 3|
                 +-------+     +-------+    +-------+
                    \              |            /
                     +-------------+-----------+
                                   |
                       +-----------------------+
                       |   Shared Infrastructure|
                       | - Redis (Jobs & Cache)|
                       | - Redis Pub/Sub (SSE) |
                       | - BullMQ (Job Queue)  |
                       +-----------------------+
```

1. **Shared Cache**: Replace the in-memory `AnalysisCache` with a Redis cluster storing position evals keyed by `fen:depth:multipv`.
2. **Shared Job Store**: Store job metadata and results in Redis hashes with TTL.
3. **SSE Pub/Sub**: When an engine worker finishes a move, publish the event to `redis.publish('job:' + jobId, event)`. Any server instance holding the client's SSE connection subscribes and forwards the event.
4. **Queue Worker Pool**: Decouple HTTP ingress from Stockfish computation using a job queue (e.g. BullMQ), allowing dedicated engine worker pods to scale independently based on CPU load.
