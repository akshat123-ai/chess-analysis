# Stage 5E Evidence

## A1. Complete Verbose Test Output

### `pnpm --filter @chess/core exec vitest run --reporter=verbose`
```
 RUN  v5.0.2 D:/app/chess engine/packages/core

stdout | test/chess.test.ts > chess.move behavior
e2e5 threw: Error: Invalid move: {"from":"e2","to":"e5"}
    at Chess.move (D:\app\chess engine\node_modules\.pnpm\chess.js@1.4.0\node_modules\chess.js\dist\cjs\chess.js:2532:23)
    at D:/app/chess engine/packages/core/test/chess.test.ts:7:21
    at file:///D:/app/chess%20engine/node_modules/.pnpm/vitest@5.0.2_@types+node@26_9acfaccaf6a3bd5c65d7cf9ad5e05994/node_modules/vitest/dist/chunks/run.C5UmxDPh.js:1628:35
    at file:///D:/app/chess%20engine/node_modules/.pnpm/vitest@5.0.2_@types+node@26_9acfaccaf6a3bd5c65d7cf9ad5e05994/node_modules/vitest/dist/chunks/run.C5UmxDPh.js:2783:26
    at file:///D:/app/chess%20engine/node_modules/.pnpm/vitest@5.0.2_@types+node@26_9acfaccaf6a3bd5c65d7cf9ad5e05994/node_modules/vitest/dist/chunks/run.C5UmxDPh.js:3319:20
    at new Promise (<anonymous>)
    at runWithCancel (file:///D:/app/chess%20engine/node_modules/.pnpm/vitest@5.0.2_@types+node@26_9acfaccaf6a3bd5c65d7cf9ad5e05994/node_modules/vitest/dist/chunks/run.C5UmxDPh.js:3314:10)
    at file:///D:/app/chess%20engine/node_modules/.pnpm/vitest@5.0.2_@types+node@26_9acfaccaf6a3bd5c65d7cf9ad5e05994/node_modules/vitest/dist/chunks/run.C5UmxDPh.js:3299:20
    at new Promise (<anonymous>)
    at runWithTimeout (file:///D:/app/chess%20engine/node_modules/.pnpm/vitest@5.0.2_@types+node@26_9acfaccaf6a3bd5c65d7cf9ad5e05994/node_modules/vitest/dist/chunks/run.C5UmxDPh.js:3257:10)
e2e4 returned: Move {
  color: 'w',
  from: 'e2',
  to: 'e4',
  piece: 'p',
  captured: undefined,
  promotion: undefined,
  flags: 'b',
  san: 'e4',
  lan: 'e2e4',
  before: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  after: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
}
string e2e4 returned: Move {
  color: 'w',
  from: 'e2',
  to: 'e4',
  piece: 'p',
  captured: undefined,
  promotion: undefined,
  flags: 'b',
  san: 'e4',
  lan: 'e2e4',
  before: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  after: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
}
string e2e5 threw: Error: Invalid move: e2e5
    at Chess.move (D:\app\chess engine\node_modules\.pnpm\chess.js@1.4.0\node_modules\chess.js\dist\cjs\chess.js:2529:23)
    at D:/app/chess engine/packages/core/test/chess.test.ts:31:22
    at file:///D:/app/chess%20engine/node_modules/.pnpm/vitest@5.0.2_@types+node@26_9acfaccaf6a3bd5c65d7cf9ad5e05994/node_modules/vitest/dist/chunks/run.C5UmxDPh.js:1628:35
    at file:///D:/app/chess%20engine/node_modules/.pnpm/vitest@5.0.2_@types+node@26_9acfaccaf6a3bd5c65d7cf9ad5e05994/node_modules/vitest/dist/chunks/run.C5UmxDPh.js:2783:26
    at file:///D:/app/chess%20engine/node_modules/.pnpm/vitest@5.0.2_@types+node@26_9acfaccaf6a3bd5c65d7cf9ad5e05994/node_modules/vitest/dist/chunks/run.C5UmxDPh.js:3319:20
    at new Promise (<anonymous>)
    at runWithCancel (file:///D:/app/chess%20engine/node_modules/.pnpm/vitest@5.0.2_@types+node@26_9acfaccaf6a3bd5c65d7cf9ad5e05994/node_modules/vitest/dist/chunks/run.C5UmxDPh.js:3314:10)
    at file:///D:/app/chess%20engine/node_modules/.pnpm/vitest@5.0.2_@types+node@26_9acfaccaf6a3bd5c65d7cf9ad5e05994/node_modules/vitest/dist/chunks/run.C5UmxDPh.js:3299:20
    at new Promise (<anonymous>)
    at runWithTimeout (file:///D:/app/chess%20engine/node_modules/.pnpm/vitest@5.0.2_@types+node@26_9acfaccaf6a3bd5c65d7cf9ad5e05994/node_modules/vitest/dist/chunks/run.C5UmxDPh.js:3257:10)

  ✓ test/chess.test.ts > chess.move behavior 16ms
  ✓ test/rules.test.ts > Castling: kingside, queenside, blocked, through check, out of check, rights lost 19ms
  ✓ test/rules.test.ts > En passant, including exposing the king 2ms
  ✓ test/rules.test.ts > Promotion 7ms
  ✓ test/rules.test.ts > Terminal states: checkmate, stalemate, 3fold, 50-move, insufficient 7ms
stdout | test/repetition.test.ts > threefold repetition is detected at third occurrence, not second
1 rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq - 1 1
2 rnbqkb1r/pppppppp/5n2/8/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 2 2
3 rnbqkb1r/pppppppp/5n2/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 3 2
4 rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 4 3
5 rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq - 5 3
6 rnbqkb1r/pppppppp/5n2/8/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 6 4
7 rnbqkb1r/pppppppp/5n2/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 7 4
8 rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 8 5

  ✓ test/pgn-advanced.test.ts > Windows line endings, BOM, whitespace, 0-0 castling 27ms
  ✓ test/pgn-advanced.test.ts > Multi-game PGN 10ms
  ✓ test/pgn-advanced.test.ts > NAGs and Variations 9ms
  ✓ test/pgn-advanced.test.ts > [%eval] and [%clk] extraction 4ms
  ✓ test/pgn-advanced.test.ts > SetUp and FEN 4ms
  ✓ test/pgn-advanced.test.ts > Illegal move error formatting 4ms
  ✓ test/property.test.ts > random legal playouts 45ms
  ✓ test/fen.test.ts > valid fen parsing 7ms
  ✓ test/fen.test.ts > invalid fen: rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR 1ms
  ✓ test/fen.test.ts > invalid fen: rnbqkbnr/pppppppp/9/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1 1ms
  ✓ test/fen.test.ts > invalid fen: rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR x KQkq - 0 1 0ms
  ✓ test/fen.test.ts > invalid fen: rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w X - 0 1 0ms
  ✓ test/fen.test.ts > invalid fen: rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq z9 0 1 0ms
  ✓ test/fen.test.ts > invalid fen: 4k3/8/8/8/8/8/8/4K3 w KQkq - x 1 7ms
  ✓ test/fen.test.ts > invalid fen: 4k3/8/8/8/8/8/8/4K3 w KQkq - 0 x 1ms
  ✓ test/fen.test.ts > invalid fen: 4k3/8/8/8/8/8/8/4K w KQkq - 0 1 1ms
  ✓ test/fen.test.ts > invalid fen: 4K3/8/8/8/8/8/8/4K w KQkq - 0 1 1ms
  ✓ test/fen.test.ts > invalid fen: 4k3/8/8/8/8/8/8/4k3 w KQkq - 0 1 1ms
  ✓ test/fen.test.ts > invalid fen: p7/8/8/8/8/8/8/4K2k w - - 0 1 1ms
  ✓ test/fen.test.ts > invalid fen: 8/8/8/8/8/8/8/P3K2k w - - 0 1 0ms
  ✓ test/fen.test.ts > invalid fen: P7/8/8/8/8/8/8/4K2k w - - 0 1 0ms
  ✓ test/fen.test.ts > invalid fen: 8/8/8/8/8/8/8/p3K2k w - - 0 1 0ms
  ✓ test/fen.test.ts > invalid fen: 4k3/8/8/8/8/8/8/4K3 w KQkq - 0 0ms
  ✓ test/pgn.test.ts > parse single valid PGN 34ms
  ✓ test/pgn.test.ts > parse PGN with variations 7ms
  ✓ test/pgn.test.ts > parse invalid PGN move 7ms
  ✓ test/pgn.test.ts > unsupported variant 2ms
stdout | test/repetition.test.ts > threefold repetition is detected via different move orders
first occurrence fen: rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2
second occurrence fen: rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 4 4

  ✓ test/repetition.test.ts > threefold repetition is detected at third occurrence, not second 41ms
  ✓ test/repetition.test.ts > threefold repetition is detected via different move orders 22ms
  ✓ test/repetition.test.ts > sibling variation branches do not pollute each other's counts 8ms
  ✓ test/repetition.test.ts > positions differing only in castling rights do not count as repeats 5ms
  ✓ test/ref.test.ts > Reference: Lucena Position 7ms
  ✓ test/ref.test.ts > Reference: Checkmate Position 1ms
  ✓ test/ref.test.ts > Reference: Stalemate Position 1ms
  ✓ test/ref.test.ts > Reference: Insufficient Material (K vs K) 1ms
  ✓ test/ref.test.ts > Reference: Kiwipete 2ms
  ✓ test/ref.test.ts > Reference: Opera Game 58ms
  ✓ test/ref.test.ts > Reference: Evergreen Game 55ms
  ✓ test/tree-utils.test.ts > Undo/Redo with ply indices (paths) 22ms
  ✓ test/tree-utils.test.ts > positionCountsForPath calculates repetition correctly 6ms
  ✓ test/tree-utils.test.ts > addMove adds a move immutably 7ms
  ✓ test/analysis.test.ts > getPositionsToAnalyze > returns all positions for a 10-ply game 40ms
  ✓ test/analysis.test.ts > getPositionsToAnalyze > filters by color (onlyWhite) 7ms
  ✓ test/analysis.test.ts > getPositionsToAnalyze > filters by skipFirstNPlies 9ms
  ✓ test/analysis.test.ts > getPositionsToAnalyze > combines filters 8ms
  ✓ test/analysis.test.ts > getPositionsToAnalyze > dedupes by normalized FEN (transpositions) 13ms
  ✓ test/analysis.test.ts > getPositionsToAnalyze > skips terminal positions (checkmate/stalemate) 20ms
  ✓ test/ref.test.ts > Reference: Synthetic Long Game (272 plies) 167ms
  ✓ test/cache.test.ts > AnalysisCache > stores and retrieves evaluations 3ms
  ✓ test/cache.test.ts > AnalysisCache > evicts the least recently used item when capacity is reached 1ms
  ✓ test/cache.test.ts > AnalysisCache > satisfies request if cached depth is >= requested depth 1ms
  ✓ test/cache.test.ts > AnalysisCache > never mixes different engine ids 1ms
  ✓ test/errors.test.ts > Error classes have stable codes 4ms
  ✓ test/immutability.test.ts > ChessPosition is immutable 9ms
  ✓ test/ref.test.ts > Reference: Comments and Variations 8ms
  ✓ test/ref.test.ts > Reference: Scholar's Mate 4ms
  ✓ test/ref.test.ts > Reference: Synthetic 1000-ply 260ms
stdout | test/perft.test.ts > Perft correctness
Start Depth 1: Expected 20, Actual 20
Start Depth 2: Expected 400, Actual 400
Start Depth 3: Expected 8902, Actual 8902
Start Depth 4: Expected 197281, Actual 197281
Kiwipete Depth 1: Expected 48, Actual 48
Kiwipete Depth 2: Expected 2039, Actual 2039
Kiwipete Depth 3: Expected 97862, Actual 97862
Pos 3 Depth 1: Expected 14, Actual 14
Pos 3 Depth 2: Expected 191, Actual 191
Pos 3 Depth 3: Expected 2812, Actual 2812
Pos 3 Depth 4: Expected 43238, Actual 43238
Pos 4 Depth 1: Expected 6, Actual 6
Pos 4 Depth 2: Expected 264, Actual 264
Pos 4 Depth 3: Expected 9467, Actual 9467
Pos 5 Depth 1: Expected 44, Actual 44
Pos 5 Depth 2: Expected 1486, Actual 1486
Pos 5 Depth 3: Expected 62379, Actual 62379

  ✓ test/perft.test.ts > Perft correctness 2904ms

 Test Files  14 passed (14)
      Tests  63 passed (63)
   Start at  21:48:25
   Duration  3.37s (tests 67%, transform 18%, import 13%, worker 2%)
```

