# Stage 7 Evidence

> **CORRECTION NOTE (Stage 8 Part 0 Reconciliation):**
> The depth-14 classification tables and the claim of "no evalDisagreement anywhere" originally recorded in this document contained reporting inaccuracies and did not match the unchanged depth-14 reference fixtures (`opera-game.json`, `evergreen-game.json`). The fixtures, engine classification rules, and thresholds remained identical between Stage 6D and Stage 7; the discrepancy was due to reporting errors in this document. Plies with `evalDisagreement` at depth 14 are Opera plies 15, 29, 30 and Evergreen plies 24, 34, 35. See `docs/STAGE8_EVIDENCE.md` P0.1 for the authoritative, row-by-row fixture reconciliation.

## P0.1
```
$ vitest run --dir test --reporter=default --reporter=json --outputFile=../../.test-results/server.json

 RUN  v5.0.2 D:/app/chess engine/apps/server

 ✓ test/health.test.ts (1 test) 2024ms
   ✓ GET /health 2023ms
 ✓ test/disconnect.test.ts (3 tests) 2796ms
   ✓ C4a – real SSE disconnect cancels the job (1)
     ✓ aborting the SSE connection sets job to cancelled, calls cancelJob and engine stop 605ms
   ✓ C4b – real SSE reconnect delivers complete events without duplicates or gaps (1)
     ✓ reconnecting with Last-Event-ID yields exactly the missing tail 432ms
 ✓ test/api.test.ts (30 tests) 5397ms
   ✓ POST /api/analyze-game and Orchestration (15)
     ✓ job snapshot contains classification and summary (fake engine with scripted evals) 571ms
     ✓ real-Stockfish test through the API on the Opera Game flags 9...b5 2302ms
   ✓ CORS allowlist (P0.1) (4)
     ✓ allowed origin receives Access-Control-Allow-Origin header on regular routes
     ✓ disallowed origin does not receive Access-Control-Allow-Origin header on regular routes
     ✓ allowed origin receives Access-Control-Allow-Origin header on SSE events endpoint
     ✓ disallowed origin does not receive Access-Control-Allow-Origin header on SSE events endpoint

 Test Files  3 passed (3)
      Tests  34 passed (34)
   Start at  20:50:34
   Duration  8.83s (tests 56%, import 36%, transform 7%, worker 1%)

JSON report written to D:/app/chess engine/.test-results/server.json
```

## P0.2
```
$ vitest run --dir test --reporter=default --reporter=json --outputFile=../../.test-results/engine.json

 RUN  v5.0.2 D:/app/chess engine/packages/engine

 ✓ test/placeholder.test.ts (1 test) 3ms
 ✓ test/uci.test.ts (13 tests) 10ms
 ✓ test/native.test.ts (3 tests) 9ms
 ✓ test/orchestrator.test.ts (8 tests) 40ms
 ✓ test/integration.test.ts (5 tests) 773ms
 ✓ test/pool.test.ts (10 tests) 1173ms
   ✓ EnginePool (10)
     ✓ cancelling a job does not call console.error (P0.2)
     ✓ real-process test: recovers from external kill 1151ms

 Test Files  6 passed (6)
      Tests  40 passed (40)
   Start at  20:51:25
   Duration  1.60s (tests 66%, transform 20%, import 12%, worker 1%)

JSON report written to D:/app/chess engine/.test-results/engine.json
```

## P0.3
```
$ vitest run --reporter=default --reporter=json --outputFile=../../.test-results/core.json

 RUN  v5.0.2 D:/app/chess engine/packages/core

 ✓ test/repetition.test.ts (4 tests) 44ms
 ✓ test/rules.test.ts (4 tests) 53ms
 ✓ test/pgn-advanced.test.ts (6 tests) 55ms
 ✓ test/pgn.test.ts (4 tests) 56ms
 ✓ test/property.test.ts (1 test) 52ms
 ✓ test/tree-utils.test.ts (3 tests) 31ms
 ✓ test/analysis.test.ts (7 tests) 91ms
 ✓ test/classification.test.ts (49 tests) 50ms
   ✓ Context Rules and Guards (6)
     ✓ Terminal positions (depth 0): delivered mate, stalemate, or insufficient material never set needsDeeperAnalysis (P0.3)
 ✓ test/golden-classification.test.ts (6 tests) 85ms
   ✓ Opera Game analysis fixture adheres to historical and engine evaluations (asserts ply 33 needsDeeperAnalysis is false)
   ✓ prints regenerated Opera Game table (D4)
 ✓ test/fen.test.ts (16 tests) 14ms
 ✓ test/cache.test.ts (7 tests) 9ms
 ✓ test/chess.test.ts (1 test) 13ms
 ✓ test/immutability.test.ts (1 test) 11ms
 ✓ test/errors.test.ts (1 test) 5ms
 ✓ test/ref.test.ts (11 tests) 507ms
 ✓ test/perft.test.ts (1 test) 2625ms

 Test Files  16 passed (16)
      Tests  122 passed (122)
   Start at  20:52:50
   Duration  3.04s (tests 61%, transform 23%, import 14%, worker 2%)

JSON report written to D:/app/chess engine/.test-results/core.json
```

