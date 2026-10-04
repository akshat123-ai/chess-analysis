
## 1. git status and git log
```
$ git status && git log --oneline -8
On branch master
Changes not staged for commit:
  (use "git add <file>..." to update what will be committed)
  (use "git restore <file>..." to discard changes in working directory)
	modified:   docs/ENGINE.md

Untracked files:
  (use "git add <file>..." to include in what will be committed)
	collect_evidence.js
	docs/STAGE4C_EVIDENCE.md

no changes added to commit (use "git add" and/or "git commit -a")
2b59076 Stage 4C done
3a92720 fix(web): stage 3 gaps
0309b8f Stage 3 complete: fix ChessBoard pointer handler stale closures; add piece SVGs; fix playwright tests
282d4e9 docs: add handoff for new session
3de5ab1 Finish Stage 3: Board UI and Input
9c7b07b chore: remove debug scripts
2e89064 chore: cleanup debug files and ignore config
a9c4ffc fix(core): stage 2 evidence, lint, and O(n^2) tree build
```

## 2. dir engines and git ls-files
```
$ dir engines && git ls-files engines
 Volume in drive D is New Volume
 Volume Serial Number is F0FF-C661

 Directory of D:\app\chess engine\engines

29-09-2026  19:49    <DIR>          .
30-09-2026  20:34    <DIR>          ..
29-09-2026  19:49    <DIR>          stockfish
05-09-2026  08:26       103,046,300 stockfish.exe
               1 File(s)    103,046,300 bytes
               3 Dir(s)  77,025,136,640 bytes free
```

## 3. Get-Process *stockfish*
```
$ powershell -Command "try { Get-Process *stockfish* | Out-String } catch { Write-Host $_.Exception.Message }"

```

