# Engine Documentation

## Native Engine
- **Source**: Automatically downloaded via `scripts/download-engine.ts` from official Stockfish releases.
- **Version**: Stockfish 19.0 (windows-x86-64-avx2).
- **Checksum**: Verified during the `pnpm engine:download` build step to match the expected SHA-256 hash.
- **License**: GPLv3.

## WASM Engine
- **Source**: `stockfish` NPM package.
- **Version**: 19.0.0
- **Build Variant**: Single-thread, Lite NNUE (`stockfish-19-lite-single.js` and `.wasm`).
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