### `pnpm --filter @chess/engine exec vitest run --reporter=verbose`
```
 RUN  v5.0.2 D:/app/chess engine/packages/engine

  ✓ test/placeholder.test.ts > engine placeholder 2ms
  ✓ test/uci.test.ts > UciClient > should set ready state on readyok 5ms
  ✓ test/uci.test.ts > UciClient > should parse info lines correctly 2ms
  ✓ test/uci.test.ts > UciClient > should parse bestmove 0ms
  ✓ test/uci.test.ts > UciClient > should send commands to stdin via sender 0ms
  ✓ test/uci.test.ts > UciClient > handles fragmented stdout data 0ms
  ✓ test/uci.test.ts > UciClient > should track analyzing state 1ms
  ✓ test/uci.test.ts > UciClient > should parse score cp (White to move) 1ms
  ✓ test/uci.test.ts > UciClient > should parse score mate (positive and negative) (White to move) 0ms
  ✓ test/uci.test.ts > UciClient > should parse lowerbound/upperbound and flip them for Black 0ms
  ✓ test/uci.test.ts > UciClient > should parse MultiPV lines 0ms
  ✓ test/uci.test.ts > UciClient > should handle a line split across two chunks 0ms
  ✓ test/uci.test.ts > UciClient > should ignore garbage lines 0ms
  ✓ test/uci.test.ts > UciClient > should flip Black-to-move positions correctly 0ms
  ✓ test/native.test.ts > NativeStockfishEngine > should initialize and wait for readyok 4ms
  ✓ test/native.test.ts > NativeStockfishEngine > should convert black-perspective scores to white-perspective 5ms
  ✓ test/native.test.ts > NativeStockfishEngine > should keep white-perspective scores as is 1ms
  ✓ test/orchestrator.test.ts > AnalysisOrchestrator > yields cached results immediately without calling pool 4ms
  ✓ test/orchestrator.test.ts > AnalysisOrchestrator > calls pool for uncached results and caches them 1ms
  ✓ test/orchestrator.test.ts > AnalysisOrchestrator > retries on failure and returns error if it still fails (partial failure) 1ms
  ✓ test/orchestrator.test.ts > AnalysisOrchestrator > cancels mid-job and respects AbortSignal 13ms
  ✓ test/orchestrator.test.ts > AnalysisOrchestrator > two concurrent jobs do not contaminate each other 1ms
  ✓ test/integration.test.ts > Engine Integration > should analyze a white-to-move position 12ms
  ✓ test/integration.test.ts > Engine Integration > should analyze a black-to-move position and return white-perspective score 6ms
  ✓ test/integration.test.ts > Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude 153ms
  ✓ test/integration.test.ts > Engine Integration > analyzes a short reference game, checks White-perspective signs, runs twice and asserts cache hits 374ms
  ✓ test/pool.test.ts > EnginePool > should queue requests when all engines are busy 7ms
  ✓ test/pool.test.ts > EnginePool > should recover if an engine crashes mid-search and retry the job 5ms
  ✓ test/pool.test.ts > EnginePool > per-job timeout gives ENGINE_TIMEOUT 5ms
  ✓ test/pool.test.ts > EnginePool > cancel a job and confirm a stale bestmove is ignored 1ms
  ✓ test/pool.test.ts > EnginePool > queue full gives Queue full 1ms
  ✓ test/pool.test.ts > EnginePool > dispose() leaves no process 4ms
  ✓ test/pool.test.ts > EnginePool > restart limit with backoff 5ms
  ✓ test/pool.test.ts > EnginePool > job retry cap (1 retry): fails on second crash without looping 2ms
  ✓ test/pool.test.ts > EnginePool > real-process test: recovers from external kill 1385ms

 Test Files  6 passed (6)
      Tests  35 passed (35)
   Start at  21:48:45
   Duration  1.90s (tests 67%, transform 18%, import 13%, worker 1%)
```

