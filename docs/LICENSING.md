# Licensing

## Component Licenses
- **Stockfish**: GPLv3
- **chess.js**: BSD-2-Clause
- **chessops**: MIT
- **stockfish (npm WASM)**: GPLv3
- **Chess Pieces (cburnett)**: GPL / CC BY-SA 3.0 (Created by Colin M. Burnett, sourced from Wikimedia Commons)

## GPL Implications
Because Stockfish is GPLv3, any software that statically or dynamically links to it (or is deemed a combined work) typically must also be GPLv3. 

- **Server-side process**: Running Stockfish as a separate process (via stdin/stdout UCI) is generally considered a separate work, allowing the server code itself to remain proprietary or under a different license. 
- **WASM in browser**: Shipping a WASM compile of Stockfish to the browser bundle typically requires the encompassing client application to also be compatible with GPLv3, because they run in the same memory space and are tightly coupled.

## Initial Decision
For this project, we will rely on a server-side Stockfish process via standard UCI over stdin/stdout for engine integration to avoid forced GPLv3 infection of the web bundle, unless we explicitly decide to open-source the web app under GPLv3. 

*Note: This is not legal advice.*
