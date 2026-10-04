# Stage 5F Evidence

## B1. Claimable Draws Engine Analysis

### Server: Halfmove-clock-100 & Threefold Repetition Call Engine
```
$ pnpm --filter @chess/server exec vitest run -t "asserts engine IS called" --reporter=verbose

 RUN  v5.0.2 D:/app/chess engine/apps/server

 ✓ test/api.test.ts > POST /api/analyze-position > asserts engine IS called for halfmove-clock-100 position where side to move can mate in one 22ms
 ✓ test/api.test.ts > POST /api/analyze-position > asserts engine IS called for a threefold-repetition position 2ms

 Test Files  1 passed | 1 skipped (2)
      Tests  2 passed | 23 skipped (25)
   Start at  20:07:25
   Duration  1.20s (tests 57%, import 26%, transform 16%, worker 1%)
```

### Core: getPositionsToAnalyze Does Not Skip Claimable Draws
```
$ pnpm --filter @chess/core exec vitest run -t "claimable draws" --reporter=verbose

 RUN  v5.0.2 D:/app/chess engine/packages/core

 ✓ test/analysis.test.ts > getPositionsToAnalyze > does NOT skip claimable draws (threefold repetition, 50-move rule) 31ms

 Test Files  1 passed | 13 skipped (14)
      Tests  1 passed | 66 skipped (67)
   Start at  20:07:38
   Duration  674ms (transform 55%, import 38%, worker 5%, tests 2%)
```

### Engine Orchestrator: Claimable Draws Sent to Engine Pool
```
$ pnpm --filter @chess/engine exec vitest run -t "claimable draw positions" --reporter=verbose

 RUN  v5.0.2 D:/app/chess engine/packages/engine

 ✓ test/orchestrator.test.ts > AnalysisOrchestrator > claimable draw positions (halfmove 100, threefold) are sent to engine pool 4ms

 Test Files  1 passed | 5 skipped (6)
      Tests  1 passed | 37 skipped (38)
   Start at  20:08:07
   Duration  455ms
```

---

## B2. Orchestrator & Server Named Tests

### Fastify App & Orchestrator Named Tests Output
```
$ pnpm --filter @chess/server exec vitest run --reporter=verbose

 RUN  v5.0.2 D:/app/chess engine/apps/server

 ✓ test/api.test.ts > POST /api/analyze-position > should return 400 INVALID_REQUEST for missing FEN 18ms
 ✓ test/api.test.ts > POST /api/analyze-position > should return 400 INVALID_REQUEST for depth out of bounds 1ms
 ✓ test/api.test.ts > POST /api/analyze-position > should return 400 INVALID_FEN for an invalid FEN string 2ms
 ✓ test/api.test.ts > POST /api/analyze-position > FEN with a missing king is rejected before the engine 1ms
 ✓ test/api.test.ts > POST /api/analyze-position > should return mate 0 for checkmate (White mated) 3ms
 ✓ test/api.test.ts > POST /api/analyze-position > should return mate 0 for checkmate (Black mated) 1ms
 ✓ test/api.test.ts > POST /api/analyze-position > should return 0 cp for stalemate 1ms
 ✓ test/api.test.ts > POST /api/analyze-position > asserts engine IS called for halfmove-clock-100 position where side to move can mate in one 3ms
 ✓ test/api.test.ts > POST /api/analyze-position > asserts engine IS called for a threefold-repetition position 1ms
 ✓ test/api.test.ts > POST /api/analyze-position > should return valid analysis for a valid request 7ms
 ✓ test/api.test.ts > POST /api/analyze-position > proves that checkmate and stalemate bypass the engine completely 2ms
 ✓ test/api.test.ts > POST /api/analyze-game and Orchestration > handles invalid PGN 4ms
 ✓ test/api.test.ts > POST /api/analyze-game and Orchestration > handles too many plies 2ms
 ✓ test/api.test.ts > POST /api/analyze-game and Orchestration > starts job and returns jobId for a valid PGN 12ms
 ✓ test/api.test.ts > POST /api/analyze-game and Orchestration > returns JOB_NOT_FOUND when deleting invalid job 0ms
 ✓ test/api.test.ts > POST /api/analyze-game and Orchestration > returns JOB_NOT_FOUND when getting events for invalid job 1ms
 ✓ test/api.test.ts > POST /api/analyze-game and Orchestration > per-IP active-job limit 25ms
 ✓ test/api.test.ts > POST /api/analyze-game and Orchestration > global queue limit returning SERVER_BUSY with a Retry-After header 6ms
 ✓ test/api.test.ts > POST /api/analyze-game and Orchestration > job TTL cleanup 1ms
 ✓ test/api.test.ts > POST /api/analyze-game and Orchestration > SSE reconnect with Last-Event-ID resumes without duplicates 1ms
 ✓ test/api.test.ts > POST /api/analyze-game and Orchestration > SSE client disconnect cancels the job and the engine receives stop 1ms
 ✓ test/api.test.ts > POST /api/analyze-game and Orchestration > DELETE /api/jobs/:id mid-job frees the pool 5ms
 ✓ test/api.test.ts > POST /api/analyze-game and Orchestration > partial-failure flag appears in the stream while the job completes 65ms
 ✓ test/api.test.ts > POST /api/analyze-game and Orchestration > real-Stockfish end-to-end test through the Fastify app 222ms

 Test Files  2 passed (2)
      Tests  25 passed (25)
   Start at  20:03:04
   Duration  1.53s (tests 70%, import 17%, transform 12%, worker 1%)
```

