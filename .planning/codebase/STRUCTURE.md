# Codebase Structure

**Analysis Date:** 2026-11-25

## Directory Layout

```
chess engine/
├── .planning/              # GSD planning artifacts (generated)
├── apps/
│   ├── server/             # Fastify backend API
│   │   ├── src/
│   │   │   ├── index.ts           # Entry point, bootstrap
│   │   │   ├── app.ts             # Fastify app, routes, wiring
│   │   │   ├── config.ts          # Zod-validated environment config
│   │   │   ├── jobStore.ts        # In-memory job state + SSE
│   │   │   ├── metrics.ts         # Prometheus metrics
│   │   │   ├── errorReporter.ts   # Structured error capture
│   │   │   ├── routes/
│   │   │   │   ├── analyze.ts     # POST /api/analyze-position, /api/analyze-game
│   │   │   │   ├── import.ts      # POST /api/import (Lichess/Chess.com)
│   │   │   │   └── play.ts        # POST /api/play/move
│   │   │   └── importers/
│   │   │       ├── lichess.ts     # Lichess API game fetcher
│   │   │       └── chesscom.ts    # Chess.com API game fetcher
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── web/                # Next.js 16 frontend
│       ├── src/
│       │   ├── app/
│       │   │   ├── page.tsx       # Main page (client component)
│       │   │   ├── layout.tsx     # Root layout, providers
│       │   │   └── globals.css    # Global styles, CSS variables
│       │   ├── components/
│       │   │   ├── ChessBoard.tsx         # Interactive board (chessboardjsx)
│       │   │   ├── EvalBar.tsx            # Horizontal eval bar with win%
│       │   │   ├── EvalGraph.tsx          # SVG eval graph
│       │   │   ├── LinesPanel.tsx         # Engine lines (multipv)
│       │   │   ├── SummaryPanel.tsx       # Game classification summary
│       │   │   ├── EngineControls.tsx     # Engine source, depth, start/stop
│       │   │   ├── MoveList.tsx           # Vertical move list with variations
│       │   │   ├── PositionDetailsPanel.tsx  # FEN, turn, check, castling
│       │   │   ├── GameInputs.tsx         # PGN/FEN input, fixtures
│       │   │   ├── ImportTab.tsx          # Lichess/Chess.com import UI
│       │   │   ├── PlayPanel.tsx          # Play vs engine UI
│       │   │   ├── AnalysisPanel.tsx      # Full game analysis results
│       │   │   ├── BoardEditor.tsx        # Position setup board
│       │   │   ├── MultiGamePicker.tsx    # Switch between loaded games
│       │   │   ├── ErrorBanner.tsx        # Error toast display
│       │   │   ├── LoadingSpinner.tsx
│       │   │   └── TabNav.tsx             # Top navigation tabs
│       │   ├── store/
│       │   │   └── chessStore.ts          # Zustand global state
│       │   ├── styles/
│       │   │   └── globals.css            # Component styles, CSS variables
│       │   ├── types/
│       │   │   └── index.ts               # Client-only types (UI state)
│       │   └── utils/
│       │       ├── apiUrl.ts              # Server URL resolution
│       │       ├── fen.ts                 # FEN helpers
│       │       └── pgn.ts                 # PGN helpers
│       ├── package.json
│       ├── tsconfig.json
│       ├── next.config.ts
│       ├── tailwind.config.ts
│       └── postcss.config.mjs
├── packages/
│   ├── core/               # Pure chess domain logic (no engine, no I/O)
│   │   ├── src/
│   │   │   ├── index.ts              # Barrel exports
│   │   │   ├── position.ts           # ChessPosition class (wraps chess.js)
│   │   │   ├── gametree.ts           # GameTree, PlyNode types
│   │   │   ├── pgn.ts                # PGN parsing (via @mliebelt/pgn-parser)
│   │   │   ├── analysis.ts           # Position extraction for analysis
│   │   │   ├── evaluation.ts         # Terminal eval, cp/mate conversions
│   │   │   ├── cache.ts              # AnalysisCache (LRU, FEN+depth keyed)
│   │   │   ├── tree-utils.ts         # Path nav, addMove, positionCounts
│   │   │   ├── material.ts           # Material counting, piece values
│   │   │   ├── ui-helpers.ts         # Board helpers, SAN/PV conversion
│   │   │   ├── fen.ts                # FEN normalization, validation
│   │   │   ├── errors.ts             # Domain errors (InvalidFen, IllegalMove)
│   │   │   ├── types/
│   │   │   │   └── index.ts          # Core type definitions
│   │   │   └── classification/
│   │   │       ├── index.ts          # Barrel exports
│   │   │       ├── classify.ts       # Classification engine (win%, cp, flags)
│   │   │       ├── constants.ts      # Thresholds, piece values
│   │   │       └── types.ts          # Classification types (MoveClassification, etc.)
│   │   ├── test/
│   │   │   ├── position.test.ts
│   │   │   ├── gametree.test.ts
│   │   │   ├── analysis.test.ts
│   │   │   ├── classification.test.ts
│   │   │   ├── cache.test.ts
│   │   │   └── tree-utils.test.ts
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── engine/             # Engine abstraction, pooling, WASM
│       ├── src/
│       │   ├── index.ts              # Barrel exports
│       │   ├── pool.ts               # EnginePool (worker pool, queue, retries)
│       │   ├── native.ts             # NativeStockfishEngine (Node child_process)
│       │   ├── wasm.ts               # WasmStockfishEngine (browser WASM)
│       │   ├── orchestrator.ts       # AnalysisOrchestrator (two-pass)
│       │   └── uci.ts                # UCI option types
│       ├── test/
│       │   ├── orchestrator.test.ts
│       │   └── pool.test.ts
│       ├── package.json
│       └── tsconfig.json
├── pnpm-workspace.yaml     # Workspace config (packages/*, apps/*)
├── package.json            # Root scripts (dev, build, test, lint)
├── tsconfig.base.json      # Base TypeScript config
├── .eslintrc.cjs           # ESLint config (flat)
├── .prettierrc             # Prettier config
├── vitest.config.ts        # Vitest config
├── turbo.json              # Turborepo config (if used)
└── README.md
```