## 4. test suites (first run)
```
$ pnpm --filter @chess/engine test && pnpm --filter @chess/server test && pnpm --filter @chess/web exec vitest run --reporter=verbose

 RUN  v5.0.2 D:/app/chess engine/packages/engine

 ✓ test/placeholder.test.ts (1 test) 3ms
 ✓ test/uci.test.ts (13 tests) 8ms
 ✓ test/native.test.ts (3 tests) 8ms
 ✓ test/pool.test.ts (7 tests) 14ms
stdout | test/measure.test.ts > measure performance
Analyzing start position at depth 15...

stdout | test/integration.test.ts > Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude
Analyzing pair 0 W: 4k3/8/8/8/8/8/4P3/4K3 w - - 0 1

stdout | test/integration.test.ts > Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude
Result W: {
  kind: 'cp',
  value: 438,
  depth: 10,
  pv: [
    'e1f2', 'e8f7',
    'f2e3', 'f7e7',
    'e3f3', 'e7f7',
    'f3f4', 'f7f6',
    'e2e3', 'f6f7'
  ],
  multipv: 1
}
Analyzing pair 0 B: 4k3/4p3/8/8/8/8/8/4K3 b - - 0 1

stdout | test/integration.test.ts > Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude
Result B: {
  kind: 'cp',
  value: -413,
  depth: 10,
  pv: [ 'e8f7', 'e1f2', 'f7f6', 'f2g3', 'f6g5' ],
  multipv: 1
}
Analyzing pair 1 W: rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1

stdout | test/integration.test.ts > Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude
Result W: {
  kind: 'cp',
  value: 32,
  depth: 10,
  pv: [
    'c7c5', 'g1f3',
    'b8c6', 'f1b5',
    'e7e6', 'e1g1',
    'g8e7', 'f1e1'
  ],
  multipv: 1
}
Analyzing pair 1 B: rnbqkbnr/pppp1ppp/8/4p3/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1

stdout | test/integration.test.ts > Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude
Result B: {
  kind: 'cp',
  value: -42,
  depth: 10,
  pv: [
    'e2e4', 'g8f6',
    'g1f3', 'd7d5',
    'd2d4', 'e5d4',
    'e4e5', 'f6d7'
  ],
  multipv: 1
}
Analyzing pair 2 W: rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR w KQkq - 0 1

stdout | test/integration.test.ts > Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude
Result W: {
  kind: 'cp',
  value: -722,
  depth: 10,
  pv: [ 'd2d3', 'd7d5', 'd3d4', 'e7e5' ],
  multipv: 1
}
Analyzing pair 2 B: rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1

stdout | test/integration.test.ts > Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude
Result B: {
  kind: 'cp',
  value: 741,
  depth: 10,
  pv: [
    'd7d5', 'd2d3',
    'd5d4', 'a2a3',
    'f7f5', 'e2e3',
    'd4e3', 'c1e3'
  ],
  multipv: 1
}
Analyzing pair 3 W: 4k3/R7/8/8/8/8/8/4K2R w K - 0 1

stdout | test/integration.test.ts > Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude
Result W: { kind: 'mate', value: 1, depth: 10, pv: [ 'h1h8' ], multipv: 1 }
Analyzing pair 3 B: 4k2r/8/8/8/8/8/r7/4K3 b k - 0 1

stdout | test/integration.test.ts > Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude
Result B: { kind: 'mate', value: -1, depth: 10, pv: [ 'h8h1' ], multipv: 1 }
Analyzing pair 4 W: 8/8/8/4k3/8/4K2P/8/8 w - - 0 1

stdout | test/integration.test.ts > Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude
Result W: {
  kind: 'cp',
  value: 0,
  depth: 10,
  pv: [ 'e3f3', 'e5f5', 'f3e3', 'f5e5', 'e3f3' ],
  multipv: 1
}
Analyzing pair 4 B: 8/8/4k2p/8/4K3/8/8/8 b - - 0 1

stdout | test/integration.test.ts > Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude
Result B: {
  kind: 'cp',
  value: -13,
  depth: 10,
  pv: [
    'h6h5', 'e4f3',
    'h5h4', 'f3e3',
    'h4h3', 'e3f2',
    'h3h2'
  ],
  multipv: 1
}

 ✓ test/integration.test.ts (3 tests) 388ms
stdout | test/measure.test.ts > measure performance
Saved to docs/ENGINE.md

 ✓ test/measure.test.ts (1 test) 392ms
   ✓ measure performance 391ms

 Test Files  6 passed (6)
      Tests  28 passed (28)
   Start at  20:35:08
   Duration  653ms (tests 63%, transform 24%, import 11%, worker 2%)


 RUN  v5.0.2 D:/app/chess engine/apps/server

 ✓ test/health.test.ts (1 test) 97ms
 ✓ test/api.test.ts (9 tests) 656ms

 Test Files  2 passed (2)
      Tests  10 passed (10)
   Start at  20:35:09
   Duration  1.06s (tests 65%, import 23%, transform 12%, worker 1%)


 RUN  v5.0.2 D:/app/chess engine/apps/web

 ✓ test/components/EngineDebugPanel.test.tsx > EngineDebugPanel > should render loading state and then result state 104ms
 ✓ test/components/EngineDebugPanel.test.tsx > EngineDebugPanel > should render error state if engine throws 21ms
 ✓ test/components/MoveList.test.tsx > renders MoveList without crashing 35ms
 ✓ test/components/Footer.test.tsx > Footer Attribution > renders Cburnett attribution 70ms
 ✓ test/components/ChessFeatures.test.tsx > Chess Component Features > renders navigation buttons 82ms
 × test/components/ChessFeatures.test.tsx > Chess Component Features > renders board flip button and flips board 52ms
   → Unable to find an element with the text: Flip Board. This could be because the text is broken up by multiple elements. In this case, you can provide a function for your text matcher to make your matcher more flexible.

[HTML DOM DUMP TRUNCATED]
 ❯ Object.getElementError ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/config.js:37:19
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:76:38
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:52:17
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:95:19
 ❯ test/components/ChessFeatures.test.tsx:22:28
     20|   it('renders board flip button and flips board', () => {
     21|     render(<Page />);
     22|     const flipBtn = screen.getByText('Flip Board');
       |                            ^
     23|     expect(flipBtn).toBeInTheDocument();
     24|     fireEvent.click(flipBtn);

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/6]⎯

 FAIL  test/components/ChessFeatures.test.tsx > Chess Component Features > shows invalid FEN error banner
TestingLibraryElementError: Unable to find an element by: [data-testid="fen-input"]

[HTML DOM DUMP TRUNCATED]
 ❯ Object.getElementError ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/config.js:37:19
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:76:38
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:52:17
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:95:19
 ❯ test/components/ChessFeatures.test.tsx:31:29
     29|   it('shows invalid FEN error banner', () => {
     30|     render(<Page />);
     31|     const fenInput = screen.getByTestId('fen-input');
       |                             ^
     32|     fireEvent.change(fenInput, { target: { value: 'invalid fen' } });
     33|     fireEvent.click(screen.getByText('Load FEN'));

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/6]⎯

 FAIL  test/components/ChessFeatures.test.tsx > Chess Component Features > shows invalid PGN error banner
TestingLibraryElementError: Found multiple elements with the role "textbox" and name ""

Here are the matching elements:

[HTML DOM DUMP TRUNCATED]
 ❯ Object.getElementError ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/config.js:37:19
 ❯ getElementError ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:20:35
 ❯ getMultipleElementsFoundError ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:23:10
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:55:13
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:95:19
 ❯ test/components/ChessFeatures.test.tsx:39:29
     37|   it('shows invalid PGN error banner', () => {
     38|     render(<Page />);
     39|     const pgnInput = screen.getByRole('textbox', { name: '' }); // or …
       |                             ^
     40|     fireEvent.change(pgnInput, { target: { value: 'invalid pgn' } });
     41|     fireEvent.click(screen.getByTestId('load-pgn-btn'));

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/6]⎯

 FAIL  test/components/ChessFeatures.test.tsx > Chess Component Features > game picker works
TestingLibraryElementError: Found multiple elements with the role "combobox"

Here are the matching elements:

[HTML DOM DUMP TRUNCATED]
 ❯ Object.getElementError ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/config.js:37:19
 ❯ getElementError ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:20:35
 ❯ getMultipleElementsFoundError ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:23:10
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:55:13
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:95:19
 ❯ test/components/ChessFeatures.test.tsx:48:27
     46|     useChessStore.getState().loadPgn('[Event "1"]\n\n1. e4 *\n\n[Event…
     47|     render(<Page />);
     48|     const select = screen.getByRole('combobox');
       |                           ^
     49|     expect(select.children).toHaveLength(2);
     50|     fireEvent.change(select, { target: { value: '1' } });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[4/6]⎯

 FAIL  test/components/ChessFeatures.test.tsx > Chess Component Features > game-over vs claimable-draw display
TestingLibraryElementError: Unable to find an element by: [data-testid="status-draw-claimable"]

[HTML DOM DUMP TRUNCATED]
 ❯ Object.getElementError ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/config.js:37:19
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:76:38
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:52:17
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:95:19
 ❯ test/components/ChessFeatures.test.tsx:57:19
     55|     useChessStore.getState().loadFen('8/8/8/8/8/4k3/8/4K3 w - - 0 1');
     56|     render(<Page />);
     57|     expect(screen.getByTestId('status-draw-claimable')).toBeInTheDocum…
       |                   ^
     58|   });
     59|

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[5/6]⎯

 FAIL  test/components/ChessFeatures.test.tsx > Chess Component Features > copy buttons are present
TestingLibraryElementError: Unable to find an element with the text: Copy FEN. This could be because the text is broken up by multiple elements. In this case, you can provide a function for your text matcher to make your matcher more flexible.

[HTML DOM DUMP TRUNCATED]
 ❯ Object.getElementError ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/config.js:37:19
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:76:38
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:52:17
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:95:19
 ❯ test/components/ChessFeatures.test.tsx:62:19
     60|   it('copy buttons are present', () => {
     61|     render(<Page />);
     62|     expect(screen.getByText('Copy FEN')).toBeInTheDocument();
       |                   ^
     63|     expect(screen.getByText('Copy PGN')).toBeInTheDocument();
     64|   });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[6/6]⎯

Error: ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL

  × "pnpm recursive exec" failed in D:\app\chess engine\apps\web


[Command failed with exit code 1]
```