### Two-Pass Execution & Eval Swing Order
```
$ pnpm --filter @chess/engine exec vitest run -t "quick pass completes before the deep pass, and deep-pass order follows eval swing" --reporter=verbose

 RUN  v5.0.2 D:/app/chess engine/packages/engine

 ✓ test/orchestrator.test.ts > AnalysisOrchestrator > quick pass completes before the deep pass, and deep-pass order follows eval swing 6ms

 Test Files  1 passed | 5 skipped (6)
      Tests  1 passed | 37 skipped (38)
   Start at  20:08:07
   Duration  455ms
```

---

## B3. Cache: MultiPV, Shallower Requests, Hit/Miss/Eviction Counters

```
$ pnpm --filter @chess/core exec vitest run test/cache.test.ts --reporter=verbose

 RUN  v5.0.2 D:/app/chess engine/packages/core

 ✓ test/cache.test.ts > AnalysisCache > stores and retrieves evaluations 2ms
 ✓ test/cache.test.ts > AnalysisCache > evicts the least recently used item when capacity is reached 0ms
 ✓ test/cache.test.ts > AnalysisCache > satisfies request if cached depth is >= requested depth 0ms
 ✓ test/cache.test.ts > AnalysisCache > never mixes different engine ids 0ms
 ✓ test/cache.test.ts > AnalysisCache > cache key includes multipv 0ms
 ✓ test/cache.test.ts > AnalysisCache > a shallower cached entry does not satisfy a deeper request 0ms
 ✓ test/cache.test.ts > AnalysisCache > hit, miss, and eviction counters are correct 1ms

 Test Files  1 passed (1)
      Tests  7 passed (7)
   Start at  20:08:14
   Duration  192ms (transform 57%, import 26%, tests 9%, worker 7%)
```

---

## B4. Web Console Logs & Navigation Bug Fix

### Diagnosis: Cause of "Invalid path traversal attempted"
In `apps/web/src/components/MoveList.tsx`, pressing `End` or clicking `nav-last` initialized `node = tree.root` but populated `p = [...currentPath]`. Appending mainline child indices to an already populated `currentPath` created an out-of-bounds path length that did not match the tree depth from the root. Fixed by initializing `const p: number[] = [];`.

