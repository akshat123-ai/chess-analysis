# Chess Analysis Web App Upgrade

## Project Overview
Upgrade the chess analysis web app and engine in `D:\app\Chess App\chess engine` with more powerful engine capabilities (Track A) and richer board/review interactivity (Track B), inspired by WintrChess, Lichess, and Chess.com.

## Repository Structure
Monorepo using pnpm workspaces with 4 packages:
- `@chess/core` - Chess rules, classification, evaluation logic (174 tests)
- `@chess/engine` - Stockfish UCI wrapper, engine pool, orchestration (40 tests)
- `@chess/server` - Express API, SSE streaming, auth (131 tests)
- `@chess/web` - React + Vite + Zustand frontend (79 unit + 149 E2E tests)

## Architecture Invariants (MUST PRESERVE)
1. **Zero chess rules in `@chess/web`** - All chess logic lives in `@chess/core`
2. **Single-source White-perspective evaluations** - Conversion at engine adapter boundary only
3. **Design tokens & perf budgets preserved** - CSS container queries for board sizing, zero vertical page scroll
4. **Test suite stays green** - `pnpm typecheck`, `pnpm lint`, `pnpm test`, Playwright E2E + visual inspection

## Current State
- Classification follows Lichess win-percent loss model
- Brilliant is heuristic; no ECO opening labels yet
- No persistent analysis cache
- Play mode: `POST /api/play/move` with Stockfish UCI_LimitStrength
- Analysis mode: SSE streaming with quick/deep passes
- Board uses CSS container queries, responsive down to 360px

## Tech Stack
- TypeScript, React 18, Vite, Zustand, Express, Stockfish WASM
- pnpm workspaces, Vitest, Playwright
- CSS Modules with design tokens

## Target Inspiration
- **WintrChess**: Rich analysis UI, interactive review
- **Lichess**: Eval graph, computer analysis, opening explorer
- **Chess.com**: Game review, move classification, puzzle integration