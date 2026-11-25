<!-- refreshed: 2026-11-25 -->
# Testing Patterns

**Analysis Date:** 2026-11-25

## Test Framework

**Runner:**
- Vitest 5.0.2 - Unit and integration tests
- Config: `vitest.config.mts` (per package), `apps/web/vitest.config.mjs`
- Playwright 1.63.0 - E2E tests
- Config: `apps/web/playwright.config.ts` (inferred)

**Assertion Library:**
- Vitest built-in `expect` (Chai-compatible)
- `@testing-library/jest-dom` for DOM assertions (web unit tests)
- `@axe-core/playwright` for accessibility testing

**Run Commands:**
```bash
# Run all tests (entire workspace)
pnpm test

# Run tests for specific package
pnpm --filter @chess/core test
pnpm --filter @chess/engine test
pnpm --filter @chess/server test
pnpm --filter @chess/web test:unit
pnpm --filter @chess/web test:e2e

# Core reference tests (perft, ref)
pnpm test:ref

# Deep perft tests
pnpm test:perft-deep

# Engine-specific tests
pnpm --filter @chess/engine test:orchestrator
pnpm --filter @chess/engine test:integration
```

## Test File Organization

**Location:**
- Co-located in `test/` directories within each package
- `packages/core/test/` - Core library tests
- `packages/engine/test/` - Engine orchestration tests
- `apps/server/test/` - Server API tests
- `apps/web/test/` - Web unit tests (Vitest)
- `apps/web/test/*.spec.ts` - Web E2E tests (Playwright)
- `tests/reference/` - Reference fixtures and analysis data (shared)

**Naming:**
- Vitest: `*.test.ts` (e.g., `fen.test.ts`, `position.test.ts`)
- Playwright: `*.spec.ts` (e.g., `board.spec.ts`, `analysis.spec.ts`)
- Fixtures: `fixtures.ts`, `setup.ts`

**Structure:**
```
packages/core/
├── src/
└── test/
    ├── chess.test.ts
    ├── fen.test.ts
    ├── position.test.ts
    ├── classification.test.ts
    ├── property.test.ts
    └── ...

apps/web/
├── test/
│   ├── fixtures.ts          # Playwright fixtures
│   ├── setup.ts             # Vitest setup
│   ├── board.spec.ts        # E2E tests
│   ├── analysis.spec.ts
│   └── ...
└── vitest.config.mjs
```

## Test Structure

**Suite Organization:**
```typescript
// packages/core/test/fen.test.ts
import { test, expect } from 'vitest';
import { parseFen, validateFen, toFen, normalizeFen } from '../src/fen.js';
import { InvalidFenError } from '../src/errors.js';

test('valid fen parsing', () => {
  const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  expect(validateFen(fen)).toBeUndefined();
  expect(parseFen(fen)).toEqual({...});
  expect(normalizeFen(fen)).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -');
});

// Table-driven tests
const invalids = [
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR', // 1 missing fields
  'rnbqkbnr/pppppppp/9/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', // 2 bad row sum
  // ...
];

test.each(invalids)('invalid fen: %s', (fen) => {
  expect(() => validateFen(fen)).toThrow(InvalidFenError);
});
```

**Property-based Testing:**
```typescript
// packages/core/test/property.test.ts
import { test, expect } from 'vitest';
import fc from 'fast-check';
import { ChessPosition } from '../src/position.js';
import { validateFen } from '../src/fen.js';

test('random legal playouts', () => {
  fc.assert(
    fc.property(
      fc.array(fc.integer({ min: 0, max: 200 }), { maxLength: 100 }),
      (moveIndices) => {
        let pos = ChessPosition.fromStart();
        for (const idx of moveIndices) {
          if (pos.getTerminalState() !== 'none') break;
          const moves = pos.legalMoves();
          if (moves.length === 0) break;
          
          const move = moves[idx % moves.length];
          pos = pos.applyMove(move).position;
          
          // FEN must always be valid
          validateFen(pos.fen());
        }
        return true;
      }
    ),
    { numRuns: 100 }
  );
});
```

**Patterns:**
- **Setup**: Minimal - use factory methods (`ChessPosition.fromStart()`, `ChessPosition.fromFen()`)
- **Teardown**: Automatic (no global state in core)
- **Assertions**: `expect().toBe()`, `expect().toEqual()`, `expect().toThrow()`, `expect().toContain()`