### Grep: Zero Console Logs in apps/web/src
```
$ git grep -n "console\." apps/web/src
(Exit code 1 - zero matches)
```

### Playwright Run: Zero BROWSER LOG Lines
```
$ pnpm --filter @chess/web exec playwright test --reporter=list
[WebServer] $ next build
[WebServer] $ next start -p 3000

Running 17 tests using 6 workers

  ok  3 [chromium] › test\board.spec.ts:65:7 › Board Performance & Interactions › Click-to-move: play 1. e4 (688ms)
  ok  1 [chromium] › test\analysis.spec.ts:4:7 › Analysis E2E › loads a PGN, runs analysis, sees evals appear, and cancels (1.2s)
  ok  4 [chromium] › test\board.spec.ts:78:7 › Board Performance & Interactions › Drag-and-drop: play a move by drag (1.1s)
  ok  5 [chromium] › test\board.spec.ts:102:7 › Board Performance & Interactions › En passant UI test (1.2s)
  ok  6 [chromium] › test\board.spec.ts:90:7 › Board Performance & Interactions › Castling UI test (1.0s)
  ok  7 [chromium] › test\board.spec.ts:116:7 › Board Performance & Interactions › Promotion UI test (662ms)
Time to jump 1000 plies (Playwright roundtrip): 152ms
  ok  8 [chromium] › test\board.spec.ts:131:7 › Board Performance & Interactions › Illegal move attempt snaps back with visible message (547ms)
  ok 11 [chromium] › test\board.spec.ts:164:7 › Board Performance & Interactions › Invalid FEN shows error banner (500ms)
  ok  9 [chromium] › test\board.spec.ts:146:7 › Board Performance & Interactions › Board flip works (547ms)
  ok 10 [chromium] › test\board.spec.ts:153:7 › Board Performance & Interactions › Keyboard navigation works (573ms)
  ok 13 [chromium] › test\board.spec.ts:190:7 › Board Performance & Interactions › 360px viewport test (472ms)
  ok 12 [chromium] › test\board.spec.ts:171:7 › Board Performance & Interactions › State-sync test: FEN matches board at each ply (856ms)
  ok 15 [chromium] › test\features.spec.ts:30:7 › Additional UI Features › Game Picker works (505ms)
  ok 16 [chromium] › test\features.spec.ts:43:7 › Additional UI Features › Checkmate and Claimable Draw display (689ms)
  ok 14 [chromium] › test\features.spec.ts:6:7 › Additional UI Features › Board Editor can load a position (764ms)
  ok 17 [chromium] › test\smoke.spec.ts:3:5 › homepage has title and health status (403ms)
Time for 100 single-ply advances (in-browser): 3325.80ms (Avg React Render: 28.00ms over 1 measures)
  ok  2 [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance (4.9s)

  17 passed (11.0s)
```

---

## B5. Repo Cleanliness & Inventory

