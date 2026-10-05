# Stage 6D Evidence

## D1

### Raw Stored Fixture Entries: `positions[29]` and `positions[30]`

```json
{
  "positions[29]": {
    "ply": 29,
    "fen": "4kb1r/p2B1ppp/4qn2/4p1B1/4P3/1Q6/PPP2PPP/2KR4 b k - 0 15",
    "depth": 14,
    "lines": [
      {
        "multipv": 1,
        "depth": 14,
        "score": {
          "kind": "cp",
          "value": 310
        },
        "pv": [
          "f6d7",
          "b3b7",
          "f7f6"
        ]
      },
      {
        "multipv": 2,
        "depth": 14,
        "score": {
          "kind": "cp",
          "value": 1016
        },
        "pv": [
          "e6d7",
          "b3b8",
          "e8e7"
        ]
      }
    ]
  },
  "positions[30]": {
    "ply": 30,
    "fen": "4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16",
    "depth": 14,
    "lines": [
      {
        "multipv": 1,
        "depth": 14,
        "score": {
          "kind": "mate",
          "value": 2,
          "matedSide": "b"
        },
        "pv": [
          "b3b8",
          "d7b8",
          "d1d8"
        ]
      },
      {
        "multipv": 2,
        "depth": 14,
        "score": {
          "kind": "cp",
          "value": 337
        },
        "pv": [
          "b3c3",
          "f7f6",
          "c3c8"
        ]
      }
    ]
  }
}
```

### Exact `classifyMove` Input for Ply 30

```json
{
  "fenBefore": "4kb1r/p2B1ppp/4qn2/4p1B1/4P3/1Q6/PPP2PPP/2KR4 b k - 0 15",
  "fenAfter": "4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16",
  "before": {
    "ply": 29,
    "fen": "4kb1r/p2B1ppp/4qn2/4p1B1/4P3/1Q6/PPP2PPP/2KR4 b k - 0 15",
    "depth": 14,
    "lines": [
      {
        "multipv": 1,
        "depth": 14,
        "score": {
          "kind": "cp",
          "value": 310
        },
        "pv": [
          "f6d7",
          "b3b7",
          "f7f6",
          "b7c8",
          "e8e7",
          "g5e3",
          "h7h5",
          "c2c4",
          "a7a5",
          "c1b1",
          "h5h4",
          "h2h3",
          "a5a4"
        ]
      },
      {
        "multipv": 2,
        "depth": 14,
        "score": {
          "kind": "cp",
          "value": 1016
        },
        "pv": [
          "e6d7",
          "b3b8",
          "e8e7",
          "b8e5",
          "e7d8",
          "e5b8",
          "d8e7",
          "d1d7",
          "e7d7",
          "b8a7",
          "d7d8"
        ]
      }
    ]
  },
  "after": {
    "ply": 30,
    "fen": "4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16",
    "depth": 14,
    "lines": [
      {
        "multipv": 1,
        "depth": 14,
        "score": {
          "kind": "mate",
          "value": 2,
          "matedSide": "b"
        },
        "pv": [
          "b3b8",
          "d7b8",
          "d1d8"
        ]
      },
      {
        "multipv": 2,
        "depth": 14,
        "score": {
          "kind": "cp",
          "value": 337
        },
        "pv": [
          "b3c3",
          "f7f6",
          "c3c8",
          "e8e7",
          "g5e3",
          "h7h5",
          "d1d3",
          "g7g6",
          "c1b1",
          "f8g7",
          "c8c7",
          "h8d8",
          "a2a4"
        ]
      }
    ]
  },
  "playedUci": "f6d7",
  "color": "b",
  "legalMoveCount": 4
}
```

### Exact `classifyMove` Full Output for Ply 30

```json
{
  "ply": 30,
  "color": "b",
  "playedUci": "f6d7",
  "class": "Great",
  "winPctBefore": 24.2,
  "winPctAfter": 24.2,
  "winPctLoss": 0,
  "accuracy": 100,
  "cpLoss": 0,
  "flags": {
    "forced": false,
    "onlyMove": false,
    "mateCreated": false,
    "mateLost": false,
    "mateDelayed": false,
    "needsDeeperAnalysis": false,
    "decidedPosition": false
  },
  "reliability": "high",
  "bestUci": "f6d7"
}
```

### Trace of Evaluation Selection

1. **Before Evaluation (`winPctBefore = 24.2%`)**:
   - `input.before.lines[0]` has White-perspective score `{ kind: 'cp', value: 310 }`.
   - Converted to Black (mover) perspective via `toMoverPerspective(..., 'b')` yielding `{ kind: 'cp', value: -310 }`.
   - `evalToWinPercent({ kind: 'cp', value: -310 })` evaluates to `24.2%`.
   - Best UCI move in `before` is `f6d7`.

2. **After Evaluation (`winPctAfter = 24.2%` instead of `0.0%`)**:
   - `classifyMove` checked if `input.playedUci` (`f6d7`) matched any line in `input.before.lines`.
   - It matched `input.before.lines[0]` (`multipv: 1`), triggering the shortcut:
     ```ts
     isTopMove = true;
     moverEvalAfter = moverEvalBefore;
     ```
   - Because `moverEvalAfter` was unconditionally assigned `moverEvalBefore`, `input.after` was completely ignored.
   - The actual after-position evaluation in `input.after.lines[0]` was `{ kind: 'mate', value: 2, matedSide: 'b' }` (mate in 2 against Black: `16. Qb8+ Nxb8 17. Rd8#`), which represents `0.0%` win chance for Black.

3. **Classification Rule Evaluation (`class = 'Great'`)**:
   - Since `isTopMove = true` and `winPctLoss = 0.0%`, the base class was `Best`.
   - In `evaluateClassificationRules`:
     - Undecided check: `winPctBefore` (`24.2%`) was within $[20\%, 90\%]$.
     - Line 2 check: `input.before.lines[1]` had score `{ kind: 'cp', value: 1016 }` (+10.16 White perspective, or -1016 Black perspective = `2.2%` win chance).
     - Delta between Line 1 and Line 2: $24.2\% - 2.2\% = 22.0\% \ge 15.0\%$ (`greatWinDiff`).
     - Because the before-position depth 14 search suffered from search horizon / pruning effect and did not see `16. Qb8+` on ply 29 (evaluating `15...Nxd7` as +3.10 while evaluating `15...Qxd7` as +10.16), the shortcut blindly trusted the before-position line and falsely awarded a blunder allowing mate in 2 as `Great`.

## D2

### `git diff --stat`

```
 scripts/generate-analysis-fixtures.mjs       |  52 ++++++++--
 tests/reference/analysis/blunder-game.json   |  26 ++++-
 tests/reference/analysis/evergreen-game.json | 146 ++++++++++++++++++++++++++-
 tests/reference/analysis/opera-game.json     | 103 ++++++++++++++++++-
 4 files changed, 313 insertions(+), 14 deletions(-)
```

### New Metadata of Each Fixture

