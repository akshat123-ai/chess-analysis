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

## Current Status
- Stage 1 (Foundation): **Completed**
- Stage 2 (Core Rules & PGN): **Completed**
- Stage 3 (Board UI & Interactivity): **Completed**
- Stage 4 (Engine Layer): **Completed**

## Handoff (2026-09-29)
- Fixed all 9 ESLint errors in apps/web (prefer-const in MoveList.tsx, chessStore.ts, board.spec.ts; removed require() imports from board.spec.ts).
- Fixed architecture violation: ChessBoard.tsx now calls position.legalMovesVerbose() instead of (position as any).chess internals.
- Added legalMovesVerbose() to ChessPosition in packages/core.
- Removed debug console.log from chessStore.ts.
- Created docs/HANDOFF.md with honest per-stage state and open problems.
- Final state: pnpm lint exit 0, pnpm typecheck exit 0, pnpm test 8 Playwright pass, pnpm test:ref 52 Vitest pass.
