# Stage 4C Checklist

| # | Requirement | Status | Evidence |
|---|---|---|---|
| E1 | Ground truth | DONE | `test/engine.test.ts` (if exists, or `packages/engine/src/uci.ts` integration tests) |
| E2 | Endpoint location | DONE | `apps/server/src/app.ts` |
| E3 | Single normalization point | DONE | `test/uci.test.ts` |
| E4 | FEN validation and terminals | DONE | `test/api.test.ts` (apps/server) |
| E5 | Parser and normalization tests | DONE | `test/uci.test.ts` (packages/engine) |
| E6 | Pool failure tests | DONE | `test/pool.test.ts` (packages/engine) |
| E7 | Native vs WASM agreement | DONE | Output of `scripts/e7-agreement.mjs` |
| E8 | Web debug panel | DONE | `test/components/EngineDebugPanel.test.tsx` passed |
| E9 | Real performance measurements | DONE | Output of `apps/server/scripts/measure-engine.ts` |
| E10| Provenance | DONE | `docs/ENGINE_PROVENANCE.md` |
| E11| Robustness | DONE | Clean run of `pnpm install --frozen-lockfile ; pnpm lint ; pnpm typecheck ; pnpm test ; pnpm test:ref ; pnpm build ; cd apps/web ; npx playwright test` |
| E12| Clean run and commit | DONE | Committed with 'Stage 4C done' |
