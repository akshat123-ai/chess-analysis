<!-- refreshed: 2026-11-25 -->
# Architecture

**Analysis Date:** 2026-11-25

## System Overview

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT (Next.js)                                │
│  apps/web/src/app/page.tsx  ──►  Zustand Store (chessStore.ts)              │
│  Components: ChessBoard, EvalGraph, LinesPanel, SummaryPanel,               │
│  EngineControls, MoveList, PlayPanel, ImportTab, AnalysisPanel             │
└──────────────────────────────────┬──────────────────────────────────────────┘
                                   │ HTTP / SSE
                                   ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              SERVER (Fastify)                                │
│  apps/server/src/index.ts  ──►  buildApp()  ──►  Fastify Instance           │
│  Routes: /api/analyze-game, /api/analyze-position, /api/play/move,          │
│  /api/jobs/:id/events (SSE), /api/jobs/:id, /health, /ready, /metrics      │
│  EnginePool (EnginePool.ts)  ──►  NativeStockfishEngine (native.ts)         │
│  AnalysisOrchestrator (orchestrator.ts)                                     │
│  JobStore (jobStore.ts)                                                     │
│  AnalysisCache (cache.ts from @chess/core)                                  │
└──────────────────────────────────┬──────────────────────────────────────────┘
                                   │
               ┌───────────────────┴───────────────────┐
               ▼                                       ▼
