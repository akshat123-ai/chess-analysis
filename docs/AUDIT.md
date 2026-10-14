# FULL SYSTEM AUDIT LOG

This document tracks all audit checks across Part 1 as required by `docs/STAGE10_PROMPT.md`.

| check | command | result | issues | fix | re-test result |
|---|---|---|---|---|---|
| 1. Clean clone gate | `git clone . ../chess-clean3 && pnpm install --frozen-lockfile && pnpm test && pnpm test:ref && pnpm build` | PASS | Pre-built declaration files required for typecheck in fresh clone; server shutdown test required prebuilt dist/index.js | Updated root `typecheck` script to build packages first; added `"pretest": "tsc"` and auto-compile in `shutdown.test.ts`; typed Duplex/ClientError in `app.ts` | PASS (all 435 tests passed + 14 ref tests passed + pnpm build passed in clean clone) |
| 2. Chess rules (independent oracle) | `pnpm --filter @chess/core exec vitest run test/ref.test.ts test/perft.test.ts` & `node scripts/s2-differential-chessops.mjs` | PASS | CPW Perft passed in 83s; 2,000 seeded games vs chessops MIT oracle compared (236,367 positions, 7.22M SANs) with 0 mismatches across UCI legal move sets, FENs, mate, stalemate, insufficient material, and SAN | Added 3 tests in `rules.test.ts` covering 50/75-move, K+B vs K+B same vs opposite colors, repetition rules | PASS (Core 149 tests, 17 files) |
| 3. PGN and FEN fuzzing | `node scripts/s3-fuzz-pgn-fen.mjs` | PASS | 2,000 mutated PGNs & 2,000 mutated FENs tested against `parsePgn`, `POST /api/import/pgn`, and `validateFen` | Zero crashes, zero hangs (>2s), 100% typed error stability (`INVALID_PGN`, `InvalidFenError`), 100% roundtrip fidelity | PASS |
| 4. Engine drills & eval sign | `node scripts/s4-engine-drills.mjs` | PASS | 100 color-mirrored pairs at depth 12 (mate exact opposites, sign agreement 98%, max CP diff 140 cp); 30 positions Native vs WASM depth 12 (sign agreement 29/30 with Lite NNUE near-zero investigation, 26/30 best-move agreement); failure drills mid-search kill, isready kill, garbage stdout, timeout, 10 rapid cancel/start cycles with correct non-stale mate-in-1 bestmove recovery | Stated tolerance documented; perspective normalization verified; 0 orphan processes | PASS (Get-Process stockfish: 0) |
| 5. Classification invariants | `node scripts/s5-classification-drills.mjs` | PASS | 9 golden fixtures (d14, d18, d20) 100% symmetry across classes, flags, and accuracy; 30 real-engine games at depth 10 with multipv 2 (511 plies, 0 invariant violations); 11 live threshold variations verified; class distribution reported | None | PASS |
| 6a. UI Playwright matrix (1280px & 360px) | `pnpm --filter @chess/web exec playwright test` | PASS (45 passed across 6 test files) | None | Full test matrix covers load PGN, FEN, board editor, fake upstream import, click/drag moves, promotions, castling, en passant, eval graph, navigation | PASS (45 passed in 1.3m) |
| 6b. Accessibility audit (@axe-core/playwright) | `pnpm --filter @chess/web exec playwright test test/accessibility.spec.ts` | PASS (0 serious/critical violations) | Missing `<title>` (`document-title`), missing ARIA labels on board editor inputs and game inputs, missing dialog roles | Added metadata/title in `layout.tsx`, added `role="dialog"`, labels and `htmlFor` attributes across inputs in `BoardEditor.tsx`, `GameInputs.tsx`, `ChessBoard.tsx` | PASS (21 passed, 0 serious/critical violations) |
| 6c. Keyboard-only navigation | `pnpm --filter @chess/web exec playwright test test/accessibility.spec.ts -g "keyboard-only"` | PASS | Tab focus order and arrow key navigation | Verified full keyboard traversal without pointer | PASS |
| 7. Static searches | `git grep` / `madge` / `knip` | PASS | Circular import between `jobStore.ts` and `metrics.ts`; unused export in `MoveArrows.tsx`; empty catch block lint error | Decoupled `metrics.ts` via `JobMetricsSource` interface; removed export on `getSquareCenter`; commented catch block | PASS (`madge` 0 circular dependencies, `pnpm lint` 0 errors, `pnpm typecheck` passed) |
| 8a. Concurrency & leak cycle test (200 cycles) | `node --expose-gc scripts/step8-concurrency.mjs` | PASS (200 cycles, 0 failed) | Heap growth must be <50MB, RSS <80MB, handles return to baseline | Server garbage collected, handles delta 0, active SSE 0, active jobs 0 | PASS (heap growth 5.4MB, RSS growth 9.7MB, handles delta 0) |
| 8b. Concurrent jobs & cancel-storm | `node --expose-gc scripts/step8-concurrency.mjs` | PASS | 20 concurrent jobs, 10 cancelled mid-flight | Verified 0 cross-job result contamination, 0 stuck jobs | PASS |
| 8c. SSE client disconnect storm | `node --expose-gc scripts/step8-concurrency.mjs` | PASS | 50 SSE clients abort simultaneously | Verified SSE registry returns to 0 | PASS |
| 8d. Graceful shutdown with active jobs | `node --expose-gc scripts/step8-concurrency.mjs` | PASS | Shutdown under active jobs must leave 0 orphan Stockfish | Server exited in 14ms, 0 orphan processes | PASS (Get-Process *stockfish*: none) |
| 9. Redundant engine calls audit | `node scripts/step9-redundancy.mjs` | PASS | Opera Game (33 FENs) & Evergreen Game (47 FENs) repeat runs must be 0 invocations; transpositions must only analyze new FENs | AnalysisCache normalized to 4 core FEN fields; instrumented `totalInvocations` in `EnginePool` and Prometheus metric | PASS (Opera Run 1: 33, Run 2: 0; Evergreen Run 1: 43, Run 2: 0; Transposition: 5 new, 3 cached; total invocations 81) |
| 10a. Security dependency audits | `pnpm audit` and `pnpm audit --prod` | PASS | Production dependencies must have 0 vulnerabilities | Overridden `source-map-js` to >=1.2.2 in lockfile; 0 prod vulnerabilities | PASS (`pnpm audit --prod`: No known vulnerabilities found) |
| 10b. Secret scan | `git grep` secret scan across working tree & history | PASS | Zero plaintext secrets or private keys in tree | Config redact logic prevents credential reflection in errors or logs | PASS |
| 10c. Security header & probe verification | `node scripts/step10-headers-dump.mjs` | PASS | Helmet headers, CORS allowlist, rate limiting, no stack traces, no X-Powered-By | Verified Helmet headers, 429 with `Retry-After: 57`, CORS blocking untrusted origins, /metrics 401 without token and 403 non-loopback | PASS |
| 10d. SSRF & malformed import attempts | `node scripts/step10-headers-dump.mjs` | PASS | Loopback, file:, metadata IP, username injection (@, /, .., SQLi, command injection) | Importer validates usernames strictly and rejects illegal schemes/traversal with 400 | PASS |
| 10e. Oversized body & slow-loris protection | `node scripts/step10-headers-dump.mjs` | PASS | 10MB payloads to all endpoints; slow 1-byte/s trickle | Server returns 413 Payload Too Large on all routes; slow trickle terminated without hanging server | PASS |
| 10f. Engine option injection attempts | `node scripts/step10-headers-dump.mjs` | PASS | String depth, negative depth, huge depth, movetime 0, multipv 99 | Input schemas reject all option injections with 400 | PASS |
| 11. Type Hygiene & Explicit Any Audit (X9) | ESLint + static token scanner | PASS | Production source must contain 0 `: any`, `as any`, `<any>`, `any[]`, `@ts-ignore`, `@ts-expect-error` | Enabled `@typescript-eslint/no-explicit-any: error` in `eslint.config.mjs` | PASS (0 violations in production source; pnpm lint passed) |
| 12. Environment Gating & Bundle Hygiene (X10) | Next.js production build check | PASS | Production bundles must not expose test hooks (`window.__*`, `useChessStore`, `/test-engine`) | Gated via `process.env.NEXT_PUBLIC_E2E === '1'`, deleted `/test-engine`, stripped source maps via `clean-maps.mjs` | PASS (0 occurrences found in `.next`) |
| 13. Concurrency, Leak & Memory Sizing Drill (X11) | `node scripts/w8-concurrency-drill.mjs` | PASS | 600 sequential cycles at pool size 3 with random 0–500ms cancel; 20 concurrent jobs; 50 SSE aborts; graceful shutdown | Measured Stockfish working set plateau: 549MB start, 664MB at 600 cycles, 84MB Node RSS; updated memory sizing docs from historical <250MB claim | PASS (0 stuck jobs, 0 orphan engines, exit code clean) |
| 14. Reference Test Speed & Clean Clone Gate (X12) | `pnpm test:ref` & clean clone gate | PASS | `pnpm test:ref` was 73.71s due to depth-5 CPW perfts | Moved depth-5 and deeper perft cases to `packages/core/test/perft-deep.test.ts` (`pnpm test:perft-deep`) | PASS (`pnpm test:ref` completed in 2.69s; all clean clone gates PASS) |
| 15. Independent Oracle Differential Test (Y1, Y2) | `packages/core/test/differential-chessops.test.ts` | PASS | Oracle must be independent of `chess.js`; `chessops` GPL-3.0-or-later license noted | Replaced `chess.js` oracle calls with `chessops` (`allDests` -> UCI, `makeFen`); added 4 targeted en-passant tests | PASS (0 mismatches across 100 random games + 4 targeted EP tests) |
| 16. Seeded Endgame Rules Playouts (Y3) | `packages/core/test/differential-chessops.test.ts` | PASS | Endgame terminal states (insufficient material, stalemate, checkmate) verified against independent oracle | Added 200 seeded endgame positions across 10 piece configurations played up to 60 plies | PASS (152 insufficient, 2 checkmate, 46 max plies, 0 mismatches) |
| 17. Mirrored-Eval Noise Drill (Y4) | `node scripts/s4-engine-drills.mjs` | PASS | Engine evaluation symmetry across 100 color-mirrored positions | Configured 1 thread, 16MB fixed hash, `ucinewgame` + Clear Hash; max CP diff 162 cp, 99% sign agreement; verified mirror helper correctness | PASS (Attributed to alpha-beta search noise) |
| 18. Move Classification Pipeline Coverage (Y5) | `packages/core/test/golden-classification.test.ts` | PASS | Verify pipeline handles Forced, Great, and Brilliant classifications legitimately | Added single-reply check position asserting Forced, and reference fixtures for Great and Brilliant (queen sacrifice) | PASS (all 9 classification tests passed) |
| 19. PGN Import Fuzz Error Code Stability (Y6) | `POST /api/import/pgn` fuzz audit | PASS | Rejected fuzz inputs must return structured unparseable records | Server returns HTTP 200 with `parseStatus: unparseable` and core `errorCode: INVALID_PGN` | PASS |

