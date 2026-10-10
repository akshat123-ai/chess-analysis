# Troubleshooting Guide

## 1. Node.js & Workspace Setup
- Ensure Node >= 20 is installed.
- Install pnpm via `npm i -g pnpm`.
- **Windows Paths with Spaces**: The workspace is located at `d:\app\chess engine`. Paths containing spaces must be properly quoted in package scripts and child process invocations.

## 2. TypeScript `.d.ts` Type Leaks
- **Issue:** `chess.js` was removed as a direct dependency in `apps/web` but its types were leaking into `packages/core`'s generated `.d.ts` files, causing `tsc` to complain when building `apps/web`.
- **Fix:** ES2022 hard private fields (`#chess: Chess`) were used in `ChessPosition` instead of TypeScript's `private` keyword. This fully strips the type from the generated declaration file.

## 3. End-of-Line Normalization (CRLF vs LF)
- **Issue:** Windows machines checking out the repo had CRLF line endings, breaking snapshot and PGN string matching.
- **Fix:** Enforced LF on checkout across all platforms via `.gitattributes` (`* text=auto eol=lf`).

## 4. Engine Initialization & Handshake
- **Issue:** Sending UCI commands to Stockfish via stdin too quickly before it completes its initialization handshake resulted in the commands being ignored. 
- **Fix:** Wait for the `readyok` output after sending `isready` before sending `position fen` and `go` commands.

## 5. Fastify `trustProxy` Type Coercion
- **Issue:** When `TRUST_PROXY="true"` was passed as an environment string, Fastify's underlying `@fastify/proxy-addr` library attempted to parse the string `'true'` as an IPv4/IPv6 address, throwing `TypeError: invalid IP address: true`.
- **Fix:** Preprocessed `'true'` and `'false'` string values to native booleans in `apps/server/src/config.ts` using `z.preprocess()`.

## 6. Docker Daemon Missing on Host
- **Issue:** Running `docker --version` or `docker compose` fails with command not found when Docker Desktop or daemon is not installed on the host.
- **Fix:** Validation scripts (`scripts/docker-smoke.mjs`) probe for Docker availability first and skip cleanly with exit code 0 when Docker is absent, allowing CI to execute container builds in Linux runners.

## 7. Vitest Test Process Concurrency
- **Issue:** Running tests concurrently across files caused subprocess isolation issues (e.g. `shutdown.test.ts` detecting Stockfish processes spawned by `api.test.ts`).
- **Fix:** Configured `fileParallelism: false` in `apps/server/vitest.config.mts` so server suites run in deterministic isolation.

## 8. PowerShell Process Queries on Windows
- **Issue:** Running `powershell -Command "Get-Process -Name stockfish ..."` exits with code 1 if no process with that name exists, causing Node's `execSync` to throw.
- **Fix:** Used the .NET diagnostics API: `[System.Diagnostics.Process]::GetProcessesByName('stockfish').Count; exit 0`.
