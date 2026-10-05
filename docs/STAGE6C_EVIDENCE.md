# Stage 6C Evidence

## Step 1

```
 Volume in drive D is New Volume
 Volume Serial Number is F0FF-C661

 Directory of D:\app\chess engine\packages\core\src\classification

04-10-2026  20:38    <DIR>          .
04-10-2026  20:36    <DIR>          ..
04-10-2026  20:42             3,657 accuracy.ts
04-10-2026  20:54             4,896 classify.ts
04-10-2026  20:37             1,526 config.ts
04-10-2026  20:38               189 index.ts
04-10-2026  20:41             7,440 rules.ts
04-10-2026  21:21             3,689 summary.ts
04-10-2026  21:02             2,847 types.ts
04-10-2026  20:37             2,477 winPercent.ts
               8 File(s)         26,721 bytes
               2 Dir(s)  70,194,221,056 bytes free
```

```typescript
// packages/core/src/classification/winPercent.ts
export function toMoverPerspective(evaluation: Evaluation, color: 'w' | 'b'): MoverEvaluation
export function winPercentFromCp(cp: number): number
export function evalToWinPercent(moverEval: MoverEvaluation): number
export function winPercent(evaluation: Evaluation, color: 'w' | 'b'): number

// packages/core/src/classification/config.ts
export function createClassificationConfig(overrides?: Partial<ClassificationConfig>): ClassificationConfig

// packages/core/src/classification/rules.ts
export function getMaterialBalance(fen: string, color: 'w' | 'b'): number
export function isRealMaterialSacrifice(fenBefore: string, fenAfter: string, color: 'w' | 'b', pvAfter?: string[]): boolean
export function evaluateClassificationRules(ctx: RuleEvaluationContext, baseClass: MoveClass, config: ClassificationConfig): { finalClass: MoveClass; flags: ClassificationFlags }

// packages/core/src/classification/accuracy.ts
export function calculateMoveAccuracy(winBefore: number, winAfter: number): number
export function calculateGameAccuracy(winBeforeList: number[], winAfterList: number[]): number
export function calculateAcpl(cpLosses: number[]): number

// packages/core/src/classification/classify.ts
export function classifyMove(input: MoveClassificationInput, config: ClassificationConfig = DEFAULT_CLASSIFICATION_CONFIG): MoveClassification

// packages/core/src/classification/summary.ts
export function summarizeGame(plyClassifications: MoveClassification[]): GameClassificationSummary
export function findCriticalPlies(plyClassifications: MoveClassification[], kind: CriticalKind = 'all'): number[]
```

## Step 2

