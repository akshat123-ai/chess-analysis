# Engine Documentation

## Native Engine
- **Source**: Automatically downloaded via `scripts/download-engine.mjs` from official Stockfish releases.
- **Version String**: `Stockfish 19` (Universal Windows x86-64 binary).
- **Checksum**: Verified during the `pnpm engine:download` build step to match the expected SHA-256 hash (computed on 2026-10-03 from the official asset `stockfish-windows-x86-64-universal.zip` at the Stockfish 19 Github release page).
- **License**: GPLv3.

## WASM Engine
- **Source & NPM Package**: `stockfish.js` (Official Stockfish WebAssembly build inside `apps/web/public/`).
- **Version String**: `Stockfish 19 Lite WASM` (Stockfish.wasm single-thread).
- **Build Variant**: Single-thread, Lite NNUE (`stockfish.js` JavaScript loader and `stockfish.wasm` binary).
- **Headers Needed**: None. The single-threaded build does not require COOP/COEP headers because it does not use `SharedArrayBuffer`. Next.js configuration remains standard.
- **License**: GPLv3.
- **Recorded SHA-256 Checksums**:
  - `apps/web/public/stockfish.js`: `D3344124AB067FB0B90EE77873BB8E9FBF5FC01BC525FE714B0F942581E889E6`
  - `apps/web/public/stockfish.wasm`: `57AC2D72312ABA346760E3F173F687A8C211208E97A87268436F7F0E10BB5387`
- **Fresh Clone Guarantee**: Stored directly in the repository with tracked checksums. A fresh clone has a working WASM engine immediately available.

## Architecture & Orchestration
The engine adapter architecture strictly isolates binaries from the web app. The web application only interfaces with the engines via the shared normalization layer `UciClient`. 
Analysis jobs are managed by the standalone `Fastify` server located in `apps/server`, completely independent of the Next.js web application.

- **Fastify Server**: Provides `POST /api/analyze-game`, `GET /api/jobs/:id`, `GET /api/jobs/:id/events`, and `DELETE /api/jobs/:id` for SSE streaming and job control.
- **AnalysisOrchestrator**: Lives in `@chess/engine`. It receives an array of `AnalysisPosition`s, normalizes the FENs, skips true terminal states (checkmate, stalemate, insufficient material, 5-fold repetition, 75-move rule), and delegates valid FENs to the `EnginePool`. Claimable draws (threefold repetition, 50-move rule) are not terminal: the game continues, so they are sent to the engine for real evaluation.
- **EnginePool**: Manages concurrent Stockfish workers, maintaining a strict queue and processing concurrency limits. It also supports `AbortSignal`s to cancel mid-job analysis.

## Cache Logic
The analysis cache prevents redundant engine work by caching evaluations across games during the server lifecycle. The cache is entirely in-memory and is not persisted across restarts.
- **Deduplication**: `@chess/core` normalizes FENs (strips move numbers/clocks) so transposed positions in different branches hit the same cache entry.
- **LRU Cache**: Results are stored in an in-memory `AnalysisCache` limited to the most recent positions (default 1000 items). When the cache exceeds capacity, eviction is an explicit LRU eviction (the oldest entry in Map insertion order is deleted via `this.cache.delete(firstKey)`), not garbage collection. Counters track hits, misses, and explicit evictions.
- **Depth, Engine, and MultiPV Isolation**: Cache keys are composed of `${fen}|${engineId}|${multipv}`. If a higher depth is requested than what is cached, a shallower entry will not satisfy it and results in a cache miss. Results from different engine IDs or MultiPV settings remain strictly isolated.
- **Immediate Yielding**: `AnalysisOrchestrator` immediately yields cached results without queueing them in the `EnginePool`, allowing the frontend to instantly display known evaluations.

## Performance

Detailed benchmark runs are stored in [`ENGINE_PERFORMANCE.md`](./ENGINE_PERFORMANCE.md).

**Laptop Defaults (Expected Baseline):**
- **Native (Windows AVX2):** ~1,000,000 to ~2,000,000 NPS (depending on CPU power and thermal limits).
- **WASM (Single Thread):** ~400,000 to ~600,000 NPS.
*Note: WASM is significantly slower than Native AVX2, which is expected due to the single-threaded Lite NNUE architecture running via WebAssembly without SIMD/multi-threading.*
