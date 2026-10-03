# Engine Documentation

## Native Engine
- **Source**: Automatically downloaded via `scripts/download-engine.mjs` from official Stockfish releases.
- **Version String**: `Stockfish 19` (Universal Windows x86-64 binary).
- **Checksum**: Verified during the `pnpm engine:download` build step to match the expected SHA-256 hash (computed on 2026-10-03 from the official asset `stockfish-windows-x86-64-universal.zip` at the Stockfish 19 Github release page).
- **License**: GPLv3.

## WASM Engine
- **Source**: WebAssembly build inside `/public`.
- **Version String**: `Stockfish 19 Lite WASM` (Stockfish.wasm single-thread).
- **Build Variant**: Single-thread, Lite NNUE (`stockfish.js` and `.wasm`).
- **Headers Needed**: None. The single-threaded build does not require COOP/COEP headers because it does not use `SharedArrayBuffer`. Next.js configuration remains unchanged.
- **License**: GPLv3.

## Architecture & Orchestration
The engine adapter architecture strictly isolates binaries from the web app. The web application only interfaces with the engines via the shared normalization layer `UciClient`. 
Analysis jobs are managed by the standalone `Fastify` server located in `apps/server`, completely independent of the Next.js web application.

- **Fastify Server**: Provides `POST /api/analyze-game`, `GET /api/jobs/:id`, `GET /api/jobs/:id/events`, and `DELETE /api/jobs/:id` for SSE streaming and job control.
- **AnalysisOrchestrator**: Lives in `@chess/engine`. It receives an array of `AnalysisPosition`s, normalizes the FENs, skips terminal states (mates/draws bypass the engine), and delegates valid FENs to the `EnginePool`.
- **EnginePool**: Manages concurrent Stockfish workers, maintaining a strict queue and processing concurrency limits. It also supports `AbortSignal`s to cancel mid-job analysis.

## Cache Logic
The analysis cache prevents redundant engine work by caching evaluations across games and across restarts.
- **Deduplication**: `@chess/core` normalizes FENs (strips move numbers/clocks) so transposed positions in different branches hit the same cache entry.
- **LRU Cache**: Results are cached in a simple LRU cache limited to the most recent positions. When the cache exceeds its maximum capacity (default 1000 items), the oldest (least recently used) entries are automatically evicted by Javascript garbage collection to free memory.
- **Depth and Engine Isolation**: Cache keys are composed of `FEN`, `depth`, and `engineId`. If a higher depth is requested, it constitutes a cache miss. Results from the WASM engine are isolated from Native results.
- **Immediate Yielding**: `AnalysisOrchestrator` immediately yields cached results without queueing them in the `EnginePool`, allowing the frontend to instantly display known evaluations.

## Performance

Detailed benchmark runs are stored in [`ENGINE_PERFORMANCE.md`](./ENGINE_PERFORMANCE.md).

**Laptop Defaults (Expected Baseline):**
- **Native (Windows AVX2):** ~1,000,000 to ~2,000,000 NPS (depending on CPU power and thermal limits).
- **WASM (Single Thread):** ~400,000 to ~600,000 NPS.
*Note: WASM is significantly slower than Native AVX2, which is expected due to the single-threaded Lite NNUE architecture running via WebAssembly without SIMD/multi-threading.*
