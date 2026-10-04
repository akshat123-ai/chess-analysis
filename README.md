# Chess Analysis

A web-based chess analysis product.

## Prerequisites
- Node.js >= 20
- pnpm

## Setup
1. `pnpm install`
2. `pnpm dev`

## Scripts
- `dev`: Run all apps locally
- `build`: Build all projects
- `test`: Run unit tests
- `lint`: Run linting
- `typecheck`: Typecheck all projects

## Dev Workflow
During `pnpm dev`, `apps/web` automatically picks up source changes in `@chess/core` without needing a manual rebuild via:
1. `transpilePackages: ['@chess/core']` in `apps/web/next.config.ts`
2. Continuous watch compilation (`tsc --watch`) run concurrently via `pnpm dev` for `@chess/core`
Any edits in `packages/core/src` trigger immediate recompilation and Fast Refresh in the web development server.

## Repo Layout
- `apps/web`: Next.js frontend
- `apps/server`: Fastify backend
- `packages/core`: Shared chess and engine types/logic
- `packages/engine`: Engine wrappers
