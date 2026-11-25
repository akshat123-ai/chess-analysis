<!-- refreshed: 2026-11-25 -->
# Coding Conventions

**Analysis Date:** 2026-11-25

## Languages

**Primary:**
- TypeScript 5.6.3 - All source code (`packages/**/src/**`, `apps/**/src/**`, `scripts/**`)

**Secondary:**
- JavaScript (ES modules) - Build scripts, configuration files (`scripts/*.mjs`, `*.config.mjs`)

## Runtime

**Environment:**
- Node.js 22.x (for packages, scripts, server)
- Browser (for web app - Next.js 16.4 with React 19)

**Package Manager:**
- pnpm 9.x (workspace)
- Lockfile: `pnpm-lock.yaml` present

## Frameworks

**Core:**
- Next.js 16.4 (App Router) - Web application (`apps/web`)
- Fastify - Server API (`apps/server`)
- Zustand 5.x - State management (`apps/web/src/store/chessStore.ts`)
- chess.js 1.4.0 - Chess logic (`packages/core`)
- chessops 0.15.1 - Chess operations (`packages/core`)

**Testing:**
- Vitest 5.0.2 - Unit/integration testing (`packages/core`, `packages/engine`, `apps/server`, `apps/web`)
- Playwright 1.63.0 - E2E testing (`apps/web`)
- fast-check 4.10.2 - Property-based testing (`packages/core/test/property.test.ts`)

**Build/Dev:**
- TypeScript 5.6.3 - Type checking and compilation
- tsup 8.5.1 - Bundling (`packages/core`)
- tsx 4.23.15 - TypeScript execution for scripts
- ts-node 10.9.2 - TypeScript execution

## Key Dependencies

**Critical:**
- `@chess/core` - Core chess logic (workspace package)
- `@chess/engine` - Engine orchestration (workspace package)
- `chess.js` - Underlying chess rules engine
- `zustand` - Global state management in web app
- `@mliebelt/pgn-parser` - PGN parsing

**Infrastructure:**
- `@fastify/helmet` - Security headers
- `@fastify/rate-limit` - Rate limiting
- `zod` - Schema validation
- `lucide-react` - Icons
- `tailwindcss` 4.3.3 - Styling

## Configuration

**Environment:**
- No `.env` files committed (example: `docker-compose.override.example.yml`)
- Config via environment variables (see `apps/server/src/config.ts`)
- Key env vars: `PORT`, `HOST`, `DEEP_ANALYSIS_DEPTH`, `MAX_DEPTH_CAP`, `CORS_ORIGINS`, `ENGINE_PATH`, `ENGINE_THREADS`, `ENGINE_HASH_MB`, `ENABLE_WASM_ENGINE`, `WASM_ENGINE_URL`

**Build:**
- `tsconfig.base.json` - Base TypeScript config (strict mode, ES modules, path aliases)
- `eslint.config.mjs` - ESLint flat config with TypeScript ESLint
- `vitest.config.mts` / `vitest.config.mjs` - Per-package test config
- `package.json` - Scripts and dependencies

## Platform Requirements

**Development:**
- Node.js 22+
- pnpm 9+
- Stockfish binary (downloaded via `pnpm engine:download`)

**Production:**
- Docker (multi-stage build via `docker-compose.yml`)
- Nginx reverse proxy (`docker/nginx.conf`)
- Stockfish binary available at `ENGINE_PATH`

## Naming Patterns

**Files:**
- React components: PascalCase (`ChessBoard.tsx`, `PromotionDialog.tsx`)
- Source modules: camelCase (`position.ts`, `fen.ts`, `ui-helpers.ts`)
- Test files: `.test.ts` (vitest), `.spec.ts` (Playwright)
- Scripts: kebab-case (`download-engine.mjs`, `check-test-counts.mjs`)

**Functions:**
- camelCase: `validateFen`, `parseFen`, `normalizeFen`, `applyMove`, `legalMoves`
- Boolean predicates: `isCheck`, `isCheckmate`, `isDraw`, `isStalemate`
- Factory methods: `fromStart`, `fromFen`, `createClassificationConfig`

**Variables:**
- camelCase: `fenStr`, `currentPath`, `analysisProgress`, `playMode`
- Constants: UPPER_SNAKE_CASE (`START_FEN`, `FILES`, `RANKS`)
- Private class fields: `#chess`, `#chess` (private fields)

**Types:**
- PascalCase: `ChessPosition`, `AnalysisResult`, `EngineEval`, `LegalTarget`
- Type aliases: PascalCase (`PieceSymbol`, `Color`, `Square`, `Board`)
- Interfaces: PascalCase (`AnalysisLimits`, `AnalysisRequest`, `ChessEngine`)