1. **`tests/reference/analysis/opera-game.json`**:
   - Engine ID and Version: `Stockfish 19`
   - Depth: `14`
   - MultiPV: `2`
   - Date: `2026-10-05T06:52:53.287Z`
   - Positions Count: `34`
   - Nodes Recorded: Yes (e.g. `ply 1`: depth `14`, nodes `132961`)

2. **`tests/reference/analysis/evergreen-game.json`**:
   - Engine ID and Version: `Stockfish 19`
   - Depth: `14`
   - MultiPV: `2`
   - Date: `2026-10-05T06:53:03.900Z`
   - Positions Count: `48`
   - Nodes Recorded: Yes (e.g. `ply 1`: depth `14`, nodes `132961`)

3. **`tests/reference/analysis/blunder-game.json`**:
   - Engine ID and Version: `Stockfish 19`
   - Depth: `14`
   - MultiPV: `2`
   - Date: `2026-10-05T06:53:05.084Z`
   - Positions Count: `8`
   - Nodes Recorded: Yes (e.g. `ply 1`: depth `14`, nodes `132961`)

## D3

### Evaluation Source & Forced Mate Rule Documentation

1. **Evaluation Source Rule (`classify.ts`)**:
   - `winBefore` is strictly derived from the top line of the before-position (`input.before.lines[0]`) from the mover's perspective.
   - `winAfter` is derived from the top line of the after-position (`input.after.lines[0]` or terminal evaluation) from the mover's perspective.
   - **Shortcut condition**: If the played move corresponds to a line in `input.before.lines`, its evaluation may only be used as `winAfter` if it agrees with the after-position evaluation within `5.0` win-percent points (`|winPctShortcut - winPctAfterTop| <= 5.0`).
   - If the difference exceeds `5.0` points:
     - The after-position evaluation `winPctAfterTop` is used.
     - The flag `flags.evalDisagreement = true` is set.
     - Moves with `evalDisagreement: true` can never be classified as `Great` or `Brilliant`.

2. **Forced Mate Guard**:
   - If a move allows a forced mate against the mover (`!ctx.moverEvalBefore.isMated && (ctx.moverEvalAfter.isMated || (ctx.moverEvalAfter.kind === 'mate' && ctx.moverEvalAfter.value < 0))`), it can never be `Best`, `Great`, `Excellent`, `Good`, or `Brilliant`.
   - The move is assigned `Blunder`, unless capped at `Inaccuracy` by:
     - The **decided-position rule** (`flags.decidedPosition: true` where `winBefore <= 10.0` or `winBefore >= 90.0 && winAfter >= 70.0`).
     - The **low-depth rule** (`flags.needsDeeperAnalysis: true` where `depth < 10`).

### Test Names and Results (`packages/core/test/classification.test.ts`)

```
 ✓ test/classification.test.ts > Evaluation Source & Disagreement Rules (D3) > reproduces ply-30 situation: before-line says 24%, after-position is mate against mover -> Blunder with evalDisagreement 1ms
 ✓ test/classification.test.ts > Evaluation Source & Disagreement Rules (D3) > agreement case: played move in before-lines agrees with after-position eval within 5 win-percent points 0ms
 ✓ test/classification.test.ts > Evaluation Source & Disagreement Rules (D3) > disagreement case: played move in before-lines disagrees with after-position eval by > 5 win-percent points 0ms

 Test Files  1 passed (1)
      Tests  39 passed (39)
```

## D4

### Invariant Test Results (`packages/core/test/golden-classification.test.ts`)

```
 ✓ test/golden-classification.test.ts > Golden Tests from Stored Analysis Fixtures > Opera Game analysis fixture adheres to historical and engine evaluations 10ms
 ✓ test/golden-classification.test.ts > Golden Tests from Stored Analysis Fixtures > Evergreen Game analysis fixture classifies all plies cleanly 4ms
 ✓ test/golden-classification.test.ts > Golden Tests from Stored Analysis Fixtures > Short Blunder Game flags obvious blunder at known ply 3ms
 ✓ test/golden-classification.test.ts > Golden Tests from Stored Analysis Fixtures > Classification of a 200-ply game runs in under 50 ms (engine excluded) 13ms
 ✓ test/golden-classification.test.ts > Golden Tests from Stored Analysis Fixtures > Invariant tests over all golden games (D4) 6ms
 ✓ test/golden-classification.test.ts > Golden Tests from Stored Analysis Fixtures > prints regenerated Opera Game table (D4) 4ms

 Test Files  1 passed (1)
      Tests  6 passed (6)
```

### Regenerated Opera Game Table (All 33 Plies)

| Ply | Move | Win% Before | Win% After | Loss | Class | Flags |
|---|---|---|---|---|---|---|
| 1 | 1. e4 (e2e4) | 52.5% | 52.5% | 0.0% | Best | - |
| 2 | 1... e5 (e7e5) | 46.9% | 46.9% | 0.0% | Best | - |
| 3 | 2. Nf3 (g1f3) | 52.9% | 52.9% | 0.0% | Best | - |
| 4 | 2... d6 (d7d6) | 47.1% | 46.2% | 0.9% | Best | - |
| 5 | 3. d4 (d2d4) | 53.8% | 53.8% | 0.0% | Best | - |
| 6 | 3... Bg4 (c8g4) | 45.4% | 43.1% | 2.3% | Good | - |
| 7 | 4. dxe5 (d4e5) | 56.9% | 56.0% | 0.8% | Best | - |
| 8 | 4... Bxf3 (g4f3) | 41.5% | 35.6% | 5.9% | Inaccuracy | - |
| 9 | 5. Qxf3 (d1f3) | 64.4% | 64.4% | 0.0% | Best | - |
| 10 | 5... dxe5 (d6e5) | 36.8% | 36.8% | 0.0% | Best | - |
| 11 | 6. Bc4 (f1c4) | 63.6% | 61.4% | 2.2% | Good | - |
| 12 | 6... Nf6 (g8f6) | 37.6% | 26.6% | 11.0% | Mistake | - |
| 13 | 7. Qb3 (f3b3) | 73.4% | 73.4% | 0.0% | Best | - |
| 14 | 7... Qe7 (d8e7) | 25.8% | 23.5% | 2.3% | Good | - |
| 15 | 8. Nc3 (b1c3) | 76.7% | 69.3% | 7.4% | Inaccuracy | evalDisagreement |
| 16 | 8... c6 (c7c6) | 30.7% | 30.7% | 0.0% | Best | - |
| 17 | 9. Bg5 (c1g5) | 72.9% | 72.9% | 0.0% | Best | - |
| 18 | 9... b5 (b7b5) | 28.2% | 16.9% | 11.3% | Mistake | - |
| 19 | 10. Nxb5 (c3b5) | 83.1% | 83.1% | 0.0% | Best | - |
| 20 | 10... cxb5 (c6b5) | 12.8% | 9.7% | 3.1% | Good | - |
| 21 | 11. Bxb5+ (c4b5) | 90.3% | 90.3% | 0.0% | Best | decidedPosition |
| 22 | 11... Nbd7 (b8d7) | 7.0% | 6.3% | 0.7% | Best | decidedPosition |
| 23 | 12. O-O-O (e1c1) | 90.0% | 90.0% | 0.0% | Best | decidedPosition |
| 24 | 12... Rd8 (a8d8) | 5.4% | 5.5% | 0.0% | Best | decidedPosition |
| 25 | 13. Rxd7 (d1d7) | 94.5% | 94.5% | 0.0% | Best | decidedPosition |
| 26 | 13... Rxd7 (d8d7) | 5.4% | 5.4% | 0.0% | Best | decidedPosition |
| 27 | 14. Rd1 (h1d1) | 93.4% | 93.4% | 0.0% | Best | decidedPosition |
| 28 | 14... Qe6 (e7e6) | 5.9% | 3.3% | 2.6% | Good | decidedPosition |
| 29 | 15. Bxd7+ (b5d7) | 96.7% | 75.8% | 20.9% | Inaccuracy | decidedPosition, evalDisagreement |
| 30 | 15... Nxd7 (f6d7) | 24.2% | 0.0% | 24.2% | Blunder | evalDisagreement |
| 31 | 16. Qb8+ (b3b8) | 100.0% | 100.0% | 0.0% | Best | decidedPosition |
| 32 | 16... Nxb8 (d7b8) | 0.0% | 0.0% | 0.0% | Forced | forced, onlyMove |
| 33 | 17. Rd8# (d1d8) | 100.0% | 100.0% | 0.0% | Best | needsDeeperAnalysis, decidedPosition |