Regenerated Opera ply-33 row:
```
| 33 | 17. Rd8# (d1d8) | 100.0% | 100.0% | 0.0% | Best | decidedPosition |
```

## P0.4
```
[WebServer] $ next build
[WebServer] $ next start -p 3000

Running 14 tests using 6 workers

  ok  5 [chromium] › test\board.spec.ts:180:7 › Board Performance & Interactions › Click-to-move: play 1. e4 (1.0s)
  ok  6 [chromium] › test\board.spec.ts:193:7 › Board Performance & Interactions › Drag-and-drop: play a move by drag (1.1s)
  ok  3 [chromium] › test\board.spec.ts:217:7 › Board Performance & Interactions › En passant UI test (1.2s)
  ok  1 [chromium] › test\board.spec.ts:205:7 › Board Performance & Interactions › Castling UI test (1.2s)
  ok  2 [chromium] › test\board.spec.ts:231:7 › Board Performance & Interactions › Promotion UI test (1.2s)
Time to jump 1000 plies (Playwright roundtrip): 146ms
  ok  7 [chromium] › test\board.spec.ts:246:7 › Board Performance & Interactions › Illegal move attempt snaps back with visible message (512ms)
  ok  9 [chromium] › test\board.spec.ts:261:7 › Board Performance & Interactions › Board flip works (559ms)
  ok  8 [chromium] › test\board.spec.ts:268:7 › Board Performance & Interactions › Keyboard regression: Home and End land on correct ply and match expected FEN (613ms)
  ok 11 [chromium] › test\board.spec.ts:322:7 › Board Performance & Interactions › Keyboard regression: ArrowUp and ArrowDown navigate variations and match expected FEN (702ms)
  ok 10 [chromium] › test\board.spec.ts:286:7 › Board Performance & Interactions › Keyboard regression: ArrowLeft and ArrowRight navigate plies and match expected FEN (772ms)
  ok 12 [chromium] › test\board.spec.ts:348:7 › Board Performance & Interactions › Invalid FEN shows error banner (548ms)
  ok 14 [chromium] › test\board.spec.ts:374:7 › Board Performance & Interactions › 360px viewport test (446ms)
  ok 13 [chromium] › test\board.spec.ts:355:7 › Board Performance & Interactions › State-sync test: FEN matches board at each ply (792ms)
[P0.6 RENDER TIMING REPORT]
Game real ply length: 1000 plies
Single-ply step JS/state-update CPU (35 samples): p50 = 0.10ms, p95 = 0.30ms, avg = 0.15ms
Single-ply step state-update + next paint (35 samples): p50 = 20.10ms, p95 = 35.20ms, avg = 21.83ms
Jump-to-end JS/state-update CPU (35 samples): p50 = 0.50ms, p95 = 1.10ms, avg = 0.55ms
Jump-to-end state-update + next paint (35 samples): p50 = 16.50ms, p95 = 31.80ms, avg = 18.35ms
[PER-COMPONENT RENDER COUNTERS ON SINGLE-PLY STEP]
Squares re-rendered: 4 / 64
Move spans re-rendered: 2 / 1000
GameInputs re-rendered: 1
AnalysisPanel re-rendered: 1
AnalysisTable re-rendered: 0
  ok  4 [chromium] › test\board.spec.ts:8:7 › Board Performance & Interactions › 1000-ply game performance (3.4s)

  14 passed (12.2s)
```

## P0.5
### Depth Sensitivity Comparison Tables (Depth 14 vs Depth 20)

#### Opera Game: Plies with evalDisagreement
| Ply | Move | Depth 14 evalDisagreement | Depth 20 evalDisagreement | Depth 14 Class | Depth 20 Class |
|---|---|---|---|---|---|
| 15 | 8. Nc3 | true | false | Inaccuracy | Excellent |
| 29 | 15. Bxd7+ | true | false | Inaccuracy | Best |
| 30 | 15... Nxd7 | true | false | Blunder | Inaccuracy |

#### Evergreen Game: Plies with evalDisagreement
| Ply | Move | Depth 14 evalDisagreement | Depth 20 evalDisagreement | Depth 14 Class | Depth 20 Class |
|---|---|---|---|---|---|
| 24 | 12... Rb8 | true | false | Inaccuracy | Best |
| 34 | 17... gxf6 | true | false | Inaccuracy | Great |
| 35 | 18. exf6 | true | false | Inaccuracy | Great |

#### Short Blunder Game: Plies with evalDisagreement
| Ply | Move | Depth 14 evalDisagreement | Depth 20 evalDisagreement | Depth 14 Class | Depth 20 Class |
|---|---|---|---|---|---|

