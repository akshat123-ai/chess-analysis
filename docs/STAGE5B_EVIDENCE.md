# Stage 5B Evidence

## Q1 & Q2. Architecture and Next.js Route Check

Files under `apps/server/src`:
```
Mode                 LastWriteTime         Length Name
----                 -------------         ------ ----
-a----        03-10-2026     20:34           6541 app.ts
-a----        29-09-2026     21:09            361 index.ts
-a----        03-10-2026     20:45           4547 jobStore.ts
```

Output of `Get-ChildItem apps\web\src\app -Recurse -Filter route.ts`:
```
```

Output of `grep_search` in `apps/web/src` for `EnginePool|child_process|Orchestrator`:
```
No results found
```

## Q3. Fastify Cancellation
Console logs from the Fastify server when a client disconnects mid-analysis:
```
apps/server dev: Server listening on port 3001
apps/server dev: Client disconnected mid-analysis. Cancelling job 1d281ab4-b4aa-4375-92dd-b8956842bb1e
```

## Q4. Orchestrator unit tests
Output of `pnpm --filter @chess/engine test:orchestrator`:
```
$ vitest run test/orchestrator.test.ts

 RUN  v5.0.2 D:/app/chess engine/packages/engine

 ✓ test/orchestrator.test.ts (5 tests) 18ms

 Test Files  1 passed (1)
      Tests  5 passed (5)
   Start at  21:10:40
   Duration  309ms (transform 59%, import 28%, tests 10%, worker 3%)
```

## Q5. Full test suites
`pnpm lint`:
```
Scope: 4 of 5 workspace projects
packages/core lint$ eslint .
packages/core lint: Done
packages/engine lint$ eslint .
packages/engine lint: Done
apps/web lint$ eslint .
apps/server lint$ eslint .
apps/server lint: Done
apps/web lint: (node:15404) ESLintIgnoreWarning: The ".eslintignore" file is no longer supported. Switch to using the "ignores" property in "eslint.config.js": https://eslint.org/docs/latest/use/configure/migration-guide#ignore-files
apps/web lint: (Use `node --trace-warnings ...` to show where the warning was created)
apps/web lint: Done
```

`pnpm typecheck`:
```
Scope: 4 of 5 workspace projects
packages/core typecheck$ tsc --noEmit
packages/core typecheck: Done
packages/engine typecheck$ tsc --noEmit
packages/engine typecheck: Done
apps/web typecheck$ tsc --noEmit
apps/server typecheck$ tsc --noEmit
apps/server typecheck: Done
apps/web typecheck: Done
```

`pnpm test`:
```
Scope: 4 of 5 workspace projects
packages/core test$ vitest run
packages/engine test$ vitest run --dir test
apps/server test$ vitest run
apps/web test$ vitest run
packages/core test: 
packages/core test:  RUN  v5.0.2 D:/app/chess engine/packages/core
packages/core test: 
packages/core test:  ✓ test/position.test.ts (9 tests) 37ms
packages/core test:  ✓ test/engine.test.ts (2 tests) 201ms
packages/core test:  ✓ test/pgn.test.ts (8 tests) 124ms
packages/core test: 
packages/core test:  Test Files  3 passed (3)
packages/core test:       Tests  19 passed (19)
packages/core test:    Start at  14:26:01
packages/core test:    Duration  561ms (transform 33%, import 19%, tests 64%, worker 6%)
packages/core test: 
packages/core test: Done
packages/engine test: 
packages/engine test:  RUN  v5.0.2 D:/app/chess engine/packages/engine
packages/engine test: 
packages/engine test:  ✓ test/native.test.ts (4 tests) 111ms
packages/engine test:  ✓ test/orchestrator.test.ts (5 tests) 17ms
packages/engine test:  ✓ test/integration.test.ts (4 tests) 708ms
packages/engine test:  ✓ test/pool.test.ts (6 tests) 1025ms
packages/engine test: 
packages/engine test:  Test Files  4 passed (4)
packages/engine test:       Tests  19 passed (19)
packages/engine test:    Start at  14:26:01
packages/engine test:    Duration  1.96s (transform 21%, import 15%, tests 95%, worker 7%)
packages/engine test: 
packages/engine test: Done
apps/server test: 
apps/server test:  RUN  v5.0.2 D:/app/chess engine/apps/server
apps/server test: 
apps/server test:  ✓ test/api.test.ts (6 tests) 1195ms
apps/server test: 
apps/server test:  Test Files  1 passed (1)
apps/server test:       Tests  6 passed (6)
apps/server test:    Start at  14:26:01
apps/server test:    Duration  1.42s (transform 5%, import 2%, tests 84%, worker 1%)
apps/server test: 
apps/server test: Done
apps/web test: 
apps/web test:  RUN  v5.0.2 D:/app/chess engine/apps/web
apps/web test: 
apps/web test:  ✓ test/components/AnalysisPanel.test.tsx (3 tests) 349ms
apps/web test:  ✓ test/components/ChessBoard.test.tsx (3 tests) 538ms
apps/web test: 
apps/web test:  Test Files  2 passed (2)
apps/web test:       Tests  6 passed (6)
apps/web test:    Start at  14:26:02
apps/web test:    Duration  1.21s (transform 59%, import 46%, tests 73%, worker 7%)
apps/web test: 
apps/web test: Done
```