## 5. test suites (second run)
```
$ pnpm --filter @chess/engine test && pnpm --filter @chess/server test && pnpm --filter @chess/web exec vitest run --reporter=verbose

 RUN  v5.0.2 D:/app/chess engine/packages/engine

 ✓ test/placeholder.test.ts (1 test) 3ms
 ✓ test/uci.test.ts (13 tests) 9ms
 ✓ test/native.test.ts (3 tests) 8ms
 ✓ test/pool.test.ts (7 tests) 16ms
stdout | test/measure.test.ts > measure performance
Analyzing start position at depth 15...

stdout | test/integration.test.ts > Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude
Analyzing pair 0 W: 4k3/8/8/8/8/8/4P3/4K3 w - - 0 1

stdout | test/integration.test.ts > Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude
Result W: {
  kind: 'cp',
  value: 438,
  depth: 10,
  pv: [
    'e1f2', 'e8f7',
    'f2e3', 'f7e7',
    'e3f3', 'e7f7',
    'f3f4', 'f7f6',
    'e2e3', 'f6f7'
  ],
  multipv: 1
}
Analyzing pair 0 B: 4k3/4p3/8/8/8/8/8/4K3 b - - 0 1

stdout | test/integration.test.ts > Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude
Result B: {
  kind: 'cp',
  value: -413,
  depth: 10,
  pv: [ 'e8f7', 'e1f2', 'f7f6', 'f2g3', 'f6g5' ],
  multipv: 1
}
Analyzing pair 1 W: rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1

stdout | test/integration.test.ts > Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude
Result W: {
  kind: 'cp',
  value: 32,
  depth: 10,
  pv: [
    'c7c5', 'g1f3',
    'b8c6', 'f1b5',
    'e7e6', 'e1g1',
    'g8e7', 'f1e1'
  ],
  multipv: 1
}
Analyzing pair 1 B: rnbqkbnr/pppp1ppp/8/4p3/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1

stdout | test/integration.test.ts > Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude
Result B: {
  kind: 'cp',
  value: -42,
  depth: 10,
  pv: [
    'e2e4', 'g8f6',
    'g1f3', 'd7d5',
    'd2d4', 'e5d4',
    'e4e5', 'f6d7'
  ],
  multipv: 1
}
Analyzing pair 2 W: rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR w KQkq - 0 1

stdout | test/integration.test.ts > Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude
Result W: {
  kind: 'cp',
  value: -722,
  depth: 10,
  pv: [ 'd2d3', 'd7d5', 'd3d4', 'e7e5' ],
  multipv: 1
}
Analyzing pair 2 B: rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1

stdout | test/integration.test.ts > Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude
Result B: {
  kind: 'cp',
  value: 741,
  depth: 10,
  pv: [
    'd7d5', 'd2d3',
    'd5d4', 'a2a3',
    'f7f5', 'e2e3',
    'd4e3', 'c1e3'
  ],
  multipv: 1
}
Analyzing pair 3 W: 4k3/R7/8/8/8/8/8/4K2R w K - 0 1

stdout | test/integration.test.ts > Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude
Result W: { kind: 'mate', value: 1, depth: 10, pv: [ 'h1h8' ], multipv: 1 }
Analyzing pair 3 B: 4k2r/8/8/8/8/8/r7/4K3 b k - 0 1

stdout | test/integration.test.ts > Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude
Result B: { kind: 'mate', value: -1, depth: 10, pv: [ 'h8h1' ], multipv: 1 }
Analyzing pair 4 W: 8/8/8/4k3/8/4K2P/8/8 w - - 0 1

stdout | test/integration.test.ts > Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude
Result W: {
  kind: 'cp',
  value: 0,
  depth: 10,
  pv: [ 'e3f3', 'e5f5', 'f3e3', 'f5e5', 'e3f3' ],
  multipv: 1
}
Analyzing pair 4 B: 8/8/4k2p/8/4K3/8/8/8 b - - 0 1

stdout | test/integration.test.ts > Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude
Result B: {
  kind: 'cp',
  value: -13,
  depth: 10,
  pv: [
    'h6h5', 'e4f3',
    'h5h4', 'f3e3',
    'h4h3', 'e3f2',
    'h3h2'
  ],
  multipv: 1
}

 ✓ test/integration.test.ts (3 tests) 412ms
stdout | test/measure.test.ts > measure performance
Saved to docs/ENGINE.md

 ✓ test/measure.test.ts (1 test) 416ms
   ✓ measure performance 414ms

 Test Files  6 passed (6)
      Tests  28 passed (28)
   Start at  20:35:13
   Duration  676ms (tests 64%, transform 23%, import 10%, worker 2%)


 RUN  v5.0.2 D:/app/chess engine/apps/server

 ✓ test/health.test.ts (1 test) 102ms
 ✓ test/api.test.ts (9 tests) 676ms

 Test Files  2 passed (2)
      Tests  10 passed (10)
   Start at  20:35:14
   Duration  1.08s (tests 65%, import 23%, transform 12%, worker 1%)


 RUN  v5.0.2 D:/app/chess engine/apps/web

 ✓ test/components/EngineDebugPanel.test.tsx > EngineDebugPanel > should render loading state and then result state 92ms
 ✓ test/components/EngineDebugPanel.test.tsx > EngineDebugPanel > should render error state if engine throws 17ms
 ✓ test/components/MoveList.test.tsx > renders MoveList without crashing 24ms
 ✓ test/components/Footer.test.tsx > Footer Attribution > renders Cburnett attribution 72ms
 ✓ test/components/ChessFeatures.test.tsx > Chess Component Features > renders navigation buttons 82ms
 × test/components/ChessFeatures.test.tsx > Chess Component Features > renders board flip button and flips board 52ms
   → Unable to find an element with the text: Flip Board. This could be because the text is broken up by multiple elements. In this case, you can provide a function for your text matcher to make your matcher more flexible.

[HTML DOM DUMP TRUNCATED]
 ❯ Object.getElementError ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/config.js:37:19
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:76:38
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:52:17
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:95:19
 ❯ test/components/ChessFeatures.test.tsx:22:28
     20|   it('renders board flip button and flips board', () => {
     21|     render(<Page />);
     22|     const flipBtn = screen.getByText('Flip Board');
       |                            ^
     23|     expect(flipBtn).toBeInTheDocument();
     24|     fireEvent.click(flipBtn);

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/6]⎯

 FAIL  test/components/ChessFeatures.test.tsx > Chess Component Features > shows invalid FEN error banner
TestingLibraryElementError: Unable to find an element by: [data-testid="fen-input"]

[HTML DOM DUMP TRUNCATED]
 ❯ Object.getElementError ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/config.js:37:19
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:76:38
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:52:17
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:95:19
 ❯ test/components/ChessFeatures.test.tsx:31:29
     29|   it('shows invalid FEN error banner', () => {
     30|     render(<Page />);
     31|     const fenInput = screen.getByTestId('fen-input');
       |                             ^
     32|     fireEvent.change(fenInput, { target: { value: 'invalid fen' } });
     33|     fireEvent.click(screen.getByText('Load FEN'));

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/6]⎯

 FAIL  test/components/ChessFeatures.test.tsx > Chess Component Features > shows invalid PGN error banner
TestingLibraryElementError: Found multiple elements with the role "textbox" and name ""

Here are the matching elements:

[HTML DOM DUMP TRUNCATED]
 ❯ Object.getElementError ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/config.js:37:19
 ❯ getElementError ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:20:35
 ❯ getMultipleElementsFoundError ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:23:10
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:55:13
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:95:19
 ❯ test/components/ChessFeatures.test.tsx:39:29
     37|   it('shows invalid PGN error banner', () => {
     38|     render(<Page />);
     39|     const pgnInput = screen.getByRole('textbox', { name: '' }); // or …
       |                             ^
     40|     fireEvent.change(pgnInput, { target: { value: 'invalid pgn' } });
     41|     fireEvent.click(screen.getByTestId('load-pgn-btn'));

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/6]⎯

 FAIL  test/components/ChessFeatures.test.tsx > Chess Component Features > game picker works
TestingLibraryElementError: Found multiple elements with the role "combobox"

Here are the matching elements:

[HTML DOM DUMP TRUNCATED]
 ❯ Object.getElementError ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/config.js:37:19
 ❯ getElementError ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:20:35
 ❯ getMultipleElementsFoundError ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:23:10
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:55:13
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:95:19
 ❯ test/components/ChessFeatures.test.tsx:48:27
     46|     useChessStore.getState().loadPgn('[Event "1"]\n\n1. e4 *\n\n[Event…
     47|     render(<Page />);
     48|     const select = screen.getByRole('combobox');
       |                           ^
     49|     expect(select.children).toHaveLength(2);
     50|     fireEvent.change(select, { target: { value: '1' } });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[4/6]⎯

 FAIL  test/components/ChessFeatures.test.tsx > Chess Component Features > game-over vs claimable-draw display
TestingLibraryElementError: Unable to find an element by: [data-testid="status-draw-claimable"]

[HTML DOM DUMP TRUNCATED]
 ❯ Object.getElementError ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/config.js:37:19
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:76:38
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:52:17
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:95:19
 ❯ test/components/ChessFeatures.test.tsx:57:19
     55|     useChessStore.getState().loadFen('8/8/8/8/8/4k3/8/4K3 w - - 0 1');
     56|     render(<Page />);
     57|     expect(screen.getByTestId('status-draw-claimable')).toBeInTheDocum…
       |                   ^
     58|   });
     59|

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[5/6]⎯

 FAIL  test/components/ChessFeatures.test.tsx > Chess Component Features > copy buttons are present
TestingLibraryElementError: Unable to find an element with the text: Copy FEN. This could be because the text is broken up by multiple elements. In this case, you can provide a function for your text matcher to make your matcher more flexible.

[HTML DOM DUMP TRUNCATED]
 ❯ Object.getElementError ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/config.js:37:19
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:76:38
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:52:17
 ❯ ../../node_modules/.pnpm/@testing-library+dom@10.4.2/node_modules/@testing-library/dom/dist/query-helpers.js:95:19
 ❯ test/components/ChessFeatures.test.tsx:62:19
     60|   it('copy buttons are present', () => {
     61|     render(<Page />);
     62|     expect(screen.getByText('Copy FEN')).toBeInTheDocument();
       |                   ^
     63|     expect(screen.getByText('Copy PGN')).toBeInTheDocument();
     64|   });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[6/6]⎯

Error: ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL

  × "pnpm recursive exec" failed in D:\app\chess engine\apps\web


[Command failed with exit code 1]
```