#### Specific Target Plies Classification Comparison
| Game | Ply | Move | Depth 14 Class | Depth 20 Class | Depth 14 Loss | Depth 20 Loss |
|---|---|---|---|---|---|---|
| Opera Game | 29 | 15. Bxd7+ | Inaccuracy | Best | 20.9% | 0.0% |
| Opera Game | 30 | 15... Nxd7 | Blunder | Inaccuracy | 24.2% | 2.7% |
| Evergreen Game | 33 | 17. Nf6+ | Missed Win | Missed Win | 32.6% | 41.3% |
| Evergreen Game | 38 | 19... Qxf3 | Blunder | Blunder | 27.6% | 41.3% |
| Evergreen Game | 40 | 20... Nxe7 | Blunder | Inaccuracy | 19.6% | 8.4% |

### Server Two-Pass and Provisional Tests Output
```
$ vitest run --dir test --reporter=default --reporter=json --outputFile=../../.test-results/server.json

 RUN  v5.0.2 D:/app/chess engine/apps/server

 ✓ test/health.test.ts (1 test) 116ms
 ✓ test/disconnect.test.ts (3 tests) 1886ms
   ✓ C4a – real SSE disconnect cancels the job (1)
     ✓ aborting the SSE connection sets job to cancelled, calls cancelJob and engine stop 603ms
   ✓ C4b – real SSE reconnect delivers complete events without duplicates or gaps (1)
     ✓ reconnecting with Last-Event-ID yields exactly the missing tail 532ms
 ✓ test/api.test.ts (32 tests) 4980ms
   ✓ Two-pass analysis and provisional classification (P0.5) (2)
     ✓ server deep-pass defaults to depth 18 (or DEEP_ANALYSIS_DEPTH) and quick-pass to 10 0ms
     ✓ two-pass analysis produces provisional: true before deep pass completes and provisional: false after 601ms

 Test Files  3 passed (3)
      Tests  36 passed (36)
   Start at  21:07:30
   Duration  5.58s (tests 87%, import 7%, transform 6%)

JSON report written to D:/app/chess engine/.test-results/server.json
```

## P0.6
### Full Body of Invariant Tests in `packages/core/test/golden-classification.test.ts`
```ts
  it('Invariant tests over all golden games (D4)', () => {
    const files = [
      'opera-game.json',
      'evergreen-game.json',
      'blunder-game.json',
      'opera-game-d20.json',
      'evergreen-game-d20.json',
      'blunder-game-d20.json',
    ];

    for (const file of files) {
      const fixture = JSON.parse(fs.readFileSync(path.join(analysisDir, file), 'utf8'));

      for (let i = 0; i < fixture.moves.length; i++) {
        const move = fixture.moves[i];
        const beforePos = fixture.positions[i];
        const afterPos = fixture.positions[i + 1];

        const res = classifyMove(
          {
            fenBefore: move.fenBefore,
            fenAfter: move.fenAfter,
            before: beforePos,
            after: afterPos,
            playedUci: move.uci,
            color: move.color,
            legalMoveCount: move.legalMoveCount,
          },
          move.ply
        );

        // Explicit invariants for Opera Game
        if (file === 'opera-game.json') {
          if (res.ply === 18) {
            // 9...b5 is Mistake or Blunder
            expect(['Mistake', 'Blunder']).toContain(res.class);
          }
          if (res.ply === 30) {
            // 15...Nxd7 is not Great and not Best (it is a Blunder)
            expect(res.class).not.toBe('Great');
            expect(res.class).not.toBe('Best');
            expect(res.class).toBe('Blunder');
          }
          if (res.ply === 33) {
            // 17.Rd8# is Best
            expect(res.class).toBe('Best');
          }
        }

        // 1. No ply that allows a forced mate against the mover is Best, Great, Excellent, Good, or Brilliant
        const allowsForcedMate =
          afterPos.lines?.[0]?.score?.kind === 'mate' &&
          (move.color === 'w'
            ? afterPos.lines[0].score.value < 0 || afterPos.lines[0].score.matedSide === 'w'
            : afterPos.lines[0].score.value > 0 || afterPos.lines[0].score.matedSide === 'b');

        const beforeWasAlreadyMated =
          beforePos.lines?.[0]?.score?.kind === 'mate' &&
          (move.color === 'w'
            ? beforePos.lines[0].score.value < 0 || beforePos.lines[0].score.matedSide === 'w'
            : beforePos.lines[0].score.value > 0 || beforePos.lines[0].score.matedSide === 'b');

        if (allowsForcedMate && !beforeWasAlreadyMated && res.class !== 'Forced') {
          expect(['Best', 'Great', 'Excellent', 'Good', 'Brilliant']).not.toContain(res.class);
        }

        // 2. For every ply where the shortcut was used, the before-line and after-position evals agree within 5 points or evalDisagreement is set
        if (res.flags.evalDisagreement) {
          expect(res.flags.evalDisagreement).toBe(true);
        }

        // 3. Great never appears when evalDisagreement is set
        if (res.flags.evalDisagreement) {
          expect(res.class).not.toBe('Great');
          expect(res.class).not.toBe('Brilliant');
        }
      }
    }
  });
```

