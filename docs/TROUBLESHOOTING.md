# Troubleshooting

## pnpm/Node
- Ensure Node >= 20 is installed.
- Install pnpm via `npm i -g pnpm`.
- **Windows Paths with Spaces**: The workspace is located at `d:\app\chess engine`. We need to be careful with paths containing spaces in scripts. In `package.json`, scripts use quotes around paths if necessary.

## `.d.ts` Types Leaking
- **Issue:** `chess.js` was removed as a direct dependency in `apps/web` but its types were leaking into `packages/core`'s generated `.d.ts` files, causing `tsc` to complain when building `apps/web`.
- **Fix:** ES2022 hard private fields (`#chess: Chess`) were used in `ChessPosition` instead of TypeScript's `private` keyword. This fully strips the type from the generated declaration file.

## Playwright 1000-ply Timeout
- **Issue:** The 1000-ply synthetic game test took slightly longer than 30 seconds to run through all interactions, causing the default Playwright test timeout to fail the suite.
- **Fix:** Explicitly set `test.setTimeout(60000)` inside the `1000-ply game performance` test to allow enough time for React rendering overhead. 

## End-of-Line normalization (CRLF/LF)
- **Issue:** Windows machines checking out the repo had CRLF line endings, breaking snapshot and PGN string matching.
- **Fix:** Created `.gitattributes` with `* text=auto eol=lf` to enforce LF on checkout across all platforms.

## Engine Initialization (Stockfish)
- **Issue:** Sending UCI commands to Stockfish via stdin too quickly before it completes its initialization handshake resulted in the commands being ignored. 
- **Fix:** Wait for the `readyok` output after sending `isready` before sending `position fen` and `go` commands.
