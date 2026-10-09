# Move Classification, Accuracy, and Game Summary

This document specifies the mathematics, configuration schema, context rules, and implementation architecture for move classification and accuracy in `@chess/core`.

---

## 1. Source of Truth & Reference Implementations

The formulas, thresholds, and algorithms in this module are faithfully ported from open-source Lichess (`scalachess` and `lila`):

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

---

## 2. Perspective & Evaluation-Source Architecture

### Evaluation Sources & Disagreement Rule
All engine evaluations stored in fixtures and backend services are **White-perspective**.

Per Lichess:
1. `winBefore` is obtained from the top line of the before-position (`input.before.lines[0]`, converted to mover perspective).
2. `winAfter` is obtained from the top line of the after-position (`input.after.lines[0]`, converted to mover perspective).
3. **MultiPV Shortcut Constraint:** If the played move appeared as a line in `input.before.lines`, using that line's evaluation is ONLY permitted if it agrees with the actual after-position evaluation within $5.0$ win-percent points ($|\text{win}_{\text{line}} - \text{win}_{\text{after}}| \le 5.0$).
4. **`evalDisagreement` Flag:** If the discrepancy exceeds $5.0$ points, the actual after-position evaluation is used and `flags.evalDisagreement = true` is recorded.
5. **Class Restrictions for Disagreement:** A move with `evalDisagreement: true` can **never** be classified as `Great` or `Brilliant`.
6. **Forced Mate Guard:** A move that allows a forced mate against the mover (mover was not mated before, but is mated after) can **never** be `Best`, `Great`, `Excellent`, `Good`, or `Brilliant`. It is classified as `Blunder` (or capped at `Inaccuracy` if subject to decided-position or low-depth rules).

### Perspective Conversion
- Exactly ONE helper function in `@chess/core`, `toMoverPerspective(eval, color)`, converts White-perspective evaluations to mover-perspective.
- No other component flips signs.
- Mathematical symmetry:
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
5. **Decided Position Guard:**
   - Trigger: Mover before win% $\ge 90\%$ and after win% $\ge 70\%$, OR before win% $\le 10\%$.
   - Outcome: Move penalty is capped at `Inaccuracy`, flag `decidedPosition: true`.
6. **Missed Win:**
   - Trigger: Mover before had a winning position ($\ge 90\%$ win chance or forced mate), and dropped by $\ge 20$ win-percent points without the mover being mated.
   - Outcome: Classified as `Missed Win`. (Note: If the blunder allows a forced mate against the mover, it is classified as `Blunder`).
7. **Equivalent Moves:**
   - Trigger: Loss within $1.0$ win-percent point.
   - Outcome: Classified as `Best`.
8. **Low Search Depth Guard:**
   - Trigger: Either before or after search depth is $< 10$.
   - Outcome: Penalty is capped at `Inaccuracy`, flag `needsDeeperAnalysis: true`.

---

## 5. Game Accuracy & Summary Calculation

### Per-Player Game Accuracy
Following Lichess `gameAccuracy` in `AccuracyPercent.scala`:
1. Full sequence of White-perspective position evaluations is passed into `calculateGameAccuracy(allWinPercents, startColor)`.
2. Volatility weights are computed across sliding windows.
3. For each player, the volatility-weighted arithmetic mean and plain harmonic mean are combined:
   $$\text{Accuracy}_{\text{game}} = \frac{\bar{a}_{\text{weighted}} + \bar{a}_{\text{harmonic}}}{2}$$
4. Returned as `{ white, black }`.

### Average Centipawn Loss (ACPL)
- Each move's centipawn loss $cp_{\text{loss}} = \max(0, cp_{\text{before}} - cp_{\text{after}})$ is computed from the mover's perspective.
- Each evaluation is clamped to $[-1000, 1000]$.
- ACPL is the arithmetic mean of $cp_{\text{loss}}$ over all moves by that player.

