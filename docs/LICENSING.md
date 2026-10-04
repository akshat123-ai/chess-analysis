# Licensing

## Code
All original code in this repository is proprietary and unlicensed unless otherwise specified.

## Assets

### Chess Pieces (Cburnett Set)
- **Source**: [Wikimedia Commons (Category:SVG chess pieces)](https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces)
- **Author**: Colin M. Burnett
- **License**: Creative Commons Attribution-ShareAlike 3.0 Unported (CC BY-SA 3.0) and GNU Free Documentation License (GFDL).
- **Attribution**: The UI includes a footer component acknowledging the author and linking to the CC BY-SA 3.0 license. Since the pieces are CC BY-SA 3.0, the UI rendering them must comply with attribution and ShareAlike provisions. This project acknowledges this and provides the required attribution. If the UI code itself is ever distributed, it must be carefully reviewed against the ShareAlike provisions of the images.

### Stockfish 19 WASM Engine (`apps/web/public/stockfish.js` & `stockfish.wasm`)
- **Source**: Official Stockfish WebAssembly build (`stockfish.js` single-threaded JavaScript loader and accompanying `stockfish.wasm` binary).
- **Version**: Stockfish 19 Lite WASM.
- **Build Variant**: Single-threaded WebAssembly build with embedded Lite NNUE. Does not require COOP/COEP isolation headers or `SharedArrayBuffer`.
- **License**: GNU General Public License v3.0 (GPLv3).
- **Recorded SHA-256 Checksums**:
  - `apps/web/public/stockfish.js`: `D3344124AB067FB0B90EE77873BB8E9FBF5FC01BC525FE714B0F942581E889E6`
  - `apps/web/public/stockfish.wasm`: `57AC2D72312ABA346760E3F173F687A8C211208E97A87268436F7F0E10BB5387`
- **Fresh Clone Guarantee**:
  Committed directly in `apps/web/public/` with verified checksums. A fresh clone gets a fully functional WASM engine out-of-the-box without requiring post-clone network downloads.