### `pnpm --filter @chess/server exec vitest run --reporter=verbose`
```
 RUN  v5.0.2 D:/app/chess engine/apps/server

  ✓ test/health.test.ts > GET /health 123ms
  ✓ test/api.test.ts > POST /api/analyze-position > should return 400 INVALID_REQUEST for missing FEN 18ms
  ✓ test/api.test.ts > POST /api/analyze-position > should return 400 INVALID_REQUEST for depth out of bounds 1ms
  ✓ test/api.test.ts > POST /api/analyze-position > should return 400 INVALID_FEN for an invalid FEN string 2ms
  ✓ test/api.test.ts > POST /api/analyze-position > FEN with a missing king is rejected before the engine 1ms
  ✓ test/api.test.ts > POST /api/analyze-position > should return mate 0 for checkmate (White mated) 2ms
  ✓ test/api.test.ts > POST /api/analyze-position > should return mate 0 for checkmate (Black mated) 1ms
  ✓ test/api.test.ts > POST /api/analyze-position > should return 0 cp for stalemate 1ms
  ✓ test/api.test.ts > POST /api/analyze-position > should return 0 cp for claimable draw (50-move rule) 2ms
  ✓ test/api.test.ts > POST /api/analyze-position > should return valid analysis for a valid request 9ms
  ✓ test/api.test.ts > POST /api/analyze-position > proves that checkmate and stalemate bypass the engine completely 3ms
  ✓ test/api.test.ts > POST /api/analyze-game > handles invalid PGN 3ms
  ✓ test/api.test.ts > POST /api/analyze-game > handles too many plies 3ms
  ✓ test/api.test.ts > POST /api/analyze-game > starts job and returns jobId for a valid PGN 12ms
  ✓ test/api.test.ts > POST /api/analyze-game > returns JOB_NOT_FOUND when deleting invalid job 0ms
  ✓ test/api.test.ts > POST /api/analyze-game > returns JOB_NOT_FOUND when getting events for invalid job 0ms

 Test Files  2 passed (2)
      Tests  16 passed (16)
   Start at  21:49:05
   Duration  1.29s (tests 64%, import 22%, transform 14%, worker 1%)
```