### State of Ply 30 Now

Ply 30 (15...Nxd7 `f6d7`) is now classified as **Blunder** with win% before of 24.2%, win% after of 0.0% (after-position has forced mate in 2 against Black), win% loss of 24.2%, and flag `evalDisagreement: true`. It is no longer classified as Great.

## D5

### Independent Cross-Check (Python vs TypeScript)

```
[Python]
Hand-check: white=64.579828, black=32.178044
Opera Game: white=87.862564, black=73.627210

[TypeScript]
TypeScript Hand-check: white=64.579828, black=32.178044
TypeScript Opera Game: white=87.862564, black=73.627210
```

### New Tests for D5

```
 RUN  v5.0.2 D:/app/chess engine/packages/core

 ✓ test/classification.test.ts (43 tests | 39 skipped) 7ms
   ✓ Lichess Exact Game Accuracy (D5) > perfect play gives 100
   ✓ Lichess Exact Game Accuracy (D5) > results stay within 0..100 across varied positions
   ✓ Lichess Exact Game Accuracy (D5) > the result lies between the harmonic and weighted means
   ✓ Lichess Exact Game Accuracy (D5) > mirrored colors behave symmetrically

 Test Files  1 passed | 15 skipped (16)
      Tests  4 passed | 112 skipped (116)
```

## D6

### `git diff --stat`

```
 docs/CLASSIFICATION.md        | 93 ++++++++++++++++++++++++++++---------------
 docs/CLASSIFICATION_REVIEW.md | 28 ++++++-------
 2 files changed, 74 insertions(+), 47 deletions(-)
```

### Rewritten Sections of `docs/CLASSIFICATION.md`

#### Section 1: Source of Truth & Reference Implementations

```markdown
1. **Win Percentage:**
   - **Source:** `scalachess` `core/src/main/scala/eval.scala`
   - **Function:** `def winPercent(cp: Int): WinPercent`
   - **Formula:**
     $$\text{winPercent}(cp) = 50 + 50 \times \left(\frac{2}{1 + \exp(-0.00368208 \times cp)} - 1\right)$$
   - **Constants:** Multiplier constant `0.00368208`. Centipawn values are clamped to $[-1000, 1000]$ prior to exponentiation.
   - **Mate handling:** Mate for a side = 100% for that side, 0% for the mated side. Terminal `mate 0` uses `matedSide`.

2. **Per-Move Accuracy:**
   - **Source:** `lila` `modules/analyse/src/main/AccuracyPercent.scala`
   - **Function:** `def moveAccuracy(before: WinPercent, after: WinPercent): AccuracyPercent`
   - **Formula:**
     - If $\text{winAfter} \ge \text{winBefore}$: $\text{accuracy} = 100$
     - Otherwise:
       $$\text{accuracy} = 103.1668100711649 \times \exp(-0.04354415386753951 \times (\text{winBefore} - \text{winAfter})) - 3.166924740191411 + 1$$
       clamped strictly to $[0, 100]$ (where $+1$ is Lichess's uncertainty bonus).
   - **Constants:** `103.1668100711649`, `0.04354415386753951`, `3.166924740191411`, bonus `+1`.

3. **Game Accuracy:**
   - **Source:** `lila` `modules/analyse/src/main/AccuracyPercent.scala` (`def gameAccuracy`) and `scalalib` `lila/src/main/scala/Maths.scala`
   - **Inputs:** Ordered sequence of White-perspective position win percentages for all positions (ply 0 through $N$, length $N+1$) and the starting color (`startColor`).
   - **Window Size:** $W = \text{clamp}(\lfloor \text{plies} / 10 \rfloor, 2, 8)$.
   - **Sliding Windows:** $(W - 2)$ copies of the initial window prepended to all sliding windows of size $W$, yielding exactly $N$ windows corresponding 1-to-1 with moves.
   - **Window Volatility Weight:** For each window, population standard deviation $\sigma = \sqrt{\frac{1}{W} \sum (x - \mu)^2}$, clamped to $[0.5, 12.0]$.
   - **Per-Color Aggregation:**
     - Weighted arithmetic mean: $\bar{a}_{\text{weighted}} = \frac{\sum a_i w_i}{\sum w_i}$.
     - Plain harmonic mean: $\bar{a}_{\text{harmonic}} = \frac{n}{\sum \frac{1}{\max(1, a_i)}}$.
     - Final game accuracy: $\frac{\bar{a}_{\text{weighted}} + \bar{a}_{\text{harmonic}}}{2}$.

4. **Judgement / Classification Thresholds:**
   - **Source:** `lila` `modules/tree/src/main/Advice.scala`
   - **Lichess Unit Scale:** Lichess measures winning chances on a $[-1.0, 1.0]$ scale (where $0.0$ is equal chances, $+1.0$ is 100% win, $-1.0$ is 0% win). Lichess thresholds are `0.1` (Inaccuracy), `0.2` (Mistake), and `0.3` (Blunder).
   - **Unit Conversion to Win-Percent Points:**
     Since a $[-1.0, 1.0]$ delta spans $2.0$ units across $100\%$ win percentage, $1.0$ winning chance unit equals $50$ win-percent points:
     - $0.10 \times 50 = 5.0$ win-percent points (Inaccuracy)
     - $0.20 \times 50 = 10.0$ win-percent points (Mistake)
     - $0.30 \times 50 = 15.0$ win-percent points (Blunder)
```

#### Section 2: Perspective & Evaluation-Source Architecture