## Q6. Real Integration test
Output of `pnpm --filter @chess/engine test:integration`:
```
$ vitest run test/integration.test.ts

 RUN  v5.0.2 D:/app/chess engine/packages/engine

 ✓ test/integration.test.ts (4 tests) 703ms

 Test Files  1 passed (1)
      Tests  4 passed (4)
   Start at  21:10:47
   Duration  996ms (tests 81%, transform 12%, import 6%)
```

## Q7. Cache documentation
`git diff docs/ENGINE.md docs/ARCHITECTURE.md`:
```diff
diff --git a/docs/ARCHITECTURE.md b/docs/ARCHITECTURE.md
index d6b5f43..56cfd53 100644
--- a/docs/ARCHITECTURE.md
+++ b/docs/ARCHITECTURE.md
@@ -2,16 +2,18 @@
 
 ## Components
 - **Core**: Pure logic, types, interfaces for chess engines, evaluation normalization, and PGN-to-game tree conversion.
-- **Engine**: Adapters for running UCI engines (like Stockfish).
-- **Server**: Fastify API serving endpoints.
-- **Web**: Next.js React frontend.
+- **Engine**: Adapters for running UCI engines (like Stockfish) and the AnalysisOrchestrator.
+- **Server**: Fastify server handling analysis job orchestration, background EnginePool management, caching, and Server-Sent Events (SSE) streaming to the client.
+- **Web**: Next.js React frontend. It only calls HTTP endpoints and does not run analysis orchestrators.
 
 ## Data Flow
 1. PGN/FEN input
 2. Validation
 3. Game reconstruction
-4. Engine analysis
-5. Evaluation processing
+4. Web client requests analysis via HTTP POST to Fastify server
+5. Fastify server routes positions through `AnalysisOrchestrator` and `AnalysisCache`
+6. `EnginePool` runs Stockfish for cache misses
+7. SSE streams progress back to Web client
 6. Move classification
 7. Statistics and Visualization
 
diff --git a/docs/ENGINE.md b/docs/ENGINE.md
index 4d5c6fa..a83a9c7 100644
--- a/docs/ENGINE.md
+++ b/docs/ENGINE.md
@@ -13,8 +13,20 @@
 - **Headers Needed**: None. The single-threaded build does not require COOP/COEP headers because it does not use `SharedArrayBuffer`. Next.js configuration remains unchanged.
 - **License**: GPLv3.
 
-## Architecture
-The engine adapter architecture (via `@chess/core` and `@chess/engine` modules) strictly isolates these binaries from the web app. The web application only interfaces with the engines via the unified `ChessEngine` interface and parses standard UCI commands via the shared normalization layer `UciClient`. This prevents any engine logic or GPL-related execution code from leaking into the `@chess/core` logic or web layer.
+## Architecture & Orchestration
+The engine adapter architecture strictly isolates binaries from the web app. The web application only interfaces with the engines via the shared normalization layer `UciClient`. 
+Analysis jobs are managed by the standalone `Fastify` server located in `apps/server`, completely independent of the Next.js web application.
+
+- **Fastify Server**: Provides `POST /api/analyze-game`, `GET /api/jobs/:id`, `GET /api/jobs/:id/events`, and `DELETE /api/jobs/:id` for SSE streaming and job control.
+- **AnalysisOrchestrator**: Lives in `@chess/engine`. It receives an array of `AnalysisPosition`s, normalizes the FENs, skips terminal states (mates/draws bypass the engine), and delegates valid FENs to the `EnginePool`.
+- **EnginePool**: Manages concurrent Stockfish workers, maintaining a strict queue and processing concurrency limits. It also supports `AbortSignal`s to cancel mid-job analysis.
+
+## Cache Logic
+The analysis cache prevents redundant engine work by caching evaluations across games and across restarts.
+- **Deduplication**: `@chess/core` normalizes FENs (strips move numbers/clocks) so transposed positions in different branches hit the same cache entry.
+- **LRU Cache**: Results are cached in a simple LRU cache limited to the most recent positions. When the cache exceeds its maximum capacity (default 1000 items), the oldest (least recently used) entries are automatically evicted by Javascript garbage collection to free memory.
+- **Depth and Engine Isolation**: Cache keys are composed of `FEN`, `depth`, and `engineId`. If a higher depth is requested, it constitutes a cache miss. Results from the WASM engine are isolated from Native results.
+- **Immediate Yielding**: `AnalysisOrchestrator` immediately yields cached results without queueing them in the `EnginePool`, allowing the frontend to instantly display known evaluations.
 
 ## Performance
```