### `pnpm --filter @chess/web exec vitest run --reporter=verbose`
```
 RUN  v5.0.2 D:/app/chess engine/apps/web

  ✓ test/components/EngineDebugPanel.test.tsx > EngineDebugPanel > should render loading state and then result state 101ms
  ✓ test/components/EngineDebugPanel.test.tsx > EngineDebugPanel > should render error state if engine throws 23ms
  ✓ test/components/AnalysisPanel.test.tsx > AnalysisPanel > renders start button 36ms
  ✓ test/components/AnalysisPanel.test.tsx > AnalysisPanel > handles progress events and updates UI 45ms
  ✓ test/components/AnalysisPanel.test.tsx > AnalysisPanel > shows error banner on API error 25ms
  ✓ test/components/AnalysisPanel.test.tsx > AnalysisPanel > calls cancel API when cancel button is clicked 15ms
  ✓ test/components/AnalysisPanel.test.tsx > AnalysisPanel > shows fallback notice when server is busy 16ms
  ✓ test/components/MoveList.test.tsx > renders MoveList without crashing 35ms
  ✓ test/components/Footer.test.tsx > Footer Attribution > renders Cburnett attribution 84ms
  ✓ test/components/ChessFeatures.test.tsx > Chess Component Features > renders navigation buttons 90ms
  ✓ test/components/ChessFeatures.test.tsx > Chess Component Features > renders board flip button and flips board 49ms
  ✓ test/components/ChessFeatures.test.tsx > Chess Component Features > shows invalid FEN error banner 36ms
  ✓ test/components/ChessFeatures.test.tsx > Chess Component Features > shows invalid PGN error banner 45ms
  ✓ test/components/ChessFeatures.test.tsx > Chess Component Features > game picker works 48ms
  ✓ test/components/ChessFeatures.test.tsx > Chess Component Features > king vs king shows game-over insufficient material 29ms
  ✓ test/components/ChessFeatures.test.tsx > Chess Component Features > fifty-move rule shows claimable draw notice 23ms
  ✓ test/components/ChessFeatures.test.tsx > Chess Component Features > threefold repetition shows claimable draw notice 30ms
  ✓ test/components/ChessFeatures.test.tsx > Chess Component Features > copy buttons are present 26ms

 Test Files  5 passed (5)
      Tests  18 passed (18)
   Start at  21:49:38
   Duration  2.95s (environment 57%, setup 14%, transform 11%, import 10%, tests 7%, worker 1%)
```