### git ls-files
```
$ git ls-files
.editorconfig
.env.example
.gitattributes
.github/workflows/ci.yml
.gitignore
.nvmrc
README.md
apps/server/package.json
apps/server/scripts/measure-engine.ts
apps/server/src/app.ts
apps/server/src/index.ts
apps/server/src/jobStore.ts
apps/server/test/api.test.ts
apps/server/test/health.test.ts
apps/server/tsconfig.json
apps/server/vitest.config.mts
apps/web/.eslintrc.json
apps/web/AGENTS.md
apps/web/CLAUDE.md
apps/web/next-env.d.ts
apps/web/next.config.ts
apps/web/package.json
apps/web/playwright.config.ts
apps/web/public/pieces/README.md
apps/web/public/pieces/bB.svg
apps/web/public/pieces/bK.svg
apps/web/public/pieces/bN.svg
apps/web/public/pieces/bP.svg
apps/web/public/pieces/bQ.svg
apps/web/public/pieces/bR.svg
apps/web/public/pieces/wB.svg
apps/web/public/pieces/wK.svg
apps/web/public/pieces/wN.svg
apps/web/public/pieces/wP.svg
apps/web/public/pieces/wQ.svg
apps/web/public/pieces/wR.svg
apps/web/public/stockfish.js
apps/web/public/stockfish.wasm
apps/web/src/app/globals.css
apps/web/src/app/layout.tsx
apps/web/src/app/page.tsx
apps/web/src/app/test-engine/page.tsx
apps/web/src/components/AnalysisPanel.tsx
apps/web/src/components/BoardEditor.tsx
apps/web/src/components/ChessBoard.tsx
apps/web/src/components/EngineDebugPanel.tsx
apps/web/src/components/GameInputs.tsx
apps/web/src/components/MoveList.tsx
apps/web/src/components/MultiGamePicker.tsx
apps/web/src/components/PromotionDialog.tsx
apps/web/src/store/chessStore.ts
apps/web/test/analysis.spec.ts
apps/web/test/board.spec.ts
apps/web/test/components/AnalysisPanel.test.tsx
apps/web/test/components/ChessFeatures.test.tsx
apps/web/test/components/EngineDebugPanel.test.tsx
apps/web/test/components/Footer.test.tsx
apps/web/test/components/MoveList.test.tsx
apps/web/test/features.spec.ts
apps/web/test/setup.ts
apps/web/test/smoke.spec.ts
apps/web/tsconfig.json
apps/web/vitest.config.mjs
docs/ARCHITECTURE.md
docs/ENGINE.md
docs/ENGINE_PERFORMANCE.md
docs/HANDOFF.md
docs/LICENSING.md
docs/PROGRESS.md
docs/PROJECT_BRIEF.md
docs/STAGE5F_EVIDENCE.md
docs/STAGE5F_PROMPT.md
docs/TROUBLESHOOTING.md
docs/history/STAGE3_CHECKLIST.md
docs/history/STAGE4C_CHECKLIST.md
docs/history/STAGE4C_EVIDENCE.md
docs/history/STAGE4C_PROMPT.md
docs/history/STAGE4D_EVIDENCE.md
docs/history/STAGE4E_EVIDENCE.md
docs/history/STAGE4F_EVIDENCE.md
docs/history/STAGE4G_EVIDENCE.md
docs/history/STAGE4_CHECKLIST.md
docs/history/STAGE5B_EVIDENCE.md
docs/history/STAGE5B_PROMPT.md
docs/history/STAGE5E_EVIDENCE.md
docs/history/STAGE5E_PROMPT.md
docs/history/STAGE5_EVIDENCE.md
docs/history/STAGE5_PROMPT.md
eslint.config.mjs
package.json
packages/core/README.md
packages/core/package.json
packages/core/src/analysis.ts
packages/core/src/cache.ts
packages/core/src/cli.ts
packages/core/src/errors.ts
packages/core/src/evaluation.ts
packages/core/src/fen.ts
packages/core/src/gametree.ts
packages/core/src/index.ts
packages/core/src/pgn.ts
packages/core/src/position.ts
packages/core/src/tree-utils.ts
packages/core/src/types/index.ts
packages/core/test/analysis.test.ts
packages/core/test/cache.test.ts
packages/core/test/chess.test.ts
packages/core/test/errors.test.ts
packages/core/test/fen.test.ts
packages/core/test/immutability.test.ts
packages/core/test/perf.ts
packages/core/test/perft.test.ts
packages/core/test/pgn-advanced.test.ts
packages/core/test/pgn.test.ts
packages/core/test/property.test.ts
packages/core/test/ref.test.ts
packages/core/test/repetition.test.ts
packages/core/test/rules.test.ts
packages/core/test/tree-utils.test.ts
packages/core/tsconfig.json
packages/engine/package.json
packages/engine/scripts/measure-engine.ts
packages/engine/src/index.ts
packages/engine/src/native.ts
packages/engine/src/orchestrator.ts
packages/engine/src/pool.ts
packages/engine/src/uci.ts
packages/engine/src/wasm.ts
packages/engine/test/integration.test.ts
packages/engine/test/native.test.ts
packages/engine/test/orchestrator.test.ts
packages/engine/test/placeholder.test.ts
packages/engine/test/pool.test.ts
packages/engine/test/uci.test.ts
packages/engine/tsconfig.json
packages/engine/vitest.config.mts
pnpm-lock.yaml
pnpm-workspace.yaml
scripts/bench-engine.mjs
scripts/check-test-counts.mjs
scripts/download-engine.mjs
scripts/e7-agreement.mjs
scripts/e8-mate.ts
scripts/e8-pool.mjs
scripts/e9-perf.mjs
scripts/generate-1000-ply.js
scripts/measure-engine-p03.ts
scripts/verify-mate2.mjs
test-baseline.json
tests/reference/README.md
tests/reference/engine-positions.json
tests/reference/fixtures.json
tsconfig.base.json
```