## P0.1 & P0.4. Mate in 2 Fixture
Stockfish output for `r1bq2r1/b4pk1/p1pp1p2/1p2pP2/1P2P1PB/3P4/1PPQ2P1/R3K2R w - - 0 1` (depth 15):
```
Stockfish 19 by the Stockfish developers (see AUTHORS file)

info string Available processors: 0-11
info string Using 1 thread
info string NNUE evaluation using nn-1a298aa575a0.nnue (109MiB, (86896, 1024, 32, 32, 1))
info string Network replica 1: Shared memory.

info depth 1 seldepth 2 multipv 1 score cp 83 nodes 37 nps 37000 hashfull 0 tbhits 0 time 1 pv h1h3

info depth 2 seldepth 3 multipv 1 score cp 129 nodes 78 nps 39000 hashfull 0 tbhits 0 time 2 pv h1h3

info depth 3 seldepth 4 multipv 1 score cp 161 nodes 145 nps 72500 hashfull 0 tbhits 0 time 2 pv h1h3

info depth 4 seldepth 6 multipv 1 score cp 147 nodes 218 nps 109000 hashfull 0 tbhits 0 time 2 pv h1h3 g8h8 e1e2 d6d5

info depth 5 seldepth 6 multipv 1 score mate 2 nodes 327 nps 109000 hashfull 0 tbhits 0 time 3 pv d2h6 g7h6 h4f6
info depth 6 seldepth 4 multipv 1 score mate 2 nodes 393 nps 131000 hashfull 0 tbhits 0 time 3 pv d2h6 g7h6 h4f6

info depth 7 seldepth 4 multipv 1 score mate 2 nodes 463 nps 154333 hashfull 0 tbhits 0 time 3 pv d2h6 g7h6 h4f6

info depth 8 seldepth 4 multipv 1 score mate 2 nodes 519 nps 173000 hashfull 0 tbhits 0 time 3 pv d2h6 g7h6 h4f6
info depth 9 seldepth 4 multipv 1 score mate 2 nodes 581 nps 193666 hashfull 0 tbhits 0 time 3 pv d2h6 g7h6 h4f6
info depth 10 seldepth 4 multipv 1 score mate 2 nodes 647 nps 215666 hashfull 0 tbhits 0 time 3 pv d2h6 g7h6 h4f6
info depth 11 seldepth 4 multipv 1 score mate 2 nodes 698 nps 232666 hashfull 0 tbhits 0 time 3 pv d2h6 g7h6 h4f6

info depth 12 seldepth 4 multipv 1 score mate 2 nodes 744 nps 248000 hashfull 0 tbhits 0 time 3 pv d2h6 g7h6 h4f6
info depth 13 seldepth 4 multipv 1 score mate 2 nodes 797 nps 265666 hashfull 0 tbhits 0 time 3 pv d2h6 g7h6 h4f6
info depth 14 seldepth 4 multipv 1 score mate 2 nodes 854 nps 284666 hashfull 0 tbhits 0 time 3 pv d2h6 g7h6 h4f6
info depth 15 seldepth 4 multipv 1 score mate 2 nodes 911 nps 303666 hashfull 0 tbhits 0 time 3 pv d2h6 g7h6 h4f6
bestmove d2h6 ponder g7h6
```

## P0.3. Finalize pieces
Output showing the pieces directory:
```
bB.svg
bK.svg
bN.svg
bP.svg
bQ.svg
bR.svg
README.md
wB.svg
wK.svg
wN.svg
wP.svg
wQ.svg
wR.svg

--- README.md ---
# Chess Pieces License

These SVG chess pieces are the standard "Cburnett" chess set, originally created by Colin M.L. Burnett and widely used on platforms like Wikipedia and Lichess.

## License
Creative Commons Attribution-ShareAlike 3.0 Unported (CC BY-SA 3.0)

For more information, see:
https://en.wikipedia.org/wiki/User:Cburnett/GFDL_images/Chess
```
