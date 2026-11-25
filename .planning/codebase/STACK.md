# Technology Stack

**Analysis Date:** 2026-11-25

## Languages

**Primary:**
- TypeScript 5.6.3 - Monorepo packages (`@chess/core`, `@chess/engine`), backend service (`apps/server`), frontend (`apps/web`), scripts, and configuration.

**Secondary:**
- JavaScript (ESNext / Node.js) - Build scripts and test utility runners.
- C++ (Stockfish 19 source compiled to binary) - Native Stockfish chess engine binary executed as a child process in server environments.
- HTML/CSS - Web page layout and utility-first styling with Tailwind CSS.

## Runtime

**Environment:**
- Node.js >= 22 (Container image: `node:22-bookworm-slim`, local development with Node 20+/22+)
- Web Browser - Modern ESM-capable browser runtime for React 19 / Next.js web application.

**Package Manager:**
- pnpm - Monorepo workspace management (`pnpm-workspace.yaml`).
- Lockfile: `pnpm-lock.yaml` present and strictly enforced via frozen lockfile build pipelines (`pnpm install --frozen-lockfile`).

## Frameworks

**Core:**
- Next.js 16.4.0 (`apps/web`) - React full-stack framework configured with standalone build output (`output: 'standalone'`).
- React 19.0.0 (`apps/web`) - Frontend UI component framework with React DOM 19.0.0.
- Fastify 5.12.5 (`apps/server`) - High-performance Node.js HTTP framework powering backend REST API & Server-Sent Events (SSE).

**Testing:**
- Vitest 5.0.2 - Unit, integration, and performance test runner across core, engine, server, and web packages (`packages/core`, `packages/engine`, `apps/server`, `apps/web`).
- Playwright 1.63.0 - End-to-end (E2E) testing framework for web application verification (`apps/web`).
- `@testing-library/react` 16.3.3 & `@testing-library/dom` 10.4.2 - Component-level DOM assertion utilities.
- `@axe-core/playwright` 4.13.0 - Automated accessibility testing within Playwright E2E suites.
- `fast-check` 4.10.2 - Property-based testing for core chess algorithms in `@chess/core`.

**Build/Dev:**
- TypeScript 5.6.3 - Static type checker (`tsc --noEmit`).
- tsup 8.5.1 - High-speed bundler powered by esbuild for JavaScript package output in `@chess/core`.
- tsx 4.23.15 - TypeScript execution engine for server dev mode (`tsx watch src/index.ts`) and script execution.
- Tailwind CSS 4.3.3 (`@tailwindcss/postcss` 4.3.3) - Utility-first CSS styling framework.
- ESLint 10.11.0 / Flat Config (`@eslint/js` 10.0.1, `typescript-eslint` 8.70.1) - Linter for JavaScript and TypeScript codebases.
- Prettier 3.3.0 - Code formatting rules and automated format scripts.

## Key Dependencies

**Critical:**
- `stockfish` (Stockfish 19 Official Universal Linux x86-64 Binary) - High-performance UCI-compliant chess engine invoked via process spawning or node worker pools.
- `chessops` ^0.15.1 - High-performance chess engine logic library (used in `@chess/core` for move validation and position evaluation).
- `chess.js` ^1.4.0 - Standard PGN/FEN parsing and move calculation helper library.
- `@mliebelt/pgn-parser` ^1.4.19 - Full-spec PGN header and move tree parsing library in `@chess/core`.
- `zustand` ^5.0.15 - Client-state management for board state, evaluation timelines, and user settings in `apps/web`.
- `zod` ^3.23.0 - Schema validation for incoming Fastify REST API requests and configuration environment variables.

**Infrastructure:**
- `@fastify/helmet` ^13.1.1 - Security header management for Fastify server endpoints.
- `@fastify/rate-limit` ^11.2.0 - Rate-limiting plugin to protect server routes against denial of service.
- `lucide-react` ^1.48.0 - Icon set for Next.js interface components.
- `@fontsource-variable/inter` ^5.3.0 - Variable font loading for web interface typography.

## Configuration

**Environment:**
- Configured via environment variables (loaded via optional `.env` file or container runtime `ENV`).
- `apps/server` environment configs: `PORT` (default 3001), `HOST` (0.0.0.0), `NODE_ENV`, `TRUST_PROXY`, `STOCKFISH_PATH` (`/usr/local/bin/stockfish`), `STOCKFISH_NUMA_POLICY` (`none`), `STOCKFISH_THREADS` (1), `ENGINE_POOL_SIZE` (3).
- `apps/web` environment configs: `PORT` (default 3000), `HOSTNAME` (0.0.0.0), `NODE_ENV`.

**Build:**
- Monorepo TypeScript config: `tsconfig.base.json` extended by `packages/core/tsconfig.json`, `packages/engine/tsconfig.json`, `apps/server/tsconfig.json`, `apps/web/tsconfig.json`.
- Monorepo workspace configuration: `pnpm-workspace.yaml`.
- Container orchestration: `docker-compose.yml` with optional `docker-compose.override.example.yml`.
- Web Reverse Proxy: Nginx 1.27 (`docker/nginx.conf`).

## Platform Requirements

**Development:**
- Node.js 22.x or 20.x, `pnpm` 9+, C++ engine binary or Stockfish installed locally for backend engine tests.
- Modern OS (Linux, macOS, Windows/WSL2).

**Production:**
- Docker Container Environment (`node:22-bookworm-slim` base image) running server and web containers under Nginx reverse proxy.
- Linux x86_64 CPU target supporting AVX2/BMI2 vector instructions for Stockfish engine execution.

---

*Stack analysis: 2026-11-25*