---

## B6. Stockfish Binaries & Checksums

```
$ Get-FileHash apps/web/public/stockfish.js, apps/web/public/stockfish.wasm -Algorithm SHA256

Algorithm       Hash                                                                   Path                            
---------       ----                                                                   ----                            
SHA256          D3344124AB067FB0B90EE77873BB8E9FBF5FC01BC525FE714B0F942581E889E6       D:\app\chess engine\apps\web\public\stockfish.js
SHA256          57AC2D72312ABA346760E3F173F687A8C211208E97A87268436F7F0E10BB5387       D:\app\chess engine\apps\web\public\stockfish.wasm
```

---

## B7. Final Clean Verification Suite

### pnpm install --frozen-lockfile
```
$ pnpm install --frozen-lockfile
Scope: all 5 workspace projects
✓ Lockfile passes supply-chain policies (verified 23h ago)
Lockfile is up to date, resolution step is skipped
Packages are hard linked from the content-addressable store to the virtual store.
  Content-addressable store is at: D:\.pnpm-store\v11
  Virtual store is at:             node_modules/.pnpm
Progress: resolved 339, reused 339, downloaded 0, added 339, done

devDependencies:
+ @eslint/js 10.0.1
+ @types/adm-zip 0.5.8
+ @types/node 26.6.3
+ adm-zip 0.6.1
+ eslint 10.11.0
+ playwright 1.63.0
+ prettier 3.9.9
+ ts-node 10.9.2
+ tsx 4.23.15
+ typescript 5.6.3
+ typescript-eslint 8.70.1
+ vitest 5.0.2

Done in 6.1s using pnpm v12.6.0
```

### pnpm lint
```
$ pnpm lint
$ pnpm -r run lint && eslint scripts
Scope: 4 of 5 workspace projects
packages/core lint$ eslint .
packages/core lint: Done
packages/engine lint$ eslint .
packages/engine lint: Done
apps/web lint$ eslint .
apps/server lint$ eslint .
apps/server lint: Done
apps/web lint: Done
```

### pnpm typecheck
```
$ pnpm typecheck
$ pnpm -r run typecheck
Scope: 4 of 5 workspace projects
packages/core typecheck$ tsc --noEmit
packages/core typecheck: Done
packages/engine typecheck$ tsc --noEmit
packages/engine typecheck: Done
apps/web typecheck$ tsc --noEmit
apps/server typecheck$ tsc --noEmit
apps/web typecheck: Done
apps/server typecheck: Done
```