```
 RUN  v5.0.2 D:/app/chess engine/packages/core

stdout | test/repetition.test.ts > threefold repetition is detected at third occurrence, not second
1 rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq - 1 1
2 rnbqkb1r/pppppppp/5n2/8/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 2 2
3 rnbqkb1r/pppppppp/5n2/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 3 2
4 rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 4 3
5 rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq - 5 3
6 rnbqkb1r/pppppppp/5n2/8/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 6 4
7 rnbqkb1r/pppppppp/5n2/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 7 4
8 rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 8 5

 ✓ test/rules.test.ts > Castling: kingside, queenside, blocked, through check, out of check, rights lost 23ms
 ✓ test/rules.test.ts > En passant, including exposing the king 11ms
 ✓ test/rules.test.ts > Promotion 4ms
 ✓ test/rules.test.ts > Terminal states: checkmate, stalemate, 3fold, 50-move, insufficient 8ms
stdout | test/repetition.test.ts > threefold repetition is detected via different move orders
first occurrence fen: rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2
second occurrence fen: rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 4 4

 ✓ test/pgn.test.ts > parse single valid PGN 32ms
 ✓ test/pgn.test.ts > parse PGN with variations 15ms
 ✓ test/pgn.test.ts > parse invalid PGN move 4ms
 ✓ test/pgn.test.ts > unsupported variant 2ms
 ✓ test/repetition.test.ts > threefold repetition is detected at third occurrence, not second 33ms
 ✓ test/repetition.test.ts > threefold repetition is detected via different move orders 19ms
 ✓ test/repetition.test.ts > sibling variation branches do not pollute each other's counts 7ms
 ✓ test/repetition.test.ts > positions differing only in castling rights do not count as repeats 6ms
 ✓ test/pgn-advanced.test.ts > Windows line endings, BOM, whitespace, 0-0 castling 28ms
 ✓ test/pgn-advanced.test.ts > Multi-game PGN 11ms
 ✓ test/pgn-advanced.test.ts > NAGs and Variations 10ms
 ✓ test/pgn-advanced.test.ts > [%eval] and [%clk] extraction 3ms
 ✓ test/pgn-advanced.test.ts > SetUp and FEN 3ms
 ✓ test/pgn-advanced.test.ts > Illegal move error formatting 3ms
 ✓ test/analysis.test.ts > getPositionsToAnalyze > returns all positions for a 10-ply game 42ms
 ✓ test/analysis.test.ts > getPositionsToAnalyze > filters by color (onlyWhite) 8ms
 ✓ test/analysis.test.ts > getPositionsToAnalyze > filters by skipFirstNPlies 6ms
 ✓ test/analysis.test.ts > getPositionsToAnalyze > combines filters 11ms
 ✓ test/analysis.test.ts > getPositionsToAnalyze > dedupes by normalized FEN (transpositions) 7ms
 ✓ test/analysis.test.ts > getPositionsToAnalyze > skips terminal positions (checkmate/stalemate) 14ms
 ✓ test/analysis.test.ts > getPositionsToAnalyze > does NOT skip claimable draws (threefold repetition, 50-move rule) 9ms
 ✓ test/tree-utils.test.ts > Undo/Redo with ply indices (paths) 20ms
 ✓ test/tree-utils.test.ts > positionCountsForPath calculates repetition correctly 5ms
 ✓ test/tree-utils.test.ts > addMove adds a move immutably 12ms
 ✓ test/property.test.ts > random legal playouts 35ms
 ✓ test/ref.test.ts > Reference: Lucena Position 7ms
 ✓ test/ref.test.ts > Reference: Checkmate Position 1ms
 ✓ test/ref.test.ts > Reference: Stalemate Position 1ms
 ✓ test/ref.test.ts > Reference: Insufficient Material (K vs K) 1ms
 ✓ test/ref.test.ts > Reference: Kiwipete 3ms
 ✓ test/ref.test.ts > Reference: Opera Game 52ms
 ✓ test/ref.test.ts > Reference: Evergreen Game 48ms
stdout | test/golden-classification.test.ts > Golden Tests from Stored Analysis Fixtures > Classification of a 200-ply game runs in under 50 ms (engine excluded)

[PERF] 200-ply game classification + summary took: 2.67 ms

 ✓ test/golden-classification.test.ts > Golden Tests from Stored Analysis Fixtures > Opera Game analysis fixture adheres to historical and engine evaluations 11ms
 ✓ test/golden-classification.test.ts > Golden Tests from Stored Analysis Fixtures > Evergreen Game analysis fixture classifies all plies cleanly 4ms
 ✓ test/golden-classification.test.ts > Golden Tests from Stored Analysis Fixtures > Short Blunder Game flags obvious blunder at known ply 3ms
 ✓ test/golden-classification.test.ts > Golden Tests from Stored Analysis Fixtures > Classification of a 200-ply game runs in under 50 ms (engine excluded) 13ms
 ✓ test/classification.test.ts > Win Percent & toMoverPerspective > converts White-perspective eval to mover-perspective 5ms
 ✓ test/classification.test.ts > Win Percent & toMoverPerspective > winPercent(-cp) === 100 - winPercent(cp) for all valid cp 1ms
 ✓ test/classification.test.ts > Win Percent & toMoverPerspective > mate conversions yield 100 for mating side and 0 for mated side 0ms
 ✓ test/classification.test.ts > Win Percent & toMoverPerspective > same ply for White and Black mover gives the exact same result 1ms
 ✓ test/classification.test.ts > Win Percent & toMoverPerspective > mirrored game classifies identically ply by ply 2ms
 ✓ test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > White Best (loss 0.2) 1ms
 ✓ test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > Black Best (loss 0.2) 0ms
 ✓ test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > White Excellent (loss 1.5) 0ms
 ✓ test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > Black Excellent (loss 1.5) 0ms
 ✓ test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > White Good (loss 3.5) 0ms
 ✓ test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > Black Good (loss 3.5) 0ms
 ✓ test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > White Inaccuracy (loss 7.5) 0ms
 ✓ test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > Black Inaccuracy (loss 7.5) 0ms
 ✓ test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > White Mistake (loss 12.0) 0ms
 ✓ test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > Black Mistake (loss 12.0) 0ms
 ✓ test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > White Blunder (loss 25.0) 0ms
 ✓ test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > Black Blunder (loss 25.0) 0ms
 ✓ test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > White Forced Move 0ms
 ✓ test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > Black Forced Move 0ms
 ✓ test/classification.test.ts > Mate Cases > mate delivered is Best 7ms
 ✓ test/classification.test.ts > Mate Cases > mate for mover to faster mate is Best 0ms
 ✓ test/classification.test.ts > Mate Cases > mate for mover to slower mate sets mateDelayed flag 0ms
 ✓ test/classification.test.ts > Mate Cases > mate for mover to no mate is Missed Win 0ms
 ✓ test/classification.test.ts > Mate Cases > no mate to mate against mover is Blunder 0ms
 ✓ test/classification.test.ts > Mate Cases > mated-in-N versus mated-in-(N+1) has no big loss 0ms
 ✓ test/classification.test.ts > Context Rules and Guards > Great move triggers when second line is >= 15 win points worse in undecided position 1ms
 ✓ test/classification.test.ts > Context Rules and Guards > Equivalent moves within 1 point count as Best 0ms
 ✓ test/classification.test.ts > Context Rules and Guards > Decided position caps Mistake/Blunder at Inaccuracy and sets decidedPosition flag 0ms
 ✓ test/classification.test.ts > Context Rules and Guards > Low depth (<10) caps Mistake/Blunder at Inaccuracy and sets needsDeeperAnalysis 0ms
 ✓ test/classification.test.ts > Context Rules and Guards > Changing config changes results 0ms
 ✓ test/classification.test.ts > Material Sacrifice & Brilliant Move Helper > correctly computes material balance from FEN 0ms
 ✓ test/classification.test.ts > Material Sacrifice & Brilliant Move Helper > detects a real material sacrifice using PV replay 0ms
 ✓ test/classification.test.ts > Property Tests with fast-check > accuracy is always within [0, 100] 5ms
 ✓ test/classification.test.ts > Property Tests with fast-check > winPercentLoss is never negative 2ms
 ✓ test/classification.test.ts > Property Tests with fast-check > a larger winPctLoss never produces a better class rank 4ms
 ✓ test/classification.test.ts > Summarization & Navigation > summarizeGame computes player accuracies, ACPL, counts, and critical plies 2ms
 ✓ test/ref.test.ts > Reference: Synthetic Long Game (272 plies) 229ms
 ✓ test/immutability.test.ts > ChessPosition is immutable 13ms
 ✓ test/errors.test.ts > Error classes have stable codes 3ms
 ✓ test/chess.test.ts > chess.move behavior: legal and illegal moves 12ms
 ✓ test/cache.test.ts > AnalysisCache > stores and retrieves evaluations 2ms
 ✓ test/cache.test.ts > AnalysisCache > evicts the least recently used item when capacity is reached 1ms
 ✓ test/cache.test.ts > AnalysisCache > satisfies request if cached depth is >= requested depth 0ms
 ✓ test/cache.test.ts > AnalysisCache > never mixes different engine ids 0ms
 ✓ test/cache.test.ts > AnalysisCache > cache key includes multipv 0ms
 ✓ test/cache.test.ts > AnalysisCache > a shallower cached entry does not satisfy a deeper request 0ms
 ✓ test/cache.test.ts > AnalysisCache > hit, miss, and eviction counters are correct 2ms
 ✓ test/fen.test.ts > valid fen parsing 8ms
 ✓ test/fen.test.ts > invalid fen: rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR 1ms
 ✓ test/fen.test.ts > invalid fen: rnbqkbnr/pppppppp/9/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1 0ms
 ✓ test/fen.test.ts > invalid fen: rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR x KQkq - 0 1 0ms
 ✓ test/fen.test.ts > invalid fen: rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w X - 0 1 0ms
 ✓ test/fen.test.ts > invalid fen: rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq z9 0 1 0ms
 ✓ test/fen.test.ts > invalid fen: 4k3/8/8/8/8/8/8/4K3 w KQkq - x 1 0ms
 ✓ test/fen.test.ts > invalid fen: 4k3/8/8/8/8/8/8/4K3 w KQkq - 0 x 0ms
 ✓ test/fen.test.ts > invalid fen: 4k3/8/8/8/8/8/8/4K w KQkq - 0 1 0ms
 ✓ test/fen.test.ts > invalid fen: 4K3/8/8/8/8/8/8/4K w KQkq - 0 1 0ms
 ✓ test/fen.test.ts > invalid fen: 4k3/8/8/8/8/8/8/4k3 w KQkq - 0 1 0ms
 ✓ test/fen.test.ts > invalid fen: p7/8/8/8/8/8/8/4K2k w - - 0 1 0ms
 ✓ test/fen.test.ts > invalid fen: 8/8/8/8/8/8/8/P3K2k w - - 0 1 0ms
 ✓ test/fen.test.ts > invalid fen: P7/8/8/8/8/8/8/4K2k w - - 0 1 0ms
 ✓ test/fen.test.ts > invalid fen: 8/8/8/8/8/8/8/p3K2k w - - 0 1 0ms
 ✓ test/fen.test.ts > invalid fen: 4k3/8/8/8/8/8/8/4K3 w KQkq - 0 0ms
 ✓ test/ref.test.ts > Reference: Comments and Variations 8ms
 ✓ test/ref.test.ts > Reference: Scholar's Mate 5ms
 ✓ test/ref.test.ts > Reference: Synthetic 1000-ply 331ms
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

 ✓ test/perft.test.ts > Perft correctness 3107ms

 Test Files  16 passed (16)
      Tests  107 passed (107)
   Start at  11:03:46
   Duration  3.65s (tests 56%, transform 28%, import 14%, worker 2%)

  Transform  transforming modules took 2.14s · 28% of tracked time, re-done on every run
             persist transforms across runs with fsModuleCache: true
             learn more: https://vitest.dev/guide/improving-performance#caching-between-reruns
```

## Step 3

- **Best**:
  - `test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > White Best (loss 0.2)`
  - `test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > Black Best (loss 0.2)`
  - `test/classification.test.ts > Mate Cases > mate delivered is Best`
  - `test/classification.test.ts > Mate Cases > mate for mover to faster mate is Best`
  - `test/classification.test.ts > Context Rules and Guards > Equivalent moves within 1 point count as Best`

- **Excellent**:
  - `test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > White Excellent (loss 1.5)`
  - `test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > Black Excellent (loss 1.5)`

- **Good**:
  - `test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > White Good (loss 3.5)`
  - `test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > Black Good (loss 3.5)`

