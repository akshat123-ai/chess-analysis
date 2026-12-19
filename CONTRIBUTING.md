# Contributing to Chess Analysis

Thanks for your interest in contributing!

## Prerequisites

- Node.js >= 20
- pnpm (`corepack enable` or `npm install -g pnpm`)
- Stockfish 19 executable for local server testing (`pnpm run engine:download` on Windows/Linux, or set `STOCKFISH_PATH`)

## Local Setup

```bash
pnpm install --frozen-lockfile
pnpm dev
```

The web frontend runs at `http://localhost:3000` and the Fastify API server runs at `http://localhost:3001`.

## Architecture Rules

- Keep all chess rules, move legality, SAN/FEN handling, and classification logic inside `packages/core` (`@chess/core`). Do not add chess logic directly inside `apps/web` or `apps/server`.
- Use design tokens from `apps/web/src/styles/tokens.css` rather than hardcoded hex colors in v3.0 components.
- Ensure interactive UI changes preserve keyboard navigation, visible focus rings, and WCAG 2.1 AA contrast in both dark and light themes.

## Verification Before Opening a PR

```bash
pnpm run lint
pnpm run typecheck
pnpm --filter @chess/core test
pnpm --filter @chess/engine test
pnpm --filter @chess/server test
pnpm --filter @chess/web test:unit
```

For UI or E2E changes, rebuild the standalone web app with E2E flags and run the relevant Playwright specs:

```bash
# PowerShell
$env:NEXT_PUBLIC_E2E='1'; $env:NEXT_PUBLIC_API_URL='http://localhost:3001'
pnpm --filter @chess/web build
pnpm --filter @chess/web exec playwright test test/accessibility.spec.ts test/board.spec.ts
```

## Pull Requests

- Keep changes focused and atomic with clear commit messages.
- Do not commit `.env`, `.cache/`, `engines/`, or temporary logs.
- Update relevant documentation (`README.md`, `docs/ARCHITECTURE.md`) when adding features or environment variables.
