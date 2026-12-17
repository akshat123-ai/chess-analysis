# Architecture

## Components
- **Core**: Pure logic, types, interfaces for chess engines, evaluation normalization, and PGN-to-game tree conversion.
- **Engine**: Adapters for running UCI engines (like Stockfish) and the AnalysisOrchestrator.
- **Server**: Fastify server handling analysis job orchestration, background EnginePool management, caching, and Server-Sent Events (SSE) streaming to the client.
- **Web**: Next.js React frontend. It only calls HTTP endpoints and does not run analysis orchestrators.

## Data Flow
1. PGN/FEN input
2. Validation
3. Game reconstruction
4. Web client requests analysis via HTTP POST to Fastify server
5. Fastify server routes positions through `AnalysisOrchestrator` and `AnalysisCache`
6. `EnginePool` runs Stockfish for cache misses
7. SSE streams progress back to Web client
8. Move classification
9. Statistics and Visualization

## Core Rules
- **Single Source of Truth**: The `GameTree` built in `packages/core` is the single source of truth for game state.
- **UI Constraints**: The UI must never compute legality itself. All legal move computations, target indicators, castling destinations, and en passant captures are derived purely from `@chess/core` via `legalTargets(fen, fromSquare)`.
- **Responsive Layout System**: Pure CSS layout (`apps/web/src/styles/layout.css`) utilizing `aspect-ratio: 1`, CSS `min()`, `clamp()`, and `dvh` units. Zero JavaScript measurement for board sizing. The board, player strip, and eval bar fit within standard laptop screen heights (1366x768 and up) without triggering vertical page scrolling, while side panels scroll internally.
- **White-Perspective Evaluation**: All evals are White-perspective. Conversion from the engine's side-to-move perspective happens exactly once, at the engine adapter boundary.
- **Engine Abstraction**: The engine sits behind a `ChessEngine` interface.

## Error Model
The `@chess/core` package uses a typed error hierarchy deriving from `ChessError`:
- `InvalidFenError` ('INVALID_FEN'): Thrown for structurally malformed FEN strings.
- `InvalidPgnError` ('INVALID_PGN'): Thrown when PGN syntax is invalid or moves are illegal within the PGN context.
- `IllegalMoveError` ('ILLEGAL_MOVE'): Thrown when a move is attempted that violates chess rules in a given position.
- `UnsupportedVariantError` ('UNSUPPORTED_VARIANT'): Thrown when parsing PGN with variants other than standard (e.g. `[Variant "Chess960"]`).

### Server Error Codes Table
All machine-readable error codes emitted by `@chess/server` HTTP and SSE endpoints:

| Error Code | HTTP Status | Description |
|---|---|---|
| `ENGINE_UNAVAILABLE` | 503 | Engine pool is down, terminated, or unable to spawn Stockfish process. |
| `FORBIDDEN` | 403 | Client forbidden from accessing endpoint (e.g. `/metrics` from non-loopback without token/trust proxy). |
| `HEADER_FIELDS_TOO_LARGE` | 431 | HTTP request header fields exceed size limit. |
| `IMPORT_TIMEOUT` | 504 | Upstream game import (Chess.com / Lichess) timed out. |
| `IMPORT_TOO_LARGE` | 413 | Upstream response exceeded the streaming byte cap (`IMPORT_MAX_BYTES`); the fetch was aborted. |
| `INTERNAL_ERROR` | 500 | Unhandled server exception or internal processing error. |
| `INVALID_FEN` | 400 | Malformed or structurally invalid FEN string. |
| `INVALID_GAME_ID` | 400 | Invalid game ID format in import request. |
| `INVALID_PGN` | 400 | Malformed PGN syntax or illegal move in PGN string. |
| `INVALID_REQUEST` | 400 | Validation failure on request body, query parameters, or options. |
| `INVALID_USERNAME` | 400 | Malformed username format in import request. |
| `JOB_NOT_FOUND` | 404 | Analysis job ID does not exist in job store. |
| `JOB_NOT_FOUND_OR_COMPLETED` | 404 | Analysis job not found or already completed when opening SSE stream. |
| `NOT_FOUND` | 404 | Requested HTTP route does not exist. |
| `PAYLOAD_TOO_LARGE` | 413 | Request payload exceeded maximum allowed body size limit. |
| `RATE_LIMIT` | 429 | Request rate limit exceeded for client IP window. |
| `REQUEST_TIMEOUT` | 408 | Request body read timed out against configured `REQUEST_TIMEOUT_MS`. |
| `SERVER_BUSY` | 503 | Server job queue or analysis capacity is full. |
| `SHUTDOWN` | 503 | Server is currently draining active jobs and shutting down. |
| `SOURCE_UNAVAILABLE` | 400 | Requested import source platform is not supported. |
| `TOO_MANY_PLIES` | 400 | Game exceeds maximum allowable ply count for analysis. |
| `UNAUTHORIZED` | 401 | Missing or invalid authentication credentials (e.g. METRICS_TOKEN mismatch). |
| `UNSUPPORTED_VARIANT` | 400 | Chess variant not supported (e.g. Chess960, King of the Hill). |
| `UPSTREAM_AUTH_FAILED` | 502 | Upstream rejected the configured credentials (401/403), e.g. a missing/invalid Lichess token. |
| `UPSTREAM_BAD_RESPONSE` | 502 | Upstream service returned an invalid or unparseable response. |
| `UPSTREAM_UNAVAILABLE` | 502 | Upstream platform (Chess.com or Lichess) unreachable or returned 5xx. |