## Directory Purposes

### Root (`chess engine/`)

- **Purpose**: Monorepo root, workspace configuration, shared tooling
- **Contains**: `pnpm-workspace.yaml`, `package.json` (root scripts), `tsconfig.base.json`, `.eslintrc.cjs`, `.prettierrc`, `vitest.config.ts`
- **Key files**: `pnpm-workspace.yaml` defines workspace packages; `package.json` has `dev`, `build`, `test`, `lint` scripts

### `packages/core/`

- **Purpose**: Pure chess domain logic — no I/O, no engine dependencies, no React
- **Contains**: ChessPosition, GameTree, PGN parsing, analysis position extraction, classification, evaluation, cache, tree utilities, material, UI helpers, FEN handling, errors, types
- **Key files**: 
  - `src/index.ts` — Barrel export for all public API
  - `src/position.ts` — `ChessPosition` class (core domain model)
  - `src/gametree.ts` — `GameTree`, `PlyNode` types and builders
  - `src/classification/classify.ts` — Classification engine (Lichess-style)
  - `src/cache.ts` — `AnalysisCache` (LRU for engine results)

### `packages/engine/`

- **Purpose**: Engine abstraction layer — pooling, orchestration, dual native/WASM support
- **Contains**: EnginePool, NativeStockfishEngine, WasmStockfishEngine, AnalysisOrchestrator, UCI types
- **Key files**:
  - `src/index.ts` — Barrel export
  - `src/pool.ts` — `EnginePool` implements `ChessEngine` interface
  - `src/native.ts` — `NativeStockfishEngine` (Node child_process, UCI)
  - `src/wasm.ts` — `WasmStockfishEngine` (browser WASM, dynamic import)
  - `src/orchestrator.ts` — Two-pass analysis with swing ordering

### `apps/server/`

- **Purpose**: Fastify HTTP API — job management, SSE streaming, observability
- **Contains**: Fastify app, routes, job store, metrics, error reporting, importers, config
- **Key files**:
  - `src/index.ts` — Bootstrap, graceful shutdown
  - `src/app.ts` — Fastify setup, all routes, pool/orchestrator/jobStore wiring
  - `src/config.ts` — Zod-validated environment configuration
  - `src/jobStore.ts` — In-memory job state with SSE event emission
  - `src/routes/analyze.ts` — Single position & game analysis endpoints
  - `src/routes/import.ts` — Lichess/Chess.com game import
  - `src/routes/play.ts` — Play vs engine endpoint

### `apps/web/`

- **Purpose**: Next.js 16 React frontend — board, analysis viz, play mode
- **Contains**: App router pages, React components, Zustand store, styles, utils
- **Key files**:
  - `src/app/page.tsx` — Main page component (client-side)
  - `src/store/chessStore.ts` — Zustand store (all client state + actions)
  - `src/components/ChessBoard.tsx` — Interactive board (chessboardjsx)
  - `src/components/EvalGraph.tsx` — SVG evaluation graph
  - `src/components/LinesPanel.tsx` — Engine lines with classification
  - `src/components/SummaryPanel.tsx` — Game classification summary
  - `src/utils/apiUrl.ts` — Server URL resolution (env/production)

## Key File Locations

**Entry Points:**
- `apps/server/src/index.ts` — Server bootstrap
- `apps/web/src/app/page.tsx` — Web app entry (Next.js App Router)
- `packages/core/src/index.ts` — Core package exports
- `packages/engine/src/index.ts` — Engine package exports