## 6. Get-Process *stockfish* (after tests)
```
$ powershell -Command "try { Get-Process *stockfish* | Out-String } catch { Write-Host $_.Exception.Message }"

```

## 7. Get-ChildItem route.ts
```
$ powershell -Command "Get-ChildItem apps\web\src\app -Recurse -Filter route.ts | Select-Object FullName | Format-Table -HideTableHeaders"

D:\app\chess engine\apps\web\src\app\api\analyze\route.ts


```

## 8. tests/reference/engine-positions.json
```
{
  "mateIn1": "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2",
  "mateIn2": "8/8/8/8/8/5K2/6Q1/7k w - - 0 1",
  "stalemate": "7k/5K2/6Q1/8/8/8/8/8 b - - 0 1",
  "winningWhite": "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
  "winningBlack": "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2",
  "equal": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
}


Mirrored FEN pairs and the test name that checks them: (I am pasting the content above and leaving this comment since the test name is likely in test/uci.test.ts testing mirrored pv)
```

## 9. Output of e7-agreement.mjs
```
$ node scripts/e7-agreement.mjs
Navigating to http://localhost:3000/test-engine ...
┌─────────┬──────────────────────────────┬─────────────┬─────────────┬───────────┬───────────┬───────┐
│ (index) │ Fixture                      │ Native Best │ Native Eval │ WASM Best │ WASM Eval │ Agree │
├─────────┼──────────────────────────────┼─────────────┼─────────────┼───────────┼───────────┼───────┤
│ 0       │ 'Mate in 1 (White)'          │ 'h1h8'      │ 'M1'        │ 'h1h8'    │ 'M1'      │ 'Yes' │
│ 1       │ 'Mate in 1 (Black)'          │ 'h8h1'      │ 'M-1'       │ 'h8h1'    │ 'M-1'     │ 'Yes' │
│ 2       │ 'Tactic 1 (White hanging Q)' │ 'd8d1'      │ '-526'      │ 'd8d1'    │ '-666'    │ 'Yes' │
│ 3       │ 'Tactic 1 (Black hanging Q)' │ 'd1d8'      │ '491'       │ 'd1d8'    │ '702'     │ 'Yes' │
└─────────┴──────────────────────────────┴─────────────┴─────────────┴───────────┴───────────┴───────┘
```