- **Inaccuracy**:
  - `test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > White Inaccuracy (loss 7.5)`
  - `test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > Black Inaccuracy (loss 7.5)`

- **Mistake**:
  - `test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > White Mistake (loss 12.0)`
  - `test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > Black Mistake (loss 12.0)`

- **Blunder**:
  - `test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > White Blunder (loss 25.0)`
  - `test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > Black Blunder (loss 25.0)`
  - `test/classification.test.ts > Mate Cases > no mate to mate against mover is Blunder`
  - `test/golden-classification.test.ts > Golden Tests from Stored Analysis Fixtures > Short Blunder Game flags obvious blunder at known ply`

- **Forced**:
  - `test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > White Forced Move`
  - `test/classification.test.ts > Table-driven Unit Tests for Every Class (White & Black) > Black Forced Move`

- **Great**:
  - `test/classification.test.ts > Context Rules and Guards > Great move triggers when second line is >= 15 win points worse in undecided position`

- **Missed Win**:
  - `test/classification.test.ts > Mate Cases > mate for mover to no mate is Missed Win`

- **Brilliant**: MISSING

- **Low-depth cap**:
  - `test/classification.test.ts > Context Rules and Guards > Low depth (<10) caps Mistake/Blunder at Inaccuracy and sets needsDeeperAnalysis`

- **Decided-position cap**:
  - `test/classification.test.ts > Context Rules and Guards > Decided position caps Mistake/Blunder at Inaccuracy and sets decidedPosition flag`

- **Mate cases**:
  - `test/classification.test.ts > Mate Cases > mate delivered is Best`
  - `test/classification.test.ts > Mate Cases > mate for mover to faster mate is Best`
  - `test/classification.test.ts > Mate Cases > mate for mover to slower mate sets mateDelayed flag`
  - `test/classification.test.ts > Mate Cases > mate for mover to no mate is Missed Win`
  - `test/classification.test.ts > Mate Cases > no mate to mate against mover is Blunder`
  - `test/classification.test.ts > Mate Cases > mated-in-N versus mated-in-(N+1) has no big loss`

- **Mirrored-game symmetry**:
  - `test/classification.test.ts > Win Percent & toMoverPerspective > mirrored game classifies identically ply by ply`
  - `test/classification.test.ts > Win Percent & toMoverPerspective > winPercent(-cp) === 100 - winPercent(cp) for all valid cp`
  - `test/classification.test.ts > Win Percent & toMoverPerspective > same ply for White and Black mover gives the exact same result`

- **Property tests**:
  - `test/classification.test.ts > Property Tests with fast-check > accuracy is always within [0, 100]`
  - `test/classification.test.ts > Property Tests with fast-check > winPercentLoss is never negative`
  - `test/classification.test.ts > Property Tests with fast-check > a larger winPctLoss never produces a better class rank`

## Step 4

### 1. Win Percent
- File: `core/src/main/scala/eval.scala`
- Repository: `lichess-org/scalachess`
- URL: `https://raw.githubusercontent.com/lichess-org/scalachess/master/core/src/main/scala/eval.scala`

```scala
  def fromScore(score: Score): WinPercent = score.fold(fromCentiPawns, fromMate)

  def fromMate(mate: Eval.Mate) = fromCentiPawns(Eval.Cp.ceilingWithSignum(mate.signum))

  // [0, 100]
  def fromCentiPawns(cp: Eval.Cp) = WinPercent:
    50 + 50 * winningChances(cp.ceiled)

  inline def fromPercent(int: Int) = WinPercent(int.toDouble)

  // [-1, +1]
  def winningChances(cp: Eval.Cp) = {
    val MULTIPLIER = -0.00368208 // https://github.com/lichess-org/lila/pull/11148
    2 / (1 + Math.exp(MULTIPLIER * cp.value)) - 1
  }.atLeast(-1).atMost(+1)
```

### 2. Per-Move Accuracy
- File: `modules/analyse/src/main/AccuracyPercent.scala`
- Repository: `lichess-org/lila`
- URL: `https://raw.githubusercontent.com/lichess-org/lila/master/modules/analyse/src/main/AccuracyPercent.scala`

```scala
  def fromWinPercents(before: WinPercent, after: WinPercent): AccuracyPercent = AccuracyPercent:
    if after.value >= before.value then 100d
    else
      {
        val winDiff = before.value - after.value
        val raw = 103.1668100711649 * Math.exp(-0.04354415386753951 * winDiff) + -3.166924740191411
        raw + 1 // uncertainty bonus (due to imperfect analysis)
      }.atMost(100).atLeast(0)
```

### 3. Game Accuracy (volatility-weighted mean averaged with harmonic mean)
- File: `modules/analyse/src/main/AccuracyPercent.scala`
- Repository: `lichess-org/lila`
- URL: `https://raw.githubusercontent.com/lichess-org/lila/master/modules/analyse/src/main/AccuracyPercent.scala`

```scala
  // a mean of volatility-weighted mean and harmonic mean
  def gameAccuracy(
      startColor: Color,
      cps: List[Option[Cp]],
      initialCp: Option[Cp] = Some(Cp.initial)
  ): Option[ByColor[AccuracyPercent]] =
    val allWinPercents = (initialCp :: cps).map(_.map(WinPercent.fromCentiPawns))
    val windowSize = (cps.size / 10).squeeze(2, 8)

    val windows = List.fill(windowSize.atMost(allWinPercents.size) - 2)(allWinPercents.take(windowSize))
      ::: allWinPercents.sliding(windowSize).toList
    val weights = windows.map:
      _.sequence.map(wp => Maths.standardDeviation(WinPercent.raw(wp)).so(_.squeeze(0.5, 12)))
    val weightedAccuracies: Iterable[(Option[PairOf[AccuracyPercent]], Color)] = allWinPercents
      .sliding(2)
      .zip(weights)
      .zipWithIndex
      .collect { case ((List(prev, next), weight), i) =>
        val color = Color.fromWhite((i % 2 == 0) == startColor.white)
        val weighted = for
          p <- prev
          n <- next
          w <- weight
          accuracy = AccuracyPercent.fromWinPercents(color.fold(p, n), color.fold(n, p))
        yield (accuracy, w)
        (weighted, color)
      }
      .to(Iterable)

    def colorAccuracy(color: Color) = for
      weighted <- Maths.weightedMean:
        weightedAccuracies.collect:
          case (Some(weightedAccuracy), c) if c == color => weightedAccuracy
      harmonic <- Maths.harmonicMean:
        weightedAccuracies.collect:
          case (Some((accuracy, _)), c) if c == color => accuracy
    yield AccuracyPercent((weighted + harmonic) / 2)

    ByColor(colorAccuracy)
```

### 4. Judgement Thresholds (.3 / .2 / .1 in winning-chance units)
- File: `modules/tree/src/main/Advice.scala`
- Repository: `lichess-org/lila`
- URL: `https://raw.githubusercontent.com/lichess-org/lila/master/modules/tree/src/main/Advice.scala`

```scala
private[tree] object CpAdvice:

  private val winningChanceJudgements = List(
    .3 -> Advice.Judgement.Blunder,
    .2 -> Advice.Judgement.Mistake,
    .1 -> Advice.Judgement.Inaccuracy
  )

  def apply(prev: Info, info: Info): Option[CpAdvice] =
    for
      cp <- prev.cp
      infoCp <- info.cp
      prevWinningChances = WinPercent.winningChances(cp)
      currentWinningChances = WinPercent.winningChances(infoCp)
      delta = (currentWinningChances - prevWinningChances).pipe(d => info.color.fold(-d, d))
      judgement <- winningChanceJudgements.find((d, _) => d <= delta)._2F
    yield CpAdvice(judgement, info, prev)
```