### `pnpm --filter @chess/web exec playwright test --reporter=list`
```
Running 17 tests using 6 workers

BROWSER LOG: attemptMove from e1 to g1, piece: {type: k, color: w}
BROWSER LOG: attemptMove from e2 to e4, piece: {type: p, color: w}
BROWSER LOG: attemptMove from e2 to e4, piece: {type: p, color: w}
  ok  6 [chromium] › test\board.spec.ts:90:7 › Board Performance & Interactions › Castling UI test (1.5s)
  ok  3 [chromium] › test\board.spec.ts:65:7 › Board Performance & Interactions › Click-to-move: play 1. e4 (1.4s)
BROWSER LOG: attemptMove from e5 to d6, piece: {type: p, color: w}
  ok  5 [chromium] › test\board.spec.ts:78:7 › Board Performance & Interactions › Drag-and-drop: play a move by drag (1.6s)
  ok  4 [chromium] › test\board.spec.ts:102:7 › Board Performance & Interactions › En passant UI test (1.7s)
  ok  1 [chromium] › test\analysis.spec.ts:4:7 › Analysis E2E › loads a PGN, runs analysis, sees evals appear, and cancels (1.8s)
Time to jump 1000 plies (Playwright roundtrip): 328ms
BROWSER LOG: attemptMove from e2 to e5, piece: {type: p, color: w}
BROWSER LOG: Invalid path traversal attempted
  ok  9 [chromium] › test\board.spec.ts:146:7 › Board Performance & Interactions › Board flip works (697ms)
BROWSER LOG: Invalid path traversal attempted
BROWSER LOG: attemptMove from e7 to e8, piece: {type: p, color: w}
BROWSER LOG: Setting promotion pending!
  ok  8 [chromium] › test\board.spec.ts:131:7 › Board Performance & Interactions › Illegal move attempt snaps back with visible message (793ms)
BROWSER LOG: Invalid path traversal attempted
BROWSER LOG: Invalid path traversal attempted
  ok 10 [chromium] › test\board.spec.ts:153:7 › Board Performance & Interactions › Keyboard navigation works (729ms)
BROWSER LOG: Invalid path traversal attempted
BROWSER LOG: Invalid path traversal attempted
  ok  7 [chromium] › test\board.spec.ts:116:7 › Board Performance & Interactions › Promotion UI test (917ms)
BROWSER LOG: Invalid path traversal attempted
BROWSER LOG: Invalid path traversal attempted
  ok 11 [chromium] › test\board.spec.ts:164:7 › Board Performance & Interactions › Invalid FEN shows error banner (815ms)
BROWSER LOG: Invalid path traversal attempted
BROWSER LOG: Invalid path traversal attempted
BROWSER LOG: Invalid path traversal attempted
BROWSER LOG: Invalid path traversal attempted
BROWSER LOG: Invalid path traversal attempted
BROWSER LOG: Invalid path traversal attempted
BROWSER LOG: Invalid path traversal attempted
BROWSER LOG: Invalid path traversal attempted
BROWSER LOG: Invalid path traversal attempted
BROWSER LOG: Invalid path traversal attempted
BROWSER LOG: Invalid path traversal attempted
BROWSER LOG: Invalid path traversal attempted
  ok 13 [chromium] › test\board.spec.ts:190:7 › Board Performance & Interactions › 360px viewport test (564ms)
BROWSER LOG: Invalid path traversal attempted
BROWSER LOG: Invalid path traversal attempted
BROWSER LOG: Invalid path traversal attempted
  ok 15 [chromium] › test\features.spec.ts:30:7 › Additional UI Features › Game Picker works (540ms)
BROWSER LOG: Invalid path traversal attempted
BROWSER LOG: Invalid path traversal attempted
BROWSER LOG: Invalid path traversal attempted
BROWSER LOG: Invalid path traversal attempted
BROWSER LOG: Invalid path traversal attempted
  ok 14 [chromium] › test\features.spec.ts:6:7 › Additional UI Features › Board Editor can load a position (744ms)
BROWSER LOG: Invalid path traversal attempted
  ok 12 [chromium] › test\board.spec.ts:171:7 › Board Performance & Interactions › State-sync test: FEN matches board at each ply (916ms)
BROWSER LOG: Invalid path traversal attempted
  ok 16 [chromium] › test\features.spec.ts:43:7 › Additional UI Features › Checkmate and Claimable Draw display (687ms)
BROWSER LOG: Invalid path traversal attempted
BROWSER LOG: Invalid path traversal attempted
  ok 17 [chromium] › test\smoke.spec.ts:3:5 › homepage has title and health status (359ms)
Time for 100 single-ply advances (in-browser): 3358.10ms (Avg React Render: 40.50ms over 1 measures)
  ok  2 [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance (5.6s)

  17 passed (12.9s)
```