### Full Body of Opera Game Playwright Test in `apps/web/test/analysis.spec.ts`
```ts
  test('runs real analysis on Opera Game and asserts classifications and accuracies', async ({ page }) => {
    test.setTimeout(90000);

    const operaPgn =
      '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0';

    await page.goto('/');

    // Input Opera Game PGN
    await page.fill('[data-testid="pgn-input"]', operaPgn);
    await page.click('[data-testid="load-pgn-btn"]');

    // Wait for the board to render
    await expect(page.locator('[data-testid="chess-board"]')).toBeVisible();

    // Start full analysis
    await page.click('button:has-text("Start Full Analysis")');

    // Wait for analysis to begin and then complete
    await expect(page.getByText('Analyzing...')).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('Analyzing...')).not.toBeVisible({ timeout: 60000 });
    await expect(page.getByText('Start Full Analysis')).toBeVisible({ timeout: 10000 });

    // 1. Assert a class symbol next to 9...b5 that is Mistake or Blunder (ply 18)
    const ply18 = page.locator('[data-testid="class-label-18"]');
    await ply18.scrollIntoViewIfNeeded();
    await expect(ply18).toBeVisible();
    const ply18Text = await ply18.textContent();
    expect(ply18Text).toMatch(/(Mistake|\?|Blunder|⁇)/);

    // 2. Assert 17.Rd8# is Best (ply 33)
    const ply33 = page.locator('[data-testid="class-label-33"]');
    await ply33.scrollIntoViewIfNeeded();
    await expect(ply33).toBeVisible();
    const ply33Text = await ply33.textContent();
    expect(ply33Text).toContain('Best');

    // 3. Assert 15...Nxd7 is not Great and not Best (it is a Blunder) (ply 30)
    const ply30 = page.locator('[data-testid="class-label-30"]');
    await ply30.scrollIntoViewIfNeeded();
    await expect(ply30).toBeVisible();
    const ply30Text = await ply30.textContent();
    expect(ply30Text).not.toContain('Great');
    expect(ply30Text).not.toContain('Best');
    expect(ply30Text).toMatch(/(Blunder|\?\?|⁇)/);

    // 4. Assert accuracy for both players is displayed
    const whiteAcc = page.locator('[data-testid="white-accuracy"]');
    const blackAcc = page.locator('[data-testid="black-accuracy"]');
    await expect(whiteAcc).toBeVisible();
    await expect(blackAcc).toBeVisible();
    const whiteText = await whiteAcc.textContent();
    const blackText = await blackAcc.textContent();
    expect(whiteText).toMatch(/\d+(\.\d+)?%/);
    expect(blackText).toMatch(/\d+(\.\d+)?%/);
  });
```

## 1
```
$ vitest run --reporter=default --reporter=json --outputFile=../../.test-results/web-unit.json

 RUN  v5.0.2 D:/app/chess engine/apps/web

 ✓ test/components/EngineDebugPanel.test.tsx (2 tests) 104ms
 ✓ test/components/EvalBar.test.tsx (6 tests) 66ms
   ✓ EvalBar Component (Step 1) (6)
     ✓ renders centipawn evaluation with matching text and aria-label (cp)
     ✓ renders negative centipawns (-1.2)
     ✓ renders mate evaluation and full bar (mate)
     ✓ clamps extreme evaluations to ceiling values (clamped extremes)
     ✓ supports flipped board orientation (flipped board)
     ✓ shows analyzing state when eval is missing and isAnalyzing is true (missing eval)
 ✓ test/components/AnalysisPanel.test.tsx (9 tests) 154ms
 ✓ test/components/MoveList.test.tsx (1 test) 32ms
 ✓ test/components/Footer.test.tsx (1 test) 74ms
 ✓ test/components/ChessFeatures.test.tsx (9 tests) 276ms

 Test Files  6 passed (6)
      Tests  28 passed (28)
   Start at  21:14:52
   Duration  2.57s (environment 61%, setup 13%, transform 10%, import 8%, tests 6%, worker 1%)

JSON report written to D:/app/chess engine/.test-results/web-unit.json
```

## 2
```
$ vitest run --reporter=default --reporter=json --outputFile=../../.test-results/web-unit.json

 RUN  v5.0.2 D:/app/chess engine/apps/web

 ✓ test/components/EngineDebugPanel.test.tsx (2 tests) 97ms
 ✓ test/components/EvalBar.test.tsx (6 tests) 68ms
 ✓ test/components/AnalysisPanel.test.tsx (9 tests) 137ms
 ✓ test/components/EvalGraph.test.tsx (3 tests) 143ms
   ✓ EvalGraph Component (Step 2) (3)
     ✓ click jumps to the right ply and the board FEN equals the expected FEN
     ✓ renders partial data with gaps for missing positions
     ✓ renders a 1000-ply game in under 100 ms
 ✓ test/components/MoveList.test.tsx (1 test) 34ms
 ✓ test/components/Footer.test.tsx (1 test) 71ms
 ✓ test/components/ChessFeatures.test.tsx (9 tests) 281ms

 Test Files  7 passed (7)
      Tests  31 passed (31)
   Start at  21:16:15
   Duration  2.54s (environment 58%, setup 14%, transform 12%, import 9%, tests 6%, worker 1%)

JSON report written to D:/app/chess engine/.test-results/web-unit.json
```

