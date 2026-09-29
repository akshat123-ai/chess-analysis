# Agent Handoff Document

Generated: 2026-09-29 for session transition.

---

## 1. Project Summary

We are building a **web-based chess analysis application** that lets users:
- Import games via PGN paste/upload, FEN entry, or manual board setup
- Replay games on an interactive board
- Evaluate every position with Stockfish (WASM in browser, native process on server)
- Classify each move (Best, Excellent, Good, Inaccuracy, Mistake, Blunder, Missed Win, Great, Brilliant)
- Display eval bar, eval graph, principal variations, candidate moves, depth, accuracy statistics, and mistake navigation

### Tech Stack (actual packages in the repo, not aspirational)

| Layer | Package | Version |
|---|---|---|
| Monorepo | pnpm workspaces | 12.6.0 |
| Language | TypeScript | 5.6.3 (root), 7.0.2 (packages) |
| Chess rules | chess.js (via @chess/core) | ^1.4.0 |
| PGN parsing | @mliebelt/pgn-parser | ^1.4.19 |
| Property testing | fast-check | ^4.10.2 |
| Frontend | Next.js | 16.3.6 |
| Frontend framework | React | ^19.0.0 |
| State management | Zustand | ^5.0.15 |
| CSS | Tailwind CSS | 4.3.3 |
| Server | Fastify | 5.12.5 |
| Validation | Zod | ^3.23.0 |
| E2E testing | Playwright | 1.63.0 |
| Unit testing | Vitest | 5.0.2 |
| Runtime | Node.js | v24.15.0 |
| OS | Windows (PowerShell) | - |

### Monorepo Layout

```
d:\app\chess engine\
  packages/
    core/    <- @chess/core (chess logic, FEN, PGN, GameTree)
    engine/  <- @chess/engine (stub only, not implemented)
  apps/
    web/     <- @chess/web (Next.js frontend)
    server/  <- @chess/server (Fastify, health route only)
  tests/
    reference/
      fixtures.json  <- perft + reference fixtures
  docs/
  scratch/   <- throwaway investigation scripts
```

---

## 2. Non-Negotiable Rules

1. Never hand-write chess rules. All legality delegates to chess.js through @chess/core.
2. @chess/core is the single source of truth for chess state. UI and server never import chess.js directly.
3. apps/web must contain zero chess-rule logic.
4. The engine sits behind a ChessEngine interface (not yet built). All evals are White-perspective.
5. Repetition is tracked per line via positionCountsForPath, never derived from a single FEN.
6. terminal vs claimableDraw split: threefold/50-move are claimableDraw; fivefold/75-move are forced terminal.
7. No overengineering: no database, no ML models, no Kubernetes.
8. Never claim the software is bug-free.

---

## 3. Current State by Stage

### Stage 1: DONE
- pnpm install, lint, typecheck, build all exit 0.
- Workspace, TypeScript strict mode, ESLint, Prettier, Vitest all configured.
- No scaffold.js remains.

### Stage 2: DONE
- pnpm test: 52 Vitest tests pass across 12 files.
- pnpm test:ref: all 5 perft positions pass at all required depths.
- Features: ChessPosition, FEN validation, PGN multi-game parse, GameTree, terminal state, repetition logic, error codes (INVALID_FEN, INVALID_PGN, ILLEGAL_MOVE, UNSUPPORTED_VARIANT), PGN error message format.
- Reference fixtures: Fischer-Spassky Game 6, Synthetic Long Game (272 plies, labelled synthetic).

Verified perft counts:
- Start depth 1-4: 20, 400, 8902, 197281
- Kiwipete depth 1-3: 48, 2039, 97862
- Position 3 depth 1-5: 14, 191, 2812, 43238, 674624
- Position 4 depth 1-3: 6, 264, 9467
- Position 5 depth 1-3: 44, 1486, 62379

### Stage 3: DONE (with caveats - see Section 4)
- 8 Playwright tests pass.
- Components: ChessBoard (drag/drop, highlights, promotion, flip), GameInputs (PGN/FEN load), MoveList (keyboard nav), BoardEditor, MultiGamePicker, PromotionDialog.
- Architecture violation fixed: ChessBoard now uses position.legalMovesVerbose() instead of (position as any).chess.

Playwright tests that exist:
- 1000-ply game performance (actually 272 plies)
- Board loads and initial position is correct
- Castling - king-side castling from starting PGN
- En passant - en passant capture visually removes pawn
- Promotion - pawn promotion to queen
- Illegal move attempt snaps back with visible message
- (2 more smoke/interaction tests)

