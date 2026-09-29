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
During `pnpm dev`, `apps/web` will automatically pick up source changes in `@chess/core` without needing a manual build because `next.config.ts` uses `transpilePackages: ['@chess/core']`.

## Repo Layout
- `apps/web`: Next.js frontend
- `apps/server`: Fastify backend
- `packages/core`: Shared chess and engine types/logic
- `packages/engine`: Engine wrappers