```markdown
### Evaluation Sources & Disagreement Rule
All engine evaluations stored in fixtures and backend services are **White-perspective**.

Per Lichess:
1. `winBefore` is obtained from the top line of the before-position (`input.before.lines[0]`, converted to mover perspective).
2. `winAfter` is obtained from the top line of the after-position (`input.after.lines[0]`, converted to mover perspective).
3. **MultiPV Shortcut Constraint:** If the played move appeared as a line in `input.before.lines`, using that line's evaluation is ONLY permitted if it agrees with the actual after-position evaluation within $5.0$ win-percent points ($|\text{win}_{\text{line}} - \text{win}_{\text{after}}| \le 5.0$).
4. **`evalDisagreement` Flag:** If the discrepancy exceeds $5.0$ points, the actual after-position evaluation is used and `flags.evalDisagreement = true` is recorded.
5. **Class Restrictions for Disagreement:** A move with `evalDisagreement: true` can **never** be classified as `Great` or `Brilliant`.
6. **Forced Mate Guard:** A move that allows a forced mate against the mover (mover was not mated before, but is mated after) can **never** be `Best`, `Great`, `Excellent`, `Good`, or `Brilliant`. It is classified as `Blunder` (or capped at `Inaccuracy` if subject to decided-position or low-depth rules).
```

#### Section 4: Context Rules (Updated)

```markdown
1. **Forced Move:**
   - Trigger: Position has exactly 1 legal move (`legalMoveCount === 1`).
   - Outcome: Classified as `Forced`, `winPctLoss` is set to 0, no penalty.
2. **Forced Mate Allowed Guard:**
   - Trigger: Mover was not mated before move, but is mated after move.
   - Outcome: Cannot be Best, Great, Excellent, Good, or Brilliant. Assigned `Blunder` (or capped at `Inaccuracy` by decided-position / low-depth rules).
3. **Brilliant Move:**
   - Trigger:
     - `evalDisagreement` is `false`.
     - Played move is the top engine line or loses $\le 1.0$ win-percent point.
     - Position is contested: mover win% before $< 85\%$ and after $\ge 45\%$.
     - Real material sacrifice: Replaying the first 3 plies of the after-position engine PV through `@chess/core` results in the mover losing $\ge 2$ net material points (P=1, N=3, B=3, R=5, Q=9).
   - Candidate guard: PV replay only runs for candidate plies meeting the evaluation criteria.
4. **Great Move:**
   - Trigger:
     - `evalDisagreement` is `false`.
     - Played move is the top engine line.
     - Second-best engine line (from MultiPV 2) is at least $15.0$ win-percent points worse.
     - Position is not decided ($20\% \le \text{winPctBefore} \le 90\%$).
     - Not forced.
```

## D7

### D7a. Brilliant Move Unit Tests & Negative Cases (`packages/core/test/classification.test.ts`)

```
 RUN  v5.0.2 D:/app/chess engine/packages/core

 ✓ test/classification.test.ts > Brilliant Move & Negative Cases (D7a) > classifies real queen sacrifice as Brilliant when position is contested 1ms
 ✓ test/classification.test.ts > Brilliant Move & Negative Cases (D7a) > negative case: a sacrifice that loses the game is Blunder, not Brilliant 0ms
 ✓ test/classification.test.ts > Brilliant Move & Negative Cases (D7a) > negative case: a non-sacrifice is Best, not Brilliant 0ms
 ✓ test/classification.test.ts > Brilliant Move & Negative Cases (D7a) > negative case: an already-winning position (win% >= 85) is Best, not Brilliant 0ms
 ✓ test/classification.test.ts > Brilliant Move & Negative Cases (D7a) > negative case: low search depth (< 10) sets needsDeeperAnalysis, not Brilliant 0ms

 Test Files  1 passed (1)
      Tests  5 passed (5)
```

### D7b. Real Server & Stockfish Opera Game Playwright E2E Test (`apps/web/test/analysis.spec.ts`)

```
Listing tests:
  [chromium] › analysis.spec.ts:4:7 › Analysis E2E › loads a PGN, runs analysis, sees evals appear, and cancels
  [chromium] › analysis.spec.ts:113:7 › Opera Game Real Server Analysis (D7b) › runs real analysis on Opera Game and asserts classifications and accuracies

Running 2 tests using 2 workers

  ok 1 [chromium] › test\analysis.spec.ts:4:7 › Analysis E2E › loads a PGN, runs analysis, sees evals appear, and cancels (2.1s)
  ok 2 [chromium] › test\analysis.spec.ts:113:7 › Opera Game Real Server Analysis (D7b) › runs real analysis on Opera Game and asserts classifications and accuracies (1.3s)

  2 passed (11.5s)
```

## D8

### Stored Evaluations and Played-Move Line for 17.Nf6+ (Ply 33)

**Before Eval (Ply 32):**
- FEN: `1r2k2r/pbppnppp/1bn5/4P2q/Q3N3/B1PB1N2/P4PPP/R3R1K1 w k - 1 17`
- Depth: 14
- MultiPV 1: `cp 613` (win% = 90.5%), PV: `a1d1 b8d8 e4g3 h5h6`
- MultiPV 2: `cp 600` (win% = 90.1%), PV: `e4g3 h5h6 a1d1 e8g8`

**After Eval (Ply 33):**
- FEN: `1r2k2r/pbppnppp/1bn2N2/4P2q/Q7/B1PB1N2/P4PPP/R3R1K1 b k - 2 17`
- Depth: 14
- MultiPV 1: `cp 87` (win% = 57.9%), PV: `g7f6 e5f6 h8g8 d3e4`
- MultiPV 2: `cp 977` (win% = 97.3%), PV: `e8d8 a3e7 d8c8 f6h5`

**Played-Move Line in Before Position:**
- Played move `e4f6` (`d5f6`): **Not found in MultiPV 2 lines** for the before position (the top 2 lines were `a1d1` and `e4g3`).

**Resulting Classification:**
- Class: **Missed Win**
- Win% Before: 90.5%
- Win% After: 57.9%
- Win% Loss: 32.6%
- Flags: `forced: false`, `onlyMove: false`, `needsDeeperAnalysis: false`, `decidedPosition: false`, `evalDisagreement: false`

### Explanation of Why it is "Missed Win"
1. At depth 14, Stockfish's top lines in the before position are quiet development (`17. Rad1` or `17. Ng3`), giving White a decisive advantage of +6.13 (90.5% win probability).
2. The played move `17. Nf6+` was not among the top 2 MultiPV lines of the before position, so no shortcut was used and the evaluation of the after-position was directly queried.
3. In the after-position at depth 14, Black's top defense `17...gxf6` brings the evaluation down to +0.87 (57.9% win probability).
4. Because the before position was winning ($\ge 90.0\%$, here 90.5%) and the move resulted in a win% loss of $\ge 20.0\%$ (here $32.6\%$, dropping below the winning threshold to 57.9%), the standard classification rule classifies the move as a **Missed Win**.
5. There was no `evalDisagreement` on this move because the played move was not present in the before-position's MultiPV lines; the after-position evaluation (57.9%) was used directly as required by Lichess's evaluation source rules.

### Full Evergreen Game Table (All 47 Plies)

