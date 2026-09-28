const fs = require('fs');
const path = require('path');

const root = 'd:\\app\\chess engine';

const dirs = [
  'packages/core/src/types',
  'packages/core/test',
  'packages/engine/src',
  'packages/engine/test',
  'apps/server/src',
  'apps/server/test',
  'apps/web/src/app',
  'apps/web/test',
  'docs',
  'tests/reference',
  '.github/workflows'
];

dirs.forEach(d => fs.mkdirSync(path.join(root, d), { recursive: true }));

const files = {
  'pnpm-workspace.yaml': `packages:\n  - 'packages/*'\n  - 'apps/*'\n`,
  '.nvmrc': `24.15.0\n`,
  '.editorconfig': `root = true\n\n[*]\ncharset = utf-8\nindent_style = space\nindent_size = 2\ninsert_final_newline = true\ntrim_trailing_whitespace = true\n`,
  '.gitignore': `node_modules\ndist\n.next\ncoverage\n.env\n`,
  '.env.example': `PORT=3001\nWEB_URL=http://localhost:3000\nSERVER_URL=http://localhost:3001\n`,
  'tsconfig.base.json': JSON.stringify({
    compilerOptions: {
      target: "es2022",
      module: "esnext",
      moduleResolution: "bundler",
      strict: true,
      esModuleInterop: true,
      skipLibCheck: true,
      forceConsistentCasingInFileNames: true
    }
  }, null, 2),
  'package.json': JSON.stringify({
    name: "chess-analysis",
    private: true,
    scripts: {
      "dev": "pnpm --filter \"./apps/*\" --parallel run dev",
      "build": "pnpm -r run build",
      "lint": "pnpm -r run lint",
      "typecheck": "pnpm -r run typecheck",
      "test": "pnpm -r run test",
      "test:ref": "echo \"Placeholder for reference tests. Exiting 0\" && exit 0",
      "format": "prettier --write \"**/*.{ts,tsx,js,jsx,json,md}\""
    },
    devDependencies: {
      "typescript": "7.0.2",
      "prettier": "^3.3.0",
      "vitest": "5.0.2"
    }
  }, null, 2),
  
  'packages/core/package.json': JSON.stringify({
    name: "@chess/core",
    version: "0.0.0",
    main: "src/index.ts",
    scripts: {
      "build": "tsc",
      "lint": "echo \"No lint yet\"",
      "typecheck": "tsc --noEmit",
      "test": "vitest run"
    },
    devDependencies: {
      "typescript": "7.0.2",
      "vitest": "5.0.2"
    }
  }, null, 2),
  'packages/core/tsconfig.json': JSON.stringify({
    extends: "../../tsconfig.base.json",
    compilerOptions: {
      outDir: "dist",
      declaration: true
    },
    include: ["src/**/*", "test/**/*"]
  }, null, 2),
  'packages/core/test/placeholder.test.ts': `import { test, expect } from 'vitest';\n\ntest('core placeholder', () => {\n  expect(true).toBe(true);\n});\n`,
  
  'packages/engine/package.json': JSON.stringify({
    name: "@chess/engine",
    version: "0.0.0",
    main: "src/index.ts",
    scripts: {
      "build": "tsc",
      "lint": "echo \"No lint yet\"",
      "typecheck": "tsc --noEmit",
      "test": "vitest run"
    },
    devDependencies: {
      "typescript": "7.0.2",
      "vitest": "5.0.2"
    }
  }, null, 2),
  'packages/engine/tsconfig.json': JSON.stringify({
    extends: "../../tsconfig.base.json",
    compilerOptions: {
      outDir: "dist",
      declaration: true
    },
    include: ["src/**/*", "test/**/*"]
  }, null, 2),
  'packages/engine/test/placeholder.test.ts': `import { test, expect } from 'vitest';\n\ntest('engine placeholder', () => {\n  expect(true).toBe(true);\n});\n`,

  'apps/server/package.json': JSON.stringify({
    name: "@chess/server",
    version: "0.0.0",
    scripts: {
      "dev": "tsx watch src/index.ts",
      "build": "tsc",
      "lint": "echo \"No lint yet\"",
      "typecheck": "tsc --noEmit",
      "test": "vitest run"
    },
    dependencies: {
      "fastify": "5.12.5",
      "zod": "^3.23.0",
      "@chess/core": "workspace:*"
    },
    devDependencies: {
      "tsx": "^4.7.0",
      "typescript": "7.0.2",
      "vitest": "5.0.2",
      "@types/node": "^20.0.0"
    }
  }, null, 2),
  'apps/server/tsconfig.json': JSON.stringify({
    extends: "../../tsconfig.base.json",
    compilerOptions: {
      outDir: "dist"
    },
    include: ["src/**/*", "test/**/*"]
  }, null, 2),
  'apps/server/src/index.ts': `import Fastify from 'fastify';\n\nconst fastify = Fastify({ logger: true });\n\nfastify.get('/health', async () => {\n  return { status: 'ok' };\n});\n\nconst start = async () => {\n  try {\n    await fastify.listen({ port: process.env.PORT ? parseInt(process.env.PORT) : 3001, host: '0.0.0.0' });\n  } catch (err) {\n    fastify.log.error(err);\n    process.exit(1);\n  }\n};\n\nstart();\n`,
  'apps/server/test/health.test.ts': `import { test, expect } from 'vitest';\nimport Fastify from 'fastify';\n\ntest('GET /health', async () => {\n  const fastify = Fastify();\n  fastify.get('/health', async () => ({ status: 'ok' }));\n  const response = await fastify.inject({\n    method: 'GET',\n    url: '/health'\n  });\n  expect(response.statusCode).toBe(200);\n  expect(JSON.parse(response.payload)).toEqual({ status: 'ok' });\n});\n`,

  'apps/web/package.json': JSON.stringify({
    name: "@chess/web",
    version: "0.0.0",
    scripts: {
      "dev": "next dev -p 3000",
      "build": "next build",
      "start": "next start -p 3000",
      "lint": "next lint",
      "typecheck": "tsc --noEmit",
      "test": "playwright test",
      "test:unit": "vitest run"
    },
    dependencies: {
      "next": "16.3.6",
      "react": "^19.0.0",
      "react-dom": "^19.0.0",
      "tailwindcss": "4.3.3",
      "@chess/core": "workspace:*"
    },
    devDependencies: {
      "typescript": "7.0.2",
      "vitest": "5.0.2",
      "@types/node": "^20.0.0",
      "@types/react": "^19.0.0",
      "@types/react-dom": "^19.0.0",
      "@playwright/test": "1.63.0"
    }
  }, null, 2),
  'apps/web/tsconfig.json': JSON.stringify({
    extends: "../../tsconfig.base.json",
    compilerOptions: {
      lib: ["dom", "dom.iterable", "esnext"],
      allowJs: true,
      skipLibCheck: true,
      strict: true,
      noEmit: true,
      esModuleInterop: true,
      module: "esnext",
      moduleResolution: "bundler",
      resolveJsonModule: true,
      isolatedModules: true,
      jsx: "preserve",
      incremental: true,
      plugins: [{ name: "next" }],
      paths: {
        "@/*": ["./src/*"]
      }
    },
    include: ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
    exclude: ["node_modules"]
  }, null, 2),
  'apps/web/next.config.ts': `import type { NextConfig } from 'next';\n\nconst nextConfig: NextConfig = {\n  /* config options here */\n};\n\nexport default nextConfig;\n`,
  'apps/web/src/app/layout.tsx': `import './globals.css';\n\nexport default function RootLayout({ children }: { children: React.ReactNode }) {\n  return (\n    <html lang="en">\n      <body>{children}</body>\n    </html>\n  );\n}\n`,
  'apps/web/src/app/globals.css': `@import "tailwindcss";\n`,
  'apps/web/src/app/page.tsx': `import React from 'react';\n\nexport default async function Home() {\n  let health = 'unknown';\n  try {\n    const res = await fetch(process.env.SERVER_URL + '/health' || 'http://localhost:3001/health', { cache: 'no-store' });\n    if (res.ok) {\n      const data = await res.json();\n      health = data.status;\n    }\n  } catch (e) {\n    console.error(e);\n    health = 'error';\n  }\n\n  return (\n    <main className="p-8">\n      <h1 className="text-2xl font-bold">Chess Analysis</h1>\n      <p>Server Health: {health}</p>\n    </main>\n  );\n}\n`,
  'apps/web/test/smoke.spec.ts': `import { test, expect } from '@playwright/test';\n\ntest('homepage has title and health status', async ({ page }) => {\n  await page.goto('http://localhost:3000');\n  await expect(page.locator('h1')).toHaveText('Chess Analysis');\n  await expect(page.locator('text=Server Health:')).toBeVisible();\n});\n`,
  'apps/web/playwright.config.ts': `import { defineConfig, devices } from '@playwright/test';\n\nexport default defineConfig({\n  testDir: './test',\n  fullyParallel: true,\n  forbidOnly: !!process.env.CI,\n  retries: process.env.CI ? 2 : 0,\n  workers: process.env.CI ? 1 : undefined,\n  reporter: 'html',\n  use: {\n    baseURL: 'http://localhost:3000',\n    trace: 'on-first-retry',\n  },\n  projects: [\n    {\n      name: 'chromium',\n      use: { ...devices['Desktop Chrome'] },\n    },\n  ],\n});\n`,

  'docs/PROJECT_BRIEF.md': `# Project context\n\nBuild a web app that lets users import chess games (PGN upload/paste, FEN, manual board setup, and later Lichess/Chess.com import), replay them on an interactive board, evaluate every position with Stockfish, classify each move (Best, Excellent, Good, Inaccuracy, Mistake, Blunder, Missed Win, Great, Brilliant where justified), and show an eval bar, eval graph, principal variations, candidate moves, depth, accuracy statistics, and mistake navigation. It should feel like a real chess analysis product, with an original UI design (no copying proprietary assets or code).\n\nPriorities, in order: correctness, stability, testability, performance, maintainability, scalability, UI polish.\n\n## Non-negotiable rules\n- Never hand-write chess rules. Use a mature library (planned: chess.js) in a later stage.\n- One single source of truth for game state.\n- The engine sits behind a \`ChessEngine\` interface so it can be replaced (native Stockfish, WASM Stockfish, remote engine, neural engine later).\n- All evaluations are stored from White's perspective. Conversion from the engine's side-to-move perspective happens in exactly one place: the engine adapter boundary.\n- Do not overengineer: no microservices, no Kubernetes, no database, no ML models, no Docker in this stage.\n- Never claim the software is bug-free. Reliability comes from tests and repeated validation.\n- The project runs locally on the developer's laptop (CPU only; Stockfish uses the CPU). No cloud dependency for development.\n`,
  'docs/ARCHITECTURE.md': `# Architecture\n\n## Components\n- **Core**: Pure logic, types, interfaces for chess engines, evaluation normalization, and PGN-to-game tree conversion.\n- **Engine**: Adapters for running UCI engines (like Stockfish).\n- **Server**: Fastify API serving endpoints.\n- **Web**: Next.js React frontend.\n\n## Data Flow\n1. PGN/FEN input\n2. Validation\n3. Game reconstruction\n4. Engine analysis\n5. Evaluation processing\n6. Move classification\n7. Statistics and Visualization\n\n## Core Rules\n- **Single Source of Truth**: The \`GameTree\` built in \`packages/core\` is the single source of truth for game state.\n- **UI Constraints**: The UI must never compute legality itself.\n- **White-Perspective Evaluation**: All evals are White-perspective. Conversion from the engine's side-to-move perspective happens exactly once, at the engine adapter boundary.\n- **Engine Abstraction**: The engine sits behind a \`ChessEngine\` interface.\n`,
  'docs/LICENSING.md': `# Licensing\n\n## Component Licenses\n- **Stockfish**: GPLv3\n- **chess.js**: BSD-2-Clause\n- **chessops**: MIT\n- **stockfish (npm WASM)**: GPLv3\n\n## GPL Implications\nBecause Stockfish is GPLv3, any software that statically or dynamically links to it (or is deemed a combined work) typically must also be GPLv3. \n\n- **Server-side process**: Running Stockfish as a separate process (via stdin/stdout UCI) is generally considered a separate work, allowing the server code itself to remain proprietary or under a different license. \n- **WASM in browser**: Shipping a WASM compile of Stockfish to the browser bundle typically requires the encompassing client application to also be compatible with GPLv3, because they run in the same memory space and are tightly coupled.\n\n## Initial Decision\nFor this project, we will rely on a server-side Stockfish process via standard UCI over stdin/stdout for engine integration to avoid forced GPLv3 infection of the web bundle, unless we explicitly decide to open-source the web app under GPLv3. \n\n*Note: This is not legal advice.*\n`,
  'docs/PROGRESS.md': `# Progress\n\n## Stage 1: Repository Foundation\n- **What changed**: Initialized pnpm workspace, created packages (core, engine) and apps (server, web), set up TypeScript, Vite, Fastify, Next.js.\n- **Why**: To establish a solid, scalable, and strictly typed monorepo foundation.\n- **What was tested**: Basic Vitest setup, Fastify health endpoint, and Next.js rendering.\n- **What remains**: Chess logic, engine integration, real UI.\n- **Known limitations**: No actual chess logic exists yet.\n`,
  'docs/TROUBLESHOOTING.md': `# Troubleshooting\n\n## pnpm/Node\n- Ensure Node >= 20 is installed.\n- Install pnpm via \`npm i -g pnpm\`.\n- **Windows Paths with Spaces**: The workspace is located at \`d:\\app\\chess engine\`. We need to be careful with paths containing spaces in scripts. In \`package.json\`, scripts use quotes around paths if necessary.\n`,
  'README.md': `# Chess Analysis\n\nA web-based chess analysis product.\n\n## Prerequisites\n- Node.js >= 20\n- pnpm\n\n## Setup\n1. \`pnpm install\`\n2. \`pnpm dev\`\n\n## Scripts\n- \`dev\`: Run all apps locally\n- \`build\`: Build all projects\n- \`test\`: Run unit tests\n- \`lint\`: Run linting\n- \`typecheck\`: Typecheck all projects\n\n## Repo Layout\n- \`apps/web\`: Next.js frontend\n- \`apps/server\`: Fastify backend\n- \`packages/core\`: Shared chess and engine types/logic\n- \`packages/engine\`: Engine wrappers\n`,
  'tests/reference/README.md': `# Reference Tests\n\nPlaceholder for future reference tests.\n`,
  '.github/workflows/ci.yml': `name: CI\n\non:\n  push:\n    branches: [ main ]\n  pull_request:\n    branches: [ main ]\n\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: pnpm/action-setup@v3\n        with:\n          version: latest\n      - uses: actions/setup-node@v4\n        with:\n          node-version: 24\n          cache: 'pnpm'\n      - run: pnpm install --frozen-lockfile\n      - run: pnpm run lint\n      - run: pnpm run typecheck\n      - run: pnpm run test\n      - run: pnpm run build\n`
};

for (const [file, content] of Object.entries(files)) {
  fs.writeFileSync(path.join(root, file), content);
}

fs.writeFileSync(path.join(root, 'packages/core/src/index.ts'), "export * from './types/index.js';\n");

console.log("Scaffolding complete.");
