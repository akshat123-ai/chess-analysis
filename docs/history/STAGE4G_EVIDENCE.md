# Stage 4G Evidence

## H2: Test Audit — All test files present

git ls-files packages/engine/test:
  packages/engine/test/integration.test.ts
  packages/engine/test/native.test.ts
  packages/engine/test/placeholder.test.ts
  packages/engine/test/pool.test.ts
  packages/engine/test/uci.test.ts

All 5 present. No measure.test.ts. vitest.config.ts renamed to vitest.config.mts (fixes ESM warning).

apps/web/package.json test scripts fixed:
  "test": "pnpm run test:unit && pnpm run test:e2e"
  "test:unit": "vitest run"
  "test:e2e": "playwright test"

## H3: matedSide field — JSON-safe mate sign

EngineEval now has: matedSide?: 'w' | 'b'
terminalEvalWhitePerspective(pos: ChessPosition) — injects pos, no external isWhiteTurn arg.
Checkmate returns value:0, matedSide:'w'|'b'. Survives JSON.stringify.
All callers (native.ts, wasm.ts, app.ts) updated.

## H4: mateIn2 fixture renamed to mateIn1

Stockfish 19 on original FEN: score mate 1 pv h5f7 (Scholar mate = mate in 1, not 2).
tests/reference/engine-positions.json: "mateIn2" -> "mateIn1".
STOCKFISH_PATH in integration.test.ts fixed: engines/stockfish/stockfish-windows-x86-64-universal.exe

## Full test suite (core + engine + server + web:unit)

pnpm --filter @chess/core test:
  Test Files  12 passed (12)
  Tests  53 passed (53)

pnpm --filter @chess/engine test:
  Test Files  5 passed (5)
  Tests  29 passed (29)
  (no Vite ESM warning after vitest.config.mts rename)

pnpm --filter @chess/server test:
  Test Files  2 passed (2)
  Tests  11 passed (11)

pnpm --filter @chess/web test:unit:
  Test Files  4 passed (4)
  Tests  13 passed (13)

## git status after test runs — docs/ unchanged

On branch master
Changes to be committed:
  deleted:    agreement.log

Changes not staged for commit:
  modified:   .gitignore
  modified:   apps/server/src/app.ts
  modified:   apps/web/package.json
  modified:   apps/web/src/components/EngineDebugPanel.tsx
  modified:   packages/core/src/evaluation.ts
  modified:   packages/core/src/types/index.ts
  modified:   packages/engine/src/native.ts
  modified:   packages/engine/src/wasm.ts
  modified:   packages/engine/test/integration.test.ts
  deleted:    packages/engine/vitest.config.ts
  modified:   scripts/e7-agreement.mjs
  modified:   tests/reference/engine-positions.json
  modified:   uci.log

Untracked files:
  agreement.log
  docs/STAGE4F_EVIDENCE.md
  packages/engine/vitest.config.mts
  scripts/verify-mate2.mjs

docs/ — NO tracked file modified by test runs.

## Remaining: H5, H6, H7 not yet done
- H5: ENGINE_PERFORMANCE.md with real hardware metrics
- H6: ESLint scope to test/ and scripts/
- H7: Clean install + build + test + lint + commit
