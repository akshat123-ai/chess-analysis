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

## Architecture
The engine adapter architecture (via `@chess/core` and `@chess/engine` modules) strictly isolates these binaries from the web app. The web application only interfaces with the engines via the unified `ChessEngine` interface and parses standard UCI commands via the shared normalization layer `UciClient`. This prevents any engine logic or GPL-related execution code from leaking into the `@chess/core` logic or web layer.

## Performance

Detailed benchmark runs are stored in [`ENGINE_PERFORMANCE.md`](./ENGINE_PERFORMANCE.md).

**Laptop Defaults (Expected Baseline):**
- **Native (Windows AVX2):** ~1,000,000 to ~2,000,000 NPS (depending on CPU power and thermal limits).
- **WASM (Single Thread):** ~400,000 to ~600,000 NPS.
*Note: WASM is significantly slower than Native AVX2, which is expected due to the single-threaded Lite NNUE architecture running via WebAssembly without SIMD/multi-threading.*