## Terminal States vs Claimable Draws
`@chess/core` strictly distinguishes between true terminal states and claimable draws:
- **True Terminals**: Checkmate, stalemate, insufficient material, fivefold repetition (count >= 5), and the seventy-five-move rule (halfmove clock >= 150) are true terminal states (`terminal !== 'none'`). The game is immediately over under FIDE rules. These positions bypass engine evaluation in both `@chess/core` (`getPositionsToAnalyze`, `terminalEvalWhitePerspective`) and the server/orchestrator pipelines, returning standard terminal evaluations (checkmate: mate 0, others: 0 cp).
- **Claimable Draws**: Threefold repetition (count >= 3) and the fifty-move rule (halfmove clock >= 100) are claimable draws (`claimableDraw !== null`, while `terminal === 'none'`). The game continues unless a player actively claims the draw; tactical continuations and mating attacks remain fully playable. Therefore, claimable draw positions are never bypassed—they are sent to the engine for real analysis and return their real White-perspective evaluation.

## FEN Limitation and Repetition Semantics
A single FEN string only encodes the immediate board state, castling rights, en passant target, and half-move clock. It does not encode move history. Therefore, it is mathematically impossible to detect threefold repetition from a raw FEN alone. `ChessPosition.getTerminalState()` supports passing an optional `positionCounts` Map to track repetition incrementally across a game tree; otherwise, threefold repetition checks will silently return false for single FEN initializations.

For repetition checking, the `GameTree` intentionally drops the *en passant* target field from the FEN string. According to FIDE rules, two positions are only identical if the en passant possibilities are identical. However, `chess.js` (like many FEN generators) outputs a pseudo-legal en passant target for *any* double pawn push, even if no enemy pawn is adjacent to capture it. A true, legal en passant capture is only possible immediately after a double pawn push, meaning that specific board configuration (with the pawn on its starting square prior to the push) can never occur again in the game. Therefore, it is mathematically impossible for a position with a valid en passant capture to ever be repeated. Dropping the en passant field entirely is a deliberate, safe approximation that prevents pseudo-legal en passant targets from artificially breaking valid repetition claims, while preserving the mandatory checks for piece placement, side to move, and castling rights (the first three FEN fields).

## Variations
The `GameTree` structure fully supports nested variations of infinite depth.
- Variation moves retain their own comments (`comment`), Numeric Annotation Glyphs (`nags`), and clock times (`clock`).
- Variations are stored in the `children` array of a `PlyNode`, where `children[0]` is the mainline move and `children[1..n]` are alternative variation branches starting from the parent's `fenBefore`.
- Threefold repetition is tracked independently down each variation branch without polluting sibling branches.