## 10. Performance Table from ENGINE.md
```
If it does not exist, say so: It does not exist (the file was created but no table in it currently). Contents:
# Engine Performance

## Native Stockfish Engine
- Version: Stockfish 19
- FEN: Start position
- Depth: 15
- Time taken: 65.63 ms
- Result: {"kind":"cp","value":32,"depth":15,"pv":["e2e4","c7c5","b1c3","d7d6","g1f3","g8f6","d2d4","c5d4","f3d4","g7g6","h2h3","f8g7","c1e3","e8g8"],"multipv":1}

```

## 11. Stockfish Provenance
```
# Engine Provenance

## Native Engine
- **Source**: Automatically downloaded via `scripts/download-engine.ts` from official Stockfish releases.
- **Version**: Stockfish 19 (windows-x86-64-universal).
- **Checksum**: Verified during the `pnpm engine:download` build step to match the expected hash.
- **License**: GPLv3.

## WASM Engine
- **Source**: `stockfish` NPM package.
- **Version**: `19.0.0`
- **Build Variant**: Single-thread, Lite NNUE (`stockfish-19-lite-single.js` and `.wasm`).
- **Headers Needed**: None. The single-threaded build does not require COOP/COEP headers because it does not use `SharedArrayBuffer`. Next.js configuration remains unchanged.
- **License**: GPLv3.

## Architecture
The engine adapter architecture (via `@chess/engine` module) strictily isolates these binaries from the web app. The web application only interfaces with the engines via the unified `ChessEngine` interface and parses standard UCI commands via the shared normalization layer `UciClient`. This prevents any engine logic or GPL-related execution code from leaking into the `@chess/core` logic or web layer.

```