### Game Summary Output
`summarizeGame(plies)` provides:
- Per-player stats (`white`, `black`):
  - `accuracy`: Overall game accuracy percentage (rounded to 1 decimal place).
  - `acpl`: Average centipawn loss.
  - `counts`: Breakdown by class (`Brilliant`, `Great`, `Best`, `Excellent`, `Good`, `Inaccuracy`, `Mistake`, `Blunder`, `Missed Win`, `Forced`, `Book`).
- `criticalMoments`: All plies where an Inaccuracy, Mistake, Blunder, or Missed Win occurred (or win% loss $\ge 5.0$), sorted descending by win-percent swing.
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

---

## 7. Depth Sensitivity

### Depth 14 vs Depth 20 Comparison Table

Target plies comparison across Stockfish 19 reference analysis fixtures at Depth 14 and Depth 20 (MultiPV 2):

| Game | Ply | Move | Depth 14 Class | Depth 20 Class | Depth 14 Win% (Before $\to$ After) | Depth 20 Win% (Before $\to$ After) | Depth 14 Loss | Depth 20 Loss |
|---|---|---|---|---|---|---|---|---|
| Opera Game | 29 | 15. Bxd7+ | Inaccuracy | Best | 96.7% $\to$ 75.8% | 97.4% $\to$ 97.4% | 20.9% | 0.0% |
| Opera Game | 30 | 15... Nxd7 | Blunder | Inaccuracy | 24.2% $\to$ 0.0% | 2.7% $\to$ 0.0% | 24.2% | 2.7% |
| Evergreen Game | 33 | 17. Nf6+ | Missed Win | Missed Win | 90.5% $\to$ 57.9% | 98.6% $\to$ 57.3% | 32.6% | 41.3% |
| Evergreen Game | 38 | 19... Qxf3 | Blunder | Blunder | 45.1% $\to$ 17.5% | 41.3% $\to$ 0.0% | 27.6% | 41.3% |
| Evergreen Game | 40 | 20... Nxe7 | Blunder | Inaccuracy | 19.6% $\to$ 0.0% | 8.4% $\to$ 0.0% | 19.6% | 8.4% |

### Opera Game Ply 30 (15... Nxd7) Analysis
- **At Depth 14:**
  - White position evaluation before: `+3.10` cp $\to$ Black win% before is `24.2%`.
  - After `15... Nxd7`, White finds forced mate in 2 (`#-2` for Black) $\to$ Black win% after is `0.0%`.
  - Win% loss is $24.2\% - 0.0\% = 24.2\% > 15.0\%$ (threshold for Blunder). Position was not mathematically decided before the move, so it is classified as a **Blunder**.
- **At Depth 20:**
  - At deeper search depth, Stockfish evaluates White's crushing attack before move 30 at `+9.76` cp $\to$ Black win% before is already down to `2.7%`.
  - After `15... Nxd7`, White still has mate in 2 (`#-2`) $\to$ Black win% after is `0.0%`.
  - Win% loss is only $2.7\% - 0.0\% = 2.7\%$.
  - Because Black's win% before was $\le 10.0\%$, the **Decided Position Guard** applies (`decidedPosition: true`), which caps penalties at `Inaccuracy`.
  - However, because the move allows a forced mate against the mover, the **Forced Mate Guard** simultaneously applies: `15... Nxd7` can **never** be Best, Great, Excellent, Good, or Brilliant.
  - Therefore, at depth 20, the forced-mate guard with the decided-position cap assigns **`Inaccuracy`**.

### Invariant Consistency Across Depths
- In the Opera Game, `9... b5` (ply 18) remains a **Mistake** at both depth 14 (loss 11.3%) and depth 20 (loss 11.3%).
- `17. Rd8#` (ply 33) is checkmate and remains **Best** at both depths.
- In all games, no move allowing a forced mate against the mover is ever marked Best, Great, Excellent, Good, or Brilliant at either depth.
- Shifts between Blunder and Inaccuracy in lost positions (e.g., Opera ply 30, Evergreen ply 40) are mathematically expected when increased engine depth recognizes the position as already decided prior to the move.