## Move List Rendering Optimization
The MoveList employs memoized row components (`React.memo` with custom prop equality) rather than DOM windowing/virtualization. When stepping between plies, only the previously active and newly active move spans re-render (2 out of N, e.g. 2 / 1000 plies), ensuring single-ply step p95 stays under 17 ms and jump-to-end under 50 ms without DOM layout jumps.

## UI Data Flow and State Architecture
The `@chess/web` application follows a unidirectional, decoupled data flow designed to keep zero chess rules or evaluation logic inside React components:

1. **Analysis Job Creation**:
   - The user loads a PGN or FEN into the `GameTree` (maintained in `@chess/core`).
   - Starting analysis triggers a POST request to `/api/analyze-game` with an array of `AnalysisPosition` items generated by `getAllPositions()` from the tree.
   - The server creates an analysis job in `JobStore`, initializes two-pass evaluation (quick pass at depth 10, deep pass at depth 18/env), and immediately returns `{ jobId, total }`.

2. **Server-Sent Events (SSE) Streaming**:
   - The client opens an `EventSource` on `/api/jobs/:id/events`.
   - The server streams typed SSE events:
     - `init`: sets total position count.
     - `progress`: streams per-position evaluations (always converted to White-perspective at the engine adapter boundary), updating `evaluationsByFen` and `evaluationsByPly`.
     - `classification`: streams real-time move classifications (marked `provisional: true` during quick pass and `provisional: false` when deep pass completes).
     - `summary`: streams volatility-weighted game accuracies, ACPL, and classification counts.
     - `complete`: signals analysis finalization.
   - The Zustand `chessStore` updates these slices immutably, allowing React components to subscribe with pinpoint selectors without unnecessary re-renders.

3. **Ephemeral Line Preview State**:
   - In `LinesPanel`, users can inspect top engine lines (Multi-PV) and click any move in a variation.
   - Clicking a move triggers `@chess/core`'s `makeMove` on the current board position and stores the resulting FEN in `previewFen` and `previewMove` in `chessStore`.
   - The `ChessBoard` renders `previewFen` while the underlying `GameTree` and move path remain intact and unmodified.
   - A sticky preview banner displays a "Back to Game" button, and pressing `Escape` or any navigation shortcut immediately restores the authentic game position.

## Importer Architecture & Flow
The game importer pipeline ingests matches from external chess platforms (Lichess, Chess.com) through a decoupled, extensible architecture:

```
[Web UI: ImportTab]
        │
        ▼ (HTTP GET / POST, Zod validated)
[Fastify Server: /api/import/*]
        │
        ▼
[ImporterRegistry] ──► [LichessSource | ChesscomSource | FutureSources]
        │
        ▼
[Fetcher (fetcher.ts)]
        ├─ Serial Queues per upstream host (concurrency 1)
        ├─ Streaming Byte Cap (aborts at IMPORT_MAX_BYTES)
        ├─ Timeout (aborts at IMPORT_TIMEOUT_MS)
        ├─ Foreign Redirect Rejection (no SSRF)
        ├─ Retry-After (429 handling with up to 2 retries)
        ├─ In-flight Request Deduplication
        └─ In-Memory Cache (IMPORT_CACHE_TTL_MS)
        │
        ▼ (PGN text)
[@chess/core: parsePgn]
        ├─ Hardening caps (games <= 200, headers <= 100, comments <= 10000, depth <= 50)
        ├─ Unsupported variants flagged ('UNSUPPORTED_VARIANT')
        └─ Syntax / illegal moves flagged ('INVALID_PGN')
        │
        ▼
[Web UI Table: Valid (Loadable/Analyzable) | Unsupported | Unparseable]
```

- **Pluggable GameSource Interface**: `GameSource` defines `listGames(query)` and `getPgn(id)`. New platforms (e.g. FIDE, chess24) can be registered without modifying route definitions.
- **Strict SSRF Immunity**: The frontend never supplies URLs for the server to fetch. Base URLs come strictly from server-side environment variables.
- **Platform Eval Neutrality**: Any upstream platform evaluations (`[%eval ...]`, accuracy percentages) are disregarded; the application's engine analysis is the single source of truth.

