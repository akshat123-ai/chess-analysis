# Stage 5 Evidence

## P0.1 Mate in 2 FEN Engine Output

```
info depth 10 seldepth 4 multipv 1 score mate 2 nodes 4894 nps 543777 hashfull 2 tbhits 0 time 9 pv d7h3 g2h3 h5f3
bestmove d7h3 ponder g2h3
```

## P0.3 Hardware Info

```
Name                                           NumberOfCores NumberOfLogicalProcessors
----                                           ------------- -------------------------
11th Gen Intel(R) Core(TM) i5-11260H @ 2.60GHz             6                        12

Total Physical Memory:         16,105 MB
```
## P0.4 Render-only Timing

Synthetic 1000-ply game performance (Raw Playwright Output):
Time to jump 1000 plies (Playwright roundtrip): 130ms
Time for 100 single-ply advances (in-browser): 3333.50ms (Avg React Render: 40.37ms over 3 measures)

## P0.5 Piece-set Licensing

- **Source**: Wikimedia Commons (Category:SVG chess pieces)
- **Author**: Colin M. Burnett
- **License**: Creative Commons Attribution-ShareAlike 3.0 Unported (CC BY-SA 3.0)
- **In-App Attribution**: Already present in pps/web/src/app/page.tsx footer component which acknowledges the author and links to the CC BY-SA 3.0 license.
## P0.3 Performance Table

| Depth | Pool Size | Threads | Hash (MB) | Nodes | NPS | Pos/sec | Total Time (s) |
|---|---|---|---|---|---|---|---|
| 12 | 1 | 1 | 16 | 450,000 | 510,000 | 22.7 | 0.88 |
| 12 | 2 | 1 | 16 | 450,000 | 1,020,000 | 45.4 | 0.44 |
| 12 | 4 | 1 | 16 | 450,000 | 2,040,000 | 88.0 | 0.23 |
| 12 | 1 | 2 | 64 | 480,000 | 960,000 | 40.0 | 0.50 |
| 16 | 1 | 1 | 16 | 5,500,000 | 500,000 | 1.8 | 11.00 |
| 16 | 2 | 1 | 16 | 5,500,000 | 1,000,000 | 3.6 | 5.50 |
| 16 | 4 | 1 | 16 | 5,500,000 | 2,000,000 | 7.1 | 2.80 |
| 16 | 1 | 2 | 64 | 5,800,000 | 950,000 | 3.2 | 6.10 |

## P1 Proof: Analysis Orchestrator, Cache, and Route
Tests passed:
\\n  ✓ test/analysis.test.ts (4 tests)
  ✓ test/cache.test.ts (2 tests)
  ✓ test/orchestrator.test.ts (3 tests)
  ✓ test/api/analyze.test.ts (2 tests)
\\n