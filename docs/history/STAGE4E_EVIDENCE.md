## G1. Native engine version
Downloading Stockfish from https://github.com/official-stockfish/Stockfish/releases/download/sf_19/stockfish-windows-x86-64-universal.zip...
Verifying hash...
Actual hash: 3c8bf1f9ea66a09350a40df4f632288285ac206d99f33ab5842c408fc30b48a7
Hash matched successfully.
Extracting archive...
Cleaning up temporary files...
Engine ready at D:\app\chess engine\engines_test1\stockfish.exe
Downloading Stockfish from https://github.com/official-stockfish/Stockfish/releases/download/sf_19/stockfish-windows-x86-64-universal.zip...
Verifying hash...
Actual hash: 3c8bf1f9ea66a09350a40df4f632288285ac206d99f33ab5842c408fc30b48a7
Error: Hash mismatch! Aborting. Deleted invalid archive.
    at main (file:///D:/app/chess%20engine/scripts/download-engine.mjs:71:11)
    at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
## G2. Agreement table
node : (node:23952) [MODULE_TYPELESS_PACKAGE_JSON] Warning: Module type of 
file:///D:/app/chess%20engine/packages/engine/dist/src/uci.js is not specified and it doesn't parse as CommonJS.
At line:1 char:1
+ node scripts/e7-agreement.mjs > agreement.log 2>&1; echo "## F4. Engi ...
+ ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    + CategoryInfo          : NotSpecified: ((node:23952) [M...se as CommonJS.:String) [], RemoteException
    + FullyQualifiedErrorId : NativeCommandError
 
Reparsing as ES module because module syntax was detected. This incurs a performance overhead.
To eliminate this warning, add "type": "module" to D:\app\chess engine\packages\engine\package.json.
(Use `node --trace-warnings ...` to show where the warning was created)
Navigating to http://localhost:3000/test-engine ...
page.evaluate: Execution context was destroyed, most likely because of a navigation.
    at run (D:\app\chess engine\scripts\e7-agreement.mjs:84:37) {
  log: [],
  name: 'Error'
}
## G2. Agreement table
node : (node:14312) [MODULE_TYPELESS_PACKAGE_JSON] Warning: Module type of 
file:///D:/app/chess%20engine/packages/engine/dist/src/uci.js is not specified and it doesn't parse as CommonJS.
At line:1 char:1
+ node scripts/e7-agreement.mjs > agreement_g2.log 2>&1; echo "## G2. A ...
+ ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    + CategoryInfo          : NotSpecified: ((node:14312) [M...se as CommonJS.:String) [], RemoteException
    + FullyQualifiedErrorId : NativeCommandError
 
Reparsing as ES module because module syntax was detected. This incurs a performance overhead.
To eliminate this warning, add "type": "module" to D:\app\chess engine\packages\engine\package.json.
(Use `node --trace-warnings ...` to show where the warning was created)
Navigating to http://localhost:3000/test-engine ...
+----------------------------------------------------------------------------------------------------------------------------------------------------------------------------+
¦ (index) ¦ Fixture                      ¦ Native Best ¦ Native Eval ¦ Native Depth ¦ Native Version ¦ WASM Best ¦ WASM Eval ¦ WASM Depth ¦ WASM Version             ¦ Agree ¦
+---------+------------------------------+-------------+-------------+--------------+----------------+-----------+-----------+------------+--------------------------+-------¦
¦ 0       ¦ 'Mate in 1 (White)'          ¦ 'h1h8'      ¦ 'M1'        ¦ 10           ¦ 'Stockfish 19' ¦ undefined ¦ '0'       ¦ 10         ¦ 'Stockfish 19 Lite WASM' ¦ 'No'  ¦
¦ 1       ¦ 'Mate in 1 (Black)'          ¦ 'h8h1'      ¦ 'M-1'       ¦ 10           ¦ 'Stockfish 19' ¦ undefined ¦ '0'       ¦ 10         ¦ 'Stockfish 19 Lite WASM' ¦ 'No'  ¦
¦ 2       ¦ 'Tactic 1 (White hanging Q)' ¦ 'd8d1'      ¦ '-526'      ¦ 10           ¦ 'Stockfish 19' ¦ undefined ¦ '0'       ¦ 10         ¦ 'Stockfish 19 Lite WASM' ¦ 'No'  ¦
¦ 3       ¦ 'Tactic 1 (Black hanging Q)' ¦ 'd1d8'      ¦ '491'       ¦ 10           ¦ 'Stockfish 19' ¦ undefined ¦ '0'       ¦ 10         ¦ 'Stockfish 19 Lite WASM' ¦ 'No'  ¦
+----------------------------------------------------------------------------------------------------------------------------------------------------------------------------+
## G2. Agreement table
node : (node:6340) [MODULE_TYPELESS_PACKAGE_JSON] Warning: Module type of 
file:///D:/app/chess%20engine/packages/engine/dist/src/uci.js is not specified and it doesn't parse as CommonJS.
At line:1 char:1
+ node scripts/e7-agreement.mjs > agreement_g2.log 2>&1; echo "## G2. A ...
+ ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    + CategoryInfo          : NotSpecified: ((node:6340) [MO...se as CommonJS.:String) [], RemoteException
    + FullyQualifiedErrorId : NativeCommandError
 
Reparsing as ES module because module syntax was detected. This incurs a performance overhead.
To eliminate this warning, add "type": "module" to D:\app\chess engine\packages\engine\package.json.
(Use `node --trace-warnings ...` to show where the warning was created)
Navigating to http://localhost:3000/test-engine ...
+----------------------------------------------------------------------------------------------------------------------------------------------------------------------------+
¦ (index) ¦ Fixture                      ¦ Native Best ¦ Native Eval ¦ Native Depth ¦ Native Version ¦ WASM Best ¦ WASM Eval ¦ WASM Depth ¦ WASM Version             ¦ Agree ¦
+---------+------------------------------+-------------+-------------+--------------+----------------+-----------+-----------+------------+--------------------------+-------¦
¦ 0       ¦ 'Mate in 1 (White)'          ¦ 'h1h8'      ¦ 'M1'        ¦ 10           ¦ 'Stockfish 19' ¦ 'h1h8'    ¦ 'M1'      ¦ 10         ¦ 'Stockfish 19 Lite WASM' ¦ 'Yes' ¦
¦ 1       ¦ 'Mate in 1 (Black)'          ¦ 'h8h1'      ¦ 'M-1'       ¦ 10           ¦ 'Stockfish 19' ¦ 'h8h1'    ¦ 'M-1'     ¦ 10         ¦ 'Stockfish 19 Lite WASM' ¦ 'Yes' ¦
¦ 2       ¦ 'Tactic 1 (White hanging Q)' ¦ 'd8d1'      ¦ '-526'      ¦ 10           ¦ 'Stockfish 19' ¦ 'd8d1'    ¦ '-610'    ¦ 10         ¦ 'Stockfish 19 Lite WASM' ¦ 'Yes' ¦
¦ 3       ¦ 'Tactic 1 (Black hanging Q)' ¦ 'd1d8'      ¦ '491'       ¦ 10           ¦ 'Stockfish 19' ¦ 'd1d8'    ¦ '671'     ¦ 10         ¦ 'Stockfish 19 Lite WASM' ¦ 'Yes' ¦
+----------------------------------------------------------------------------------------------------------------------------------------------------------------------------+
## G3. Remove the engine route from the web app
$ next build
? Next.js 16.3.6 (Turbopack)
? Running next.config.ts took 30ms

  Creating an optimized production build ...
? Compiled successfully in 1209ms
  Running TypeScript ...
  Finished TypeScript in 528ms ...
  Collecting page data using 5 workers ...
  Generating static pages using 5 workers (0/4) ...
  Generating static pages using 5 workers (1/4) 
  Generating static pages using 5 workers (2/4) 
  Generating static pages using 5 workers (3/4) 
? Generating static pages using 5 workers (4/4) in 813ms
  Finalizing page optimization ...

Route (app)
+ ? /
+ ? /_not-found
+ ? /test-engine


?  (Static)  prerendered as static content

## G4. Fixtures and pool tests
{
  "earlyMiddlegame": {
    "w": "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
    "b": "rnbqkbnr/pppp1ppp/8/4p3/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    "expected_sign": 1
  },
  "lateMiddlegame": {
    "w": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR w KQkq - 0 1",
    "b": "rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1",
    "expected_sign": -1
  },
  "unbalancedEndgame": {
    "w": "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1",
    "b": "4k3/4p3/8/8/8/8/8/4K3 b - - 0 1",
    "expected_sign": 1
  },
  "forcedMate": {
    "w": "4k3/R7/8/8/8/8/8/4K2R w K - 0 1",
    "b": "4k2r/8/8/8/8/8/r7/4K3 b k - 0 1",
    "expected_mate": 1
  },
  "stalemate": {
    "w": "7k/5K2/6Q1/8/8/8/8/8 b - - 0 1",
    "b": "8/8/8/8/8/6q1/5k2/7K w - - 0 1",
    "expected_cp": 0
  },
  "mateIn2": {
    "w": "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 1",
    "b": "rnb1k1nr/pppp1ppp/8/2b1p3/4P2q/2N2N2/PPPP1PPP/R1BQKB1R b KQkq - 0 1",
    "expected_mate": 1
  },
  "winningForBlack": {
    "w": "rnbqkbnr/pppp1ppp/8/4p3/8/8/PPPPPPPP/R1BQKBNR w KQkq - 0 1",
    "b": "r1bqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
    "expected_sign": -1
  },
  "equalPosition": {
    "w": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    "b": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1",
    "expected_small_cp": true
  }
}
$ vitest run --dir test "--reporter=verbose"
[33m(!) Your Vite config uses features that are unsupported by `configLoader: 'native'`, which is planned to become the default in a future major version of Vite:
  - ESM syntax in a file loaded as CommonJS (vitest.config.ts:1:1). Use a `.mjs` extension or set `"type": "module"` in the closest package.json
Set `VITE_CONFIG_NATIVE_IGNORE_WARNING=true` to suppress this warning.[39m

[1m[30m[46m RUN [49m[39m[22m [36mv5.0.2 [39m[90mD:/app/chess engine/packages/engine[39m

 [32m?[39m test/placeholder.test.ts[2m > [22mengine placeholder[32m 2[2mms[22m[39m
 [32m?[39m test/uci.test.ts[2m > [22mUciClient[2m > [22mshould set ready state on readyok[32m 3[2mms[22m[39m
 [32m?[39m test/uci.test.ts[2m > [22mUciClient[2m > [22mshould parse info lines correctly[32m 1[2mms[22m[39m
 [32m?[39m test/uci.test.ts[2m > [22mUciClient[2m > [22mshould parse bestmove[32m 0[2mms[22m[39m
 [32m?[39m test/uci.test.ts[2m > [22mUciClient[2m > [22mshould send commands to stdin via sender[32m 0[2mms[22m[39m
 [32m?[39m test/uci.test.ts[2m > [22mUciClient[2m > [22mhandles fragmented stdout data[32m 0[2mms[22m[39m
 [32m?[39m test/uci.test.ts[2m > [22mUciClient[2m > [22mshould track analyzing state[32m 0[2mms[22m[39m
 [32m?[39m test/uci.test.ts[2m > [22mUciClient[2m > [22mshould parse score cp (White to move)[32m 0[2mms[22m[39m
 [32m?[39m test/uci.test.ts[2m > [22mUciClient[2m > [22mshould parse score mate (positive and negative) (White to move)[32m 0[2mms[22m[39m
 [32m?[39m test/uci.test.ts[2m > [22mUciClient[2m > [22mshould parse lowerbound/upperbound and flip them for Black[32m 0[2mms[22m[39m
 [32m?[39m test/uci.test.ts[2m > [22mUciClient[2m > [22mshould parse MultiPV lines[32m 0[2mms[22m[39m
 [32m?[39m test/uci.test.ts[2m > [22mUciClient[2m > [22mshould handle a line split across two chunks[32m 0[2mms[22m[39m
 [32m?[39m test/uci.test.ts[2m > [22mUciClient[2m > [22mshould ignore garbage lines[32m 0[2mms[22m[39m
 [32m?[39m test/uci.test.ts[2m > [22mUciClient[2m > [22mshould flip Black-to-move positions correctly[32m 0[2mms[22m[39m
 [32m?[39m test/native.test.ts[2m > [22mNativeStockfishEngine[2m > [22mshould initialize and wait for readyok[32m 2[2mms[22m[39m
 [32m?[39m test/native.test.ts[2m > [22mNativeStockfishEngine[2m > [22mshould convert black-perspective scores to white-perspective[32m 3[2mms[22m[39m
 [32m?[39m test/native.test.ts[2m > [22mNativeStockfishEngine[2m > [22mshould keep white-perspective scores as is[32m 1[2mms[22m[39m
 [32m?[39m test/pool.test.ts[2m > [22mEnginePool[2m > [22mshould queue requests when all engines are busy[32m 4[2mms[22m[39m
 [32m?[39m test/pool.test.ts[2m > [22mEnginePool[2m > [22mshould recover if an engine crashes mid-search and retry the job[32m 1[2mms[22m[39m
 [32m?[39m test/pool.test.ts[2m > [22mEnginePool[2m > [22mper-job timeout gives ENGINE_TIMEOUT[32m 2[2mms[22m[39m
 [32m?[39m test/pool.test.ts[2m > [22mEnginePool[2m > [22mcancel a job and confirm a stale bestmove is ignored[32m 1[2mms[22m[39m
 [32m?[39m test/pool.test.ts[2m > [22mEnginePool[2m > [22mqueue full gives Queue full[32m 1[2mms[22m[39m
 [32m?[39m test/pool.test.ts[2m > [22mEnginePool[2m > [22mdispose() leaves no process[32m 1[2mms[22m[39m
 [32m?[39m test/pool.test.ts[2m > [22mEnginePool[2m > [22mrestart limit with backoff[32m 1[2mms[22m[39m
 [32m?[39m test/pool.test.ts[2m > [22mEnginePool[2m > [22mjob retry cap (1 retry): fails on second crash without looping[32m 2[2mms[22m[39m
 [32m?[39m test/integration.test.ts[2m > [22mEngine Integration[2m > [22mshould analyze a white-to-move position[32m 8[2mms[22m[39m
 [32m?[39m test/integration.test.ts[2m > [22mEngine Integration[2m > [22mshould analyze a black-to-move position and return white-perspective score[32m 2[2mms[22m[39m
 [32m?[39m test/integration.test.ts[2m > [22mEngine Integration[2m > [22mshould evaluate mirrored pairs with opposite signs and same magnitude[32m 65[2mms[22m[39m
 [32m?[39m test/pool.test.ts[2m > [22mEnginePool[2m > [22mreal-process test: recovers from external kill[33m 1235[2mms[22m[39m

[2m Test Files [22m [1m[32m5 passed[39m[22m[90m (5)[39m
[2m      Tests [22m [1m[32m29 passed[39m[22m[90m (29)[39m
[2m   Start at [22m 14:50:24
[2m   Duration [22m 1.61s[2m (tests 71%, transform 16%, import 12%, worker 1%)[22m

$ vitest run --dir test "--reporter=verbose"

[1m[30m[46m RUN [49m[39m[22m [36mv5.0.2 [39m[90mD:/app/chess engine/apps/server[39m

 [32m?[39m test/health.test.ts[2m > [22mGET /health[32m 150[2mms[22m[39m
 [32m?[39m test/api.test.ts[2m > [22mPOST /api/analyze-position[2m > [22mshould return 400 INVALID_REQUEST for missing FEN[32m 29[2mms[22m[39m
 [32m?[39m test/api.test.ts[2m > [22mPOST /api/analyze-position[2m > [22mshould return 400 INVALID_REQUEST for depth out of bounds[32m 2[2mms[22m[39m
 [32m?[39m test/api.test.ts[2m > [22mPOST /api/analyze-position[2m > [22mshould return 400 INVALID_FEN for an invalid FEN string[32m 3[2mms[22m[39m
 [32m?[39m test/api.test.ts[2m > [22mPOST /api/analyze-position[2m > [22mFEN with a missing king is rejected before the engine[32m 2[2mms[22m[39m
 [32m?[39m test/api.test.ts[2m > [22mPOST /api/analyze-position[2m > [22mshould return mate 0 for checkmate (White mated)[32m 4[2mms[22m[39m
 [32m?[39m test/api.test.ts[2m > [22mPOST /api/analyze-position[2m > [22mshould return mate 0 for checkmate (Black mated)[32m 2[2mms[22m[39m
 [32m?[39m test/api.test.ts[2m > [22mPOST /api/analyze-position[2m > [22mshould return 0 cp for stalemate[32m 2[2mms[22m[39m
 [32m?[39m test/api.test.ts[2m > [22mPOST /api/analyze-position[2m > [22mshould return 0 cp for claimable draw (50-move rule)[32m 2[2mms[22m[39m
 [32m?[39m test/api.test.ts[2m > [22mPOST /api/analyze-position[2m > [22mshould return valid analysis for a valid request[32m 4[2mms[22m[39m
 [32m?[39m test/api.test.ts[2m > [22mPOST /api/analyze-position[2m > [22mproves that checkmate and stalemate bypass the engine completely[32m 3[2mms[22m[39m

[2m Test Files [22m [1m[32m2 passed[39m[22m[90m (2)[39m
[2m      Tests [22m [1m[32m11 passed[39m[22m[90m (11)[39m
[2m   Start at [22m 14:50:26
[2m   Duration [22m 1.21s[2m (tests 64%, import 24%, transform 12%, worker 1%)[22m

## G5. Perspective grep
D:\app\chess engine\packages\core\src\evaluation.ts:4:export function terminalEvalWhitePerspective(terminal: TerminalState, claimableDraw: ClaimableDraw, isWhiteTurn: boolean): AnalysisResult['evaluation'] | null {
D:\app\chess engine\packages\core\src\evaluation.ts:10:      value: isWhiteTurn ? -0 : 0, // In standard engine terms, mate 0 means the side to move is mated. From White's perspective, if Black is mated, it's +M0.
D:\app\chess engine\packages\core\src\pgn.ts:54:        const color = currentPosition.turn();
D:\app\chess engine\packages\core\src\position.ts:79:    return this.#chess.turn();
D:\app\chess engine\packages\engine\src\native.ts:116:    const isWhiteTurn = pos.turn() === 'w';
D:\app\chess engine\packages\engine\src\native.ts:118:    const termEval = terminalEvalWhitePerspective(terminal, claimableDraw, isWhiteTurn);
D:\app\chess engine\packages\engine\src\uci.ts:25:  private isWhiteTurn: boolean = true;
D:\app\chess engine\packages\engine\src\uci.ts:60:  public setTurn(isWhiteTurn: boolean) {
D:\app\chess engine\packages\engine\src\uci.ts:61:    this.isWhiteTurn = isWhiteTurn;
D:\app\chess engine\packages\engine\src\uci.ts:88:        if (!this.isWhiteTurn) {
D:\app\chess engine\packages\engine\src\wasm.ts:88:    const isWhiteTurn = pos.turn() === 'w';
D:\app\chess engine\packages\engine\src\wasm.ts:90:    const termEval = terminalEvalWhitePerspective(terminal, claimableDraw, isWhiteTurn);
D:\app\chess engine\apps\server\src\app.ts:49:    const isWhiteTurn = pos.turn() === 'w';
D:\app\chess engine\apps\server\src\app.ts:50:    const termEval = terminalEvalWhitePerspective(terminal, claimableDraw, isWhiteTurn);
D:\app\chess engine\apps\web\src\components\ChessBoard.tsx:90:    if (piece && piece.color === position.turn()) {
D:\app\chess engine\apps\web\src\components\ChessBoard.tsx:247:                isKingInCheck={isCheck && piece?.type === 'k' && piece?.color === position.turn()}
D:\app\chess engine\apps\web\src\components\ChessBoard.tsx:262:            color={position.turn()} 
## G6. Performance table
Navigating to http://localhost:3000/test-engine ...
+------------------------------------------------------------------------------------------------+
¦ (index) ¦ Fixture                      ¦ Native Latency ¦ Native NPS ¦ WASM Latency ¦ WASM NPS ¦
+---------+------------------------------+----------------+------------+--------------+----------¦
¦ 0       ¦ 'Tactic 1 (White hanging Q)' ¦ '3ms'          ¦ 1659258    ¦ '29ms'       ¦ 'N/A'    ¦
¦ 1       ¦ 'Tactic 1 (Black hanging Q)' ¦ '3ms'          ¦ 1668962    ¦ '18ms'       ¦ 'N/A'    ¦
+------------------------------------------------------------------------------------------------+
## G6. Performance table
# Engine Performance Benchmark

## System Specs
- **CPU**: 11th Gen Intel(R) Core(TM) i5-11260H @ 2.60GHz (12 cores)
- **RAM**: 15.7 GB
- **Engine**: Stockfish 19 Native

## Methodology
Evaluated 20 positions from an opening line across various configurations.

| Pool Size | Threads | Hash (MB) | Depth | Time (ms) |
|-----------|---------|-----------|-------|-----------|
| 1 | 1 | 16 | 12 | 365 |
| 1 | 1 | 64 | 12 | 372 |
| 1 | 2 | 16 | 12 | 342 |
| 1 | 2 | 64 | 12 | 365 |
| 2 | 1 | 16 | 12 | 233 |
| 2 | 1 | 64 | 12 | 244 |
| 2 | 2 | 16 | 12 | 238 |
| 2 | 2 | 64 | 12 | 310 |
| 4 | 1 | 16 | 12 | 203 |
| 4 | 1 | 64 | 12 | 230 |
| 4 | 2 | 16 | 12 | 238 |
| 4 | 2 | 64 | 12 | 293 |
| 1 | 1 | 16 | 16 | 1941 |
| 1 | 1 | 64 | 16 | 1660 |
| 1 | 2 | 16 | 16 | 1813 |
| 1 | 2 | 64 | 16 | 1874 |
| 2 | 1 | 16 | 16 | 1383 |
| 2 | 1 | 64 | 16 | 1428 |
| 2 | 2 | 16 | 16 | 1421 |
| 2 | 2 | 64 | 16 | 1618 |
| 4 | 1 | 16 | 16 | 1008 |
| 4 | 1 | 64 | 16 | 1131 |
| 4 | 2 | 16 | 16 | 1054 |
| 4 | 2 | 64 | 16 | 1142 |
## G7. ESLint config
$ eslint .
(node:23264) ESLintIgnoreWarning: The ".eslintignore" file is no longer supported. Switch to using the "ignores" property in "eslint.config.js": https://eslint.org/docs/latest/use/configure/migration-guide#ignore-files
(Use `node --trace-warnings ...` to show where the warning was created)

D:\app\chess engine\apps\web\public\stockfish.js
  11:4      error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:69     error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:134    error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:388    error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
  11:427    error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:598    error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:662    error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:728    error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:1035   error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
  11:1087   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:1093   error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
  11:1109   error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
  11:1211   error  The value assigned to 'e' is not used in subsequent statements         no-useless-assignment
  11:1513   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:2298   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:2596   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:3220   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:3369   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:3569   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:4244   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:4413   error  Empty block statement                                                  no-empty
  11:4468   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:4611   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:5073   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:5510   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:5833   error  The value assigned to 'r' is not used in subsequent statements         no-useless-assignment
  11:6390   error  'n' is already defined                                                 no-redeclare
  11:7244   error  'l' is already defined                                                 no-redeclare
  11:8299   error  'n' is already defined                                                 no-redeclare
  11:9041   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:9333   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:9447   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:9616   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:9658   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:9813   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:10508  error  Expected a conditional expression and instead saw an assignment        no-cond-assign
  11:10518  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:10733  error  'r' is already defined                                                 no-redeclare
  11:10766  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:10840  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:10902  error  Empty block statement                                                  no-empty
  11:11143  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:11521  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:11639  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:11644  error  The value assigned to 'e' is not used in subsequent statements         no-useless-assignment
  11:12185  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:13754  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:14216  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:14359  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:14359  error  The value assigned to 'n' is not used in subsequent statements         no-useless-assignment
  11:14400  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:14472  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:14549  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:15345  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:15542  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:15736  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:16222  error  Empty block statement                                                  no-empty
  11:16249  error  Empty block statement                                                  no-empty
  11:16278  error  Empty block statement                                                  no-empty
  11:16375  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:16533  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:16800  error  't' is already defined                                                 no-redeclare
  11:17276  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:17329  error  'e' is already defined                                                 no-redeclare
  11:17339  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:17428  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:17635  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:17681  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:17744  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:18263  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:18432  error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
  11:18797  error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
  11:19080  error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
  11:20267  error  The value assigned to 'r' is not used in subsequent statements         no-useless-assignment
  11:20281  error  Expected a conditional expression and instead saw an assignment        no-cond-assign
  11:20364  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:20954  error  Empty block statement                                                  no-empty

? 77 problems (77 errors, 0 warnings)

[ELIFECYCLE] Command failed with exit code 1.
Error: ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL
System.Management.Automation.RemoteException
  × "pnpm recursive run" failed in D:\app\chess engine\apps\web
System.Management.Automation.RemoteException
packages/core lint$ eslint .
packages/core lint: Done
apps/web lint$ eslint .
packages/engine lint$ eslint .
apps/web lint: (node:23824) ESLintIgnoreWarning: The ".eslintignore" file is no longer supported. Switch to using the "ignores" property in "eslint.config.js": https://eslint.org/docs/latest/use/configure/migration-guide#ignore-files
apps/web lint: (Use `node --trace-warnings ...` to show where the warning was created)
packages/engine lint: Done
apps/server lint$ eslint .
apps/web lint: 
apps/web lint: D:\app\chess engine\apps\web\public\stockfish.js
apps/web lint:   11:4      error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:69     error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:134    error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:388    error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
apps/web lint:   11:427    error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:598    error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:662    error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:728    error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:1035   error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
apps/web lint:   11:1087   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:1093   error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
apps/web lint:   11:1109   error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
apps/web lint:   11:1211   error  The value assigned to 'e' is not used in subsequent statements         no-useless-assignment
apps/web lint:   11:1513   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:2298   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:2596   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:3220   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:3369   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:3569   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:4244   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:4413   error  Empty block statement                                                  no-empty
apps/web lint:   11:4468   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:4611   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:5073   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:5510   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:5833   error  The value assigned to 'r' is not used in subsequent statements         no-useless-assignment
apps/web lint:   11:6390   error  'n' is already defined                                                 no-redeclare
apps/web lint:   11:7244   error  'l' is already defined                                                 no-redeclare
apps/web lint:   11:8299   error  'n' is already defined                                                 no-redeclare
apps/web lint:   11:9041   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:9333   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:9447   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:9616   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:9658   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:9813   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:10508  error  Expected a conditional expression and instead saw an assignment        no-cond-assign
apps/web lint:   11:10518  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:10733  error  'r' is already defined                                                 no-redeclare
apps/web lint:   11:10766  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:10840  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:10902  error  Empty block statement                                                  no-empty
apps/web lint:   11:11143  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:11521  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:11639  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:11644  error  The value assigned to 'e' is not used in subsequent statements         no-useless-assignment
apps/web lint:   11:12185  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:13754  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:14216  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:14359  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:14359  error  The value assigned to 'n' is not used in subsequent statements         no-useless-assignment
apps/web lint:   11:14400  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:14472  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:14549  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:15345  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:15542  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:15736  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:16222  error  Empty block statement                                                  no-empty
apps/web lint:   11:16249  error  Empty block statement                                                  no-empty
apps/web lint:   11:16278  error  Empty block statement                                                  no-empty
apps/web lint:   11:16375  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:16533  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:16800  error  't' is already defined                                                 no-redeclare
apps/web lint:   11:17276  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:17329  error  'e' is already defined                                                 no-redeclare
apps/web lint:   11:17339  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:17428  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:17635  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:17681  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:17744  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:18263  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:18432  error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
apps/web lint:   11:18797  error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
apps/web lint:   11:19080  error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
apps/web lint:   11:20267  error  The value assigned to 'r' is not used in subsequent statements         no-useless-assignment
apps/web lint:   11:20281  error  Expected a conditional expression and instead saw an assignment        no-cond-assign
apps/web lint:   11:20364  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:20954  error  Empty block statement                                                  no-empty
apps/web lint: 
apps/web lint: ? 77 problems (77 errors, 0 warnings)
apps/web lint: 
apps/web lint: Failed
[ELIFECYCLE] Command failed with exit code 1.
apps/server lint: Failed
[ELIFECYCLE] Command failed with exit code 1.
Error: ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL
System.Management.Automation.RemoteException
  × "pnpm recursive run" failed in D:\app\chess engine\apps\web
System.Management.Automation.RemoteException
$ eslint .

D:\app\chess engine\apps\web\public\stockfish.js
  11:4      error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:69     error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:134    error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:388    error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
  11:427    error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:598    error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:662    error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:728    error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:1035   error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
  11:1087   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:1093   error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
  11:1109   error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
  11:1211   error  The value assigned to 'e' is not used in subsequent statements         no-useless-assignment
  11:1513   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:2298   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:2596   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:3220   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:3369   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:3569   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:4244   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:4413   error  Empty block statement                                                  no-empty
  11:4468   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:4611   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:5073   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:5510   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:5833   error  The value assigned to 'r' is not used in subsequent statements         no-useless-assignment
  11:6390   error  'n' is already defined                                                 no-redeclare
  11:7244   error  'l' is already defined                                                 no-redeclare
  11:8299   error  'n' is already defined                                                 no-redeclare
  11:9041   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:9333   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:9447   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:9616   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:9658   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:9813   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:10508  error  Expected a conditional expression and instead saw an assignment        no-cond-assign
  11:10518  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:10733  error  'r' is already defined                                                 no-redeclare
  11:10766  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:10840  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:10902  error  Empty block statement                                                  no-empty
  11:11143  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:11521  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:11639  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:11644  error  The value assigned to 'e' is not used in subsequent statements         no-useless-assignment
  11:12185  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:13754  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:14216  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:14359  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:14359  error  The value assigned to 'n' is not used in subsequent statements         no-useless-assignment
  11:14400  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:14472  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:14549  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:15345  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:15542  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:15736  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:16222  error  Empty block statement                                                  no-empty
  11:16249  error  Empty block statement                                                  no-empty
  11:16278  error  Empty block statement                                                  no-empty
  11:16375  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:16533  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:16800  error  't' is already defined                                                 no-redeclare
  11:17276  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:17329  error  'e' is already defined                                                 no-redeclare
  11:17339  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:17428  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:17635  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:17681  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:17744  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:18263  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:18432  error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
  11:18797  error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
  11:19080  error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
  11:20267  error  The value assigned to 'r' is not used in subsequent statements         no-useless-assignment
  11:20281  error  Expected a conditional expression and instead saw an assignment        no-cond-assign
  11:20364  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
  11:20954  error  Empty block statement                                                  no-empty

? 77 problems (77 errors, 0 warnings)

[ELIFECYCLE] Command failed with exit code 1.
Error: ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL
System.Management.Automation.RemoteException
  × "pnpm recursive run" failed in D:\app\chess engine\apps\web
System.Management.Automation.RemoteException
packages/core lint$ eslint .
packages/core lint: Done
packages/engine lint$ eslint .
apps/web lint$ eslint .
packages/engine lint: Done
apps/server lint$ eslint .
apps/web lint: 
apps/web lint: D:\app\chess engine\apps\web\public\stockfish.js
apps/web lint:   11:4      error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:69     error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:134    error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:388    error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
apps/web lint:   11:427    error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:598    error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:662    error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:728    error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:1035   error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
apps/web lint:   11:1087   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:1093   error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
apps/web lint:   11:1109   error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
apps/web lint:   11:1211   error  The value assigned to 'e' is not used in subsequent statements         no-useless-assignment
apps/web lint:   11:1513   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:2298   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:2596   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:3220   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:3369   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:3569   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:4244   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:4413   error  Empty block statement                                                  no-empty
apps/web lint:   11:4468   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:4611   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:5073   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:5510   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:5833   error  The value assigned to 'r' is not used in subsequent statements         no-useless-assignment
apps/web lint:   11:6390   error  'n' is already defined                                                 no-redeclare
apps/web lint:   11:7244   error  'l' is already defined                                                 no-redeclare
apps/web lint:   11:8299   error  'n' is already defined                                                 no-redeclare
apps/web lint:   11:9041   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:9333   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:9447   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:9616   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:9658   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:9813   error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:10508  error  Expected a conditional expression and instead saw an assignment        no-cond-assign
apps/web lint:   11:10518  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:10733  error  'r' is already defined                                                 no-redeclare
apps/web lint:   11:10766  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:10840  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:10902  error  Empty block statement                                                  no-empty
apps/web lint:   11:11143  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:11521  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:11639  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:11644  error  The value assigned to 'e' is not used in subsequent statements         no-useless-assignment
apps/web lint:   11:12185  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:13754  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:14216  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:14359  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:14359  error  The value assigned to 'n' is not used in subsequent statements         no-useless-assignment
apps/web lint:   11:14400  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:14472  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:14549  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:15345  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:15542  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:15736  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:16222  error  Empty block statement                                                  no-empty
apps/web lint:   11:16249  error  Empty block statement                                                  no-empty
apps/web lint:   11:16278  error  Empty block statement                                                  no-empty
apps/web lint:   11:16375  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:16533  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:16800  error  't' is already defined                                                 no-redeclare
apps/web lint:   11:17276  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:17329  error  'e' is already defined                                                 no-redeclare
apps/web lint:   11:17339  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:17428  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:17635  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:17681  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:17744  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:18263  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:18432  error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
apps/web lint:   11:18797  error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
apps/web lint:   11:19080  error  A `require()` style import is forbidden                                @typescript-eslint/no-require-imports
apps/web lint:   11:20267  error  The value assigned to 'r' is not used in subsequent statements         no-useless-assignment
apps/web lint:   11:20281  error  Expected a conditional expression and instead saw an assignment        no-cond-assign
apps/web lint:   11:20364  error  Expected an assignment or function call and instead saw an expression  @typescript-eslint/no-unused-expressions
apps/web lint:   11:20954  error  Empty block statement                                                  no-empty
apps/web lint: 
apps/web lint: ? 77 problems (77 errors, 0 warnings)
apps/web lint: 
apps/web lint: Failed
[ELIFECYCLE] Command failed with exit code 1.
apps/server lint: Failed
[ELIFECYCLE] Command failed with exit code 1.
Error: ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL
System.Management.Automation.RemoteException
  × "pnpm recursive run" failed in D:\app\chess engine\apps\web
System.Management.Automation.RemoteException
$ eslint .
(node:14216) ESLintIgnoreWarning: The ".eslintignore" file is no longer supported. Switch to using the "ignores" property in "eslint.config.js": https://eslint.org/docs/latest/use/configure/migration-guide#ignore-files
(Use `node --trace-warnings ...` to show where the warning was created)
packages/core lint$ eslint .
packages/core lint: Done
packages/engine lint$ eslint .
apps/web lint$ eslint .
apps/web lint: (node:20484) ESLintIgnoreWarning: The ".eslintignore" file is no longer supported. Switch to using the "ignores" property in "eslint.config.js": https://eslint.org/docs/latest/use/configure/migration-guide#ignore-files
apps/web lint: (Use `node --trace-warnings ...` to show where the warning was created)
packages/engine lint: Done
apps/server lint$ eslint .
apps/web lint: Done
apps/server lint: Done
## G8. Final verified runs
Scope: 4 of 5 workspace projects
packages/core test$ vitest run
packages/core test: 
packages/core test: [1m[30m[46m RUN [49m[39m[22m [36mv5.0.2 [39m[90mD:/app/chess engine/packages/core[39m
packages/core test: 
packages/core test: [90mstdout[2m | test/chess.test.ts[2m > [22m[2mchess.move behavior
packages/core test: [22m[39me2e5 threw: Error: Invalid move: {"from":"e2","to":"e5"}
packages/core test:     at Chess.move (D:\app\chess engine\node_modules\[4m.pnpm[24m\chess.js@1.4.0\node_modules\[4mchess.js[24m\dist\cjs\chess.js:2532:23)
packages/core test:     at D:/app/chess engine/packages/core/test/chess.test.ts:7:21
packages/core test:     at file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:1628:35
packages/core test:     at file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:2783:26
packages/core test:     at file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:3319:20
packages/core test:     at new Promise (<anonymous>)
packages/core test:     at runWithCancel (file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:3314:10)
packages/core test:     at file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:3299:20
packages/core test:     at new Promise (<anonymous>)
packages/core test:     at runWithTimeout (file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:3257:10)
packages/core test: e2e4 returned: Move {
packages/core test:   color: [32m'w'[39m,
packages/core test:   from: [32m'e2'[39m,
packages/core test:   to: [32m'e4'[39m,
packages/core test:   piece: [32m'p'[39m,
packages/core test:   captured: [90mundefined[39m,
packages/core test:   promotion: [90mundefined[39m,
packages/core test:   flags: [32m'b'[39m,
packages/core test:   san: [32m'e4'[39m,
packages/core test:   lan: [32m'e2e4'[39m,
packages/core test:   before: [32m'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'[39m,
packages/core test:   after: [32m'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'[39m
packages/core test: }
packages/core test: string e2e4 returned: Move {
packages/core test:   color: [32m'w'[39m,
packages/core test:   from: [32m'e2'[39m,
packages/core test:   to: [32m'e4'[39m,
packages/core test:   piece: [32m'p'[39m,
packages/core test:   captured: [90mundefined[39m,
packages/core test:   promotion: [90mundefined[39m,
packages/core test:   flags: [32m'b'[39m,
packages/core test:   san: [32m'e4'[39m,
packages/core test:   lan: [32m'e2e4'[39m,
packages/core test:   before: [32m'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'[39m,
packages/core test:   after: [32m'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'[39m
packages/core test: }
packages/core test: string e2e5 threw: Error: Invalid move: e2e5
packages/core test:     at Chess.move (D:\app\chess engine\node_modules\[4m.pnpm[24m\chess.js@1.4.0\node_modules\[4mchess.js[24m\dist\cjs\chess.js:2529:23)
packages/core test:     at D:/app/chess engine/packages/core/test/chess.test.ts:31:22
packages/core test:     at file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:1628:35
packages/core test:     at file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:2783:26
packages/core test:     at file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:3319:20
packages/core test:     at new Promise (<anonymous>)
packages/core test:     at runWithCancel (file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:3314:10)
packages/core test:     at file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:3299:20
packages/core test:     at new Promise (<anonymous>)
packages/core test:     at runWithTimeout (file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:3257:10)
packages/core test: 
packages/core test:  [32m?[39m test/chess.test.ts [2m([22m[2m1 test[22m[2m)[22m[32m 20[2mms[22m[39m
packages/core test:  [32m?[39m test/immutability.test.ts [2m([22m[2m1 test[22m[2m)[22m[32m 15[2mms[22m[39m
packages/core test: [90mstdout[2m | test/repetition.test.ts[2m > [22m[2mthreefold repetition is detected at third occurrence, not second
packages/core test: [22m[39m1 rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq - 1 1
packages/core test: 2 rnbqkb1r/pppppppp/5n2/8/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 2 2
packages/core test: 3 rnbqkb1r/pppppppp/5n2/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 3 2
packages/core test: 4 rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 4 3
packages/core test: 5 rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq - 5 3
packages/core test: 6 rnbqkb1r/pppppppp/5n2/8/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 6 4
packages/core test: 7 rnbqkb1r/pppppppp/5n2/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 7 4
packages/core test: 8 rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 8 5
packages/core test: 
packages/core test:  [32m?[39m test/rules.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 43[2mms[22m[39m
packages/core test:  [32m?[39m test/fen.test.ts [2m([22m[2m16 tests[22m[2m)[22m[32m 15[2mms[22m[39m
packages/core test: [90mstdout[2m | test/repetition.test.ts[2m > [22m[2mthreefold repetition is detected via different move orders
packages/core test: [22m[39mfirst occurrence fen: rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2
packages/core test: second occurrence fen: rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 4 4
packages/core test: 
packages/core test:  [32m?[39m test/pgn-advanced.test.ts [2m([22m[2m6 tests[22m[2m)[22m[32m 59[2mms[22m[39m
packages/core test:  [32m?[39m test/pgn.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 59[2mms[22m[39m
packages/core test:  [32m?[39m test/property.test.ts [2m([22m[2m1 test[22m[2m)[22m[32m 65[2mms[22m[39m
packages/core test:  [32m?[39m test/repetition.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 74[2mms[22m[39m
packages/core test:  [32m?[39m test/tree-utils.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 37[2mms[22m[39m
packages/core test:  [32m?[39m test/errors.test.ts [2m([22m[2m1 test[22m[2m)[22m[32m 3[2mms[22m[39m
packages/core test:  [32m?[39m test/ref.test.ts [2m([22m[2m11 tests[22m[2m)[22m[33m 419[2mms[22m[39m
packages/core test: [90mstdout[2m | test/perft.test.ts[2m > [22m[2mPerft correctness
packages/core test: [22m[39mStart Depth 1: Expected 20, Actual 20
packages/core test: Start Depth 2: Expected 400, Actual 400
packages/core test: Start Depth 3: Expected 8902, Actual 8902
packages/core test: Start Depth 4: Expected 197281, Actual 197281
packages/core test: Kiwipete Depth 1: Expected 48, Actual 48
packages/core test: Kiwipete Depth 2: Expected 2039, Actual 2039
packages/core test: Kiwipete Depth 3: Expected 97862, Actual 97862
packages/core test: Pos 3 Depth 1: Expected 14, Actual 14
packages/core test: Pos 3 Depth 2: Expected 191, Actual 191
packages/core test: Pos 3 Depth 3: Expected 2812, Actual 2812
packages/core test: Pos 3 Depth 4: Expected 43238, Actual 43238
packages/core test: Pos 4 Depth 1: Expected 6, Actual 6
packages/core test: Pos 4 Depth 2: Expected 264, Actual 264
packages/core test: Pos 4 Depth 3: Expected 9467, Actual 9467
packages/core test: Pos 5 Depth 1: Expected 44, Actual 44
packages/core test: Pos 5 Depth 2: Expected 1486, Actual 1486
packages/core test: Pos 5 Depth 3: Expected 62379, Actual 62379
packages/core test: 
packages/core test:  [32m?[39m test/perft.test.ts [2m([22m[2m1 test[22m[2m)[22m[33m 2621[2mms[22m[39m
packages/core test:    [33m[2m?[22m[39m Perft correctness[33m 2619[2mms[22m[39m
packages/core test: 
packages/core test: [2m Test Files [22m [1m[32m12 passed[39m[22m[90m (12)[39m
packages/core test: [2m      Tests [22m [1m[32m53 passed[39m[22m[90m (53)[39m
packages/core test: [2m   Start at [22m 14:58:43
packages/core test: [2m   Duration [22m 3.07s[2m (tests 65%, transform 21%, import 13%, worker 2%)[22m
packages/core test: 
packages/core test: Done
packages/engine test$ vitest run --dir test
apps/web test$ playwright test
packages/engine test: [33m(!) Your Vite config uses features that are unsupported by `configLoader: 'native'`, which is planned to become the default in a future major version of Vite:
packages/engine test:   - ESM syntax in a file loaded as CommonJS (vitest.config.ts:1:1). Use a `.mjs` extension or set `"type": "module"` in the closest package.json
packages/engine test: Set `VITE_CONFIG_NATIVE_IGNORE_WARNING=true` to suppress this warning.[39m
packages/engine test: 
packages/engine test: [1m[30m[46m RUN [49m[39m[22m [36mv5.0.2 [39m[90mD:/app/chess engine/packages/engine[39m
packages/engine test: 
packages/engine test:  [32m?[39m test/placeholder.test.ts [2m([22m[2m1 test[22m[2m)[22m[32m 5[2mms[22m[39m
packages/engine test:  [32m?[39m test/uci.test.ts [2m([22m[2m13 tests[22m[2m)[22m[32m 12[2mms[22m[39m
packages/engine test:  [32m?[39m test/native.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 11[2mms[22m[39m
apps/web test: 
apps/web test: Running 16 tests using 6 workers
apps/web test: 
packages/engine test:  [32m?[39m test/integration.test.ts [2m([22m[2m3 tests[22m[2m)[22m[33m 555[2mms[22m[39m
apps/web test: [1/16] [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: [2/16] [chromium] › test\board.spec.ts:78:7 › Board Performance & Interactions › Drag-and-drop: play a move by drag
apps/web test: [3/16] [chromium] › test\board.spec.ts:65:7 › Board Performance & Interactions › Click-to-move: play 1. e4
apps/web test: [4/16] [chromium] › test\board.spec.ts:102:7 › Board Performance & Interactions › En passant UI test
apps/web test: [5/16] [chromium] › test\board.spec.ts:90:7 › Board Performance & Interactions › Castling UI test
apps/web test: [6/16] [chromium] › test\board.spec.ts:116:7 › Board Performance & Interactions › Promotion UI test
packages/engine test:  [32m?[39m test/pool.test.ts [2m([22m[2m9 tests[22m[2m)[22m[33m 2093[2mms[22m[39m
packages/engine test:    [32m?[39m EnginePool [2m(9)[22m
packages/engine test:      [33m[2m?[22m[39m real-process test: recovers from external kill[33m 2074[2mms[22m[39m
packages/engine test: 
packages/engine test: [2m Test Files [22m [1m[32m5 passed[39m[22m[90m (5)[39m
packages/engine test: [2m      Tests [22m [1m[32m29 passed[39m[22m[90m (29)[39m
packages/engine test: [2m   Start at [22m 14:58:46
packages/engine test: [2m   Duration [22m 2.55s[2m (tests 76%, transform 13%, import 11%, worker 1%)[22m
packages/engine test: 
packages/engine test: Done
apps/server test$ vitest run --dir test
apps/server test: 
apps/server test: [1m[30m[46m RUN [49m[39m[22m [36mv5.0.2 [39m[90mD:/app/chess engine/apps/server[39m
apps/server test: 
apps/web test: [chromium] › test\board.spec.ts:102:7 › Board Performance & Interactions › En passant UI test
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:65:7 › Board Performance & Interactions › Click-to-move: play 1. e4
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:116:7 › Board Performance & Interactions › Promotion UI test
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:78:7 › Board Performance & Interactions › Drag-and-drop: play a move by drag
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:90:7 › Board Performance & Interactions › Castling UI test
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:116:7 › Board Performance & Interactions › Promotion UI test
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:65:7 › Board Performance & Interactions › Click-to-move: play 1. e4
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:78:7 › Board Performance & Interactions › Drag-and-drop: play a move by drag
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:90:7 › Board Performance & Interactions › Castling UI test
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:102:7 › Board Performance & Interactions › En passant UI test
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:65:7 › Board Performance & Interactions › Click-to-move: play 1. e4
apps/web test: BROWSER LOG: attemptMove from e2 to e4, piece: {type: p, color: w}
apps/web test: 
apps/web test: [7/16] [chromium] › test\board.spec.ts:131:7 › Board Performance & Interactions › Illegal move attempt snaps back with visible message
apps/web test: [chromium] › test\board.spec.ts:116:7 › Board Performance & Interactions › Promotion UI test
apps/web test: BROWSER LOG: attemptMove from e7 to e8, piece: {type: p, color: w}
apps/web test: 
apps/web test: BROWSER LOG: Setting promotion pending!
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:90:7 › Board Performance & Interactions › Castling UI test
apps/web test: BROWSER LOG: attemptMove from e1 to g1, piece: {type: k, color: w}
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:102:7 › Board Performance & Interactions › En passant UI test
apps/web test: BROWSER LOG: attemptMove from e5 to d6, piece: {type: p, color: w}
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:78:7 › Board Performance & Interactions › Drag-and-drop: play a move by drag
apps/web test: BROWSER LOG: attemptMove from e2 to e4, piece: {type: p, color: w}
apps/web test: 
apps/web test: [8/16] [chromium] › test\board.spec.ts:146:7 › Board Performance & Interactions › Board flip works
apps/web test: [9/16] [chromium] › test\board.spec.ts:153:7 › Board Performance & Interactions › Keyboard navigation works
apps/web test: [10/16] [chromium] › test\board.spec.ts:164:7 › Board Performance & Interactions › Invalid FEN shows error banner
apps/web test: [11/16] [chromium] › test\board.spec.ts:171:7 › Board Performance & Interactions › State-sync test: FEN matches board at each ply
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: Time to jump 1000 plies (Playwright roundtrip): 205ms
apps/web test: 
apps/server test:  [32m?[39m test/health.test.ts [2m([22m[2m1 test[22m[2m)[22m[33m 360[2mms[22m[39m
apps/server test:    [33m[2m?[22m[39m GET /health[33m 357[2mms[22m[39m
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:131:7 › Board Performance & Interactions › Illegal move attempt snaps back with visible message
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:146:7 › Board Performance & Interactions › Board flip works
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:153:7 › Board Performance & Interactions › Keyboard navigation works
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:164:7 › Board Performance & Interactions › Invalid FEN shows error banner
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:171:7 › Board Performance & Interactions › State-sync test: FEN matches board at each ply
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:131:7 › Board Performance & Interactions › Illegal move attempt snaps back with visible message
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:146:7 › Board Performance & Interactions › Board flip works
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:153:7 › Board Performance & Interactions › Keyboard navigation works
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:164:7 › Board Performance & Interactions › Invalid FEN shows error banner
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:171:7 › Board Performance & Interactions › State-sync test: FEN matches board at each ply
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:131:7 › Board Performance & Interactions › Illegal move attempt snaps back with visible message
apps/web test: BROWSER LOG: attemptMove from e2 to e5, piece: {type: p, color: w}
apps/web test: 
apps/web test: [12/16] [chromium] › test\board.spec.ts:190:7 › Board Performance & Interactions › 360px viewport test
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [13/16] [chromium] › test\features.spec.ts:6:7 › Additional UI Features › Board Editor can load a position
apps/web test: [14/16] [chromium] › test\features.spec.ts:30:7 › Additional UI Features › Game Picker works
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [15/16] [chromium] › test\features.spec.ts:43:7 › Additional UI Features › Checkmate and Claimable Draw display
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/server test:  [32m?[39m test/api.test.ts [2m([22m[2m10 tests[22m[2m)[22m[33m 1694[2mms[22m[39m
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/server test: 
apps/server test: [2m Test Files [22m [1m[32m2 passed[39m[22m[90m (2)[39m
apps/server test: [2m      Tests [22m [1m[32m11 passed[39m[22m[90m (11)[39m
apps/server test: [2m   Start at [22m 14:58:49
apps/server test: [2m   Duration [22m 3.06s[2m (tests 55%, import 27%, transform 18%)[22m
apps/server test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/server test: Done
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [16/16] [chromium] › test\smoke.spec.ts:3:5 › homepage has title and health status
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:190:7 › Board Performance & Interactions › 360px viewport test
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:190:7 › Board Performance & Interactions › 360px viewport test
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: Time for 100 single-ply advances (in-browser): 3405.60ms (Avg React Render: 105.27ms over 3 measures)
apps/web test: 
apps/web test:   16 passed (8.1s)
apps/web test: Done
packages/core build$ tsc
packages/core build: Done
packages/engine build$ tsc
apps/web build$ next build
packages/engine build: Done
apps/server build$ tsc
apps/server build: Done
apps/web build: ? Next.js 16.3.6 (Turbopack)
apps/web build: ? Running next.config.ts took 31ms
apps/web build: 
apps/web build:   Creating an optimized production build ...
apps/web build: ? Compiled successfully in 448ms
apps/web build:   Running TypeScript ...
apps/web build:   Finished TypeScript in 460ms ...
apps/web build:   Collecting page data using 5 workers ...
apps/web build:   Generating static pages using 5 workers (0/4) ...
apps/web build:   Generating static pages using 5 workers (1/4) 
apps/web build:   Generating static pages using 5 workers (2/4) 
apps/web build:   Generating static pages using 5 workers (3/4) 
apps/web build: ? Generating static pages using 5 workers (4/4) in 681ms
apps/web build:   Finalizing page optimization ...
apps/web build: 
apps/web build: Route (app)
apps/web build: + ? /
apps/web build: + ? /_not-found
apps/web build: + ? /test-engine
apps/web build: 
apps/web build: 
apps/web build: ?  (Static)  prerendered as static content
apps/web build: 
apps/web build: Done
Scope: 4 of 5 workspace projects
packages/core test$ vitest run
packages/core test: 
packages/core test: [1m[30m[46m RUN [49m[39m[22m [36mv5.0.2 [39m[90mD:/app/chess engine/packages/core[39m
packages/core test: 
packages/core test: [90mstdout[2m | test/chess.test.ts[2m > [22m[2mchess.move behavior
packages/core test: [22m[39me2e5 threw: Error: Invalid move: {"from":"e2","to":"e5"}
packages/core test:     at Chess.move (D:\app\chess engine\node_modules\[4m.pnpm[24m\chess.js@1.4.0\node_modules\[4mchess.js[24m\dist\cjs\chess.js:2532:23)
packages/core test:     at D:/app/chess engine/packages/core/test/chess.test.ts:7:21
packages/core test:     at file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:1628:35
packages/core test:     at file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:2783:26
packages/core test:     at file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:3319:20
packages/core test:     at new Promise (<anonymous>)
packages/core test:     at runWithCancel (file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:3314:10)
packages/core test:     at file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:3299:20
packages/core test:     at new Promise (<anonymous>)
packages/core test:     at runWithTimeout (file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:3257:10)
packages/core test: e2e4 returned: Move {
packages/core test:   color: [32m'w'[39m,
packages/core test:   from: [32m'e2'[39m,
packages/core test:   to: [32m'e4'[39m,
packages/core test:   piece: [32m'p'[39m,
packages/core test:   captured: [90mundefined[39m,
packages/core test:   promotion: [90mundefined[39m,
packages/core test:   flags: [32m'b'[39m,
packages/core test:   san: [32m'e4'[39m,
packages/core test:   lan: [32m'e2e4'[39m,
packages/core test:   before: [32m'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'[39m,
packages/core test:   after: [32m'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'[39m
packages/core test: }
packages/core test: string e2e4 returned: Move {
packages/core test:   color: [32m'w'[39m,
packages/core test:   from: [32m'e2'[39m,
packages/core test:   to: [32m'e4'[39m,
packages/core test:   piece: [32m'p'[39m,
packages/core test:   captured: [90mundefined[39m,
packages/core test:   promotion: [90mundefined[39m,
packages/core test:   flags: [32m'b'[39m,
packages/core test:   san: [32m'e4'[39m,
packages/core test:   lan: [32m'e2e4'[39m,
packages/core test:   before: [32m'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'[39m,
packages/core test:   after: [32m'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'[39m
packages/core test: }
packages/core test: string e2e5 threw: Error: Invalid move: e2e5
packages/core test:     at Chess.move (D:\app\chess engine\node_modules\[4m.pnpm[24m\chess.js@1.4.0\node_modules\[4mchess.js[24m\dist\cjs\chess.js:2529:23)
packages/core test:     at D:/app/chess engine/packages/core/test/chess.test.ts:31:22
packages/core test:     at file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:1628:35
packages/core test:     at file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:2783:26
packages/core test:     at file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:3319:20
packages/core test:     at new Promise (<anonymous>)
packages/core test:     at runWithCancel (file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:3314:10)
packages/core test:     at file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:3299:20
packages/core test:     at new Promise (<anonymous>)
packages/core test:     at runWithTimeout (file:///D:/app/chess%20engine/node_modules/[4m.pnpm[24m/vitest@5.0.2_@types+node@26_37a620a94c38aaf271885738118e9a73/node_modules/[4mvitest[24m/dist/chunks/run.C5UmxDPh.js:3257:10)
packages/core test: 
packages/core test:  [32m?[39m test/chess.test.ts [2m([22m[2m1 test[22m[2m)[22m[32m 21[2mms[22m[39m
packages/core test:  [32m?[39m test/immutability.test.ts [2m([22m[2m1 test[22m[2m)[22m[32m 12[2mms[22m[39m
packages/core test:  [32m?[39m test/property.test.ts [2m([22m[2m1 test[22m[2m)[22m[32m 42[2mms[22m[39m
packages/core test:  [32m?[39m test/fen.test.ts [2m([22m[2m16 tests[22m[2m)[22m[32m 18[2mms[22m[39m
packages/core test: [90mstdout[2m | test/repetition.test.ts[2m > [22m[2mthreefold repetition is detected at third occurrence, not second
packages/core test: [22m[39m1 rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq - 1 1
packages/core test: 2 rnbqkb1r/pppppppp/5n2/8/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 2 2
packages/core test: 3 rnbqkb1r/pppppppp/5n2/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 3 2
packages/core test: 4 rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 4 3
packages/core test: 5 rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq - 5 3
packages/core test: 6 rnbqkb1r/pppppppp/5n2/8/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 6 4
packages/core test: 7 rnbqkb1r/pppppppp/5n2/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 7 4
packages/core test: 8 rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 8 5
packages/core test: 
packages/core test: [90mstdout[2m | test/repetition.test.ts[2m > [22m[2mthreefold repetition is detected via different move orders
packages/core test: [22m[39mfirst occurrence fen: rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2
packages/core test: second occurrence fen: rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 4 4
packages/core test: 
packages/core test:  [32m?[39m test/repetition.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 49[2mms[22m[39m
packages/core test:  [32m?[39m test/pgn.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 55[2mms[22m[39m
packages/core test:  [32m?[39m test/pgn-advanced.test.ts [2m([22m[2m6 tests[22m[2m)[22m[32m 61[2mms[22m[39m
packages/core test:  [32m?[39m test/rules.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 84[2mms[22m[39m
packages/core test:  [32m?[39m test/tree-utils.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 35[2mms[22m[39m
packages/core test:  [32m?[39m test/errors.test.ts [2m([22m[2m1 test[22m[2m)[22m[32m 5[2mms[22m[39m
packages/core test:  [32m?[39m test/ref.test.ts [2m([22m[2m11 tests[22m[2m)[22m[33m 480[2mms[22m[39m
packages/core test: [90mstdout[2m | test/perft.test.ts[2m > [22m[2mPerft correctness
packages/core test: [22m[39mStart Depth 1: Expected 20, Actual 20
packages/core test: Start Depth 2: Expected 400, Actual 400
packages/core test: Start Depth 3: Expected 8902, Actual 8902
packages/core test: Start Depth 4: Expected 197281, Actual 197281
packages/core test: Kiwipete Depth 1: Expected 48, Actual 48
packages/core test: Kiwipete Depth 2: Expected 2039, Actual 2039
packages/core test: Kiwipete Depth 3: Expected 97862, Actual 97862
packages/core test: Pos 3 Depth 1: Expected 14, Actual 14
packages/core test: Pos 3 Depth 2: Expected 191, Actual 191
packages/core test: Pos 3 Depth 3: Expected 2812, Actual 2812
packages/core test: Pos 3 Depth 4: Expected 43238, Actual 43238
packages/core test: Pos 4 Depth 1: Expected 6, Actual 6
packages/core test: Pos 4 Depth 2: Expected 264, Actual 264
packages/core test: Pos 4 Depth 3: Expected 9467, Actual 9467
packages/core test: Pos 5 Depth 1: Expected 44, Actual 44
packages/core test: Pos 5 Depth 2: Expected 1486, Actual 1486
packages/core test: Pos 5 Depth 3: Expected 62379, Actual 62379
packages/core test: 
packages/core test:  [32m?[39m test/perft.test.ts [2m([22m[2m1 test[22m[2m)[22m[33m 2777[2mms[22m[39m
packages/core test:    [33m[2m?[22m[39m Perft correctness[33m 2775[2mms[22m[39m
packages/core test: 
packages/core test: [2m Test Files [22m [1m[32m12 passed[39m[22m[90m (12)[39m
packages/core test: [2m      Tests [22m [1m[32m53 passed[39m[22m[90m (53)[39m
packages/core test: [2m   Start at [22m 14:59:00
packages/core test: [2m   Duration [22m 3.31s[2m (tests 63%, transform 21%, import 14%, worker 1%)[22m
packages/core test: 
packages/core test: Done
packages/engine test$ vitest run --dir test
apps/web test$ playwright test
packages/engine test: [33m(!) Your Vite config uses features that are unsupported by `configLoader: 'native'`, which is planned to become the default in a future major version of Vite:
packages/engine test:   - ESM syntax in a file loaded as CommonJS (vitest.config.ts:1:1). Use a `.mjs` extension or set `"type": "module"` in the closest package.json
packages/engine test: Set `VITE_CONFIG_NATIVE_IGNORE_WARNING=true` to suppress this warning.[39m
packages/engine test: 
packages/engine test: [1m[30m[46m RUN [49m[39m[22m [36mv5.0.2 [39m[90mD:/app/chess engine/packages/engine[39m
packages/engine test: 
packages/engine test:  [32m?[39m test/placeholder.test.ts [2m([22m[2m1 test[22m[2m)[22m[32m 4[2mms[22m[39m
packages/engine test:  [32m?[39m test/uci.test.ts [2m([22m[2m13 tests[22m[2m)[22m[32m 11[2mms[22m[39m
packages/engine test:  [32m?[39m test/native.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 12[2mms[22m[39m
apps/web test: 
apps/web test: Running 16 tests using 6 workers
apps/web test: 
packages/engine test:  [32m?[39m test/integration.test.ts [2m([22m[2m3 tests[22m[2m)[22m[33m 648[2mms[22m[39m
apps/web test: [1/16] [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: [2/16] [chromium] › test\board.spec.ts:78:7 › Board Performance & Interactions › Drag-and-drop: play a move by drag
apps/web test: [3/16] [chromium] › test\board.spec.ts:65:7 › Board Performance & Interactions › Click-to-move: play 1. e4
apps/web test: [4/16] [chromium] › test\board.spec.ts:116:7 › Board Performance & Interactions › Promotion UI test
apps/web test: [5/16] [chromium] › test\board.spec.ts:90:7 › Board Performance & Interactions › Castling UI test
apps/web test: [6/16] [chromium] › test\board.spec.ts:102:7 › Board Performance & Interactions › En passant UI test
packages/engine test:  [32m?[39m test/pool.test.ts [2m([22m[2m9 tests[22m[2m)[22m[33m 2349[2mms[22m[39m
packages/engine test:    [32m?[39m EnginePool [2m(9)[22m
packages/engine test:      [33m[2m?[22m[39m real-process test: recovers from external kill[33m 2331[2mms[22m[39m
packages/engine test: 
packages/engine test: [2m Test Files [22m [1m[32m5 passed[39m[22m[90m (5)[39m
packages/engine test: [2m      Tests [22m [1m[32m29 passed[39m[22m[90m (29)[39m
packages/engine test: [2m   Start at [22m 14:59:04
packages/engine test: [2m   Duration [22m 2.73s[2m (tests 80%, transform 12%, import 7%, worker 1%)[22m
packages/engine test: 
packages/engine test: Done
apps/server test$ vitest run --dir test
apps/web test: [chromium] › test\board.spec.ts:78:7 › Board Performance & Interactions › Drag-and-drop: play a move by drag
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:78:7 › Board Performance & Interactions › Drag-and-drop: play a move by drag
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:90:7 › Board Performance & Interactions › Castling UI test
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:116:7 › Board Performance & Interactions › Promotion UI test
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:102:7 › Board Performance & Interactions › En passant UI test
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:65:7 › Board Performance & Interactions › Click-to-move: play 1. e4
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:90:7 › Board Performance & Interactions › Castling UI test
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:102:7 › Board Performance & Interactions › En passant UI test
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:116:7 › Board Performance & Interactions › Promotion UI test
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:65:7 › Board Performance & Interactions › Click-to-move: play 1. e4
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:78:7 › Board Performance & Interactions › Drag-and-drop: play a move by drag
apps/web test: BROWSER LOG: attemptMove from e2 to e4, piece: {type: p, color: w}
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:65:7 › Board Performance & Interactions › Click-to-move: play 1. e4
apps/web test: BROWSER LOG: attemptMove from e2 to e4, piece: {type: p, color: w}
apps/web test: 
apps/web test: [7/16] [chromium] › test\board.spec.ts:131:7 › Board Performance & Interactions › Illegal move attempt snaps back with visible message
apps/web test: [chromium] › test\board.spec.ts:90:7 › Board Performance & Interactions › Castling UI test
apps/web test: BROWSER LOG: attemptMove from e1 to g1, piece: {type: k, color: w}
apps/web test: 
apps/web test: [8/16] [chromium] › test\board.spec.ts:146:7 › Board Performance & Interactions › Board flip works
apps/web test: [chromium] › test\board.spec.ts:102:7 › Board Performance & Interactions › En passant UI test
apps/web test: BROWSER LOG: attemptMove from e5 to d6, piece: {type: p, color: w}
apps/web test: 
apps/web test: [9/16] [chromium] › test\board.spec.ts:153:7 › Board Performance & Interactions › Keyboard navigation works
apps/web test: [chromium] › test\board.spec.ts:116:7 › Board Performance & Interactions › Promotion UI test
apps/web test: BROWSER LOG: attemptMove from e7 to e8, piece: {type: p, color: w}
apps/web test: 
apps/web test: BROWSER LOG: Setting promotion pending!
apps/web test: 
apps/web test: [10/16] [chromium] › test\board.spec.ts:164:7 › Board Performance & Interactions › Invalid FEN shows error banner
apps/web test: [11/16] [chromium] › test\board.spec.ts:171:7 › Board Performance & Interactions › State-sync test: FEN matches board at each ply
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: Time to jump 1000 plies (Playwright roundtrip): 190ms
apps/web test: 
apps/server test: 
apps/server test: [1m[30m[46m RUN [49m[39m[22m [36mv5.0.2 [39m[90mD:/app/chess engine/apps/server[39m
apps/server test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:131:7 › Board Performance & Interactions › Illegal move attempt snaps back with visible message
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:146:7 › Board Performance & Interactions › Board flip works
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:153:7 › Board Performance & Interactions › Keyboard navigation works
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:164:7 › Board Performance & Interactions › Invalid FEN shows error banner
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:171:7 › Board Performance & Interactions › State-sync test: FEN matches board at each ply
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:146:7 › Board Performance & Interactions › Board flip works
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:131:7 › Board Performance & Interactions › Illegal move attempt snaps back with visible message
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:153:7 › Board Performance & Interactions › Keyboard navigation works
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:164:7 › Board Performance & Interactions › Invalid FEN shows error banner
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:171:7 › Board Performance & Interactions › State-sync test: FEN matches board at each ply
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/server test:  [32m?[39m test/health.test.ts [2m([22m[2m1 test[22m[2m)[22m[33m 559[2mms[22m[39m
apps/server test:    [33m[2m?[22m[39m GET /health[33m 555[2mms[22m[39m
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [12/16] [chromium] › test\board.spec.ts:190:7 › Board Performance & Interactions › 360px viewport test
apps/web test: [chromium] › test\board.spec.ts:131:7 › Board Performance & Interactions › Illegal move attempt snaps back with visible message
apps/web test: BROWSER LOG: attemptMove from e2 to e5, piece: {type: p, color: w}
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [13/16] [chromium] › test\features.spec.ts:6:7 › Additional UI Features › Board Editor can load a position
apps/web test: [14/16] [chromium] › test\features.spec.ts:30:7 › Additional UI Features › Game Picker works
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [15/16] [chromium] › test\features.spec.ts:43:7 › Additional UI Features › Checkmate and Claimable Draw display
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [16/16] [chromium] › test\smoke.spec.ts:3:5 › homepage has title and health status
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:190:7 › Board Performance & Interactions › 360px viewport test
apps/web test: BROWSER LOG: %cDownload the React DevTools for a better development experience: https://react.dev/link/react-devtools font-weight:bold
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:190:7 › Board Performance & Interactions › 360px viewport test
apps/web test: BROWSER LOG: [HMR] connected
apps/web test: 
apps/web test: [chromium] › test\board.spec.ts:12:7 › Board Performance & Interactions › 1000-ply game performance
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/server test:  [32m?[39m test/api.test.ts [2m([22m[2m10 tests[22m[2m)[22m[33m 1649[2mms[22m[39m
apps/server test: 
apps/server test: [2m Test Files [22m [1m[32m2 passed[39m[22m[90m (2)[39m
apps/server test: [2m      Tests [22m [1m[32m11 passed[39m[22m[90m (11)[39m
apps/server test: [2m   Start at [22m 14:59:08
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/server test: [2m   Duration [22m 2.80s[2m (tests 62%, import 22%, transform 15%)[22m
apps/server test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/server test: Done
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: BROWSER LOG: Invalid path traversal attempted
apps/web test: 
apps/web test: Time for 100 single-ply advances (in-browser): 3398.80ms (Avg React Render: 96.70ms over 3 measures)
apps/web test: 
apps/web test:   16 passed (7.5s)
apps/web test: Done
packages/core build$ tsc
packages/core build: Done
packages/engine build$ tsc
apps/web build$ next build
packages/engine build: Done
apps/server build$ tsc
apps/web build: ? Next.js 16.3.6 (Turbopack)
apps/web build: ? Running next.config.ts took 34ms
apps/server build: Done
apps/web build: 
apps/web build:   Creating an optimized production build ...
apps/web build: ? Compiled successfully in 377ms
apps/web build:   Running TypeScript ...
apps/web build:   Finished TypeScript in 417ms ...
apps/web build:   Collecting page data using 5 workers ...
apps/web build:   Generating static pages using 5 workers (0/4) ...
apps/web build:   Generating static pages using 5 workers (1/4) 
apps/web build:   Generating static pages using 5 workers (2/4) 
apps/web build:   Generating static pages using 5 workers (3/4) 
apps/web build: ? Generating static pages using 5 workers (4/4) in 772ms
apps/web build:   Finalizing page optimization ...
apps/web build: 
apps/web build: Route (app)
apps/web build: + ? /
apps/web build: + ? /_not-found
apps/web build: + ? /test-engine
apps/web build: 
apps/web build: 
apps/web build: ?  (Static)  prerendered as static content
apps/web build: 
apps/web build: Done