## Play Mode Architecture (`POST /api/play/move`)
The "Play vs Stockfish" capability is powered by a dedicated Fastify route served by the background `EnginePool`:
- **Strict Zod Schema**: Validates `fen` (via `@chess/core` `ChessPosition.fromFen`), `strength` (Elo integer between 1320 and 3190, matching Stockfish 19 UCI capability), and `movetime` (float between 0.2 and 3.0 seconds, mapped internally to 200–3000 ms). Arbitrary UCI options from clients are strictly rejected.
- **Terminal Bypass**: If the input FEN is already a terminal state (checkmate, stalemate, insufficient material), the route immediately returns `{ move: null, isTerminal: true, result, reason }` without invoking the engine.
- **Engine Pool Integration**: Acquires a Stockfish engine instance from `EnginePool`. Translates `strength` into `UCI_LimitStrength true` and `UCI_Elo <val>`, and executes `go movetime <ms>`. When engines return to the pool for general analysis, `UCI_LimitStrength false` is restored to prevent strength contamination.
- **Client Cancellation**: Hooks `reply.raw.on('close')` to immediately abort the engine command if the client disconnects or aborts before the move computation finishes.
- **Documented Error Codes**: Invalid input returns `INVALID_REQUEST` or `INVALID_FEN`; capacity overloads return `SERVER_BUSY`; crashes or unavailable pool return `ENGINE_UNAVAILABLE`.
- **Zero Chess Rules in Frontend**: The returned move is applied by the web app through `@chess/core` `makeMove`, preserving the unidirectional data flow.

## v3.0 Feature Architecture

The v3.0 milestone layered four feature areas on top of the v2.0 review experience. Each section below cross-references an established pattern so a reader can trace the new code to its precedent.