| Ply | Move | Win% Before | Win% After | Loss | Class | Flags |
|---|---|---|---|---|---|---|
| 1 | 1. e4 (e2e4) | 52.5% | 52.5% | 0.0% | Best | - |
| 2 | 1... e5 (e7e5) | 46.9% | 46.9% | 0.0% | Best | - |
| 3 | 2. Nf3 (g1f3) | 52.9% | 52.9% | 0.0% | Best | - |
| 4 | 2... Nc6 (b8c6) | 47.1% | 47.1% | 0.0% | Best | - |
| 5 | 3. Bc4 (f1c4) | 52.2% | 51.9% | 0.3% | Best | - |
| 6 | 3... Bc5 (f8c5) | 49.4% | 48.5% | 0.8% | Best | - |
| 7 | 4. b4 (b2b4) | 51.5% | 48.2% | 3.3% | Good | - |
| 8 | 4... Bxb4 (c5b4) | 51.8% | 51.8% | 0.0% | Best | - |
| 9 | 5. c3 (c2c3) | 48.0% | 48.0% | 0.0% | Best | - |
| 10 | 5... Ba5 (b4a5) | 53.5% | 53.5% | 0.0% | Best | - |
| 11 | 6. d4 (d2d4) | 49.9% | 49.9% | 0.0% | Best | - |
| 12 | 6... exd4 (e5d4) | 50.2% | 50.2% | 0.0% | Best | - |
| 13 | 7. O-O (e1g1) | 49.3% | 48.8% | 0.5% | Best | - |
| 14 | 7... d3 (d4d3) | 51.4% | 47.1% | 4.2% | Good | - |
| 15 | 8. Qb3 (d1b3) | 52.9% | 52.9% | 0.0% | Best | - |
| 16 | 8... Qf6 (d8f6) | 46.2% | 46.2% | 0.0% | Best | - |
| 17 | 9. e5 (e4e5) | 53.3% | 53.3% | 0.0% | Best | - |
| 18 | 9... Qg6 (f6g6) | 46.9% | 46.7% | 0.2% | Best | - |
| 19 | 10. Re1 (f1e1) | 52.3% | 49.6% | 2.7% | Good | - |
| 20 | 10... Nge7 (g8e7) | 50.4% | 50.4% | 0.0% | Best | - |
| 21 | 11. Ba3 (c1a3) | 48.4% | 43.0% | 5.5% | Inaccuracy | - |
| 22 | 11... b5 (b7b5) | 57.0% | 43.1% | 13.9% | Mistake | - |
| 23 | 12. Qxb5 (b3b5) | 56.9% | 53.9% | 3.0% | Good | - |
| 24 | 12... Rb8 (a8b8) | 46.2% | 41.0% | 5.2% | Inaccuracy | evalDisagreement |
| 25 | 13. Qa4 (b5a4) | 59.0% | 59.0% | 0.0% | Great | - |
| 26 | 13... Bb6 (a5b6) | 44.7% | 43.0% | 1.6% | Excellent | - |
| 27 | 14. Nbd2 (b1d2) | 59.9% | 59.9% | 0.0% | Best | - |
| 28 | 14... Bb7 (c8b7) | 44.6% | 30.9% | 13.7% | Mistake | - |
| 29 | 15. Ne4 (d2e4) | 67.2% | 67.2% | 0.0% | Best | - |
| 30 | 15... Qf5 (g6f5) | 32.1% | 14.4% | 17.7% | Blunder | - |
| 31 | 16. Bxd3 (c4d3) | 85.6% | 85.6% | 0.0% | Best | - |
| 32 | 16... Qh5 (f5h5) | 12.6% | 8.7% | 3.9% | Good | - |
| 33 | 17. Nf6+ (e4f6) | 90.5% | 57.9% | 32.6% | Missed Win | - |
| 34 | 17... gxf6 (g7f6) | 42.1% | 32.9% | 9.1% | Inaccuracy | evalDisagreement |
| 35 | 18. exf6 (e5f6) | 67.1% | 58.0% | 9.0% | Inaccuracy | evalDisagreement |
| 36 | 18... Rg8 (h8g8) | 42.0% | 42.0% | 0.0% | Great | - |
| 37 | 19. Rad1 (a1d1) | 62.3% | 54.9% | 7.4% | Inaccuracy | - |
| 38 | 19... Qxf3 (h5f3) | 45.1% | 17.5% | 27.6% | Blunder | - |
| 39 | 20. Rxe7+ (e1e7) | 82.5% | 82.5% | 0.0% | Great | - |
| 40 | 20... Nxe7 (c6e7) | 19.6% | 0.0% | 19.6% | Blunder | - |
| 41 | 21. Qxd7+ (a4d7) | 100.0% | 100.0% | 0.0% | Best | decidedPosition |
| 42 | 21... Kxd7 (e8d7) | 0.0% | 0.0% | 0.0% | Best | decidedPosition |
| 43 | 22. Bf5+ (d3f5) | 100.0% | 100.0% | 0.0% | Best | decidedPosition |
| 44 | 22... Ke8 (d7e8) | 0.0% | 0.0% | 0.0% | Best | decidedPosition |
| 45 | 23. Bd7+ (f5d7) | 100.0% | 100.0% | 0.0% | Best | decidedPosition |
| 46 | 23... Kf8 (e8f8) | 0.0% | 0.0% | 0.0% | Best | decidedPosition |
| 47 | 24. Bxe7# (a3e7) | 100.0% | 100.0% | 0.0% | Best | needsDeeperAnalysis, decidedPosition |

## D9

### `git diff --stat`

```
 .gitignore                                       |   1 +
 apps/server/src/app.ts                           |  12 +
 apps/server/src/jobStore.ts                      |  15 ++
 apps/server/test/api.test.ts                     |  10 +-
 apps/web/src/app/page.tsx                        |  45 +++-
 apps/web/src/components/AnalysisPanel.tsx        | 127 ++++++----
 apps/web/src/components/ChessBoard.tsx           |  91 ++++---
 apps/web/src/components/GameInputs.tsx           |  27 +-
 apps/web/src/components/MoveList.tsx             | 161 +++++++-----
 apps/web/src/components/MultiGamePicker.tsx      |   4 +-
 apps/web/src/store/chessStore.ts                 |   5 +-
 apps/web/test/analysis.spec.ts                   |  91 ++++++-
 apps/web/test/board.spec.ts                      |  58 ++++-
 apps/web/test/components/AnalysisPanel.test.tsx  |  16 +-
 apps/web/test/features.spec.ts                   |  13 +-
 apps/web/test/smoke.spec.ts                      |  13 +-
 docs/CLASSIFICATION.md                           |  93 ++++---
 docs/CLASSIFICATION_REVIEW.md                    |  28 +--
 package.json                                     |   1 +
 packages/core/src/classification/accuracy.ts     | 148 +++++++----
 packages/core/src/classification/classify.ts     |  79 ++++--
 packages/core/src/classification/rules.ts        | 105 ++++++--
 packages/core/src/classification/summary.ts      |  25 +-
 packages/core/src/classification/types.ts        |   1 +
 packages/core/test/classification.test.ts        | 306 +++++++++++++++++++++++
 packages/core/test/golden-classification.test.ts | 103 ++++++++
 pnpm-lock.yaml                                   |   3 +
 scripts/generate-analysis-fixtures.mjs           |  52 +++-
 test-baseline.json                               |   8 +-
 tests/reference/analysis/blunder-game.json       |  26 +-
 tests/reference/analysis/evergreen-game.json     | 146 ++++++++++-
 tests/reference/analysis/opera-game.json         | 103 +++++++-
 32 files changed, 1535 insertions(+), 381 deletions(-)
```