### Test Inventory Summary Table

| package | test files | passed | failed | skipped |
| :--- | :--- | :--- | :--- | :--- |
| `@chess/core` | 14 | 63 | 0 | 0 |
| `@chess/engine` | 6 | 35 | 0 | 0 |
| `@chess/server` | 2 | 16 | 0 | 0 |
| `@chess/web` (vitest) | 5 | 18 | 0 | 0 |
| `@chess/web` (playwright) | 4 | 17 | 0 | 0 |
| **Total** | **31** | **149** | **0** | **0** |

---

## A2. Count Guard (`check-test-counts.mjs` & `test-baseline.json`)

### `scripts/check-test-counts.mjs`
```javascript
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const baselinePath = path.join(rootDir, 'test-baseline.json');
if (!fs.existsSync(baselinePath)) {
  console.error(`Error: Baseline file not found at ${baselinePath}`);
  process.exit(1);
}

const baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));

const resultSources = {
  '@chess/core': {
    file: path.join(rootDir, '.test-results', 'core.json'),
    type: 'vitest',
  },
  '@chess/engine': {
    file: path.join(rootDir, '.test-results', 'engine.json'),
    type: 'vitest',
  },
  '@chess/server': {
    file: path.join(rootDir, '.test-results', 'server.json'),
    type: 'vitest',
  },
  '@chess/web-unit': {
    file: path.join(rootDir, '.test-results', 'web-unit.json'),
    type: 'vitest',
  },
  '@chess/web-e2e': {
    file: path.join(rootDir, '.test-results', 'web-e2e.json'),
    type: 'playwright',
  },
};

let hasFailure = false;
const tableRows = [];

for (const [pkg, expected] of Object.entries(baseline)) {
  const source = resultSources[pkg];
  if (!source) {
    console.error(`Unknown package in baseline: ${pkg}`);
    hasFailure = true;
    continue;
  }

  if (!fs.existsSync(source.file)) {
    console.error(`Missing test results file for ${pkg}: ${source.file}`);
    hasFailure = true;
    tableRows.push({
      package: pkg,
      files: `0 / ${expected.testFiles}`,
      passed: `0 / ${expected.tests}`,
      status: 'MISSING',
    });
    continue;
  }

  let actualFiles = 0;
  let actualPassed = 0;

  try {
    const data = JSON.parse(fs.readFileSync(source.file, 'utf8'));
    if (source.type === 'vitest') {
      actualFiles = data.testResults ? data.testResults.length : 0;
      actualPassed = typeof data.numPassedTests === 'number' ? data.numPassedTests : 0;
    } else if (source.type === 'playwright') {
      actualFiles = data.suites ? data.suites.length : 0;
      actualPassed = data.stats && typeof data.stats.expected === 'number' ? data.stats.expected : 0;
    }
  } catch (err) {
    console.error(`Failed to parse test result for ${pkg}: ${err.message}`);
    hasFailure = true;
    tableRows.push({
      package: pkg,
      files: `ERR / ${expected.testFiles}`,
      passed: `ERR / ${expected.tests}`,
      status: 'PARSE_ERROR',
    });
    continue;
  }

  const passed = actualPassed >= expected.tests && actualFiles >= expected.testFiles;
  if (!passed) {
    hasFailure = true;
  }

  tableRows.push({
    package: pkg,
    files: `${actualFiles} / ${expected.testFiles}`,
    passed: `${actualPassed} / ${expected.tests}`,
    status: passed ? 'PASS' : 'FAIL',
  });
}

console.log('\n=== Test Count Verification Against Baseline ===\n');
console.table(tableRows);

if (hasFailure) {
  console.error('\n❌ Test count guard failed: one or more packages fell below baseline.\n');
  process.exit(1);
} else {
  console.log('\n✅ All packages met or exceeded test baseline counts.\n');
  process.exit(0);
}
```