Items NOT covered by automated tests (implemented but no test):
- Board flip, last-move highlight, check highlight, legal-move indicators
- Game-over display, draw-can-be-claimed notice
- Keyboard navigation (ArrowLeft/Right/Home/End)
- 360px viewport layout
- PGN paste/file upload/drag-drop into GameInputs
- FEN entry validation feedback
- Board editor interaction
- Multi-game picker interaction
- FEN/PGN export copy buttons
- No Vitest component tests written

STAGE3_CHECKLIST.md status is out of sync (items 4-10 marked NOT STARTED but tests exist).

---

## 4. Known Bugs and Open Problems

1. console.log left in chessStore.ts line 101: "addMove returned:" - should be removed.
2. STAGE3_CHECKLIST.md is out of sync - items 4-10 marked NOT STARTED but have Playwright tests.
3. The 1000-ply test actually navigates 272 plies. Test name is misleading.
4. 404 errors in browser logs during every Playwright test (favicon/static asset not found). Not failing tests.
5. apps/web Vitest setup exists but no component tests have been written.
6. scratch/ directory has committed .js investigation scripts.
7. packages/core/test.ts at package root has unclear purpose - should be audited.
8. packages/core/test/perf.ts is a standalone script (npx tsx), not a Vitest test.
9. @chess/engine package is a stub with no implementation.
10. apps/web must be rebuilt after any core change (Next.js uses dist/). This is a workflow footgun.

---

## 5. Key Design Decisions

- Repetition key: {piece placement} {side to move} {castling rights} {en passant if legal capture exists else -}
- terminal vs claimableDraw: see rules above
- Error codes: stable .code strings on each error class
- GameTree uses children[] arrays for variations; mainline is children[0]
- currentPath is an array of child indices into the tree
- addMove() returns new children array (immutable); store rebuilds path
- apps/web consumes @chess/core from dist/ - must rebuild core before testing web

---

## 6. How to Run Everything

Windows PowerShell. Use ; as separator not &&. Quote paths with spaces.

```powershell
cd "d:\app\chess engine"
pnpm install --frozen-lockfile   # install
pnpm lint                        # lint (must exit 0)
pnpm typecheck                   # typecheck (must exit 0)
pnpm test                        # Vitest (core/engine/server) + Playwright (web)
pnpm test:ref                    # reference tests (perft + fixtures)
pnpm build                       # build all packages (required before Playwright)
cd apps/web ; npx playwright test # E2E only
npx tsx@latest packages/core/test/perf.ts  # performance benchmark
```

---

## 7. Working Style Required

- Begin each stage by re-validating the previous stage before implementing anything new.
- Report must answer the exact numbered checklist given, with raw command output or test names.
- Do not weaken or bypass tests. Do not use "as any" to circumvent type checks.
- Do not mark anything DONE without a passing test or command output you actually ran.
- git add . ; git commit at end of each stage. No git push (no remote).
- PowerShell: use ; not &&.
- When given a numbered checklist, answer every item in order with evidence.

---

## 8. Remaining Roadmap

- Finish Stage 3: complete every open item in docs/STAGE3_CHECKLIST.md with real Playwright tests (by test ID, not pixel coordinates).
- Stage 4: engine layer. Verify current Stockfish release and stockfish npm WASM package first. Build UCI client, NativeStockfishEngine (child process), WasmStockfishEngine (Web Worker), engine pool with queue/timeouts/crash recovery/cancellation, eval normalization to White perspective at adapter boundary only, server endpoint for single-position analysis.
- Stage 5: analysis pipeline with job orchestrator, unique-FEN dedup, LRU cache keyed by normalized FEN + engine + depth, SSE progress, cancellation, quick pass then deep pass, concurrency limits.
- Stage 6: move classification and statistics using win-probability loss (check Lichess lila source for formulas), mate handling, forced-move and already-decided rules, low-depth downgrades, accuracy, critical moments, mirrored-game symmetry tests.
- Stage 7: analysis UI (eval bar, eval graph, best-move arrow, PV, candidate moves, classification icons, summary, mistake navigation, engine controls).
- Stage 8: Lichess and Chess.com import (re-verify API terms and rate limits first) and security hardening.
- Stage 9: performance profiling, Docker, logging, metrics, documentation.
- Stage 10: full-system audit and stabilization with a concrete numbered procedure.

---

## 9. Environment Notes

- OS: Windows (PowerShell)
- Node.js: v24.15.0
- pnpm: 12.6.0
- Machine: user laptop, CPU only
- Workspace: d:\app\chess engine (space in path - always quote in scripts)
- Git remote: none - do not push