### Explorer Proxy Route
The **Lichess Opening Explorer** panel is backed by a dedicated server route `GET /api/explorer` (`apps/server/src/routes/explorer.ts`):
- **Zod-validated query**: `fen`, `db` (`masters` | `lichess`), optional `speeds` (Online only), `play`, `moves` (1–50), and `topGames` (0–15). A strict schema; any unknown key is a 400 `INVALID_REQUEST`.
- **SafeFetcher integration (SSRF guard, byte cap, 429 handling)**: the upstream request is sent through the shared `SafeFetcher` (`apps/server/src/importers/fetcher.ts`) — the same SSRF-immune, streaming-byte-capped, 429-`Retry-After`-backoff fetcher used by the game importers — so the frontend never supplies a URL for the server to fetch. **See also:** the "Importer Architecture & Flow" section's `Fetcher` and "Strict SSRF Immunity".
- **SQLite persistent cache (7-day TTL)**: responses are cached in a `SqlitePersistentCache` (`apps/server/src/cache-backend.ts`) with a dedicated `explorer` cache type and a 7-day TTL, keyed by `SqlitePersistentCache.buildExplorerCacheKey(db, fen, speeds)`. Cache hits short-circuit the upstream call. **See also:** the `JobStore` pattern in the "UI Data Flow and State Architecture" section for the durability-vs-in-memory trade-off; unlike the in-memory analysis job LRU, the explorer cache survives process restarts.
- **Server-only credentials**: the upstream base URL comes from the `EXPLORER_BASE_URL` env and the Lichess token from `LICHESS_TOKEN` (both via `getImporterConfig()`). The Bearer token is attached only in the server-side request headers and is never exposed to the client. *(v3.0 note: the explorer reuses the importer's `LICHESS_TOKEN` rather than a dedicated `EXPLORER_TOKEN`.)*
- **Attribution**: the panel displays Lichess attribution per Lichess ToS. **See also:** P14-04 / P14-07 in `.planning/REQUIREMENTS.md`.

### Premove State Flow
**Play-Mode Premoves** are a `playMode` slice extension in `apps/web/src/store/chessStore.ts` (Phase 9):
- **State**: a single queued premove `premove: { from, to, promotion? } | null` (intentionally depth-1, not a queue), a `premoveNotice: 'illegal' | 'check-blocked' | 'check-discarded' | 'executed' | 'cancelled' | null`, the `isThinking` gate, and a `runId` token that guards against stale engine replies.
- **Engine-reply flow**: `requestEnginePlayMove()` → validate the reply against the current `runId` → run premove validation (legal? in-check? terminal?) → execute it on the engine's reply or discard it. A queued premove is gated off (no ghost, no queue) while the user is in check.
- **Ghost-piece rendering**: `ChessBoard.tsx` has a `premoveGated` branch that renders a `premove-ghost` at the destination square and highlights the origin via the `Square` component. **See also:** the "Play Mode Architecture" section (`POST /api/play/move`, `EnginePool`) for the engine lifecycle this flow sits on top of.
- **Cancellation**: right-click and Escape handlers in `ChessBoard` cancel the queued premove without disturbing the right-click annotation gestures (right-click on a plain square cancels a premove; a right-click drag still draws an arrow).
- **Notice banner**: `PlayPanel.tsx` surfaces `premove-notice` for illegal discard / check-blocked / executed / cancelled, so the game always continues from a consistent state (no stuck turn, no stale board). **See also:** `EnginePool` and its pool-warmup note in Phase 11 (`ENGINE_POOL_SIZE`).

### Graph Interaction Layer
The **interactive eval graph** is a client-side layer over the `EvalGraph` SVG:
- **`useGraphViewport` hook** (`apps/web/src/hooks/useGraphViewport.ts`): ref-driven CSS transform — pan/zoom state is kept in refs and applied via `applyTransform`/`commitTransform`, so there is no React re-render per pointer move — plus clamp logic (0.5x–4x) and pure exported geometry helpers (`pinchScaleFactor`, `pinchTargetScale`, `pinchTranslateX`) for deterministic unit tests.
- **`EvalGraph.tsx`**: SVG rendering, the `navigateToPly` point-click handler (Analysis/Review modes; disabled in Play), critical-marker decluttering (`declutterMarkers`), and auto-pan on ply step.
- **`EvalGraphTooltip.tsx`**: portal-rendered tooltip with collision-aware flip (right → left → above → below), shown in < 100 ms, with classification and coach-summary rows.
- **Critical markers**: rendered in data coordinates (r=8) so they stay visible and clickable at every zoom level; sourced from v2.0 review data.
- **See also:** the render-budget / performance-proof pattern in `apps/web/test/board.spec.ts` (per-ply React commit-count assertions and `chessboard-render` performance marks) and `apps/web/test/EvalGraph.zoom.test.tsx` (pinch-zoom geometry).

### A11y/Theme Test Infrastructure
The **WCAG 2.1 AA + theme-parity + performance** gates are enforced by a Playwright/Vitest test infrastructure:
- **Console-guard fixture** (`apps/web/test/fixtures.ts`): captures browser `console.error` and `pageerror` into an array and asserts it is empty in `afterEach`, failing any test that throws into the console.
- **Axe matrix**: 12 runs (2 viewports × 2 themes × 3 v3.0 states) via `@axe-core/playwright`'s `AxeBuilder`, gating on zero critical/serious violations.
- **Keyboard-nav test patterns**: `page.keyboard.press()` sequences that exercise graph pan/zoom/navigate, tooltip, premove cancel, and the explorer panel, with visible-focus assertions.
- **Central ARIA announcer**: a polite `central-live-announcer` queue (engine moves, premove accepted/cancelled, graph "Jumped to move N") plus an assertive `game-result-announcer` for terminal states.
- **Helpers**: `waitForAnnouncer`, `setupV30State` store injection, and per-test `page.setViewportSize()`.
- **Test-count enforcement**: `test-baseline.json` floor check via `scripts/check-test-counts.mjs`. **See also:** `apps/web/test/bundle-budget.test.ts` (first-load JS budget) and `apps/web/test/tokens.no-hex.test.ts` (no hardcoded hex in v3.0 components).

---

## Production Readiness & Observability Architecture

### 1. Configuration & Validation
- Single source of truth in `apps/server/src/config.ts`.
- Validated at startup with Zod: types, ranges, numerical limits, IP parsing, and defaults. Fails fast with human-readable error messages if any variable is invalid.
- Sensitive environment variables (`LICHESS_TOKEN`, `METRICS_TOKEN`) are strictly masked and never echoed in error outputs.

### 2. Structured Logging & Tracing
- Production structured JSON logging via Pino.
- Unique `X-Request-Id` propagation across HTTP requests and background analysis jobs.
- Secret redaction and PGN privacy guarantees: chess move text and secrets are strictly redacted from logs.
- High-cardinality lifecycle logging for job creation, quick/deep pass completions, cancellations, failures, engine restarts, and upstream imports.

### 3. Prometheus Metrics Pipeline
- Native Prometheus text exporter at `GET /metrics`.
- Gauges: active jobs, engine queue length, cache size, active SSE streams, process RSS, event loop lag.
- Counters: job statuses (completed, failed, cancelled), positions analyzed, cache hits/misses/evictions, engine restarts/crashes, upstream import responses.
- Histograms: HTTP request duration by route and status class with standard latency buckets.
- Protected by `METRICS_TOKEN` Bearer authentication, or restricted to loopback clients (`127.0.0.1` / `::1`).

### 4. Container & Reverse Proxy Architecture
- **Server Container (`apps/server/Dockerfile`)**: Multi-stage build with pnpm, unprivileged user `appuser`, Linux x86-64 universal Stockfish 19 verified via SHA-256 checksum guard, container healthcheck on `/health`.
- **Web Container (`apps/web/Dockerfile`)**: Next.js standalone output (`output: 'standalone'`), unprivileged user `nextjs`, root filesystem isolation.
- **Reverse Proxy (`docker/nginx.conf`)**: Nginx reverse proxy serving both services under a single origin (`:80`). Routes `/api/*` and `/health` to Fastify with `proxy_buffering off` for Server-Sent Events, and all other traffic to Next.js.
- **Resource Constraints**: CPU and memory limits (`limits.cpus: "2.0"`, `limits.memory: "1024M"`) declared in `docker-compose.yml`.

### 5. Frontend Bundle Optimization
- Next.js dynamic imports (`next/dynamic`) for heavy interactive panels (`MultiGamePicker`, `BoardEditor`, `AnalysisPanel`, `ImportTab`).
- Lazy-loaded WASM engine: `WasmStockfishEngine` worker and WASM assets (`stockfish.js`, `stockfish.wasm`) are never fetched on initial page load and are loaded on-demand only when live analysis is started.
- First-load JS budget enforced via bundle size assertions (< 600 KB budget).

### 6. Error Handling & Standard Error Codes
All server error responses carry a consistent JSON structure with `error`, human-readable `message`, and full security headers (`x-content-type-options: nosniff`, `x-frame-options: SAMEORIGIN`, `x-request-id`):

| Error Code | HTTP Status | Description & Fields |
|---|---|---|
| `INVALID_REQUEST` | 400 | Request validation failure (malformed JSON, invalid parameters, out-of-range bounds). |
| `INVALID_FEN` | 400 | Unparseable or illegal chess FEN string (e.g. invalid board matrix, missing king). |
| `INVALID_PGN` | 400 | Malformed PGN syntax or unparseable chess moves. |
| `NOT_FOUND` | 404 | Route or resource endpoint does not exist. |
| `JOB_NOT_FOUND` | 404 | Requested analysis job ID does not exist in active or completed job store. |
| `PAYLOAD_TOO_LARGE` | 413 | Request body exceeds configured `MAX_BODY_LIMIT` (default 5 MB). |
| `REQUEST_TIMEOUT` | 408 | Request exceeded `REQUEST_TIMEOUT_MS` without sending complete body. |
| `RATE_LIMIT` | 429 | IP exceeded `RATE_LIMIT_GLOBAL_MAX`. Body carries numeric `retryAfter` in seconds matching `Retry-After` header. |
| `SERVER_BUSY` | 503 | Engine pool queue full or per-IP concurrent SSE limit exceeded. |
| `UPSTREAM_RATE_LIMITED`| 502 / 429 | Upstream platform (Lichess/Chess.com) rate limit exceeded after retries. |
| `UPSTREAM_ERROR` | 502 | Upstream platform returned non-200 HTTP error. |
| `IMPORT_TIMEOUT` | 504 | Upstream platform failed to answer within `IMPORT_TIMEOUT_MS`. |
| `INTERNAL_ERROR` | 500 | Unhandled internal exception; logged with request ID and reported to error reporter. |