## Mocking

**Framework:** Vitest built-in `vi.fn()`, `vi.mock()`

**Patterns:**
```typescript
// packages/engine/test/orchestrator.test.ts
import { describe, it, expect, vi } from 'vitest';
import { AnalysisOrchestrator } from '../src/orchestrator';
import { EnginePool } from '../src/pool';
import { AnalysisCache, AnalysisPosition, AnalysisResult } from '@chess/core';

describe('AnalysisOrchestrator', () => {
  const dummyResult: AnalysisResult = {
    evaluation: { kind: 'cp', value: 50, depth: 10, pv: [], multipv: 1 }
  };
  
  const dummyPositions: AnalysisPosition[] = [
    { fen: 'fen1', ply: 0, moveNumber: 1, colorToMove: 'w' },
    { fen: 'fen2', ply: 1, moveNumber: 1, colorToMove: 'b' }
  ];

  it('yields cached results immediately without calling pool', async () => {
    const mockPool = { analyze: vi.fn() } as unknown as EnginePool;
    const cache = new AnalysisCache();
    cache.set('fen1', dummyResult);

    const orchestrator = new AnalysisOrchestrator(mockPool, cache);
    const results = [];
    
    for await (const res of orchestrator.analyzePositions([dummyPositions[0]], { depth: 10 })) {
      results.push(res);
    }
    
    expect(results.length).toBe(1);
    expect(results[0].cached).toBe(true);
    expect(results[0].result).toBe(dummyResult);
    expect(mockPool.analyze).not.toHaveBeenCalled();
  });

  it('calls pool for uncached results and caches them', async () => {
    const mockPool = {
      analyze: vi.fn().mockResolvedValue(dummyResult)
    } as unknown as EnginePool;
    const cache = new AnalysisCache();
    
    const orchestrator = new AnalysisOrchestrator(mockPool, cache);
    const results = [];
    
    for await (const res of orchestrator.analyzePositions(dummyPositions, { depth: 10 })) {
      results.push(res);
    }
    
    expect(results.length).toBe(2);
    expect(mockPool.analyze).toHaveBeenCalledTimes(2);
    expect(results.every(r => !r.cached)).toBe(true);
    expect(cache.get('fen1')).toBe(dummyResult);
    expect(cache.get('fen2')).toBe(dummyResult);
  });

  it('retries on failure and returns error if it still fails (partial failure)', async () => {
    let calls = 0;
    const mockPool = {
      analyze: vi.fn().mockImplementation(async () => {
        calls++;
        throw new Error('Pool Error');
      })
    } as unknown as EnginePool;
    const cache = new AnalysisCache();
    
    const orchestrator = new AnalysisOrchestrator(mockPool, cache);
    const results = [];
    
    for await (const res of orchestrator.analyzePositions([dummyPositions[0]], { depth: 10 })) {
      results.push(res);
    }
    
    expect(results.length).toBe(1);
    expect(results[0].error).toBe('Pool Error');
    expect(calls).toBe(2); // 1 initial + 1 retry
  });
});
```

**What to Mock:**
- External dependencies: `EnginePool`, `WasmStockfishEngine`, network calls
- Time-dependent operations: `setTimeout`, `Date.now()` (rarely needed)
- AbortSignal for cancellation testing

**What NOT to Mock:**
- Core chess logic (`ChessPosition`, `validateFen`, `calculateMaterial`)
- Pure functions and data transformations
- Internal state that can be constructed directly

## Fixtures and Factories

**Test Data:**
- Reference fixtures in `tests/reference/fixtures.json` (PGN games)
- Engine analysis positions in `tests/reference/engine-positions.json`
- Analysis reference data in `tests/reference/analysis/*.json`

```typescript
// apps/web/test/board.spec.ts
import fs from 'fs';
import path from 'path';

const fixturesPath = path.resolve(__dirname, '../../../tests/reference/fixtures.json');
const fixtures = JSON.parse(fs.readFileSync(fixturesPath, 'utf8'));
const longGame = fixtures.find((f: any) => f.name === 'Synthetic 1000-ply');
const pgn = longGame.pgn;
```