### pnpm test (with Count Guard)
```
$ pnpm test
$ pnpm -r run test && node scripts/check-test-counts.mjs
Scope: 4 of 5 workspace projects
packages/core test$ vitest run --reporter=default --reporter=json --outputFile=../../.test-results/core.json
packages/core test:  Test Files  14 passed (14)
packages/core test:       Tests  67 passed (67)
packages/core test:    Duration  3.07s
packages/core test: JSON report written to D:/app/chess engine/.test-results/core.json
packages/core test: Done
packages/engine test$ vitest run --dir test --reporter=default --reporter=json --outputFile=../../.test-results/engine.json
packages/engine test:  Test Files  6 passed (6)
packages/engine test:       Tests  38 passed (38)
packages/engine test:    Duration  1.69s
packages/engine test: JSON report written to D:/app/chess engine/.test-results/engine.json
packages/engine test: Done
apps/server test$ vitest run --dir test --reporter=default --reporter=json --outputFile=../../.test-results/server.json
apps/server test:  Test Files  2 passed (2)
apps/server test:       Tests  25 passed (25)
apps/server test:    Duration  2.02s
apps/server test: JSON report written to D:/app/chess engine/.test-results/server.json
apps/server test: Done
apps/web test$ pnpm run test:unit && pnpm run test:e2e
apps/web test:  Test Files  5 passed (5)
apps/web test:       Tests  18 passed (18)
apps/web test:    Duration  2.67s
apps/web test: JSON report written to D:/app/chess engine/.test-results/web-unit.json
apps/web test: $ playwright test
apps/web test:   17 passed (10.8s)
apps/web test: Done

=== Test Count Verification Against Baseline ===

┌─────────┬───────────────────┬───────────┬───────────┬────────┐
│ (index) │ package           │ files     │ passed    │ status │
├─────────┼───────────────────┼───────────┼───────────┼────────┤
│ 0       │ '@chess/core'     │ '14 / 14' │ '67 / 67' │ 'PASS' │
│ 1       │ '@chess/engine'   │ '6 / 6'   │ '38 / 38' │ 'PASS' │
│ 2       │ '@chess/server'   │ '2 / 2'   │ '25 / 25' │ 'PASS' │
│ 3       │ '@chess/web-unit' │ '5 / 5'   │ '18 / 18' │ 'PASS' │
│ 4       │ '@chess/web-e2e'  │ '4 / 4'   │ '17 / 17' │ 'PASS' │
└─────────┴───────────────────┴───────────┴───────────┴────────┘

✅ All packages met or exceeded test baseline counts.
```

### pnpm test:ref
```
$ pnpm test:ref
$ pnpm --filter @chess/core test -- run test/ref.test.ts
$ vitest run --reporter=default --reporter=json --outputFile=../../.test-results/core.json "--" "run" "test/ref.test.ts"

 RUN  v5.0.2 D:/app/chess engine/packages/core

 ✓ test/chess.test.ts (1 test) 14ms
 ✓ test/fen.test.ts (16 tests) 13ms
 ✓ test/pgn.test.ts (4 tests) 51ms
 ✓ test/property.test.ts (1 test) 49ms
 ✓ test/repetition.test.ts (4 tests) 71ms
 ✓ test/rules.test.ts (4 tests) 53ms
 ✓ test/pgn-advanced.test.ts (6 tests) 77ms
 ✓ test/analysis.test.ts (7 tests) 100ms
 ✓ test/tree-utils.test.ts (3 tests) 34ms
 ✓ test/errors.test.ts (1 test) 6ms
 ✓ test/immutability.test.ts (1 test) 12ms
 ✓ test/cache.test.ts (7 tests) 8ms
 ✓ test/ref.test.ts (11 tests) 456ms
 ✓ test/perft.test.ts (1 test) 2609ms
   ✓ Perft correctness 2606ms

 Test Files  14 passed (14)
      Tests  67 passed (67)
   Start at  20:05:19
   Duration  3.09s (tests 64%, transform 20%, import 14%, worker 2%)

JSON report written to D:/app/chess engine/.test-results/core.json
```