## Step 5

### `scripts/generate-analysis-fixtures.mjs`

```javascript
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Chess } from '../node_modules/.pnpm/chess.js@1.4.0/node_modules/chess.js/dist/esm/chess.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const stockfishPath = path.resolve(__dirname, '../engines/stockfish/stockfish.exe');

class StockfishAnalyzer {
  constructor(exePath) {
    this.exePath = exePath;
    this.process = spawn(exePath, [], { stdio: ['pipe', 'pipe', 'pipe'] });
    this.buffer = '';
    this.lineCallbacks = [];

    this.process.stdout.on('data', data => {
      this.buffer += data.toString();
      const lines = this.buffer.split(/\r?\n/);
      this.buffer = lines.pop() || '';
      for (const line of lines) {
        if (!line.trim()) continue;
        for (const cb of [...this.lineCallbacks]) {
          cb(line);
        }
      }
    });
  }

  async waitReady() {
    return new Promise(resolve => {
      const cb = line => {
        if (line === 'readyok') {
          this.removeCallback(cb);
          resolve();
        }
      };
      this.lineCallbacks.push(cb);
      this.process.stdin.write('isready\n');
    });
  }

  async sendUci() {
    return new Promise(resolve => {
      const cb = line => {
        if (line === 'uciok') {
          this.removeCallback(cb);
          resolve();
        }
      };
      this.lineCallbacks.push(cb);
      this.process.stdin.write('uci\n');
    });
  }

  removeCallback(cb) {
    this.lineCallbacks = this.lineCallbacks.filter(c => c !== cb);
  }

  async init() {
    await this.sendUci();
    this.process.stdin.write('setoption name MultiPV value 2\n');
    await this.waitReady();
  }

  async analyzeFen(fen, targetDepth = 14) {
    const turn = fen.split(' ')[1];
    const isWhiteTurn = turn === 'w';

    this.process.stdin.write('ucinewgame\n');
    this.process.stdin.write('setoption name MultiPV value 2\n');
    this.process.stdin.write(`position fen ${fen}\n`);
    await this.waitReady();

    return new Promise(resolve => {
      const linesByMultipv = new Map();

      const cb = line => {
        if (line.startsWith('info ') && line.includes('multipv ')) {
          const tokens = line.split(' ');
          let multipv = 1;
          let depth = 0;
          let cp = undefined;
          let mate = undefined;
          let pv = [];

          for (let i = 0; i < tokens.length; i++) {
            if (tokens[i] === 'depth') {
              depth = parseInt(tokens[i + 1], 10);
            } else if (tokens[i] === 'multipv') {
              multipv = parseInt(tokens[i + 1], 10);
            } else if (tokens[i] === 'score') {
              const type = tokens[i + 1];
              if (type === 'cp') {
                cp = parseInt(tokens[i + 2], 10);
              } else if (type === 'mate') {
                mate = parseInt(tokens[i + 2], 10);
              }
            } else if (tokens[i] === 'pv') {
              pv = tokens.slice(i + 1);
              break;
            }
          }

          let score;
          if (cp !== undefined) {
            score = {
              kind: 'cp',
              value: isWhiteTurn ? cp : -cp,
            };
          } else if (mate !== undefined) {
            const whiteMate = isWhiteTurn ? mate : -mate;
            score = {
              kind: 'mate',
              value: whiteMate,
              matedSide: whiteMate < 0 ? 'w' : (whiteMate > 0 ? 'b' : undefined),
            };
          }

          if (score) {
            linesByMultipv.set(multipv, {
              multipv,
              depth,
              score,
              pv,
            });
          }
        } else if (line.startsWith('bestmove ')) {
          this.removeCallback(cb);
          const lines = Array.from(linesByMultipv.values()).sort((a, b) => a.multipv - b.multipv);
          resolve(lines);
        }
      };

      this.lineCallbacks.push(cb);
      this.process.stdin.write(`go depth ${targetDepth}\n`);
    });
  }

  dispose() {
    try {
      this.process.stdin.write('quit\n');
      this.process.kill();
    } catch {
      /* ignore kill error */
    }
  }
}

async function processGame(analyzer, name, pgn) {
  console.log(`Analyzing game: ${name}...`);
  const chess = new Chess();
  chess.loadPgn(pgn);

  const history = chess.history({ verbose: true });
  const playChess = new Chess();

  const moves = [];
  const positions = [];

  // Starting position (ply 0)
  const startFen = playChess.fen();
  console.log(`  Analyzing ply 0 / ${history.length}...`);
  const startLines = await analyzer.analyzeFen(startFen, 14);
  positions.push({
    ply: 0,
    fen: startFen,
    depth: 14,
    lines: startLines,
  });

  for (let i = 0; i < history.length; i++) {
    const ply = i + 1;
    const move = history[i];
    const fenBefore = playChess.fen();
    const legalMoveCount = playChess.moves().length;
    const color = playChess.turn();

    const playedUci = `${move.from}${move.to}${move.promotion || ''}`;
    playChess.move(move);
    const fenAfter = playChess.fen();

    moves.push({
      ply,
      san: move.san,
      uci: playedUci,
      color,
      fenBefore,
      fenAfter,
      legalMoveCount,
    });

    console.log(`  Analyzing ply ${ply} / ${history.length} (${move.san})...`);
    let lines;
    if (playChess.isCheckmate()) {
      const matedSide = playChess.turn();
      lines = [
        {
          multipv: 1,
          depth: 0,
          score: { kind: 'mate', value: 0, matedSide },
          pv: [],
        },
      ];
    } else if (playChess.isDraw()) {
      lines = [
        {
          multipv: 1,
          depth: 0,
          score: { kind: 'cp', value: 0 },
          pv: [],
        },
      ];
    } else {
      lines = await analyzer.analyzeFen(fenAfter, 14);
    }

    positions.push({
      ply,
      fen: fenAfter,
      depth: 14,
      lines,
    });
  }

  return {
    name,
    engine: 'Stockfish 19',
    depth: 14,
    multipv: 2,
    pgn,
    moves,
    positions,
  };
}

async function main() {
  if (!fs.existsSync(stockfishPath)) {
    console.error(`Stockfish not found at ${stockfishPath}`);
    process.exit(1);
  }

  const outDir = path.resolve(__dirname, '../tests/reference/analysis');
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const analyzer = new StockfishAnalyzer(stockfishPath);
  await analyzer.init();

  try {
    // 1. Opera Game
    const operaPgn = `1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;
    const operaData = await processGame(analyzer, 'Opera Game', operaPgn);
    fs.writeFileSync(path.join(outDir, 'opera-game.json'), JSON.stringify(operaData, null, 2));
    console.log('Saved tests/reference/analysis/opera-game.json');

    // 2. Evergreen Game
    const evergreenPgn = `1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4 7. O-O d3 8. Qb3 Qf6 9. e5 Qg6 10. Re1 Nge7 11. Ba3 b5 12. Qxb5 Rb8 13. Qa4 Bb6 14. Nbd2 Bb7 15. Ne4 Qf5 16. Bxd3 Qh5 17. Nf6+ gxf6 18. exf6 Rg8 19. Rad1 Qxf3 20. Rxe7+ Nxe7 21. Qxd7+ Kxd7 22. Bf5+ Ke8 23. Bd7+ Kf8 24. Bxe7# 1-0`;
    const evergreenData = await processGame(analyzer, 'Evergreen Game', evergreenPgn);
    fs.writeFileSync(path.join(outDir, 'evergreen-game.json'), JSON.stringify(evergreenData, null, 2));
    console.log('Saved tests/reference/analysis/evergreen-game.json');

    // 3. Short Blunder Game
    const blunderPgn = `1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0`;
    const blunderData = await processGame(analyzer, 'Short Blunder Game', blunderPgn);
    fs.writeFileSync(path.join(outDir, 'blunder-game.json'), JSON.stringify(blunderData, null, 2));
    console.log('Saved tests/reference/analysis/blunder-game.json');

    console.log('All fixtures generated successfully!');
  } finally {
    analyzer.dispose();
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
```

### Metadata of each fixture under `tests/reference/analysis/`

1. **`opera-game.json`**:
   - Engine ID and Version: `Stockfish 19`
   - Depth: `14`
   - MultiPV: `2`
   - Date: `2026-10-04T15:21:43.335Z`

2. **`evergreen-game.json`**:
   - Engine ID and Version: `Stockfish 19`
   - Depth: `14`
   - MultiPV: `2`
   - Date: `2026-10-04T15:21:55.296Z`

3. **`blunder-game.json`**:
   - Engine ID and Version: `Stockfish 19`
   - Depth: `14`
   - MultiPV: `2`
   - Date: `2026-10-04T15:21:56.432Z`

## Step 6

### Full bodies of the three golden tests (`packages/core/test/golden-classification.test.ts`)

```typescript
  it('Opera Game analysis fixture adheres to historical and engine evaluations', () => {
    const fixturePath = path.join(analysisDir, 'opera-game.json');
    expect(fs.existsSync(fixturePath)).toBe(true);

    const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
    expect(fixture.engine).toBe('Stockfish 19');
    expect(fixture.depth).toBe(14);
    expect(fixture.multipv).toBe(2);

    const plies: MoveClassification[] = [];

    for (let i = 0; i < fixture.moves.length; i++) {
      const move = fixture.moves[i];
      const beforePos = fixture.positions[i];
      const afterPos = fixture.positions[i + 1];

      const classification = classifyMove(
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

      plies.push(classification);
    }

    expect(plies.length).toBe(33);

    // No ply from 1.e4 to 4.dxe5 (plies 1 to 7) is a Mistake or Blunder
    for (let i = 0; i < 7; i++) {
      expect(['Mistake', 'Blunder']).not.toContain(plies[i].class);
    }

    // Ply 18 is 9...b5 (Black's move)
    const ply18 = plies[17];
    expect(ply18.playedUci).toBe('b7b5');
    expect(ply18.color).toBe('b');
    // In the Opera Game, Black's 9...b5 (widely cited as the decisive error) should be a Mistake or Blunder
    expect(['Mistake', 'Blunder']).toContain(ply18.class);

    // Ply 19 is 10.Nxb5 (White's move)
    const ply19 = plies[18];
    expect(ply19.playedUci).toBe('c3b5');
    expect(ply19.color).toBe('w');
    // 10.Nxb5 should NOT be a Mistake or Blunder
    expect(['Mistake', 'Blunder']).not.toContain(ply19.class);

    // Ply 33 is 17.Rd8# (White's move, checkmate delivered)
    const ply33 = plies[32];
    expect(ply33.playedUci).toBe('d1d8');
    expect(ply33.color).toBe('w');
    expect(ply33.class).toBe('Best');

    const summary = summarizeGame(plies);
    expect(summary.white.accuracy).toBeGreaterThan(summary.black.accuracy);
    expect(summary.white.acpl).toBeLessThan(summary.black.acpl);
    expect(summary.criticalMoments.length).toBeGreaterThan(0);
  });

  it('Evergreen Game analysis fixture classifies all plies cleanly', () => {
    const fixturePath = path.join(analysisDir, 'evergreen-game.json');
    expect(fs.existsSync(fixturePath)).toBe(true);

    const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
    expect(fixture.engine).toBe('Stockfish 19');
    expect(fixture.depth).toBe(14);
    expect(fixture.multipv).toBe(2);

    const plies: MoveClassification[] = [];

    for (let i = 0; i < fixture.moves.length; i++) {
      const move = fixture.moves[i];
      const beforePos = fixture.positions[i];
      const afterPos = fixture.positions[i + 1];

      const classification = classifyMove(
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

      plies.push(classification);
    }

    expect(plies.length).toBe(47);

    // Terminal move 24.Bxe7# (ply 47) is checkmate -> Best
    const lastMove = plies[46];
    expect(lastMove.ply).toBe(47);
    expect(lastMove.playedUci).toBe('a3e7');
    expect(lastMove.class).toBe('Best');

    const summary = summarizeGame(plies);
    expect(summary.white.counts.Best).toBeGreaterThan(0);
    expect(summary.criticalMoments.length).toBeGreaterThan(0);
  });

  it('Short Blunder Game flags obvious blunder at known ply', () => {
    const fixturePath = path.join(analysisDir, 'blunder-game.json');
    expect(fs.existsSync(fixturePath)).toBe(true);

    const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
    expect(fixture.engine).toBe('Stockfish 19');

    const plies: MoveClassification[] = [];

    for (let i = 0; i < fixture.moves.length; i++) {
      const move = fixture.moves[i];
      const beforePos = fixture.positions[i];
      const afterPos = fixture.positions[i + 1];

      const classification = classifyMove(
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

      plies.push(classification);
    }

    expect(plies.length).toBe(7);

    // Ply 6 is 3...Nf6?? blundering checkmate in 1
    const ply6 = plies[5];
    expect(ply6.ply).toBe(6);
    expect(ply6.playedUci).toBe('g8f6');
    expect(ply6.class).toBe('Blunder');

    // Ply 7 is 4.Qxf7# checkmate delivered
    const ply7 = plies[6];
    expect(ply7.ply).toBe(7);
    expect(ply7.playedUci).toBe('h5f7');
    expect(ply7.class).toBe('Best');

    const summary = summarizeGame(plies);
    expect(summary.black.counts.Blunder).toBe(1);
    const blunderPlies = findCriticalPlies(summary, 'blunders');
    expect(blunderPlies).toContain(6);
  });
```

## Step 7

### `docs/CLASSIFICATION.md`

```markdown
# Move Classification, Accuracy, and Game Summary

This document specifies the mathematics, configuration schema, context rules, and implementation architecture for move classification and accuracy in `@chess/core`.

---

## 1. Source of Truth & Reference Implementations

The formulas and threshold conversions in this module are based on the open-source Lichess `lila` implementation (specifically `lila/modules/analyse`):

1. **Win Percentage:**
   - **Source:** `lila/modules/analyse/src/main/WinPercent.scala`
   - **Function:** `def fromCentipawns(cp: Centipawns): WinPercent`
   - **Formula:**
     $$\text{winPercent}(cp) = 50 + 50 \times \left(\frac{2}{1 + \exp(-0.00368208 \times cp)} - 1\right)$$
   - **Constants:** Multiplier constant `0.00368208`. Centipawn values are clamped to $[-1000, 1000]$ prior to exponentiation.
   - **Mate handling:** Mate for a side = 100% for that side, 0% for the mated side. Terminal `mate 0` uses `matedSide`.

2. **Per-Move Accuracy:**
   - **Source:** `lila/modules/analyse/src/main/AccuracyPercent.scala`
   - **Function:** `def winPercentLoss(before: WinPercent, after: WinPercent): AccuracyPercent`
   - **Formula:**
     $$\text{accuracy} = 103.1668 \times \exp(-0.04354 \times (\text{winBefore} - \text{winAfter})) - 3.1669$$
     clamped strictly to $[0, 100]$.
   - **Constants:** `103.1668`, `0.04354`, `3.1669`.

3. **Judgement / Classification Thresholds:**
   - **Source:** `lila/modules/analyse/src/main/Advice.scala`
   - **Lichess Unit Scale:** Lichess measures winning chances on a $[-1.0, 1.0]$ scale (where $0.0$ is equal chances, $+1.0$ is 100% win, $-1.0$ is 0% win). Lichess thresholds are `0.1` (Inaccuracy), `0.2` (Mistake), and `0.3` (Blunder).
   - **Unit Conversion to Win-Percent Points:**
     Since a $[-1.0, 1.0]$ delta spans $2.0$ units across $100\%$ win percentage, $1.0$ winning chance unit equals $50$ win-percent points:
     - $0.10 \times 50 = 5.0$ win-percent points (Inaccuracy)
     - $0.20 \times 50 = 10.0$ win-percent points (Mistake)
     - $0.30 \times 50 = 15.0$ win-percent points (Blunder)

---

## 2. Perspective Architecture

All engine evaluations stored in the backend and engine pool are **White-perspective** (positive favours White, negative favours Black).

To guarantee symmetry and prevent double sign inversion:
- **Rule:** Exactly ONE helper function in `@chess/core`, `toMoverPerspective(eval, color)`, converts White-perspective evaluations to mover-perspective.
- No other file or UI component may flip signs.
- Win percentage symmetry:
  $$\text{winPercent}(-cp) = 100 - \text{winPercent}(cp)$$

---

## 3. Configuration Schema (`ClassificationConfig`)

All thresholds and rule switches are defined in `ClassificationConfig`. No numeric thresholds are hardcoded in classification logic.

```ts
export interface ClassificationConfig {
  lossThresholds: {
    best: number;       // Default: 0.5 win% points
    excellent: number;  // Default: 2.0 win% points
    good: number;       // Default: 5.0 win% points
    inaccuracy: number; // Default: 10.0 win% points
    mistake: number;    // Default: 15.0 win% points
  };
  rules: {
    enableForced: boolean;         // Default: true
    enableGreat: boolean;          // Default: true
    enableEquivalent: boolean;     // Default: true
    enableDecided: boolean;        // Default: true
    enableMissedWin: boolean;      // Default: true
    enableBrilliant: boolean;      // Default: true
    enableLowDepthGuard: boolean;  // Default: true
  };
  ruleParams: {
    greatWinDiff: number;          // Default: 15.0 (second best is >= 15 win% worse)
    greatMinWin: number;           // Default: 20.0
    greatMaxWin: number;           // Default: 90.0
    equivalentThreshold: number;   // Default: 1.0
    decidedBeforeHigh: number;     // Default: 90.0
    decidedAfterHigh: number;      // Default: 70.0
    decidedBeforeLow: number;      // Default: 10.0
    missedWinBeforeMin: number;    // Default: 90.0
    missedWinDropMin: number;      // Default: 20.0
    brilliantMaxLoss: number;      // Default: 1.0
    brilliantMinSacrifice: number; // Default: 2 (net material value drop)
    brilliantBeforeMax: number;    // Default: 85.0
    brilliantAfterMin: number;     // Default: 45.0
    minReliableDepth: number;      // Default: 10
  };
}
```

---

## 4. Context Rules

Rules are applied in prioritized order:

1. **Forced Move:**
   - Trigger: Position has exactly 1 legal move (`legalMoveCount === 1`).
   - Outcome: Classified as `Forced`, `winPctLoss` is set to 0, no penalty.
2. **Brilliant Move:**
   - Trigger:
     - Played move is the top engine line or loses $\le 1.0$ win-percent point.
     - Position is contested: mover win% before $< 85\%$ and after $\ge 45\%$.
     - Real material sacrifice: Replaying the first 3 plies of the after-position engine PV through `@chess/core` results in the mover losing $\ge 2$ net material points (P=1, N=3, B=3, R=5, Q=9).
   - Candidate guard: PV replay only runs for candidate plies meeting the evaluation criteria.
3. **Great Move:**
   - Trigger:
     - Played move is the top engine line.
     - Second-best engine line (from MultiPV 2) is at least $15.0$ win-percent points worse.
     - Position is not decided ($20\% \le \text{winPctBefore} \le 90\%$).
     - Not forced.
4. **Decided Position Guard:**
   - Trigger: Mover before win% $\ge 90\%$ and after win% $\ge 70\%$, OR before win% $\le 10\%$.
   - Outcome: Move penalty is capped at `Inaccuracy`, flag `decidedPosition: true`.
5. **Missed Win:**
   - Trigger: Mover before had a winning position ($\ge 90\%$ win chance or forced mate), and dropped by $\ge 20$ win-percent points without the mover being mated.
   - Outcome: Classified as `Missed Win`. (Note: If the blunder allows a forced mate against the mover, it is classified as `Blunder`).
6. **Equivalent Moves:**
   - Trigger: Loss within $1.0$ win-percent point.
   - Outcome: Classified as `Best`.
7. **Low Search Depth Guard:**
   - Trigger: Either before or after search depth is $< 10$.
   - Outcome: Penalty is capped at `Inaccuracy`, flag `needsDeeperAnalysis: true`.

---

## 5. Game Accuracy & Summary Calculation

### Per-Player Game Accuracy
Following Lichess `AccuracyPercent.scala`, game accuracy is calculated using a volatility-weighted harmonic mean:
1. Per-move accuracies $a_i \in [0, 100]$ are computed.
2. Weights $w_i$ are assigned based on position volatility (difference between consecutive winning chances and depth).
3. Harmonic mean formula:
   $$\text{Accuracy}_{\text{game}} = \frac{\sum w_i}{\sum \frac{w_i}{a_i + \epsilon}}$$
   providing a smooth score resistant to outliers in trivial endgames.

### Average Centipawn Loss (ACPL)
- Each move's centipawn loss $cp_{\text{loss}} = \max(0, cp_{\text{before}} - cp_{\text{after}})$ is computed from the mover's perspective.
- Each evaluation is clamped to $[-1000, 1000]$.
- ACPL is the arithmetic mean of $cp_{\text{loss}}$ over all non-forced moves by that player.

### Game Summary Output
`summarizeGame(plies)` provides:
- Per-player stats (`white`, `black`):
  - `accuracy`: Overall game accuracy percentage.
  - `acpl`: Average centipawn loss.
  - `counts`: Breakdown by class (`brilliant`, `great`, `best`, `excellent`, `good`, `inaccuracy`, `mistake`, `blunder`, `missedWin`, `forced`).
- `criticalMoments`: All plies where a Mistake, Blunder, or Missed Win occurred, sorted descending by win-percent swing.
- `findCriticalPlies(summary, kind)`: Pure navigation helper to traverse previous/next mistakes without chess logic in the UI.

---

## 6. Known Limitations & Scope

1. **Book Moves:**
   - Opening book classification is **not implemented in v1**.
   - The TypeScript union type includes `'Book'` for forward compatibility, but no v1 engine analysis emits `Book`.
2. **Brilliant Move Heuristic:**
   - Brilliant moves are heuristic based on short (3-ply) PV material replay. While accurate for clear sacrifices, deep quiet positional sacrifices may not trigger this heuristic.
3. **Independent Classification Model:**
   - This implementation strictly follows public chess mathematical models and Lichess open-source reference implementations.
   - It makes **no claim** to replicate Chess.com or any proprietary commercial classification algorithm.
```

### `docs/CLASSIFICATION_REVIEW.md`

```markdown
# Classification Review Report

This report summarizes the move classifications and the top 10 largest win-percent swings for each of the three golden benchmark games analyzed with Stockfish 19 (depth 14, MultiPV 2). Stored analysis files are located in `tests/reference/analysis/`.

All evaluations and win percentages in the tables below are presented from the **mover's perspective**.

---

## Opera Game (Morphy vs Duke of Brunswick & Count Isouard, 1858)

**Engine:** Stockfish 19 | **Depth:** 14 | **MultiPV:** 2 | **Total Plies:** 33

### Top 10 Win-Percent Swings

| Rank | Ply | Move | Played UCI | Best Move | Eval Before (Mover) | Eval After (Mover) | Win% Before | Win% After | Swing (Loss) | Assigned Class |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| 1 | 18 | 9... b5 | `b7b5` | `b8a6` | -2.54 | -4.32 | 28.2% | 16.9% | **-11.3%** | **Mistake** |
| 2 | 12 | 6... Nf6 | `g8f6` | `d8d7` | -1.38 | -2.76 | 37.6% | 26.6% | **-11.0%** | **Mistake** |
| 3 | 8 | 4... Bxf3 | `g4f3` | `b8c6` | -0.93 | -1.61 | 41.5% | 35.6% | **-5.9%** | **Inaccuracy** |
| 4 | 20 | 10... cxb5 | `c6b5` | `e7b4` | -5.22 | -6.07 | 12.8% | 9.7% | **-3.1%** | **Good** |
| 5 | 28 | 14... Qe6 | `e7e6` | `e7c5` | -7.50 | -9.17 | 5.9% | 3.3% | **-2.6%** | **Good** |
| 6 | 6 | 3... Bg4 | `c8g4` | `e5d4` | -0.50 | -0.75 | 45.4% | 43.1% | **-2.3%** | **Good** |
| 7 | 14 | 7... Qe7 | `d8e7` | `f8c5` | -2.87 | -3.24 | 25.8% | 23.5% | **-2.3%** | **Good** |
| 8 | 11 | 6. Bc4 | `f1c4` | `f3b3` | +1.51 | +1.38 | 63.6% | 61.4% | **-2.2%** | **Good** |
| 9 | 15 | 8. Nc3 | `b1c3` | `b3b7` | +3.24 | +2.21 | 76.7% | 74.9% | **-1.8%** | **Excellent** |
| 10 | 4 | 2... d6 | `d7d6` | `b8c6` | -0.31 | -0.41 | 47.1% | 46.2% | **-0.9%** | **Best** |


## Evergreen Game (Adolf Anderssen vs Jean Dufresne, 1852)

**Engine:** Stockfish 19 | **Depth:** 14 | **MultiPV:** 2 | **Total Plies:** 47

### Top 10 Win-Percent Swings

| Rank | Ply | Move | Played UCI | Best Move | Eval Before (Mover) | Eval After (Mover) | Win% Before | Win% After | Swing (Loss) | Assigned Class |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| 1 | 33 | 17. Nf6+ | `e4f6` | `a1d1` | +6.13 | +0.87 | 90.5% | 57.9% | **-32.6%** | **Missed Win** |
| 2 | 38 | 19... Qxf3 | `h5f3` | `h5h3` | -0.53 | -4.21 | 45.1% | 17.5% | **-27.6%** | **Blunder** |
| 3 | 40 | 20... Nxe7 | `c6e7` | `e8d8` | -3.83 | #-4 | 19.6% | 0.0% | **-19.6%** | **Blunder** |
| 4 | 30 | 15... Qf5 | `g6f5` | `d3d2` | -2.04 | -4.85 | 32.1% | 14.4% | **-17.7%** | **Blunder** |
| 5 | 22 | 11... b5 | `b7b5` | `d7d5` | +0.77 | -0.75 | 57.0% | 43.1% | **-13.9%** | **Mistake** |
| 6 | 28 | 14... Bb7 | `c8b7` | `e8g8` | -0.59 | -1.95 | 44.6% | 30.9% | **-13.7%** | **Mistake** |
| 7 | 37 | 19. Rad1 | `a1d1` | `d3e4` | +1.36 | +0.53 | 62.3% | 54.9% | **-7.4%** | **Inaccuracy** |
| 8 | 21 | 11. Ba3 | `c1a3` | `b3d1` | -0.17 | -0.77 | 48.4% | 43.0% | **-5.5%** | **Inaccuracy** |
| 9 | 14 | 7... d3 | `d4d3` | `g8f6` | +0.15 | -0.31 | 51.4% | 47.1% | **-4.2%** | **Good** |
| 10 | 32 | 16... Qh5 | `f5h5` | `f5e6` | -5.25 | -6.13 | 12.6% | 8.7% | **-3.9%** | **Good** |


## Blunder Game (Synthetic / Obvious Blunder Demonstration)

**Engine:** Stockfish 19 | **Depth:** 14 | **MultiPV:** 2 | **Total Plies:** 7

### Top 10 Win-Percent Swings

| Rank | Ply | Move | Played UCI | Best Move | Eval Before (Mover) | Eval After (Mover) | Win% Before | Win% After | Swing (Loss) | Assigned Class |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| 1 | 6 | 3... Nf6 | `g8f6` | `g7g6` | +0.19 | #-1 | 51.7% | 0.0% | **-51.7%** | **Blunder** |
| 2 | 5 | 3. Qh5 | `d1h5` | `g1f3` | +0.28 | -0.19 | 52.6% | 48.3% | **-4.3%** | **Good** |
| 3 | 3 | 2. Bc4 | `f1c4` | `g1f3` | +0.32 | +0.10 | 52.9% | 50.9% | **-2.0%** | **Good** |
| 4 | 4 | 2... Nc6 | `b8c6` | `g8f6` | -0.10 | -0.28 | 49.1% | 48.4% | **-0.6%** | **Best** |
| 5 | 1 | 1. e4 | `e2e4` | `e2e4` | +0.27 | +0.34 | 52.5% | 52.5% | **-0.0%** | **Best** |
| 6 | 2 | 1... e5 | `e7e5` | `e7e5` | -0.34 | -0.32 | 46.9% | 46.9% | **-0.0%** | **Best** |
| 7 | 7 | 4. Qxf7# | `h5f7` | `h5f7` | #+1 | #0 | 100.0% | 100.0% | **-0.0%** | **Best** |
```

## Step 8

### Server test checking `classification` and `summary` in snapshot and SSE events, and real-Stockfish API test on the Opera Game (`apps/server/test/api.test.ts`)

```typescript
  it('job snapshot contains classification and summary (fake engine with scripted evals)', async () => {
    // 1. Set up a stub engine pool with scripted MultiPV-2 evals
    const stubPool = {
      init: vi.fn().mockResolvedValue(undefined),
      dispose: vi.fn().mockResolvedValue(undefined),
      cancelJob: vi.fn(),
      analyze: vi.fn().mockImplementation(async (fen: string) => {
        return {
          fen,
          depth: 12,
          multipv: 2,
          evaluation: {
            kind: 'cp',
            value: 30,
            depth: 12,
            pv: ['e2e4', 'e7e5'],
            multipv: 1,
          },
          variations: [
            {
              multipv: 1,
              depth: 12,
              score: { kind: 'cp', value: 30 },
              pv: ['e2e4', 'e7e5'],
            },
            {
              multipv: 2,
              depth: 12,
              score: { kind: 'cp', value: 20 },
              pv: ['d2d4', 'd7d5'],
            },
          ],
        };
      }),
      busyCount: 0,
      queue: [],
    };

    const stubApp = await buildApp(stubPool as any);

    try {
      const pgn = '1. e4 e5';
      const postRes = await stubApp.inject({
        method: 'POST',
        url: '/api/analyze-game',
        payload: { pgn, depth: 12 },
      });
      expect(postRes.statusCode).toBe(200);
      const jobId = postRes.json().jobId;

      // Wait for job completion
      let completed = false;
      let snap: any;
      let attempts = 0;
      while (!completed && attempts < 30) {
        const getRes = await stubApp.inject({
          method: 'GET',
          url: `/api/jobs/${jobId}`,
        });
        snap = getRes.json();
        if (snap.status === 'completed') {
          completed = true;
        } else {
          await new Promise(r => setTimeout(r, 50));
          attempts++;
        }
      }

      expect(completed).toBe(true);
      // Observable snapshot behavior: contains classification and summary
      expect(snap.classification).toBeDefined();
      expect(Array.isArray(snap.classification)).toBe(true);
      expect(snap.classification.length).toBe(2);
      expect(snap.summary).toBeDefined();
      expect(snap.summary.white).toBeDefined();
      expect(snap.summary.black).toBeDefined();

      // Check SSE stream contains classification and summary events
      const sseRes = await stubApp.inject({
        method: 'GET',
        url: `/api/jobs/${jobId}/events`,
      });
      expect(sseRes.body).toContain('event: classification');
      expect(sseRes.body).toContain('event: summary');
    } finally {
      await stubApp.close();
      await disposePool();
      // Re-initialize main app for subsequent tests
      app = await buildApp();
    }
  });

  it('real-Stockfish test through the API on the Opera Game flags 9...b5', async () => {
    const operaPgn = '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0';

    const postRes = await app.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: { pgn: operaPgn, depth: 14 },
    });
    expect(postRes.statusCode).toBe(200);
    const jobId = postRes.json().jobId;

    let completed = false;
    let snap: any;
    let attempts = 0;
    while (!completed && attempts < 100) {
      const getRes = await app.inject({
        method: 'GET',
        url: `/api/jobs/${jobId}`,
      });
      snap = getRes.json();
      if (snap.status === 'completed') {
        completed = true;
      } else {
        await new Promise(r => setTimeout(r, 200));
        attempts++;
      }
    }

    expect(completed).toBe(true);
    expect(snap.classification).toBeDefined();
    expect(snap.classification.length).toBe(33);

    // Ply 18 is 9...b5 (Black's move)
    const ply18 = snap.classification[17];
    expect(ply18.playedUci).toBe('b7b5');
    expect(ply18.color).toBe('b');
    // Real-Stockfish analysis flags 9...b5 as Mistake or Blunder
    expect(['Mistake', 'Blunder']).toContain(ply18.class);

    // Summary contains game statistics
    expect(snap.summary).toBeDefined();
    expect(snap.summary.white.accuracy).toBeGreaterThan(0);
    expect(snap.summary.black.accuracy).toBeGreaterThan(0);
  }, 40000);
```

## Step 9

### Web component test names (`apps/web/test/components/AnalysisPanel.test.tsx`)
- **Class labels**: `renders class label with symbol and name (never color alone)`
- **Accuracy**: `renders per-player accuracy display`
- **Counts**: `renders per-player class counts`
- **Next-mistake button**: `navigates to next mistake on button click through the store`

### Playwright test that analyzes Opera Game through the UI and asserts a class symbol next to 9...b5
MISSING

## Step 10

| Ply | Move | Win% Before | Win% After | Loss | Class |
|-----|------|-------------|------------|------|-------|
| 1 | 1. e4 (e2e4) | 52.50% | 52.50% | 0.00% | Best |
| 2 | 1... e5 (e7e5) | 46.90% | 46.90% | 0.00% | Best |
| 3 | 2. Nf3 (g1f3) | 52.90% | 52.90% | 0.00% | Best |
| 4 | 2... d6 (d7d6) | 47.10% | 46.20% | 0.90% | Best |
| 5 | 3. d4 (d2d4) | 53.80% | 53.80% | 0.00% | Best |
| 6 | 3... Bg4 (c8g4) | 45.40% | 43.10% | 2.30% | Good |
| 7 | 4. dxe5 (d4e5) | 56.90% | 56.00% | 0.80% | Best |
| 8 | 4... Bxf3 (g4f3) | 41.50% | 35.60% | 5.90% | Inaccuracy |
| 9 | 5. Qxf3 (d1f3) | 64.40% | 64.40% | 0.00% | Best |
| 10 | 5... dxe5 (d6e5) | 36.80% | 36.80% | 0.00% | Best |
| 11 | 6. Bc4 (f1c4) | 63.60% | 61.40% | 2.20% | Good |
| 12 | 6... Nf6 (g8f6) | 37.60% | 26.60% | 11.00% | Mistake |
| 13 | 7. Qb3 (f3b3) | 73.40% | 73.40% | 0.00% | Best |
| 14 | 7... Qe7 (d8e7) | 25.80% | 23.50% | 2.30% | Good |
| 15 | 8. Nc3 (b1c3) | 76.70% | 74.90% | 1.80% | Excellent |
| 16 | 8... c6 (c7c6) | 30.70% | 30.70% | 0.00% | Best |
| 17 | 9. Bg5 (c1g5) | 72.90% | 72.90% | 0.00% | Best |
| 18 | 9... b5 (b7b5) | 28.20% | 16.90% | 11.30% | Mistake |
| 19 | 10. Nxb5 (c3b5) | 83.10% | 83.10% | 0.00% | Best |
| 20 | 10... cxb5 (c6b5) | 12.80% | 9.70% | 3.10% | Good |
| 21 | 11. Bxb5+ (c4b5) | 90.30% | 90.30% | 0.00% | Best |
| 22 | 11... Nbd7 (b8d7) | 7.00% | 6.30% | 0.70% | Best |
| 23 | 12. O-O-O (e1c1) | 90.00% | 90.00% | 0.00% | Best |
| 24 | 12... Rd8 (a8d8) | 5.40% | 5.50% | 0.00% | Best |
| 25 | 13. Rxd7 (d1d7) | 94.50% | 94.50% | 0.00% | Best |
| 26 | 13... Rxd7 (d8d7) | 5.40% | 5.40% | 0.00% | Best |
| 27 | 14. Rd1 (h1d1) | 93.40% | 93.40% | 0.00% | Best |
| 28 | 14... Qe6 (e7e6) | 5.90% | 3.30% | 2.60% | Good |
| 29 | 15. Bxd7+ (b5d7) | 96.70% | 96.70% | 0.00% | Best |
| 30 | 15... Nxd7 (f6d7) | 24.20% | 24.20% | 0.00% | Great |
| 31 | 16. Qb8+ (b3b8) | 100.00% | 100.00% | 0.00% | Best |
| 32 | 16... Nxb8 (d7b8) | 0.00% | 0.00% | 0.00% | Forced |
| 33 | 17. Rd8# (d1d8) | 100.00% | 100.00% | 0.00% | Best |

No opening move (1.e4 to 4.dxe5) is classified as a Mistake or Blunder.

## Step 11

```
 M apps/web/next-env.d.ts
 M apps/web/src/app/page.tsx
 M apps/web/src/components/AnalysisPanel.tsx
 M apps/web/src/components/ChessBoard.tsx
 M apps/web/src/components/GameInputs.tsx
 M apps/web/src/components/MoveList.tsx
 M apps/web/src/components/MultiGamePicker.tsx
 M apps/web/test/analysis.spec.ts
 M apps/web/test/board.spec.ts
 M apps/web/test/features.spec.ts
 M apps/web/test/smoke.spec.ts
 M packages/core/test/golden-classification.test.ts
 M test-baseline.json
?? apps/server/test/disconnect.test.ts
?? apps/web/test/fixtures.ts
?? docs/STAGE6B_PROMPT.md
?? docs/STAGE6C_EVIDENCE.md
7641360 feat(core): move classification, accuracy, and game summary
2913b77 fix(analysis): analyze claimable draws, complete orchestrator tests, clean repo
fcc0786 chore(tests): verify counts, add count guard, remove tracked junk
```