**Configuration:**
- `pnpm-workspace.yaml` — Workspace package globs
- `tsconfig.base.json` — Base TS config (composite, references)
- `apps/server/src/config.ts` — Server env validation (Zod)
- `apps/web/next.config.ts` — Next.js config
- `apps/web/tailwind.config.ts` — Tailwind 4 config

**Core Logic:**
- `packages/core/src/position.ts` — ChessPosition (domain model)
- `packages/core/src/gametree.ts` — GameTree, PlyNode
- `packages/core/src/classification/classify.ts` — Move classification
- `packages/core/src/analysis.ts` — Position extraction for analysis
- `packages/core/src/cache.ts` — AnalysisCache

**Engine Orchestration:**
- `packages/engine/src/pool.ts` — EnginePool (worker management)
- `packages/engine/src/orchestrator.ts` — Two-pass analysis
- `packages/engine/src/native.ts` — Native Stockfish wrapper

**Server API:**
- `apps/server/src/app.ts` — Fastify app, routes, wiring
- `apps/server/src/jobStore.ts` — Job state + SSE
- `apps/server/src/routes/analyze.ts` — Analysis endpoints

**Client State & UI:**
- `apps/web/src/store/chessStore.ts` — Zustand store (single source of truth)
- `apps/web/src/components/ChessBoard.tsx` — Board component
- `apps/web/src/components/EvalGraph.tsx` — Evaluation visualization

## Naming Conventions

**Files:**
- TypeScript: `kebab-case.ts` for modules, `PascalCase.tsx` for React components
- Tests: `*.test.ts` co-located in `test/` directories
- Config: `*.config.ts` / `*.config.mjs` / `*.json`

**Directories:**
- `kebab-case` for all directories
- Packages: `packages/<name>/`
- Apps: `apps/<name>/`

**Exports:**
- Barrel files: `index.ts` re-exports all public API
- Named exports preferred; default exports only for React components

**Types:**
- Interfaces: `PascalCase` (e.g., `ChessPosition`, `AnalysisResult`)
- Type aliases: `PascalCase` (e.g., `GameTree`, `MoveClassification`)
- Enums: `PascalCase` (e.g., `ClassificationFlag`)

**Variables/Functions:**
- `camelCase` for variables, functions, methods
- `UPPER_SNAKE_CASE` for constants (e.g., `DEFAULT_DEPTH`, `MATE_SCORE`)

## Where to Add New Code

**New Core Chess Logic:**
- Implementation: `packages/core/src/<feature>.ts`
- Types: `packages/core/src/types/index.ts` or dedicated `types/<feature>.ts`
- Tests: `packages/core/test/<feature>.test.ts`
- Export: Add to `packages/core/src/index.ts`

**New Engine Feature:**
- Implementation: `packages/engine/src/<feature>.ts`
- Tests: `packages/engine/test/<feature>.test.ts`
- Export: Add to `packages/engine/src/index.ts`

**New Server Endpoint:**
- Route: `apps/server/src/routes/<feature>.ts`
- Register in `apps/server/src/app.ts` (import and `fastify.register()`)
- Validation schemas in route file (Zod)
- Tests: `apps/server/test/` (if exists)

**New Client Component:**
- Component: `apps/web/src/components/<ComponentName>.tsx`
- Styles: Co-located CSS in `styles/` or inline Tailwind
- Store updates: Add actions/selectors to `apps/web/src/store/chessStore.ts`
- Types: `apps/web/src/types/index.ts` (client-only UI types)

**New Shared Type:**
- Domain type: `packages/core/src/types/index.ts`
- Engine type: `packages/engine/src/uci.ts` or new file
- Client-only type: `apps/web/src/types/index.ts`

**New Analysis/Classification Feature:**
- Core logic: `packages/core/src/classification/<feature>.ts`
- Constants: `packages/core/src/classification/constants.ts`
- Types: `packages/core/src/classification/types.ts`
- Export: `packages/core/src/classification/index.ts`

## Special Directories

**`.planning/`:**
- Purpose: GSD planning artifacts (phase plans, specs, codebase maps)
- Generated: Yes (by GSD commands)
- Committed: Yes (project documentation)

**`apps/web/.next/`:**
- Purpose: Next.js build output
- Generated: Yes
- Committed: No (in `.gitignore`)

**`apps/server/dist/`, `packages/*/dist/`:**
- Purpose: TypeScript compilation output
- Generated: Yes (by `pnpm build`)
- Committed: No (in `.gitignore`)

**`node_modules/`:**
- Purpose: Dependencies
- Generated: Yes (by `pnpm install`)
- Committed: No

**`engines/` (referenced in config):**
- Purpose: Stockfish binary location (server expects `engines/stockfish/stockfish.exe` on Windows)
- Generated: No (manual download)
- Committed: No (large binary)

---

*Structure analysis: 2026-11-25*