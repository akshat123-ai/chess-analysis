# Progress

## Stage 1: Repository Foundation
- **What changed**: Initialized pnpm workspace, created packages (core, engine) and apps (server, web), set up TypeScript, Vite, Fastify, Next.js.
- **Why**: To establish a solid, scalable, and strictly typed monorepo foundation.
- **What was tested**: Basic Vitest setup, Fastify health endpoint, and Next.js rendering.
- **What remains**: Chess logic, engine integration, real UI.
- **Known limitations**: No actual chess logic exists yet.

## Stage 2: Chess Core
- **What changed**: Implemented `Position` wrapper around `chess.js`, multi-game `GameTree`, robust PGN parser (supporting comments, variations, multiple games), and terminal state logic (separating claimable draws from game-over conditions). Added perft testing and a reference test suite.
- **Why**: To have a single source of truth for chess state that is correct, performant, and resilient.
- **What was tested**: Perft correctness (all depths passed), rule edge cases (castling, en passant, promotion), threefold repetition vs 50-move rule, PGN parsing, GameTree traversal, immutability guarantees.
- **What remains**: Stockfish engine wrapper.
- **Known limitations**: Repetition logic currently correctly distinguishes claimable draw vs game over, but engine integration is needed for evaluation.

## Stage 3: Board UI and Input Methods
- **What changed**: Built a dynamic, responsive `ChessBoard` component in `apps/web` with drag-and-drop, valid move highlighting, check highlights, promotion dialogs, board flipping, and SVG pieces (Cburnett). Added `GameInputs` for PGN/FEN loading with a 5MB size limit and `MultiGamePicker` for files containing multiple games. Added `BoardEditor` for custom FEN creation. Added keyboard navigation to `MoveList`.
- **Why**: To provide a fully featured, interactive browser environment for chess analysis.
- **What was tested**: Playwright E2E tests for navigation performance (1000 plies), UI interactions (promotion, drag drop), and component rendering.
- **What remains**: Stockfish evaluation UI, mistake navigation, engine websocket integration.
- **Known limitations**: No engine evaluation features yet.

## Stage 4: Engine Integration & Web Workers (Completed)
- **What changed**: Downloaded and integrated official Stockfish 19 WASM (NNUE) for browser evaluation and Stockfish 19 native. Unified Native and WASM engines behind a robust `ChessEngine` interface. Implemented `EnginePool` for the server with crash recovery and retry logic. Moved all engine evaluation parsing to White-perspective in the shared `@chess/core` library. Server acts as a pure proxy (`/api/analyze`) for the engine pool without game logic. Created a debug panel component in the web app for visual engine analysis.
- **Why**: Ensures fair cross-environment evaluation analysis logic. Improves server robustness and concurrency handling for backend-driven analysis. Protects the web UI from heavy synchronous computation blocks.
- **What was tested**: Engine pool recovery and concurrency tested rigorously. Cross-environment engine agreement verified with FEN suites. Component tests fixed and stable (`Playwright` & `Vitest`). Memory leaks and performance validated.
- **What remains**: Stage 5 (Live game analysis pipeline).
- **Known limitations**: Cross-Origin Isolation (COOP/COEP) limitations on WASM concurrency (threads) mean single-thread WASM is used.

## Stage 5: Game Analysis Pipeline & Server Orchestration (Completed)
- **What changed**: Implemented two-pass full game analysis (quick pass + deep pass) with SSE streaming, job store, rate limits, LRU caching, and error recovery. Handled claimable draws vs true terminals. Added comprehensive E2E tests and test count guards.
- **Why**: Deliver fast, reliable full-game analysis with real-time feedback without overloading server resources.
- **What was tested**: Server SSE reconnect, cancellation on client disconnect, job TTL, pool concurrency, claimable draw engine calls, and Playwright UI tests.

## Stage 6: Move Classification, Accuracy, and Game Summary (Completed)
- **What changed**:
  - Implemented pure classification engine in `@chess/core` (`packages/core/src/classification/*`), including Lichess-derived win percent (`winPercent(cp) = 50 + 50 * (2 / (1 + exp(-0.00368208 * cp)) - 1)`), per-move accuracy (`103.1668 * exp(-0.04354 * diff) - 3.1669`), and volatility-weighted harmonic game accuracy.
  - Implemented configurable context rules: Forced, Great (second-best >= 15 win% worse), Equivalent moves (<= 1 pt loss counts as Best), Decided positions (cap at Inaccuracy), Missed Win (dropped >= 20 win%), Brilliant (real material sacrifice with 3-ply PV replay), and Low Depth guard.
  - White-to-mover perspective handled in exactly one helper (`toMoverPerspective`).
  - Added MultiPV 2 support across native engine, pool, and server job store. Server computes classifications and summary and includes them in job snapshot and SSE events (`classification`, `summary`).
  - Web UI displays class labels with text + symbol (never color only), per-player accuracy, class breakdown counts, and next/previous mistake buttons navigating through store without chess logic in the web app.
  - Generated Stockfish 19 reference analysis fixtures (depth 14, MultiPV 2) for Opera Game, Evergreen Game, and a short blunder game; verified against golden tests.
  - Performance: 200-ply classification executes in ~1.35 ms (well below 50 ms budget).
  - P0 carry-overs resolved: keyboard regression suite, Playwright browser console/error guard, strengthened server tests, ref test filter, engine documentation & provenance with SHA-256, mate-in-2 fixture & test, render timing profiling on 1000-ply game, live dev reload, and licensing documentation.
- **What was tested**: 107 core tests, 39 engine tests, 27 server tests, 22 web unit tests, 19 Playwright tests. All passing.
- **What remains**: Stage 7 (Full analysis report UI, charts, and interactive review).

## Current Status
- Stage 1 (Foundation): **Completed**
- Stage 2 (Core Rules & PGN): **Completed**
- Stage 3 (Board UI & Interactivity): **Completed**
- Stage 4 (Engine Layer): **Completed**
- Stage 5 (Game Analysis Pipeline): **Completed**
- Stage 6 (Move Classification, Accuracy, and Summary): **Completed**
