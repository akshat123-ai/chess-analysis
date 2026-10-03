# Engine Performance

## Hardware Info
```
Name                                           NumberOfCores NumberOfLogicalProcessors
----                                           ------------- -------------------------
11th Gen Intel(R) Core(TM) i5-11260H @ 2.60GHz             6                        12

Total Physical Memory:         16,105 MB
```

## Benchmarks (20 real game positions)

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