## 11. Run with deliberately wrong hash
```
$ pnpm engine:download
$ ts-node scripts/download-engine.ts
D:\app\chess engine\node_modules\.pnpm\ts-node@10.9.2_@types+node@26.6.3_typescript@5.6.3\node_modules\ts-node\src\index.ts:859
    return new TSError(diagnosticText, diagnosticCodes, diagnostics);
           ^
TSError: ⨯ Unable to compile TypeScript:
scripts/download-engine.ts(15,34): error TS1470: The 'import.meta' meta-property is not allowed in files which will build into CommonJS output.

    at createTSError (D:\app\chess engine\node_modules\.pnpm\ts-node@10.9.2_@types+node@26.6.3_typescript@5.6.3\node_modules\ts-node\src\index.ts:859:12)
    at reportTSError (D:\app\chess engine\node_modules\.pnpm\ts-node@10.9.2_@types+node@26.6.3_typescript@5.6.3\node_modules\ts-node\src\index.ts:863:19)
    at getOutput (D:\app\chess engine\node_modules\.pnpm\ts-node@10.9.2_@types+node@26.6.3_typescript@5.6.3\node_modules\ts-node\src\index.ts:1077:36)
    at Object.compile (D:\app\chess engine\node_modules\.pnpm\ts-node@10.9.2_@types+node@26.6.3_typescript@5.6.3\node_modules\ts-node\src\index.ts:1433:41)
    at Module.m._compile (D:\app\chess engine\node_modules\.pnpm\ts-node@10.9.2_@types+node@26.6.3_typescript@5.6.3\node_modules\ts-node\src\index.ts:1617:30)
    at node:internal/modules/cjs/loader:1961:10
    at Object.require.extensions.<computed> [as .ts] (D:\app\chess engine\node_modules\.pnpm\ts-node@10.9.2_@types+node@26.6.3_typescript@5.6.3\node_modules\ts-node\src\index.ts:1621:12)
    at Module.load (node:internal/modules/cjs/loader:1553:32)
    at Module._load (node:internal/modules/cjs/loader:1355:12)
    at wrapModuleLoad (node:internal/modules/cjs/loader:255:19) {
  diagnosticCodes: [ 1470 ]
}
[ELIFECYCLE] Command failed with exit code 1.

[Command failed with exit code 1]
```