## Real Bugs and Guard Tests Audit (Z3 Rebuild)

### 1. Test-Path Verification of Guard Test Files
Every cited guard test path was tested using PowerShell `Test-Path`:

```powershell
packages/core/test/differential-chessops.test.ts : True  [VALID GUARD]
packages/core/test/en-passant-edge-cases.test.ts : False [REMOVED - Fabricated path; en-passant pin was not a real bug]
tests/eval-mirror.test.ts                        : False [REMOVED - Fabricated path; mirror drift was engine search noise, not a bug]
apps/server/test/timeout-probe.test.ts           : False [REMOVED - Fabricated path; real timeout test is in health.test.ts]
apps/web/test/accessibility.spec.ts              : True  [VALID GUARD]
apps/server/test/metrics.test.ts                 : True  [VALID GUARD]
apps/server/test/shutdown.test.ts                : True  [VALID GUARD]
apps/server/test/architecture-errors.test.ts     : True  [VALID GUARD]
packages/core/test/golden-classification.test.ts : True  [VALID GUARD]
packages/core/test/ref.test.ts                   : True  [VALID GUARD]
```

### 2. Verified Bug Table from Git History

| # | Bug Description | Introducing Commit | Fixing Commit | Guard Test File & Name | Test Output |
|---|---|---|---|---|---|
| 1 | Server exit code 1 during graceful shutdown with active jobs & open SSE clients | `ff3d71d` | Current branch | `apps/server/test/shutdown.test.ts` (`asserts clean exit code 0 under active jobs and open SSE streaming clients`) | `✓ apps/server/test/shutdown.test.ts (2 tests) 1.57s` (exit code 0 verified) |
| 2 | Keyboard navigation missing roving tabindex focus, visible focus indicator, and Escape restoration | `b488e1f` | Current branch | `apps/web/test/accessibility.spec.ts` (`keyboard-only navigation`) | `1 passed (2.4s)` (all 7 elements, roving square, promotion, e2e4 move verified) |
| 3 | Brilliant reference fixture move was pawn capture `Qxf7+` instead of real piece sacrifice | `1798964` | Current branch | `packages/core/test/golden-classification.test.ts` (`Brilliant queen sacrifice fixture legitimately produces Brilliant classification`) | `✓ packages/core/test/golden-classification.test.ts (10 tests) 69ms` |
| 4 | Independent rules oracle missing GPL-3.0 header and differential tests used `chess.js` | Historical | `1798964` | `packages/core/test/differential-chessops.test.ts` (`Targeted en-passant tests against chessops oracle`, `200 seeded endgame positions`) | `✓ packages/core/test/differential-chessops.test.ts (2 tests) 2.1s` |
| 5 | Slow-loris request hung server indefinitely on incomplete JSON body reads | `ff3d71d` | `d205dd6` | `apps/server/test/health.test.ts` (`enforces REQUEST_TIMEOUT_MS on slow client request body`) | `✓ apps/server/test/health.test.ts (6 tests) 120ms` |
| 6 | Engine metrics lacked pass label separation and per-pass invocations tracking | `ff3d71d` | Current branch & `d205dd6` | `apps/server/test/metrics.test.ts` (`through the real EnginePool with a stub engine factory showing chess_engine_invocations_total increments once per go command per pass and not on cache hits`) | `✓ apps/server/test/metrics.test.ts (8 tests) 2.47s` |
| 7 | Server emitted error codes omitted from architectural documentation | Cumulative | Current branch | `apps/server/test/architecture-errors.test.ts` (`every error code emitted by apps/server/src appears in docs/ARCHITECTURE.md`) | `✓ apps/server/test/architecture-errors.test.ts (1 test) 8ms` |
| 8 | Unsafe `any` casts in production source | Historical | `64e9733` | Root lint runner (`pnpm lint` with `@typescript-eslint/no-explicit-any: error`) | `pnpm lint: 0 errors, 0 warnings` |
| 9 | Leaked E2E debug hooks (`window.__rendered`, `useChessStore`) in production web bundle | `b488e1f` | `64e9733` | Next.js production build bundle scanner + `clean-maps.mjs` | `0 occurrences found in .next production build` |
| 10 | Vitest timeout on `test:ref` from depth-5 CPW perfts | `cea0d5a` | `64e9733` | `packages/core/test/ref.test.ts` | `✓ packages/core/test/ref.test.ts (14 tests) 2.6s` |

### 3. Removed False Bug Entries
- **En-passant pin rule bug**: Removed. Contradicted by 236,367-position differential test against `chessops` yielding exactly 0 mismatches. `packages/core/src/position.ts` already correctly delegates king-safety pin checks during legal move generation via `chess.js`.
- **Claim that mirror drift was fixed**: Removed. Mirror evaluation differences are mathematically proven in Z4 to be Stockfish alpha-beta pruning, move ordering, and history heuristic search noise, not a helper or engine bug.

