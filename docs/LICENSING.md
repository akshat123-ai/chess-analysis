# Licensing

Project license: GPL-3.0-or-later (see root `LICENSE`).

## Code
Original application code in this repository is licensed under the GNU General Public License v3.0 or later (`GPL-3.0-or-later`), compatible with the bundled Stockfish 19 Lite WASM engine (GPLv3) and Merida piece set (GPLv2+). See root `LICENSE` for details.

## Assets

### Chess Pieces (Cburnett Set)
- **Source**: [Wikimedia Commons - Category:SVG chess pieces](https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces) (specifically [File:Chess klt45.svg](https://commons.wikimedia.org/wiki/File:Chess_klt45.svg) and related piece files)
- **Author**: Colin M. Burnett (User:Cburnett on Wikimedia Commons)
- **License Options**: Dual-licensed under:
  1. Creative Commons Attribution-ShareAlike 3.0 Unported (CC BY-SA 3.0)
  2. GNU Free Documentation License (GFDL) version 1.2 or any later version published by the Free Software Foundation; with no Invariant Sections, no Front-Cover Texts, and no Back-Cover Texts.
- **Attribution Terms**:
  - CC BY-SA 3.0 terms: "You must give appropriate credit, provide a link to the license, and indicate if changes were made. You may do so in any reasonable manner, but not in any way that suggests the licensor endorses you or your use. If you remix, transform, or build upon the material, you must distribute your contributions under the same or compatible license as the original."
  - GFDL terms: "Permission is granted to copy, distribute and/or modify this document under the terms of the GNU Free Documentation License, Version 1.2 or any later version..."
  - Attribution provided in web application footer: "Chess piece images ("Cburnett" set) created by Colin M. Burnett, used under the CC BY-SA 3.0 license."

### Stockfish 19 WASM Engine (`apps/web/public/stockfish.js` & `stockfish.wasm`)
- **NPM Package**: `stockfish.js` (official Stockfish WebAssembly build distribution)
- **Version**: Stockfish 19 Lite WASM
- **Build Variant**: Single-threaded WebAssembly build with embedded Lite NNUE (`stockfish.js` and `stockfish.wasm`). Does not require COOP/COEP isolation headers or `SharedArrayBuffer`.
- **License**: GNU General Public License v3.0 (GPLv3).
- **Recorded SHA-256 Checksums**:
  - `apps/web/public/stockfish.js`: `D3344124AB067FB0B90EE77873BB8E9FBF5FC01BC525FE714B0F942581E889E6`
  - `apps/web/public/stockfish.wasm`: `57AC2D72312ABA346760E3F173F687A8C211208E97A87268436F7F0E10BB5387`
- **Fresh Clone Guarantee**:
  Committed directly in `apps/web/public/` with verified checksums. A fresh clone gets a fully functional WASM engine out-of-the-box without requiring post-clone network downloads.

### Chessops (`@chess/core` Dev Dependency Oracle)
- **NPM Package**: `chessops` (v0.15.1)
- **Author**: Niklas Fiekas
- **License**: GNU General Public License v3.0 or later (GPL-3.0-or-later).
- **Distribution Scope**: Strict development-only dependency (`devDependencies`) of `@chess/core`. Used exclusively in offline differential rule test suites (`scripts/s2-differential-chessops.mjs` and `packages/core/test/differential-chessops.test.ts`) as an independent oracle.
- **Shipping**: NOT bundled, compiled, or shipped in runtime production builds, server artifacts, or client web bundles.
- **Project License Decision Flag**: Flagged for owner review alongside Stockfish GPLv3 engine integration for the final repository license decision.

### Inter Variable Font (`@fontsource-variable/inter`)
- **Source**: [Rasmus Andersson / Inter](https://github.com/rsms/inter)
- **Author**: Rasmus Andersson
- **Distribution**: Self-hosted locally via npm package `@fontsource-variable/inter`. Zero external web requests made at runtime.
- **License**: SIL Open Font License 1.1 (OFL-1.1).
- **Features Used**: Variable weight axes (100-900), tabular numerals (`font-variant-numeric: tabular-nums; font-feature-settings: 'tnum' 1;`) for clocks, evaluations, plies, and move lists.

### Chess Pieces (Merida Set)
- **Source**: [Lichess open-source assets repository](https://github.com/lichess-org/lila/tree/master/public/piece/merida)
- **Author**: Armando Hernandez Marroquin
- **License**: GNU General Public License v2.0 or later (GPL-2.0-or-later) / Free Font License.
- **Scope**: Used as an alternative high-detail vector piece set within the web application piece selector.
- **Attribution**: "Chess piece images ("Merida" set) created by Armando Hernandez Marroquin, used under the GPLv2+ license."
- **Byte-Identity Verification**: All 12 SVG files are 100% byte-identical to the official upstream files in `lichess-org/lila`.

### Chess Pieces (Spatial Set)
- **Source**: [Maurizio Monge chess-art repository](https://github.com/maurimo/chess-art) / [Lichess mirror](https://github.com/lichess-org/lila/tree/master/public/piece/spatial)
- **Author**: Maurizio Monge
- **License**: MIT License (https://github.com/maurimo/chess-art/blob/main/LICENSE).
- **Scope**: Used as an alternative minimalist 3D-angled vector piece set within the web application piece selector.
- **Attribution**: "Chess piece images ("Spatial" set) designed by Maurizio Monge, used under the MIT License."
- **Byte-Identity Verification**: All 12 SVG files are 100% byte-identical to the official upstream files in `lichess-org/lila`.

### Chess Pieces (Chessnut Set)
- **Source**: [Alexis Luengas chessnut-pieces repository](https://github.com/LexLuengas/chessnut-pieces) / [Lichess mirror](https://github.com/lichess-org/lila/tree/master/public/piece/chessnut)
- **Author**: Alexis Luengas
- **License**: Apache License 2.0 (https://github.com/LexLuengas/chessnut-pieces/blob/master/LICENSE.txt).
- **Scope**: Used as an alternative modern flat vector piece set within the web application piece selector.
- **Attribution**: "Chess piece images ("Chessnut" set) designed by Alexis Luengas, used under the Apache 2.0 License."
- **Byte-Identity Verification**: All 12 SVG files are 100% byte-identical to the official upstream files in `lichess-org/lila`.

### SVG Byte-Identity Audit Summary
- **Cburnett (`cburnett/`)**: The local SVG files are derived from Wikimedia Commons and contain differences in SVG XML formatting and precision compared to Lichess's minified mirror files (they are not byte-identical to Lichess's mirror).
- **Merida (`merida/`)**: 12/12 files are byte-identical to `lichess-org/lila/public/piece/merida`.
- **Spatial (`spatial/`)**: 12/12 files are byte-identical to `lichess-org/lila/public/piece/spatial`.
- **Chessnut (`chessnut/`)**: 12/12 files are byte-identical to `lichess-org/lila/public/piece/chessnut`.