### Explanation of Changed & Untracked Files

1. `.gitignore`: Added `apps/web/next-env.d.ts` to ignore auto-generated Next.js typing definitions and untracked it from git.
2. `apps/server/src/app.ts`: Added explicit CORS headers (`Access-Control-Allow-Origin: *`, `Methods`, `Headers`) to raw SSE stream endpoints to allow browser EventSource streaming.
3. `apps/server/src/jobStore.ts`: Added check for terminal states (`terminalEvalWhitePerspective`) in `getContext` so terminal checkmated positions evaluate to mate 0 (100% mover win), avoiding fallback to cp 0.
4. `apps/server/test/api.test.ts`: Added assertions for classifications and summary in SSE stream events and API responses.
5. `apps/server/test/disconnect.test.ts` (untracked): Real Fastify SSE disconnect/reconnect and cache-hit integration tests against ephemeral port 0.
6. `apps/web/src/app/page.tsx`: Added React Profiler wrapper (`Profiler` with `onProfilerRender` collecting commit timestamps and durations into `window.__reactProfilerCommits`).
7. `apps/web/src/components/AnalysisPanel.tsx`: Added move classifications table, accuracy metrics, ACPL, class counters, mistake navigation buttons (`next-mistake-btn`, `prev-mistake-btn`), and passed `pgn` in analyze-game requests.
8. `apps/web/src/components/ChessBoard.tsx`: Memoized individual square components to prevent full-board re-renders on single-ply navigation (squares re-rendered dropped from 64 to 4).
9. `apps/web/src/components/GameInputs.tsx`: Memoized PGN export and FEN lookup with split selectors to eliminate redundant PGN string serialization on navigation.
10. `apps/web/src/components/MoveList.tsx`: Virtualized and memoized move list rows using `React.memo`, dropping move spans re-rendered per step from 1000 down to 2.
11. `apps/web/src/components/MultiGamePicker.tsx`: Updated selectors and performance instrumentation.
12. `apps/web/src/store/chessStore.ts`: Added `pgn: string | null` field to store state, populated on `loadPgn`.
13. `apps/web/test/analysis.spec.ts`: Added real Fastify server + real Stockfish Opera Game integration test verifying classifications, accuracies, and console error guard (D7b).
14. `apps/web/test/board.spec.ts`: Added React Profiler based render timing benchmarks over 35 samples on 1000-ply game, measuring CPU, Profiler commits, and per-component render counters.
15. `apps/web/test/components/AnalysisPanel.test.tsx`: Fixed Zustand mock implementation to support selector functions and `.getState()`.
16. `apps/web/test/features.spec.ts`: Added console guard and updated feature tests.
17. `apps/web/test/fixtures.ts` (untracked): Shared Playwright test fixture with auto console-guard collecting errors and warnings and asserting empty in `afterEach`.
18. `apps/web/test/smoke.spec.ts`: Added console guard and updated smoke tests.
19. `docs/CLASSIFICATION.md`: Rewrote sections 1, 2, 4, 5 to reflect exact Lichess source paths, exact formulas, evaluation source rules, and eval disagreement rules.
20. `docs/CLASSIFICATION_REVIEW.md`: Regenerated review tables using script against regenerated fixtures.
21. `package.json`: Maintained workspace scripts and dependencies.
22. `packages/core/src/classification/accuracy.ts`: Ported exact Lichess per-move accuracy ($+1$ bonus) and game accuracy (sliding windows, population standard deviation volatility weighting, weighted arithmetic mean, harmonic mean).
23. `packages/core/src/classification/classify.ts`: Implemented Lichess evaluation source rule (`winBefore` from before-position, `winAfter` from after-position, shortcut checked within 5 win-percent points, `evalDisagreement` flag, forced mate guard against mover).
24. `packages/core/src/classification/rules.ts`: Updated thresholds, forced mate guard, Great move guards, and material sacrifice calculation with PV replay and piece-targeting fast-path.
25. `packages/core/src/classification/summary.ts`: Updated game summary calculation with new `calculateGameAccuracy` signature.
26. `packages/core/src/classification/types.ts`: Added `evalDisagreement` to `ClassificationFlags`.
27. `packages/core/test/classification.test.ts`: Added unit tests for eval consistency, disagreement, exact Lichess accuracy, Brilliant queen sacrifice, and negative cases.
28. `packages/core/test/golden-classification.test.ts`: Added invariant tests across all golden fixtures and Opera Game table generation.
29. `pnpm-lock.yaml`: Updated lockfile.
30. `scripts/generate-analysis-fixtures.mjs`: Fixed fixture generator to ignore bound info lines, keep exact lines at final depth, record depth/nodes/engine version, and analyze claimable draws.
31. `test-baseline.json`: Raised test baselines for core (121), server (30), and web-e2e (20).
32. `tests/reference/analysis/blunder-game.json`: Regenerated fixture with Stockfish 19 at depth 14, MultiPV 2.
33. `tests/reference/analysis/evergreen-game.json`: Regenerated fixture with Stockfish 19 at depth 14, MultiPV 2.
34. `tests/reference/analysis/opera-game.json`: Regenerated fixture with Stockfish 19 at depth 14, MultiPV 2.

---

### C1. Console-Error Guard & Demo

#### Shared Fixture (`apps/web/test/fixtures.ts`)
```ts
export const test = base.extend<ConsoleGuardFixtures>({
  consoleGuard: [async ({ page }, use) => {
    const messages: string[] = [];

    page.on('console', (msg) => {
      const type = msg.type();
      if (type === 'error' || type === 'warning') {
        messages.push(`Browser console ${type}: ${msg.text()}`);
      }
    });

    page.on('pageerror', (err) => {
      messages.push(`Browser pageerror: ${err.message}`);
    });

    await use();

    if (messages.length > 0) {
      throw new Error(
        `Console errors/warnings detected:\n${messages.join('\n')}`
      );
    }
  }, { auto: true }],
});
```

#### Demo Failure (with `console.error('TEST DEMO: purposeful error in app')` added in `apps/web/src/app/page.tsx`)
```
Running 1 test using 1 worker

  x  1 [chromium] › test\smoke.spec.ts:3:5 › homepage has title and health status (326ms)

  1) [chromium] › test\smoke.spec.ts:3:5 › homepage has title and health status ────────────────────

    Error: Console errors/warnings detected:
    Browser console error: TEST DEMO: purposeful error in app

       at fixtures.ts:33

      31 |     // Assert AFTER the test body — this throw propagates correctly
      32 |     if (messages.length > 0) {
    > 33 |       throw new Error(
         |             ^
      34 |         `Console errors/warnings detected:\n${messages.join('\n')}`
      35 |       );
      36 |     }
        at Object.exports.test._test.test.extend.consoleGuard.auto (D:\app\chess engine\apps\web\test\fixtures.ts:33:13)

  1 failed
    [chromium] › test\smoke.spec.ts:3:5 › homepage has title and health status ─────────────────────
```

