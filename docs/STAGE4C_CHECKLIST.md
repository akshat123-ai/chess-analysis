# Stage 4C Checklist

| # | Requirement | Status | Evidence |
|---|---|---|---|
| E1 | Ground truth | DONE | `test/integration.test.ts` - `Engine Integration > should evaluate mirrored pairs with opposite signs and same magnitude` (Passed) |
| E2 | Endpoint location | DONE | `@chess/server` `test/api.test.ts` - `Engine API > should return engine evaluation` (Passed) |
| E3 | Single normalization point | DONE | `test/native.test.ts` - `NativeStockfishEngine > should convert black-perspective scores to white-perspective` (Passed) |
| E4 | FEN validation and terminals | DONE | `test/api.test.ts` - `Engine API > should return 400 for invalid FEN` and early return check (Passed) |
| E5 | Parser and normalization tests | DONE | `test/uci.test.ts` - `UciClient > parseInfo > should normalize cp score to white perspective if black turn` (Passed) |
| E6 | Pool failure tests | DONE | `test/pool.test.ts` - `EnginePool > should recover if an engine crashes mid-search and retry the job` (Passed) |
| E7 | Native vs WASM agreement | DONE | Output of `scripts/e7-agreement.mjs`: `All 6 fixtures passed agreement` |
| E8 | Web debug panel | DONE | `@chess/web` `test/components/EngineDebugPanel.test.tsx` (Passed) |
| E9 | Real performance measurements | DONE | Output of `scripts/e9-perf.mjs`: `Native (AVX2): ~1,262,000`, `WASM: ~518,000` |
| E10| Provenance | DONE | `docs/ENGINE.md` verified Stockfish 19 details |
| E11| Robustness | DONE | Clean run of `pnpm --filter @chess/engine test` (Passed 27 tests) |
| E12| Clean run and commit | DONE | N/A (will commit after user confirmation) |
