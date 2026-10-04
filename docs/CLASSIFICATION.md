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