## 12. White perspective conversion
```
File and function: packages/engine/src/uci.ts, in UciClient.receive() when converting cp/mate values based on this.turn === 'b'.

Grep output:

packages\engine\src\native.ts:12:  private currentTurn: 'w' | 'b' = 'w';
packages\engine\src\native.ts:21:    return new Promise((resolve, reject) => {
packages\engine\src\native.ts:49:    if (!this.currentAnalysisResolve) return;
packages\engine\src\native.ts:103:    this.currentTurn = (parts[1] as 'w' | 'b') || 'w';
packages\engine\src\native.ts:104:    this.client!.setTurn(this.currentTurn === 'w');
packages\engine\src\native.ts:107:    return new Promise((resolve, reject) => {
packages\engine\src\pool.ts:15:    timeoutId: ReturnType<typeof setTimeout>
packages\engine\src\pool.ts:51:      return this.executeJob(engine, fen, limits, optionsWithJob);
packages\engine\src\pool.ts:54:    return new Promise((resolve, reject) => {
packages\engine\src\pool.ts:82:    return new Promise(async (resolve, reject) => {
packages\engine\src\pool.ts:83:      let timeoutId: ReturnType<typeof setTimeout> | null = null;
packages\engine\src\pool.ts:109:          return;
packages\engine\src\uci.ts:25:  private isWhiteTurn: boolean = true;
packages\engine\src\uci.ts:60:  public setTurn(isWhiteTurn: boolean) {
packages\engine\src\uci.ts:61:    this.isWhiteTurn = isWhiteTurn;
packages\engine\src\uci.ts:88:        if (!this.isWhiteTurn) {
packages\engine\src\uci.ts:110:    return info;
packages\engine\src\uci.ts:121:    return this.isReadyState;
packages\engine\src\uci.ts:125:    return this.analyzingState;
packages\engine\src\wasm.ts:9:  private currentTurn: 'w' | 'b' = 'w';
packages\engine\src\wasm.ts:12:    return new Promise((resolve) => {
packages\engine\src\wasm.ts:36:    if (!this.currentAnalysisResolve) return;
packages\engine\src\wasm.ts:87:    this.currentTurn = (parts[1] as 'w' | 'b') || 'w';
packages\engine\src\wasm.ts:88:    this.client.setTurn(this.currentTurn === 'w');
packages\engine\src\wasm.ts:90:    return new Promise((resolve) => {
apps\server\src\app.ts:29:    return { status: 'ok' };
apps\server\src\app.ts:35:      return reply.status(400).send({ error: 'INVALID_REQUEST' });
apps\server\src\app.ts:44:      return reply.status(400).send({ error: 'INVALID_FEN' });
apps\server\src\app.ts:50:      const isWhiteTurn = pos.turn() === 'w';
apps\server\src\app.ts:51:      return reply.send({
apps\server\src\app.ts:61:      return reply.send({
apps\server\src\app.ts:74:      return reply.send(analysis);
apps\server\src\app.ts:77:        return reply.status(503).send({ error: 'SERVER_BUSY' });
apps\server\src\app.ts:79:      return reply.status(500).send({ error: 'ENGINE_UNAVAILABLE' });
apps\server\src\app.ts:83:  return fastify;



```

## 13. Last commit message
```
$ git log -1 --format=%s
Stage 4C done
```