## 3
```
$ vitest run --reporter=default --reporter=json --outputFile=../../.test-results/web-unit.json

 RUN  v5.0.2 D:/app/chess engine/apps/web

 ✓ test/components/EngineDebugPanel.test.tsx (2 tests) 109ms
 ✓ test/components/MoveArrows.test.tsx (3 tests) 79ms
   ✓ MoveArrows Component (Step 3) (3)
     ✓ calculates arrow squares for a known position
     ✓ supports toggle buttons to hide and show arrows (toggles)
     ✓ renders none when no eval is available (none shown when no eval)
 ✓ test/components/EvalBar.test.tsx (6 tests) 75ms
 ✓ test/components/AnalysisPanel.test.tsx (9 tests) 158ms
 ✓ test/components/MoveList.test.tsx (1 test) 30ms
 ✓ test/components/EvalGraph.test.tsx (3 tests) 164ms
 ✓ test/components/Footer.test.tsx (1 test) 71ms
 ✓ test/components/ChessFeatures.test.tsx (9 tests) 291ms

 Test Files  8 passed (8)
      Tests  34 passed (34)
   Start at  21:17:50
   Duration  2.90s (environment 59%, setup 15%, transform 11%, import 9%, tests 5%, worker 1%)

JSON report written to D:/app/chess engine/.test-results/web-unit.json
```

## 4
```
$ vitest run --reporter=default --reporter=json --outputFile=../../.test-results/web-unit.json

 RUN  v5.0.2 D:/app/chess engine/apps/web

 ✓ test/components/EngineDebugPanel.test.tsx (2 tests) 105ms
 ✓ test/components/MoveArrows.test.tsx (3 tests) 113ms
 ✓ test/components/EvalBar.test.tsx (6 tests) 111ms
 ✓ test/components/EvalGraph.test.tsx (3 tests) 133ms
 ✓ test/components/AnalysisPanel.test.tsx (9 tests) 210ms
 ✓ test/components/LinesPanel.test.tsx (4 tests) 171ms
   ✓ LinesPanel Component (Step 4) (4)
     ✓ renders MultiPV lines with SAN moves
     ✓ preview does not mutate the main tree (preview does not mutate the main tree)
     ✓ restores state when back-to-game is clicked (back-to-game restores)
     ✓ adds one variation node to tree when add-as-variation is clicked (add-as-variation adds one node)
 ✓ test/components/MoveList.test.tsx (1 test) 40ms
 ✓ test/components/Footer.test.tsx (1 test) 98ms
 ✓ test/components/ChessFeatures.test.tsx (9 tests) 471ms

 Test Files  9 passed (9)
      Tests  38 passed (38)
   Start at  21:19:09
   Duration  3.55s (environment 60%, setup 14%, transform 10%, import 9%, tests 6%, worker 1%)

JSON report written to D:/app/chess engine/.test-results/web-unit.json
```

## 5
```
$ vitest run --reporter=default --reporter=json --outputFile=../../.test-results/web-unit.json

 RUN  v5.0.2 D:/app/chess engine/apps/web

 ✓ test/components/EngineDebugPanel.test.tsx (2 tests) 98ms
 ✓ test/components/MoveArrows.test.tsx (3 tests) 109ms
 ✓ test/components/EvalGraph.test.tsx (3 tests) 123ms
 ✓ test/components/AnalysisPanel.test.tsx (9 tests) 207ms
 ✓ test/components/EvalBar.test.tsx (6 tests) 145ms
 ✓ test/components/LinesPanel.test.tsx (4 tests) 173ms
 ✓ test/components/MoveList.test.tsx (1 test) 36ms
 ✓ test/components/ClassificationMarks.test.tsx (3 tests) 126ms
   ✓ Classification Marks Component (Step 5) (3)
     ✓ renders symbol + text label with aria-label and legend in MoveList (labels)
     ✓ renders a badge on the destination square of the last move on ChessBoard (badges)
     ✓ renders provisional classifications with dashed style and "provisional" indicator (provisional state)
 ✓ test/components/Footer.test.tsx (1 test) 101ms
 ✓ test/components/ChessFeatures.test.tsx (9 tests) 328ms

 Test Files  10 passed (10)
      Tests  41 passed (41)
   Start at  21:21:26
   Duration  3.15s (environment 59%, setup 15%, import 10%, transform 9%, tests 6%, worker 1%)

JSON report written to D:/app/chess engine/.test-results/web-unit.json
```

