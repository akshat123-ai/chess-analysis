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