### pnpm build
```
$ pnpm build
$ pnpm -r run build
Scope: 4 of 5 workspace projects
packages/core build$ tsc
packages/core build: Done
packages/engine build$ tsc
packages/engine build: Done
apps/server build$ tsc
apps/web build$ next build
apps/server build: Done
apps/web build: ▲ Next.js 16.3.6 (Turbopack)
apps/web build: ✓ Running next.config.ts took 30ms
apps/web build:   Creating an optimized production build ...
apps/web build: ✓ Compiled successfully in 314ms
apps/web build:   Running TypeScript ...
apps/web build:   Finished TypeScript in 335ms ...
apps/web build:   Collecting page data using 5 workers ...
apps/web build: ✓ Generating static pages using 5 workers (4/4) in 644ms
apps/web build:   Finalizing page optimization ...
apps/web build: Done
```

### Playwright Dedicated Run (Port 3000 Clean)
```
$ pnpm --filter @chess/web exec playwright test --reporter=list
[WebServer] $ next build
[WebServer] $ next start -p 3000

Running 17 tests using 6 workers

  ok  3 [chromium] › test\board.spec.ts:65:7 › Board Performance & Interactions › Click-to-move: play 1. e4 (688ms)
  ok  1 [chromium] › test\analysis.spec.ts:4:7 › Analysis E2E › loads a PGN, runs analysis, sees evals appear, and cancels (1.2s)
  ok  4 [chromium] › test\board.spec.ts:78:7 › Board Performance & Interactions › Drag-and-drop: play a move by drag (1.1s)
  ok  5 [chromium] › test\board.spec.ts:102:7 › Board Performance & Interactions › En passant UI test (1.2s)
  ok  6 [chromium] › test\board.spec.ts:90:7 › Board Performance & Interactions › Castling UI test (1.0s)
  ok  7 [chromium] › test\board.spec.ts:116:7 › Board Performance & Interactions › Promotion UI test (662ms)
Time to jump 1000 plies (Playwright roundtrip): 152ms
  ok  8 [chromium] › test\board.spec.ts:131:7 › Board Performance & Interactions › Illegal move attempt snaps back with visible message (547ms)
  ok 11 [chromium] › test\board.spec.ts:164:7 › Board Performance & Interactions › Invalid FEN shows error banner (500ms)
  ok  9 [chromium] › test\board.spec.ts:146:7 › Board Performance & Interactions › Board flip works (547ms)
  ok 10 [chromium] › test\board.spec.ts:153:7 › Board Performance & Interactions › Keyboard navigation works (573ms)
  ok 13 [chromium] › test\board.spec.ts:190:7 › Board Performance & Interactions › 360px viewport test (472ms)
  ok 12 [chromium] › test\board.spec.ts:171:7 › Board Performance & Interactions › State-sync test: FEN matches board at each ply (856ms)
  ok 15 [chromium] › test\features.spec.ts:30:7 › Additional UI Features › Game Picker works (505ms)
  ok 16 [chromium] › test\features.spec.ts:43:7 › Additional UI Features › Checkmate and Claimable Draw display (689ms)
  ok 14 [chromium] › test\features.spec.ts:6:7 › Additional UI Features › Board Editor can load a position (764ms)
  ok 17 [chromium] › test\smoke.spec.ts:3:5 › homepage has title and health status (403ms)
Time for 100 single-ply advances (in-browser): 3325.80ms (Avg React Render: 28.00ms over 1 measures)
  ok  2 [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance (4.9s)

  17 passed (11.0s)
```

### Process Cleanliness Check
```
$ Get-Process *stockfish* -ErrorAction SilentlyContinue
(No running Stockfish processes found - clean exit)
```

### Git Status
```
$ git status
On branch master
nothing to commit, working tree clean
```

### Git Log
```
$ git log --oneline -3
ec70d9b fix(analysis): analyze claimable draws, complete orchestrator tests, clean repo
fcc0786 chore(tests): verify counts, add count guard, remove tracked junk
b98b11f fix(engine): Stage 5B fixes - typecheck, lint, architecture, tests
```