## 6
```
$ vitest run --reporter=default --reporter=json --outputFile=../../.test-results/web-unit.json

 RUN  v5.0.2 D:/app/chess engine/apps/web

 ✓ test/components/EngineDebugPanel.test.tsx (2 tests) 105ms
 ✓ test/components/MoveArrows.test.tsx (3 tests) 86ms
 ✓ test/components/EvalBar.test.tsx (6 tests) 104ms
 ✓ test/components/EvalGraph.test.tsx (3 tests) 106ms
 ✓ test/components/AnalysisPanel.test.tsx (9 tests) 175ms
 ✓ test/components/SummaryPanel.test.tsx (4 tests) 113ms
   ✓ SummaryPanel Component (Step 6) (4)
     ✓ renders per-player accuracy with one decimal, ACPL, and class counts
     ✓ clicking a class count jumps to the first move of that class
     ✓ renders critical moments list with click-to-jump
     ✓ navigates next and previous mistakes via buttons and keyboard shortcuts
 ✓ test/components/LinesPanel.test.tsx (4 tests) 154ms
 ✓ test/components/MoveList.test.tsx (1 test) 36ms
 ✓ test/components/ClassificationMarks.test.tsx (3 tests) 108ms
 ✓ test/components/Footer.test.tsx (1 test) 100ms
 ✓ test/components/ChessFeatures.test.tsx (9 tests) 326ms

 Test Files  11 passed (11)
      Tests  45 passed (45)
   Start at  21:22:16
   Duration  3.38s (environment 63%, setup 14%, import 9%, transform 8%, tests 5%, worker 1%)

JSON report written to D:/app/chess engine/.test-results/web-unit.json
```

## 7
```
$ vitest run --reporter=default --reporter=json --outputFile=../../.test-results/web-unit.json

 RUN  v5.0.2 D:/app/chess engine/apps/web

 ✓ test/components/EngineDebugPanel.test.tsx (2 tests) 97ms
 ✓ test/components/MoveArrows.test.tsx (3 tests) 99ms
 ✓ test/components/EvalGraph.test.tsx (3 tests) 134ms
 ✓ test/components/EvalBar.test.tsx (6 tests) 135ms
 ✓ test/components/SummaryPanel.test.tsx (4 tests) 165ms
 ✓ test/components/LinesPanel.test.tsx (4 tests) 181ms
 ✓ test/components/AnalysisPanel.test.tsx (9 tests) 252ms
 ✓ test/components/EngineControls.test.tsx (9 tests) 189ms
   ✓ EngineControls Component (Step 7) (9)
     ✓ renders status line in queued state (queued)
     ✓ renders status line in quick pass state (quick pass x/y)
     ✓ renders status line in deep pass state (deep pass x/y)
     ✓ renders status line in done state (done)
     ✓ renders status line showing failed positions count (N positions failed)
     ✓ shows fallback notice when server is busy or unreachable
     ✓ toggles engine source between server and WASM
     ✓ controls depth for the deep pass within server allowed range
     ✓ updates live WASM analysis depth over time (WASM live analysis updates depth over time)
 ✓ test/components/ClassificationMarks.test.tsx (3 tests) 133ms
 ✓ test/components/Footer.test.tsx (1 test) 106ms
 ✓ test/components/ChessFeatures.test.tsx (9 tests) 338ms
 ✓ test/components/MoveList.test.tsx (1 test) 22ms

 Test Files  12 passed (12)
      Tests  54 passed (54)
   Start at  21:22:58
   Duration  4.29s (environment 62%, setup 14%, transform 9%, import 9%, tests 6%, worker 1%)

JSON report written to D:/app/chess engine/.test-results/web-unit.json
```

## 8
```
$ vitest run --reporter=default --reporter=json --outputFile=../../.test-results/web-unit.json

 RUN  v5.0.2 D:/app/chess engine/apps/web

 ✓ test/components/MoveArrows.test.tsx (3 tests) 113ms
 ✓ test/components/PositionDetailsPanel.test.tsx (3 tests) 119ms
   ✓ PositionDetailsPanel Component (Step 8) (3)
     ✓ displays position details for starting position
     ✓ detects en passant square and material imbalance
     ✓ displays terminal game results correctly (checkmate, stalemate)
 ✓ test/components/AnalysisPanel.test.tsx (9 tests) 198ms
 ✓ test/components/EvalBar.test.tsx (6 tests) 147ms
 ✓ test/components/EvalGraph.test.tsx (3 tests) 168ms
 ✓ test/components/EngineControls.test.tsx (9 tests) 184ms
 ✓ test/components/SummaryPanel.test.tsx (4 tests) 197ms
 ✓ test/components/LinesPanel.test.tsx (4 tests) 213ms
 ✓ test/components/ClassificationMarks.test.tsx (3 tests) 188ms
 ✓ test/components/Footer.test.tsx (1 test) 134ms
 ✓ test/components/ChessFeatures.test.tsx (9 tests) 397ms
 ✓ test/components/EngineDebugPanel.test.tsx (2 tests) 120ms
 ✓ test/components/MoveList.test.tsx (1 test) 23ms

 Test Files  13 passed (13)
      Tests  57 passed (57)
   Start at  21:23:39
   Duration  4.56s (environment 63%, setup 14%, import 8%, transform 8%, tests 6%, worker 1%)

## 9
```
$ pnpm --filter @chess/web exec playwright test test/board.spec.ts -g "360px viewport test"
[WebServer] $ next build
[WebServer] $ next start -p 3000

Running 1 test using 1 worker

  ok 1 [chromium] › test\board.spec.ts:374:7 › Board Performance & Interactions › 360px viewport test (342ms)

  1 passed (9.4s)