#### Demo Success (after reverting purposeful error)
```
Running 1 test using 1 worker

  ok 1 [chromium] › test\smoke.spec.ts:3:5 › homepage has title and health status (321ms)

  1 passed (10.5s)
```

---

### C2. React Profiler Render Timing & Per-Component Counters

#### Raw Benchmark Output (`apps/web/test/board.spec.ts` on 1000-ply game)
```
Time to jump 1000 plies (Playwright roundtrip): 68ms
[P0.6 RENDER TIMING REPORT]
Game real ply length: 1000 plies
Single-ply step JS/state-update CPU (35 samples): p50 = 0.10ms, p95 = 0.30ms, avg = 0.10ms
Single-ply step React Profiler commit duration (35 samples): p50 = 0.00ms, p95 = 0.00ms, avg = 0.00ms
Single-ply step state-update + next paint (35 samples): p50 = 16.60ms, p95 = 17.70ms, avg = 16.58ms
Jump-to-end JS/state-update CPU (35 samples): p50 = 0.50ms, p95 = 0.90ms, avg = 0.49ms
Jump-to-end React Profiler commit duration (35 samples): p50 = 0.00ms, p95 = 0.00ms, avg = 0.00ms
Jump-to-end state-update + next paint (35 samples): p50 = 16.50ms, p95 = 19.40ms, avg = 16.66ms
[PER-COMPONENT RENDER COUNTERS ON SINGLE-PLY STEP]
Squares re-rendered: 4 / 64
Move spans re-rendered: 2 / 1000
GameInputs re-rendered: 1
AnalysisPanel re-rendered: 1
AnalysisTable re-rendered: 0
  ok 1 [chromium] › test\board.spec.ts:8:7 › Board Performance & Interactions › 1000-ply game performance (3.9s)
```

#### Before vs After Comparison
- **Squares re-rendered:** Before: 64 / 64 -> After: 4 / 64 (only from/to squares and previous highlights update).
- **Move spans re-rendered:** Before: 1000 / 1000 -> After: 2 / 1000 (virtualized window and memoized rows).
- **Analysis Table re-rendered:** 0 (memoized table component).
- **Single-ply Profiler Commit Duration:** p50 = 0.00 ms, p95 = 0.00 ms (CPU JS: p50 = 0.10 ms, p95 = 0.30 ms).
- **Jump-to-end Roundtrip:** 68 ms total roundtrip for 1000 plies (target < 1000 ms).

---

### C3. Dev-Workflow Proof

#### Dev Scripts from `package.json` and `apps/web/package.json`

**Root `package.json`:**
```json
"dev": "pnpm --filter \"./apps/*\" --filter \"@chess/core\" --parallel run dev"
```

**`apps/web/package.json`:**
```json
"dev": "next dev -p 3000"
```

**`packages/core/package.json`:**
```json
"dev": "tsc --watch --preserveWatchOutput"
```

#### Live Hot-Reload Demonstration
1. Started `pnpm dev` in background:
```
Scope: 3 of 5 workspace projects
apps/server dev$ tsx watch src/index.ts
packages/core dev$ tsc --watch --preserveWatchOutput
apps/web dev$ next dev -p 3000
packages/core dev: 1:15:54 pm - Found 0 errors. Watching for file changes.
apps/web dev: ✓ Ready in 739ms
apps/server dev: Server listening on port 3001
```
2. Initial UI rendered PGN value:
```
UI_PGN_VALUE:[Event "?"] [messages ""] [Result "*"]   * 
```
3. Edited `@chess/core/src/pgn.ts` (`exportPgn` returned `[DevWorkflow "HOT_RELOAD_SUCCESS"]\n`):
```
packages/core dev: 1:16:44 pm - File change detected. Starting incremental compilation...
packages/core dev: 1:16:44 pm - Found 0 errors. Watching for file changes.
apps/web dev:  GET / 200 in 54ms (next.js: 11ms, application-code: 42ms)
```
4. Querying served UI without manual rebuild:
```
UI_PGN_VALUE:[DevWorkflow "HOT_RELOAD_SUCCESS"] [Event "?"] [messages ""] [Result "*"]   * 
```
5. Reverted `@chess/core/src/pgn.ts`:
```
packages/core dev: 1:17:05 pm - File change detected. Starting incremental compilation...
packages/core dev: 1:17:05 pm - Found 0 errors. Watching for file changes.
apps/web dev:  GET / 200 in 61ms (next.js: 12ms, application-code: 49ms)
```
6. Querying served UI after revert:
```
UI_PGN_VALUE:[Event "?"] [messages ""] [Result "*"]   * 
```

---

### C4. Real Disconnect and Reconnect Tests (`apps/server/test/disconnect.test.ts`)

#### Raw Vitest Output
```
 RUN  v5.0.2 D:/app/chess engine/apps/server

stderr | test/disconnect.test.ts > C4a – real SSE disconnect cancels the job > aborting the SSE connection sets job to cancelled, calls cancelJob and engine stop
Engine error in pool: Error: Job cancelled
    at NativeStockfishEngine.stop (D:/app/chess engine/packages/engine/src/native.ts:178:36)
    at EnginePool.cancelJob (D:/app/chess engine/packages/engine/src/pool.ts:87:16)
    at EnginePool.cancelJob (file:///D:/app/chess%20engine/node_modules/.pnpm/vitest@5.0.2_@types+node@20_c7e9677e50f99fcc50724f6a016c1c8e/node_modules/vitest/dist/chunks/spy.KLHgXex_.js:321:40)
    at AbortSignal.<anonymous> (D:/app/chess engine/packages/engine/src/pool.ts:55:14)
    at AbortSignal.[nodejs.internal.kHybridDispatch] (node:internal/event_target:843:20)
    at AbortSignal.dispatchEvent (node:internal/event_target:776:26)
    at runAbort (node:internal/abort_controller:488:10)
    at abortSignal (node:internal/abort_controller:459:3)
    at AbortController.abort (node:internal/abort_controller:507:5)
    at JobStore.cancelJob (D:/app/chess engine/apps/server/src/jobStore.ts:326:25)
Engine error in pool: Error: Job cancelled
    at NativeStockfishEngine.stop (D:/app/chess engine/packages/engine/src/native.ts:178:36)
    at EnginePool.cancelJob (D:/app/chess engine/packages/engine/src/pool.ts:87:16)
    at EnginePool.cancelJob (file:///D:/app/chess%20engine/node_modules/.pnpm/vitest@5.0.2_@types+node@20_c7e9677e50f99fcc50724f6a016c1c8e/node_modules/vitest/dist/chunks/spy.KLHgXex_.js:321:40)
    at AbortSignal.<anonymous> (D:/app/chess engine/packages/engine/src/pool.ts:55:14)
    at AbortSignal.[nodejs.internal.kHybridDispatch] (node:internal/event_target:843:20)
    at AbortSignal.dispatchEvent (node:internal/event_target:776:26)
    at runAbort (node:internal/abort_controller:488:10)
    at abortSignal (node:internal/abort_controller:459:3)
    at AbortController.abort (node:internal/abort_controller:507:5)
    at JobStore.cancelJob (D:/app/chess engine/apps/server/src/jobStore.ts:326:25)

 ✓ test/disconnect.test.ts (3 tests) 1858ms
   ✓ C4a – real SSE disconnect cancels the job (1)
     ✓ aborting the SSE connection sets job to cancelled, calls cancelJob and engine stop 591ms
   ✓ C4b – real SSE reconnect delivers complete events without duplicates or gaps (1)
     ✓ reconnecting with Last-Event-ID yields exactly the missing tail 537ms
   ✓ C4 cache-hit – start position is slightly positive for White; queen-up is strongly positive (1)
     ✓ cache hit increments the counter and signs match expectations 730ms

 Test Files  1 passed (1)
      Tests  3 passed (3)
   Start at  13:12:41
   Duration  2.39s (tests 82%, transform 9%, import 9%)
```