┌─────────────────────────────────┐   ┌─────────────────────────────────────┐
│     @chess/core (packages/core) │   │  @chess/engine (packages/engine)    │
│  ┌───────────────────────────┐  │   │  ┌───────────────────────────────┐  │
│  │ ChessPosition             │  │   │  │ EnginePool                    │  │
│  │ GameTree / PlyNode        │  │   │  │ NativeStockfishEngine         │  │
│  │ parsePgn / buildGameTree  │  │   │  │ WasmStockfishEngine (wasm.ts) │  │
│  │ Analysis (getPositions)   │  │   │  │ AnalysisOrchestrator          │  │
│  │ Classification (win%, cp) │  │   │  └───────────────────────────────┘  │
│  │ Evaluation / Cache        │  │   │  Depends on: @chess/core            │
│  │ Tree Utilities            │  │   └─────────────────────────────────────┘
│  └───────────────────────────┘  │
│  No external deps (chess.js,    │
│  chessops, @mliebelt/pgn-parser)│
└─────────────────────────────────┘
```

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| **Web App Entry** | Next.js 16 app router, client-side rendering, page composition | `apps/web/src/app/page.tsx` |
| **Zustand Store** | Global client state: game tree, analysis, engine, play mode, preferences | `apps/web/src/store/chessStore.ts` |
| **ChessBoard** | Interactive board rendering, move input, arrows, highlights | `apps/web/src/components/ChessBoard.tsx` |
| **Server Entry** | Fastify bootstrap, graceful shutdown, pool lifecycle | `apps/server/src/index.ts` |
| **Fastify App** | HTTP server, routes, SSE, rate limiting, helmet, metrics | `apps/server/src/app.ts` |
| **Engine Pool** | Manages pool of Stockfish engines, job queue, retries, crashes | `packages/engine/src/pool.ts` |
| **Native Engine** | Node.js child_process wrapper for Stockfish binary (UCI protocol) | `packages/engine/src/native.ts` |
| **WASM Engine** | Browser Stockfish via WebAssembly (ESM module) | `packages/engine/src/wasm.ts` |
| **Orchestrator** | Two-pass analysis (quick + deep by eval swing), caching | `packages/engine/src/orchestrator.ts` |
| **Job Store** | In-memory job state, SSE event streaming, TTL cleanup | `apps/server/src/jobStore.ts` |
| **Core: Position** | Immutable chess position wrapper (chess.js), FEN, moves, terminals | `packages/core/src/position.ts` |
| **Core: GameTree** | PGN → tree of PlyNode with variations, path navigation | `packages/core/src/gametree.ts` |
| **Core: Analysis** | Extract positions from tree for engine analysis (dedupe, filters) | `packages/core/src/analysis.ts` |
| **Core: Classification** | Lichess-style move classification (win%, cp loss, accuracy, flags) | `packages/core/src/classification/*` |
| **Core: Cache** | In-memory LRU cache keyed by FEN+depth+engineId+multipv | `packages/core/src/cache.ts` |
| **Core: PGN** | Parse PGN → GameTree using @mliebelt/pgn-parser | `packages/core/src/pgn.ts` |

## Pattern Overview

**Overall:** Monorepo with three packages (`@chess/core`, `@chess/engine`, `@chess/web`, `@chess/server`) using pnpm workspaces.

**Key Characteristics:**
- **Immutable core domain**: `ChessPosition` and `GameTree` are immutable; new moves create new nodes/trees
- **Two-pass analysis**: Quick pass (depth ~10) on all positions → compute eval swings → deep pass (depth ~18) ordered by swing magnitude
- **Dual engine support**: Server uses native Stockfish (Node child_process); Client can use WASM Stockfish in browser
- **SSE for long-running jobs**: Server pushes progress, classification, summary events via Server-Sent Events
- **Zustand for client state**: Single store with selectors; actions for all mutations
- **Zod for validation**: All HTTP inputs validated with Zod schemas

## Layers

### Domain Layer (`@chess/core`)

- **Purpose**: Pure chess logic, no I/O, no engine dependencies
- **Location**: `packages/core/src/`
- **Contains**: 
  - `position.ts` - `ChessPosition` class wrapping chess.js
  - `gametree.ts` - `GameTree`, `PlyNode` types and tree builders
  - `pgn.ts` - PGN parsing via @mliebelt/pgn-parser
  - `analysis.ts` - Position extraction for engine analysis
  - `classification/` - Move classification engine (win%, cp, accuracy)
  - `evaluation.ts` - Terminal evaluation, cp/mate conversions
  - `cache.ts` - `AnalysisCache` (LRU, keyed by FEN+depth+engine+multipv)
  - `tree-utils.ts` - Path navigation, move addition, position counting
  - `material.ts` - Material counting, piece values
  - `ui-helpers.ts` - FEN→board helpers, SAN/PV conversion
- **Depends on**: `chess.js`, `chessops`, `@mliebelt/pgn-parser`, `fast-check` (tests)
- **Used by**: `@chess/engine`, `@chess/web`, `@chess/server`

### Engine Layer (`@chess/engine`)

- **Purpose**: Engine abstraction, pooling, orchestration, WASM support
- **Location**: `packages/engine/src/`
- **Contains**:
  - `index.ts` - Exports: `EnginePool`, `NativeStockfishEngine`, `WasmStockfishEngine`, `AnalysisOrchestrator`
  - `pool.ts` - `EnginePool` implements `ChessEngine` interface; manages worker pool, queue, retries, crash recovery
  - `native.ts` - `NativeStockfishEngine` wraps Node child_process, UCI protocol
  - `wasm.ts` - `WasmStockfishEngine` loads Stockfish WASM in browser
  - `orchestrator.ts` - `AnalysisOrchestrator` two-pass analysis with swing ordering
  - `uci.ts` - UCI option types and helpers
- **Depends on**: `@chess/core`
- **Used by**: `@chess/server`, `@chess/web` (WASM only)

### Server Layer (`@chess/server`)

- **Purpose**: HTTP API, job management, SSE streaming, observability
- **Location**: `apps/server/src/`
- **Contains**:
  - `index.ts` - Bootstrap, graceful shutdown
  - `app.ts` - Fastify setup, routes, pool/orchestrator/jobStore wiring, metrics
  - `config.ts` - Zod-validated environment config with computed defaults
  - `routes/play.ts` - POST `/api/play/move` (engine play against user)
  - `routes/import.ts` - POST `/api/import` (Lichess/Chess.com API imports)
  - `jobStore.ts` - In-memory job store with SSE event emission
  - `metrics.ts` - Prometheus metrics (HTTP, engine, cache, jobs, SSE)
  - `errorReporter.ts` - Structured error capture (Sentry-ready)
  - `importers/` - Lichess/Chess.com game fetchers
- **Depends on**: `@chess/core`, `@chess/engine`, `fastify`, `@fastify/helmet`, `@fastify/rate-limit`, `zod`, `prom-client`
- **Entry Point**: `apps/server/src/index.ts`

### Client Layer (`@chess/web`)

- **Purpose**: React UI, board interaction, analysis visualization, play mode
- **Location**: `apps/web/src/`
- **Contains**:
  - `app/page.tsx` - Main page component (client-side), tabbed panels, layout
  - `store/chessStore.ts` - Zustand store (see Component Responsibilities)
  - `components/` - React components:
    - `ChessBoard.tsx` - Board rendering (chessboardjsx), drag/drop, arrows
    - `EvalBar.tsx` - Horizontal eval bar with win%
    - `EvalGraph.tsx` - SVG eval graph over plies
    - `LinesPanel.tsx` - Engine lines (multipv) with classification badges
    - `SummaryPanel.tsx` - Game classification summary (blunders, mistakes, etc.)
    - `EngineControls.tsx` - Engine source, depth, start/stop analysis
    - `MoveList.tsx` - Vertical move list with variations
    - `PositionDetailsPanel.tsx` - Current position info (FEN, turn, check, etc.)
    - `GameInputs.tsx` - PGN/FEN input, fixture loader
    - `ImportTab.tsx` - Lichess/Chess.com import UI
    - `PlayPanel.tsx` - Play vs engine UI (color, strength, movetime)
    - `AnalysisPanel.tsx` - Full game analysis results
    - `BoardEditor.tsx` - Position setup board
    - `MultiGamePicker.tsx` - Switch between loaded games
  - `styles/` - CSS with CSS variables for theming
- **Depends on**: `@chess/core`, `@chess/engine` (WASM), `next`, `react`, `zustand`, `lucide-react`, `tailwindcss`
- **Entry Point**: `apps/web/src/app/page.tsx` (Next.js App Router)

## Data Flow

### Primary Request: Analyze Game (Server Two-Pass)

1. **Client** → `POST /api/analyze-game` with PGN or positions (`apps/web/src/store/chessStore.ts:400-439`)
2. **Server** → `analyzeGameSchema` validates → `getPositionsToAnalyze()` from `@chess/core` (`apps/server/src/app.ts:524-583`)
3. **Server** → `JobStore.createJob()` → returns `jobId` (`apps/server/src/jobStore.ts`)
4. **Server** → `AnalysisOrchestrator.analyzePositionsTwoPass()` (`packages/engine/src/orchestrator.ts:143-195`)
   - Quick pass: all positions at `quickDepth` (default 10) → yields `OrchestratorResult` with `pass: 'quick'`
   - Swing computation: `|eval(ply) - eval(ply-1)|` in centipawns
   - Deep pass: positions sorted by swing desc → analyze at `deepDepth` (default 18)
5. **Server** → `JobStore` emits SSE events: `start`, `progress` (per position), `classification`, `summary`, `complete` (`apps/server/src/jobStore.ts`)
6. **Client** → `EventSource` receives events → updates Zustand store (`chessStore.ts:448-530`)
7. **Client** → Components re-render with classification, eval graphs, lines

### Primary Request: Analyze Single Position

1. **Client** → `POST /api/analyze-position` with FEN, depth (`chessStore.ts:559-589`)
2. **Server** → `ChessPosition.fromFen()` validates → `terminalEvalWhitePerspective()` check (`apps/server/src/app.ts:490-521`)
3. **Server** → `pool.analyze()` → `EnginePool` → available engine → `NativeStockfishEngine.analyze()` (`packages/engine/src/pool.ts:69-103`, `native.ts`)
4. **Server** → Returns `AnalysisResult` → Client updates `currentAnalysis`, `evaluationsByFen`

### Play vs Engine

1. **Client** → `startPlayGame()` → sets `playMode.active=true` (`chessStore.ts:728-748`)
2. **Client** → If engine to move → `requestEnginePlayMove()` → `POST /api/play/move` (`chessStore.ts:780-851`)
3. **Server** → Validates FEN, strength, movetime → `pool.analyze()` with UCI_LimitStrength/UCI_Elo (`apps/server/src/routes/play.ts:14-149`)
4. **Server** → Returns `{ move, san, fen, isTerminal, result, reason, eval }`
5. **Client** → `makeMove(san)` → updates tree, path, positionCounts (`chessStore.ts:329-394`)
6. **Client** → If terminal → sets `playMode.gameResult`; else if engine turn → schedules next `requestEnginePlayMove()`

### Live WASM Analysis (Client-only)

1. **Client** → `startLiveWasm()` → dynamic import `@chess/engine/wasm` → `WasmStockfishEngine.init()` (`chessStore.ts:591-650`)
2. **Client** → Loop depths 2→25: `engine.analyze(fen, { depth })` → updates `liveWasm` state (`chessStore.ts:619-646`)
3. **Client** → Components (`EvalBar`, `EvalGraph`, `LinesPanel`) read `liveWasm` for real-time updates

## Key Abstractions

**ChessPosition** (`packages/core/src/position.ts`):
- Immutable wrapper around `chess.js` Chess instance
- Factory methods: `fromStart()`, `fromFen(fen)`
- Methods: `legalMoves()`, `applyMove()`, `fen()`, `turn()`, `isCheck()`, `isCheckmate()`, `isDraw()`, `getTerminalState()`, `legalTargets()`
- Normalizes FEN for repetition detection (removes invalid en passant)

**GameTree / PlyNode** (`packages/core/src/gametree.ts`):
- `PlyNode`: { san, uci, fenBefore, fenAfter, moveNumber, color, children[], terminal info }
- `GameTree`: { headers, root: PlyNode }
- Variations represented as sibling children arrays

**AnalysisOrchestrator** (`packages/engine/src/orchestrator.ts`):
- `analyzePositions()` - single pass, yields results as completed
- `analyzePositionsTwoPass()` - quick pass → swing sort → deep pass
- Uses `AnalysisCache` from `@chess/core` for deduplication

**EnginePool** (`packages/engine/src/pool.ts`):
- Implements `ChessEngine` interface
- Fixed-size worker pool (`maxWorkers`), job queue (`maxQueueSize=100`)
- Automatic crash recovery: restart engine, retry job (1 retry), clear queue if >5 crashes
- Metrics: `totalInvocations`, `invocationsByPass`, `totalCrashes`, `totalRestarts`

**JobStore** (`apps/server/src/jobStore.ts`):
- In-memory Map<jobId, Job>
- Job: { id, status, positions, results[], classification, summary, events[] }
- SSE event types: `start`, `progress`, `classification`, `summary`, `complete`, `error`, `cancelled`
- TTL cleanup: `jobTtlMs` (default 5min), `completedJobTtlMs` (min 1min), `maxCompletedJobs` (20)

## Entry Points

| Entry Point | Location | Triggers | Responsibilities |
|-------------|----------|----------|------------------|
| **Server** | `apps/server/src/index.ts` | `node index.ts` / `pnpm dev` | Config validation, buildApp, listen, graceful shutdown |
| **Web Dev** | `apps/web/package.json:dev` | `next dev -p 3000` | Next.js dev server, hot reload |
| **Web Build** | `apps/web/package.json:build` | `next build` | Production build, static export |
| **Core Build** | `packages/core/package.json:build` | `tsc` | TypeScript compilation to `dist/` |
| **Engine Build** | `packages/engine/package.json:build` | `tsc` | TypeScript compilation to `dist/` |

## Architectural Constraints

- **Threading**: 
  - Server: Single-threaded Node.js event loop; engine work offloaded to child processes (one per pool worker)
  - Client: Main thread only; WASM engine runs in same thread (async via Web Workers internally)
- **Global State**:
  - Server: Module-level singletons in `app.ts` — `pool`, `orchestrator`, `jobStore`, `cache`, `activeSseResponses`, `sseIpCounts`
  - Client: Zustand store (single instance), `activeWasmEngine`, `activeEventSource` module-level in `chessStore.ts`
- **Circular Imports**: None detected. Dependency direction: `core` → `engine` → `server`; `core` → `web`; `engine` → `web` (WASM only)
- **Immutability**: Core domain types (`ChessPosition`, `GameTree`, `PlyNode`) are immutable. New moves create new trees via structural sharing.
- **Cache Keys**: `AnalysisCache` key = `${fen}:${depth}:${engineId||'default'}:${multipv}` (see `packages/core/src/cache.ts`)

## Anti-Patterns

### Direct chess.js Exposure in Components

**What happens**: Components import `chess.js` directly instead of using `@chess/core` abstractions.
**Why it's wrong**: Couples UI to implementation; bypasses validation, normalization, terminal logic in `ChessPosition`.
**Do this instead**: Import from `@chess/core` — use `ChessPosition.fromFen()`, `position.legalMoves()`, `position.applyMove()`.

### Mutating GameTree In-Place

**What happens**: Code pushes to `node.children` directly instead of using `addMove()` / `tree-utils.ts`.
**Why it's wrong**: Breaks structural sharing, invalidates `positionCounts`, causes React re-render bugs.
**Do this instead**: Use `addMove(node, san, positionCounts)` from `@chess/core/tree-utils` which returns new children array and index.

### Skipping FEN Validation

**What happens**: Passing raw FEN strings to engine without `ChessPosition.fromFen()` or `validateFen()`.
**Why it's wrong**: Engine crashes on invalid FEN; security risk (engine DoS).
**Do this instead**: Always validate: `ChessPosition.fromFen(fen)` throws `InvalidFenError` (from `errors.ts`).

## Error Handling

**Strategy**: Typed errors with Zod validation at boundaries; structured error responses; error reporter for observability.

**Patterns**:
- **Domain errors** (`packages/core/src/errors.ts`): `InvalidFenError`, `InvalidPgnError`, `IllegalMoveError` — thrown by core functions
- **HTTP validation**: Zod `safeParse` on all request bodies → 400 `INVALID_REQUEST` with issues
- **Engine errors**: `EnginePool` catches crashes, retries once, emits metrics, restarts engine
- **SSE errors**: `error` event with `{ error, message }`; client shows toast via Zustand `error` state
- **Client errors**: `try/catch` in async actions → `set({ error: message })` → ErrorBanner component displays

## Cross-Cutting Concerns

**Logging**: Fastify Pino logger with redaction (`PRODUCTION_LOGGER_REDACT` in `app.ts:80-90`). Structured JSON logs with `event`, `jobId`, `durationMs`.

**Validation**: Zod schemas for all HTTP inputs (`analyzePositionSchema`, `analyzeGameSchema`, `playMoveSchema`, `importSchema`). Config validated at startup (`config.ts`).

**Authentication**: None for public endpoints. `/metrics` requires `METRICS_TOKEN` Bearer token or loopback IP. Import routes use `LICHESS_TOKEN`/`CHESSCOM_TOKEN` for external APIs.

**Rate Limiting**: Global `@fastify/rate-limit` (default 1000 req/min/IP). Exempt: `/health`, `/ready`. Per-route limits: `/api/play/move` 120/min.

**Observability**: 
- Prometheus metrics at `/metrics` (HTTP latency, engine pool, cache hit/miss, job duration, SSE connections)
- Structured error reporter (`errorReporter.ts`) — ready for Sentry/DataDog integration
- Request ID propagation (`x-request-id` header, generated if missing)

---

*Architecture analysis: 2026-11-25*