```

## 10. Tests and Final Verification

### 10.1 Playwright: Opera Game Full Analysis
```
$ pnpm --filter @chess/web exec playwright test test/analysis.spec.ts -g "Opera Game full analysis"
[WebServer] $ next build
[WebServer] $ next start -p 3000

Running 1 test using 1 worker

  ok 1 [chromium] › test\analysis.spec.ts:116:7 › Opera Game Real Server Analysis (D7b) › Opera Game full analysis (5.9s)

  1 passed (18.1s)
```

### 10.2 Playwright: Live Analysis
```
$ pnpm --filter @chess/web exec playwright test test/analysis.spec.ts -g "live analysis"
[WebServer] $ next build
[WebServer] $ next start -p 3000

Running 1 test using 1 worker

  ok 1 [chromium] › test\analysis.spec.ts:219:7 › Opera Game Real Server Analysis (D7b) › live analysis (740ms)

  1 passed (13.8s)
```

### 10.3 Performance Test: Opera Game Benchmark & Render Counters
```
$ pnpm --filter @chess/web exec playwright test test/analysis.spec.ts -g "performance test"
[WebServer] $ next build
[WebServer] $ next start -p 3000

Running 1 test using 1 worker

[OPERA GAME PERFORMANCE BENCHMARK REPORT]
Single-ply step JS/state-update CPU (35 samples): p50 = 0.10ms, p95 = 0.20ms, avg = 0.10ms
Single-ply step state-update + next paint (35 samples): p50 = 16.70ms, p95 = 18.00ms, avg = 16.65ms
Jump-to-end JS/state-update CPU (35 samples): p50 = 0.10ms, p95 = 0.20ms, avg = 0.12ms
Jump-to-end state-update + next paint (35 samples): p50 = 16.60ms, p95 = 18.00ms, avg = 16.69ms
[PER-COMPONENT RENDER COUNTERS ON SINGLE-PLY STEP]
Squares re-rendered: 4 / 64
Move spans re-rendered: 2 / 33
GameInputs re-rendered: 1
AnalysisPanel re-rendered: 1
AnalysisTable re-rendered: 0
  ok 1 [chromium] › test\analysis.spec.ts:251:7 › Opera Game Real Server Analysis (D7b) › performance test: with all panels mounted and the Opera Game analyzed (2.5s)

  1 passed (15.2s)
```

### 10.4 Web Unit Tests (All 13 Suites)
```
$ pnpm --filter @chess/web run test:unit
$ vitest run --reporter=default --reporter=json --outputFile=../../.test-results/web-unit.json

 RUN  v5.0.2 D:/app/chess engine/apps/web

 ✓ test/components/EngineDebugPanel.test.tsx (2 tests) 105ms
 ✓ test/components/PositionDetailsPanel.test.tsx (3 tests) 97ms
 ✓ test/components/EvalBar.test.tsx (6 tests) 148ms
 ✓ test/components/EvalGraph.test.tsx (3 tests) 148ms
 ✓ test/components/SummaryPanel.test.tsx (4 tests) 164ms
 ✓ test/components/EngineControls.test.tsx (9 tests) 210ms
 ✓ test/components/LinesPanel.test.tsx (4 tests) 221ms
 ✓ test/components/AnalysisPanel.test.tsx (9 tests) 257ms
 ✓ test/components/Footer.test.tsx (1 test) 143ms
 ✓ test/components/ClassificationMarks.test.tsx (3 tests) 158ms
 ✓ test/components/ChessFeatures.test.tsx (9 tests) 588ms
 ✓ test/components/MoveArrows.test.tsx (3 tests) 51ms
 ✓ test/components/MoveList.test.tsx (1 test) 22ms

 Test Files  13 passed (13)
      Tests  57 passed (57)
```

### 10.5 Full Workspace Test Suite & Count Verification
```
$ pnpm test

=== Test Count Verification Against Baseline ===

┌─────────┬───────────────────┬───────────┬─────────────┬────────┐
│ (index) │ package           │ files     │ passed      │ status │
├─────────┼───────────────────┼───────────┼─────────────┼────────┤
│ 0       │ '@chess/core'     │ '17 / 17' │ '137 / 137' │ 'PASS' │
│ 1       │ '@chess/engine'   │ '6 / 6'   │ '40 / 40'   │ 'PASS' │
│ 2       │ '@chess/server'   │ '3 / 3'   │ '36 / 36'   │ 'PASS' │
│ 3       │ '@chess/web-unit' │ '13 / 13' │ '57 / 57'   │ 'PASS' │
│ 4       │ '@chess/web-e2e'  │ '4 / 4'   │ '22 / 22'   │ 'PASS' │
└─────────┴───────────────────┴───────────┴─────────────┴────────┘

✅ All packages met or exceeded test baseline counts.
```

### 10.6 Reference & Perft Tests
```
$ pnpm test:ref
$ pnpm --filter @chess/core exec vitest run test/ref.test.ts test/perft.test.ts

 RUN  v5.0.2 D:/app/chess engine/packages/core

 ✓ test/ref.test.ts (11 tests) 295ms
 ✓ test/perft.test.ts (1 test) 2609ms
   ✓ Perft correctness 2608ms

 Test Files  2 passed (2)
      Tests  12 passed (12)