## D10

### 1. `pnpm install --frozen-lockfile` Tail
```
Scope: all 5 workspace projects
✓ Lockfile passes supply-chain policies (460 entries in 9.7s)
Lockfile is up to date, resolution step is skipped
Packages: +337
++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++
Progress: resolved 337, reused 337, downloaded 0, added 337, done
Done in 10.7s using pnpm v12.6.0
```

### 2. `pnpm lint` Tail
```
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

### 3. `pnpm typecheck` Tail
```
$ pnpm -r run typecheck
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

### 4. `pnpm test` (with Count Guard) & Per-Package Counts
```
=== Test Count Verification Against Baseline ===

┌─────────┬───────────────────┬───────────┬─────────────┬────────┐
│ (index) │ package           │ files     │ passed      │ status │
├─────────┼───────────────────┼───────────┼─────────────┼────────┤
│ 0       │ '@chess/core'     │ '16 / 16' │ '121 / 121' │ 'PASS' │
│ 1       │ '@chess/engine'   │ '6 / 6'   │ '39 / 39'   │ 'PASS' │
│ 2       │ '@chess/server'   │ '3 / 3'   │ '30 / 30'   │ 'PASS' │
│ 3       │ '@chess/web-unit' │ '5 / 5'   │ '22 / 22'   │ 'PASS' │
│ 4       │ '@chess/web-e2e'  │ '4 / 4'   │ '20 / 20'   │ 'PASS' │
└─────────┴───────────────────┴───────────┴─────────────┴────────┘

✅ All packages met or exceeded test baseline counts.
```

### 5. `pnpm test:ref` Tail
```
$ pnpm --filter @chess/core exec vitest run test/ref.test.ts test/perft.test.ts

 RUN  v5.0.2 D:/app/chess engine/packages/core

 ✓ test/ref.test.ts (11 tests) 281ms
 ✓ test/perft.test.ts (1 test) 2381ms
   ✓ Perft correctness 2380ms

 Test Files  2 passed (2)
      Tests  12 passed (12)
   Start at  13:22:33
   Duration  2.60s (tests 94%, transform 3%, import 2%)
```

### 6. `pnpm build` Tail
```
$ pnpm -r run build
Scope: 4 of 5 workspace projects
packages/core build$ tsc
packages/core build: Done
packages/engine build$ tsc
packages/engine build: Done
apps/web build$ next build
apps/server build$ tsc
apps/server build: Done
apps/web build: ✓ Generating static pages using 5 workers (4/4) in 701ms
apps/web build: Finalizing page optimization ...
apps/web build: Done
```

### 7. Playwright Test Suite
```
Running 20 tests using 6 workers

  ok  1 [chromium] › test\board.spec.ts:182:7 › Board Performance & Interactions › Click-to-move: play 1. e4 (2.1s)
  ok  3 [chromium] › test\board.spec.ts:207:7 › Board Performance & Interactions › Castling UI test (2.1s)
  ok  4 [chromium] › test\board.spec.ts:195:7 › Board Performance & Interactions › Drag-and-drop: play a move by drag (2.2s)
  ok  2 [chromium] › test\analysis.spec.ts:4:7 › Analysis E2E › loads a PGN, runs analysis, sees evals appear, and cancels (2.3s)
  ok  7 [chromium] › test\board.spec.ts:219:7 › Board Performance & Interactions › En passant UI test (661ms)
  ok  9 [chromium] › test\board.spec.ts:248:7 › Board Performance & Interactions › Illegal move attempt snaps back with visible message (650ms)
  ok 10 [chromium] › test\board.spec.ts:263:7 › Board Performance & Interactions › Board flip works (545ms)
  ok  8 [chromium] › test\board.spec.ts:233:7 › Board Performance & Interactions › Promotion UI test (798ms)
  ok 11 [chromium] › test\board.spec.ts:270:7 › Board Performance & Interactions › Keyboard regression: Home and End land on correct ply and match expected FEN (616ms)
  ok 12 [chromium] › test\board.spec.ts:288:7 › Board Performance & Interactions › Keyboard regression: ArrowLeft and ArrowRight navigate plies and match expected FEN (669ms)
  ok 14 [chromium] › test\board.spec.ts:350:7 › Board Performance & Interactions › Invalid FEN shows error banner (585ms)
  ok 13 [chromium] › test\board.spec.ts:324:7 › Board Performance & Interactions › Keyboard regression: ArrowUp and ArrowDown navigate variations and match expected FEN (687ms)
  ok 16 [chromium] › test\board.spec.ts:376:7 › Board Performance & Interactions › 360px viewport test (548ms)
  ok 18 [chromium] › test\features.spec.ts:30:7 › Additional UI Features › Game Picker works (572ms)
  ok 15 [chromium] › test\board.spec.ts:357:7 › Board Performance & Interactions › State-sync test: FEN matches board at each ply (792ms)
  ok 17 [chromium] › test\features.spec.ts:6:7 › Additional UI Features › Board Editor can load a position (653ms)
  ok 20 [chromium] › test\smoke.spec.ts:3:5 › homepage has title and health status (391ms)
  ok 19 [chromium] › test\features.spec.ts:43:7 › Additional UI Features › Checkmate and Claimable Draw display (594ms)
  ok  6 [chromium] › test\analysis.spec.ts:113:7 › Opera Game Real Server Analysis (D7b) › runs real analysis on Opera Game and asserts classifications and accuracies (2.6s)
  ok  5 [chromium] › test\board.spec.ts:8:7 › Board Performance & Interactions › 1000-ply game performance (5.5s)

  20 passed (14.1s)
```

### 8. `Get-Process *stockfish*` Output
```powershell
Get-Process *stockfish* -ErrorAction SilentlyContinue
# (No processes found, output empty)
```

### 9. Git Status (Clean) & Git Log (`-3`)
```
$ git status
On branch master
nothing to commit, working tree clean
```
```
$ git log --oneline -3
e4db282 fix(classification): eval consistency, Lichess-exact accuracy, tests
7641360 feat(core): move classification, accuracy, and game summary
2913b77 fix(analysis): analyze claimable draws, complete orchestrator tests, clean repo
```


