# @chess/core

This is the core chess logic library for the chess analysis web app.

## Development Workflow

1. Install dependencies: `pnpm install`
2. Run tests: `pnpm test` (unit tests), `pnpm test:ref` (reference fixture tests)
3. Typecheck: `pnpm typecheck`
4. Lint: `pnpm lint`
5. Build: `pnpm build`

We use `vitest` for fast testing and `chess.js` / `chessops` under the hood for move generation.