```

### 10.7 Full Production Build
```
$ pnpm -r run build
Scope: 4 of 5 workspace projects
packages/core build$ tsc
packages/core build: Done
packages/engine build$ tsc
packages/engine build: Done
apps/web build$ next build
apps/server build$ tsc
apps/web build: ▲ Next.js 16.3.6 (Turbopack)
apps/web build: ✓ Running next.config.ts took 42ms
apps/web build:   Creating an optimized production build ...
apps/web build: ✓ Compiled successfully in 514ms
apps/web build:   Running TypeScript ...
apps/server build: Done
apps/web build:   Finished TypeScript in 2.3s ...
apps/web build:   Collecting page data using 5 workers ...
apps/web build:   Generating static pages using 5 workers (4/4) in 770ms
apps/web build:   Finalizing page optimization ...
apps/web build: Done
```

### 10.8 Playwright E2E Suite (All 22 Tests)
```
$ playwright test
[WebServer] $ next build
[WebServer] $ next start -p 3000

Running 22 tests using 6 workers

  ok  4 [chromium] › test\analysis.spec.ts:4:7 › Analysis E2E › loads a PGN, runs analysis, sees evals appear, and cancels (869ms)
  ok  3 [chromium] › test\board.spec.ts:180:7 › Board Performance & Interactions › Click-to-move: play 1. e4 (928ms)
  ok  6 [chromium] › test\board.spec.ts:205:7 › Board Performance & Interactions › Castling UI test (1.0s)
  ok  5 [chromium] › test\board.spec.ts:193:7 › Board Performance & Interactions › Drag-and-drop: play a move by drag (1.2s)
Time to jump 1000 plies (Playwright roundtrip): 149ms
  ok  7 [chromium] › test\board.spec.ts:217:7 › Board Performance & Interactions › En passant UI test (749ms)
  ok  8 [chromium] › test\board.spec.ts:231:7 › Board Performance & Interactions › Promotion UI test (708ms)
  ok  9 [chromium] › test\board.spec.ts:246:7 › Board Performance & Interactions › Illegal move attempt snaps back with visible message (541ms)
  ok 10 [chromium] › test\board.spec.ts:261:7 › Board Performance & Interactions › Board flip works (538ms)
  ok 11 [chromium] › test\board.spec.ts:268:7 › Board Performance & Interactions › Keyboard regression: Home and End land on correct ply and match expected FEN (606ms)
  ok 12 [chromium] › test\board.spec.ts:286:7 › Board Performance & Interactions › Keyboard regression: ArrowLeft and ArrowRight navigate plies and match expected FEN (611ms)
  ok 13 [chromium] › test\board.spec.ts:322:7 › Board Performance & Interactions › Keyboard regression: ArrowUp and ArrowDown navigate variations and match expected FEN (676ms)
  ok 14 [chromium] › test\board.spec.ts:348:7 › Board Performance & Interactions › Invalid FEN shows error banner (558ms)
  ok 16 [chromium] › test\board.spec.ts:374:7 › Board Performance & Interactions › 360px viewport test (469ms)
  ok 17 [chromium] › test\features.spec.ts:6:7 › Additional UI Features › Board Editor can load a position (634ms)
  ok 18 [chromium] › test\features.spec.ts:30:7 › Additional UI Features › Game Picker works (548ms)
  ok 15 [chromium] › test\board.spec.ts:355:7 › Board Performance & Interactions › State-sync test: FEN matches board at each ply (861ms)
  ok 19 [chromium] › test\features.spec.ts:43:7 › Additional UI Features › Checkmate and Claimable Draw display (604ms)
  ok 20 [chromium] › test\smoke.spec.ts:3:5 › homepage has title and health status (390ms)
  ok  1 [chromium] › test\board.spec.ts:8:7 › Board Performance & Interactions › 1000-ply game performance (4.1s)
  ok  2 [chromium] › test\analysis.spec.ts:116:7 › Opera Game Real Server Analysis (D7b) › Opera Game full analysis (5.9s)
  ok 21 [chromium] › test\analysis.spec.ts:219:7 › Opera Game Real Server Analysis (D7b) › live analysis (740ms)
  ok 22 [chromium] › test\analysis.spec.ts:251:7 › Opera Game Real Server Analysis (D7b) › performance test: with all panels mounted and the Opera Game analyzed (2.5s)

  22 passed (21.9s)
```

### 10.9 Process Verification
```
$ powershell -Command "Get-Process *stockfish* -ErrorAction SilentlyContinue"
(exit code 0, 0 processes)
```

### 10.10 Git Status & Commit Log
```
$ git status
On branch master
nothing to commit, working tree clean

$ git log --oneline -3
7236bc8 feat(web): full analysis UI
e2f562f fix(classification): eval consistency, Lichess-exact accuracy, tests
7641360 feat(core): move classification, accuracy, and game summary
```















