# Engine Documentation

## Native Engine (Windows & Linux / Containers)
- **Windows Host Asset**: `stockfish-windows-x86-64-universal.zip`
  - **Source**: Automatically downloaded via `scripts/download-engine.mjs` from official Stockfish releases.
  - **Version String**: `Stockfish 19` (Universal Windows x86-64 binary).
  - **Checksum**: `3c8bf1f9ea66a09350a40df4f632288285ac206d99f33ab5842c408fc30b48a7` (Verified during `pnpm engine:download`, sourced from GitHub Release metadata on 2026-09-30).
  - **License**: GPLv3.

- **Linux / Container Asset (x86-64)**: `stockfish-linux-x86-64-universal.tar.gz`
  - **Release URL**: `https://github.com/official-stockfish/Stockfish/releases/download/sf_19/stockfish-linux-x86-64-universal.tar.gz`
  - **Checksum**: `9defc0d4e55d49c65a6d042f3e571a39fcea499ade6dbe741b53b8c65e03611f` (SHA-256 verified via `sha256sum -c` during Docker build).
  - **Source of Hash**: Official GitHub release asset metadata digest (`api.github.com/repos/official-stockfish/Stockfish/releases/tags/sf_19`, asset ID `545574859`).
  - **Instruction Set Architecture**: Stockfish 19 universal Linux binary embeds multiple microarchitecture kernels and dynamically detects the host CPU instruction set at runtime (dispatching to AVX-512, AVX2, BMI2, SSE4.1, or base x86-64).
  - **ARM64 Architecture Situation**: For ARM64 hosts (e.g. AWS Graviton, Apple Silicon running Linux containers), the corresponding official asset is `stockfish-linux-arm64-universal.tar.gz` (SHA-256 `fe26cfd1d9db4c8af3d21e24d9ff34cacb31c1f940085a7583da11796f2bac01`). Multi-arch container builds can conditionally pull based on `TARGETARCH` (`amd64` vs `arm64`).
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

## Two-Pass Analysis Architecture and Real Engine Cost per Game

The analysis pipeline uses a two-pass architecture to balance latency and tactical precision:

1. **Quick Pass (`pass="quick"`, default depth 10)**:
   - Evaluates all non-terminal positions in the game mainline sequentially.
   - For a standard 34-ply game (e.g. Opera Game with 33 non-terminal positions), this incurs exactly **33 quick engine invocations**.
   - Generates fast preliminary evaluations (`provisional: true`) and early classifications to provide instant user feedback.

2. **Deep Pass (`pass="deep"`, default depth 18)**:
   - Evaluates positions requiring deep tactical verification (blunders, mistakes, inaccuracies, critical moves, and evaluation disagreements).
   - In full two-pass mode, all qualifying positions are re-searched at depth 18 (e.g. 33 deep invocations for the full Opera Game).
   - Emits finalized evaluations (`provisional: false`) and deep multi-PV principal variations.

3. **Real Engine Cost per Game**:
   $$\text{Engine Invocations per Game} = N_{\text{quick\_uncached}} + N_{\text{deep\_uncached}}$$
   - For a cold uncached 34-ply game (e.g. Opera Game): $33 + 33 = 66\text{ engine invocations}$.
   - For a warm re-run or cached transposed openings: $0\text{ invocations}$ (served from `AnalysisCache`).
   - Tracked in Prometheus metrics via `chess_engine_invocations_total{pass="quick"}` and `chess_engine_invocations_total{pass="deep"}`.