### `test-baseline.json`
```json
{
  "@chess/core": {
    "testFiles": 14,
    "tests": 63
  },
  "@chess/engine": {
    "testFiles": 6,
    "tests": 35
  },
  "@chess/server": {
    "testFiles": 2,
    "tests": 16
  },
  "@chess/web-unit": {
    "testFiles": 5,
    "tests": 18
  },
  "@chess/web-e2e": {
    "testFiles": 4,
    "tests": 17
  }
}
```

### Passing Run: `pnpm test`
```
=== Test Count Verification Against Baseline ===

┌─────────┬───────────────────┬───────────┬───────────┬────────┐
│ (index) │ package           │ files     │ passed    │ status │
├─────────┼───────────────────┼───────────┼───────────┼────────┤
│ 0       │ '@chess/core'     │ '14 / 14' │ '63 / 63' │ 'PASS' │
│ 1       │ '@chess/engine'   │ '6 / 6'   │ '35 / 35' │ 'PASS' │
│ 2       │ '@chess/server'   │ '2 / 2'   │ '16 / 16' │ 'PASS' │
│ 3       │ '@chess/web-unit' │ '5 / 5'   │ '18 / 18' │ 'PASS' │
│ 4       │ '@chess/web-e2e'  │ '4 / 4'   │ '17 / 17' │ 'PASS' │
└─────────┴───────────────────┴───────────┴───────────┴────────┘

✅ All packages met or exceeded test baseline counts.
```

### Failing Demo: Temporarily Move Test File Away
Command: `Move-Item "packages\core\test\immutability.test.ts" "packages\core\test\immutability.test.ts.bak"`
Output of `pnpm test`:
```
=== Test Count Verification Against Baseline ===

┌─────────┬───────────────────┬───────────┬───────────┬────────┐
│ (index) │ package           │ files     │ passed    │ status │
├─────────┼───────────────────┼───────────┼───────────┼────────┤
│ 0       │ '@chess/core'     │ '13 / 14' │ '62 / 63' │ 'FAIL' │
│ 1       │ '@chess/engine'   │ '6 / 6'   │ '35 / 35' │ 'PASS' │
│ 2       │ '@chess/server'   │ '2 / 2'   │ '16 / 16' │ 'PASS' │
│ 3       │ '@chess/web-unit' │ '5 / 5'   │ '18 / 18' │ 'PASS' │
│ 4       │ '@chess/web-e2e'  │ '4 / 4'   │ '17 / 17' │ 'PASS' │
└─────────┴───────────────────┴───────────┴───────────┴────────┘

❌ Test count guard failed: one or more packages fell below baseline.

[ELIFECYCLE] Test failed. See above for more details.
```

### Restored Passing Run
Command: `Move-Item "packages\core\test\immutability.test.ts.bak" "packages\core\test\immutability.test.ts"`
Output of `pnpm test`:
```
=== Test Count Verification Against Baseline ===

┌─────────┬───────────────────┬───────────┬───────────┬────────┐
│ (index) │ package           │ files     │ passed    │ status │
├─────────┼───────────────────┼───────────┼───────────┼────────┤
│ 0       │ '@chess/core'     │ '14 / 14' │ '63 / 63' │ 'PASS' │
│ 1       │ '@chess/engine'   │ '6 / 6'   │ '35 / 35' │ 'PASS' │
│ 2       │ '@chess/server'   │ '2 / 2'   │ '16 / 16' │ 'PASS' │
│ 3       │ '@chess/web-unit' │ '5 / 5'   │ '18 / 18' │ 'PASS' │
│ 4       │ '@chess/web-e2e'  │ '4 / 4'   │ '17 / 17' │ 'PASS' │
└─────────┴───────────────────┴───────────┴───────────┴────────┘

✅ All packages met or exceeded test baseline counts.
```

---

## A3. Untracking and Removing Junk Files

### `.gitignore`
```
node_modules
dist
.next
coverage
.env
playwright-report/
test-results/
.test-results/
*.tsbuildinfo
scratch/
engines/
engines_temp/
temp_engines_clean/
*.log
*.txt
.temp_*
```

### `git rm -r --cached engines_temp temp_engines_clean *.log *.txt`
```
rm 'engines_temp/stockfish/src/nnue/features/full_threats.h'
rm 'engines_temp/stockfish/src/nnue/features/half_ka_v2_hm.cpp'
... (all 128 engines_temp files removed)
rm 'install.log'
rm 'lint.log'
rm 'measure.log'
rm 'perf.log'
rm 'pool_test.log'
rm 'rejection.log'
rm 'server_err.txt'
rm 'server_log.txt'
rm 'temp_engines_clean/stockfish.exe'
... (all 128 temp_engines_clean files removed)
rm 'test.log'
rm 'test.txt'
rm 'test_ref.log'
rm 'test_sf.txt'
rm 'tests.log'
rm 'tests_f2.log'
rm 'typecheck.log'
rm 'web_test1.log'
rm 'web_test2.log'
rm 'web_tests.log'
```