**Playwright Fixtures (shared setup):**
```typescript
// apps/web/test/fixtures.ts
import { test as base, expect } from '@playwright/test';

type ConsoleGuardFixtures = {
  consoleGuard: void;
};

export const test = base.extend<ConsoleGuardFixtures>({
  consoleGuard: [async ({ page }, use) => {
    const messages: string[] = [];

    page.on('console', (msg) => {
      const type = msg.type();
      if (type === 'error' || type === 'warning') {
        if (msg.text().includes('status of 429')) return;
        messages.push(`Browser console ${type}: ${msg.text()}`);
      }
    });

    page.on('pageerror', (err) => {
      messages.push(`Browser pageerror: ${err.message}`);
    });

    await use();

    if (messages.length > 0) {
      throw new Error(`Console errors/warnings detected:\n${messages.join('\n')}`);
    }
  }, { auto: true }],
});

export { expect };
```

**Factory Methods:**
```typescript
// Test construction patterns
const pos = ChessPosition.fromStart();
const pos = ChessPosition.fromFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
const cache = new AnalysisCache();
const orchestrator = new AnalysisOrchestrator(mockPool, cache);
```

## Coverage

**Requirements:** 
- Baseline test counts enforced via `scripts/check-test-counts.mjs`
- Test baseline stored in `test-baseline.json`
- CI fails if test count drops below baseline

**View Coverage:**
```bash
# Run tests with coverage (vitest)
pnpm --filter @chess/core exec vitest run --coverage

# View JSON results
cat .test-results/core.json
```

**Baseline Check:**
```bash
# After tests run, check-test-counts.mjs compares actual vs expected
node scripts/check-test-counts.mjs
```

## Test Types

**Unit Tests:**
- Scope: Individual functions, classes, pure logic
- Location: `packages/core/test/*.test.ts`, `packages/engine/test/*.test.ts`
- Approach: Fast, isolated, no external dependencies
- Examples: `fen.test.ts`, `material.test.ts`, `classification.test.ts`, `errors.test.ts`

**Integration Tests:**
- Scope: Cross-module interactions, engine orchestration
- Location: `packages/engine/test/integration.test.ts`, `apps/server/test/*.test.ts`
- Approach: Real dependencies where possible, mock external services
- Examples: Orchestrator + Pool + Cache, Server API routes with real Fastify app

**E2E Tests:**
- Framework: Playwright
- Location: `apps/web/test/*.spec.ts`
- Scope: Full user flows in browser
- Examples: `board.spec.ts` (1000-ply game), `analysis.spec.ts`, `accessibility.spec.ts`

## Common Patterns

**Async Testing:**
```typescript
// Async iteration for streaming results
for await (const res of orchestrator.analyzePositions(positions, { depth: 10 })) {
  results.push(res);
}

// Promise-based
const result = await pool.analyze(fen, limits);
expect(result.evaluation.depth).toBeGreaterThan(0);
```

**Error Testing:**
```typescript
// Expect thrown error with specific type
expect(() => validateFen('invalid fen')).toThrow(InvalidFenError);

// Expect error in result object
expect(results[0].error).toBe('Pool Error');

// HTTP error responses
expect(res.statusCode).toBe(400);
const body = JSON.parse(res.body);
expect(body.error).toBe('INVALID_FEN');
```

**Performance Testing:**
```typescript
// apps/web/test/board.spec.ts
test('1000-ply game performance', async ({ page }) => {
  test.setTimeout(60000);
  // ... load game
  const startEnd = Date.now();
  await page.click('button[data-testid="nav-last"]');
  // ... wait for navigation
  const endEnd = Date.now();
  expect(endEnd - startEnd).toBeLessThan(1000);
});
```

**Property-based Testing:**
```typescript
// packages/core/test/property.test.ts
fc.assert(
  fc.property(
    fc.array(fc.integer({ min: 0, max: 200 }), { maxLength: 100 }),
    (moveIndices) => {
      // Property: FEN always valid after any legal move sequence
      validateFen(pos.fen());
      return true;
    }
  ),
  { numRuns: 100 }
);
```

**Playwright Patterns:**
```typescript
// apps/web/test/board.spec.ts
test('navigates through game', async ({ page }) => {
  await page.goto('http://localhost:3000');
  
  // Load PGN
  await page.fill('textarea', pgn);
  await page.click('button[data-testid="load-pgn-btn"]');
  
  // Navigate
  await page.click('button[data-testid="nav-next"]');
  
  // Assert FEN updated
  await expect(page.locator('input[data-testid="fen-display"]'))
    .toHaveValue(expectedFen);
});
```

---

*Testing analysis: 2026-11-25*