**Classes:**
- PascalCase: `ChessPosition`, `ChessError`, `InvalidFenError`, `AnalysisCache`, `EnginePool`, `AnalysisOrchestrator`

## Code Style

**Formatting:**
- Prettier (default config, no `.prettierrc` file found)
- Run via `pnpm format` → `prettier --write "**/*.{ts,tsx,js,jsx,json,md}"`

**Linting:**
- ESLint 10.x with `typescript-eslint` 8.x
- Config: `eslint.config.mjs`
- Rules:
  - `@typescript-eslint/no-explicit-any: error` (strict)
  - `@typescript-eslint/no-unused-vars: off`
  - `no-undef: off`
  - Test files (`**/test/**`, `**/*.test.*`, `**/*.spec.*`, `**/scripts/**`): `@typescript-eslint/no-explicit-any: off`

**TypeScript:**
- Strict mode: `true`
- Target: `es2022`
- Module: `esnext`
- Module resolution: `bundler`
- Path aliases: `@chess/core` → `packages/core/src`

## Import Organization

**Order (observed):**
1. External imports (packages)
2. Internal workspace imports (`@chess/core`, `@chess/engine`)
3. Relative imports (`../src/...`, `./...`)

```typescript
// External
import { create } from 'zustand';
import { Chess, Square as ChessSquare } from 'chess.js';

// Workspace
import { ChessPosition, LegalTarget } from '@chess/core';
import type { WasmStockfishEngine } from '@chess/engine/wasm';

// Relative
import { getApiBaseUrl } from '../utils/apiUrl';
```

**Path Aliases:**
- `@chess/core` → `packages/core/src` (defined in `tsconfig.base.json`)

## Error Handling

**Patterns:**
- Custom error classes extending `ChessError` with stable `code` property
- Error codes: `INVALID_FEN`, `INVALID_PGN`, `ILLEGAL_MOVE`, `UNSUPPORTED_VARIANT`
- Thrown errors are caught and converted to HTTP responses (server) or UI errors (web)

```typescript
// packages/core/src/errors.ts
export class ChessError extends Error {
  constructor(public code: string, message: string) {
    super(message);
    this.name = 'ChessError';
  }
}

export class InvalidFenError extends ChessError {
  constructor(message: string) {
    super('INVALID_FEN', message);
  }
}
```

**Validation:**
- Zod schemas for API input validation (`apps/server/src/app.ts`)
- `validateFen()` throws `InvalidFenError` on invalid FEN
- Fastify error handler with structured error responses

## Logging

**Framework:** 
- Fastify built-in logger (pino) for server
- Browser console for web app
- Structured logging with redaction for production (`PRODUCTION_LOGGER_REDACT`)

**Patterns:**
- Server: `app.log.info()`, `app.log.error()`, `app.log.warn()`
- Web: `console.log()`, `console.error()` (captured by Playwright console guard in tests)
- Error reporter utility (`apps/server/src/errorReporter.ts`) for Sentry-like capture

## Comments

**When to Comment:**
- JSDoc for public APIs (`AnalysisResult`, `ChessEngine` interface)
- Complex algorithms (normalizedFen, position counting)
- Non-obvious business logic (classification rules, material calculation)

**JSDoc/TSDoc:**
- Used for exported types and interfaces
- Example from `packages/core/src/types/index.ts`:
```typescript
export interface EngineEval {
  /**
   * Evaluated score. Always from White's perspective.
   */
  kind: 'cp' | 'mate';
  value: number;
  // ...
}
```

## Function Design

**Size:** Small, single-responsibility functions preferred
- Factory methods: `ChessPosition.fromStart()`, `ChessPosition.fromFen()`
- Pure functions: `calculateMaterial()`, `normalizeFen()`, `validateFen()`

**Parameters:**
- Options objects for complex inputs: `analyze(fen, limits, options?)`
- Destructuring for clarity: `({ depth, movetime, nodes }: AnalysisLimits)`

**Return Values:**
- Rich objects over primitives: `applyMove()` returns `{ position, san, uci }`
- Null/undefined for not found: `pieceAt()` returns `Piece | undefined`

## Module Design

**Exports:**
- Barrel file pattern: `packages/core/src/index.ts` re-exports all modules
- Named exports for everything (no default exports observed)

**Barrel Files:**
- `packages/core/src/index.ts` - Main entry point
- `packages/engine/src/index.ts` - Engine exports
- `apps/web/src/store/chessStore.ts` - Store with types and actions

---

*Convention analysis: 2026-11-25*