### `git ls-files`
```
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
apps/web/.eslintignore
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
collect_evidence.js
docs/ARCHITECTURE.md
docs/ENGINE.md
docs/ENGINE_PERFORMANCE.md
docs/HANDOFF.md
docs/LICENSING.md
docs/PROGRESS.md
docs/PROJECT_BRIEF.md
docs/STAGE3_CHECKLIST.md
docs/STAGE4C_CHECKLIST.md
docs/STAGE4C_EVIDENCE.md
docs/STAGE4C_PROMPT.md
docs/STAGE4D_EVIDENCE.md
docs/STAGE4E_EVIDENCE.md
docs/STAGE4F_EVIDENCE.md
docs/STAGE4G_EVIDENCE.md
docs/STAGE4_CHECKLIST.md
docs/STAGE5B_EVIDENCE.md
docs/STAGE5B_PROMPT.md
docs/STAGE5_EVIDENCE.md
docs/STAGE5_PROMPT.md
docs/TROUBLESHOOTING.md
eslint.config.mjs
eslint_output.json
game.pgn
measure.js
measure.ts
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
packages/core/test.ts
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
scripts/download-engine.mjs
scripts/e7-agreement.mjs
scripts/e7-agreement.ts
scripts/e8-mate.ts
scripts/e8-pool.mjs
scripts/e8-pool.ts
scripts/e9-perf.mjs
scripts/e9-perf.ts
scripts/generate-1000-ply.js
scripts/measure-engine-p03.ts
scripts/verify-mate2.mjs
temp.zip
tests/reference/README.md
tests/reference/engine-positions.json
tests/reference/fixtures.json
tsconfig.base.json
```

---

## A4. Verification, Cleanup, and Commit

### Explanation of Uncommitted Change in `packages/engine/src/pool.ts`
The modification in `packages/engine/src/pool.ts` (`console.error('Engine error in pool:', err);`) logs errors caught during execution of an engine job within `EnginePool.executeAsync()`. When Stockfish crashes, exits unexpectedly, or rejects a search request, this catch block catches the error, clears any active timeout timer, checks whether the failure was due to job cancellation, and removes or restarts the crashed worker engine instance while retrying the job.
This code path is covered by multiple unit tests in `packages/engine/test/pool.test.ts`:
- `EnginePool > should recover if an engine crashes mid-search and retry the job`
- `EnginePool > restart limit with backoff`
- `EnginePool > job retry cap (1 retry): fails on second crash without looping`
- `EnginePool > real-process test: recovers from external kill`

### `pnpm lint` (Tail)
```
apps/server lint: Done
apps/web lint: Done
Done in 8.3s
```

### `pnpm typecheck` (Tail)
```
apps/web typecheck: Done
apps/server typecheck: Done
Done in 1.2s
```

### `pnpm test` (Tail)
```
=== Test Count Verification Against Baseline ===

┌─────────┬───────────────────┬───────────┬───────────┬────────┐
│ (index) │ package           │ files     │ passed    │ status │
├─────────┼───────────────────┼───────────┼───────────┼────────┤
│ 0       │ '@chess/core'     │ '14 / 14' │ '63 / 63' │ 'PASS' │
│ 1       │ '@chess/engine'   │ '6 / 6'   │ '35 / 35' │ 'PASS' │
│ 2       │ '@chess/server'   │ '2 / 2'   │ '16 / 16' │ 'PASS' │
│ 3       │ '@chess/web-unit' │ '5 / 5'   │ '18 / 18' │ 'PASS' │
│ 4       │ '@chess/web-e2e'  │ '4 / 4'   │ '17 / 17' │ 'PASS' │
└─────────┴───────────────────┴───────────┴───────────┴────────┘

✅ All packages met or exceeded test baseline counts.
```

### `Get-Process *stockfish*`
```
(No processes found)
```

### `pnpm build` (Tail)
```
apps/web build: Route (app)
apps/web build: ┌ ○ /
apps/web build: ├ ○ /_not-found
apps/web build: └ ○ /test-engine
apps/web build: 
apps/web build: 
apps/web build: ○  (Static)  prerendered as static content
apps/web build: 
apps/web build: Done
Done in 5.1s
```

### `git status`
```
On branch master
nothing to commit, working tree clean
```

### `git log --oneline -3`
```
0e70ed3 chore(tests): verify counts, add count guard, remove tracked junk
b98b11f fix(engine): Stage 5B fixes - typecheck, lint, architecture, tests
cea0d5a feat(engine): Stage 5 Part 1 - orchestrator and streaming API
```

