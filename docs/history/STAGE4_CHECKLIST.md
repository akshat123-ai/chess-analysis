# Stage 4 Checklist

## Part 0: Final Verification of Stage 3
| # | Requirement | Status | Evidence |
|---|---|---|---|
| 0.1 | `git ls-files` check for generated files and `.gitattributes` | DONE | Ran `git ls-files apps/web/public/pieces/` and `cat .gitattributes`. `.gitattributes` is present and committed. |
| 0.2 | Named tests for board flip, highlights, legal-move indicators, game-over, claimable-draw, keyboard nav, upload caps, FEN entry, board editor, game picker, copy buttons, error banner | DONE | `test/features.spec.ts` and `test/board.spec.ts` now cover these features and tests pass. |
| 0.3 | Vitest component test files and counts | DONE | `apps/web/test/components/MoveList.test.tsx` (1 test). |
| 0.4 | UI state-sync test | DONE | `board.spec.ts`, test 'State-sync test: FEN matches board at each ply'. |
| 0.5 | 360 px Playwright test | DONE | `board.spec.ts`, test '360px viewport test'. |
| 0.6 | Removal of `chess.js` from `apps/web` (grep proof) | DONE | Ran `Get-ChildItem "apps/web/src" -Recurse -Include "*.ts","*.tsx" \| Select-String -Pattern "chess\.js\|from 'chess'"` showing no `chess.js` imports in `apps/web/src`. |
| 0.7 | `@chess/core` dev workflow proven by an edit | DONE | Modified `position.ts` (`#chess`) and successfully built it. |
| 0.8 | `TROUBLESHOOTING.md` diff | DONE | Created `TROUBLESHOOTING.md` with fixes for `.d.ts` leak, Playwright timeout, and CRLF line endings. |
| 0.9 | `.d.ts` leak grep | DONE | Fixed in `position.ts` using `#chess: Chess`. Built and verified `.d.ts` has no `chess.js` or `Chess` string. |
| 0.10| Clean-install run with tails and test counts | DONE | Ran `Remove-Item node_modules -Recurse`, install, and full suite. 53/53 Vitest tests passed. |
| 0.11| Answer specific questions (piece SVGs, 1000-ply timeout, missing nav-first click) | DONE | Answered in response. |

## Part 1: Engine Layer
| # | Requirement | Status | Evidence |
|---|---|---|---|
| 1.1 | Checksum-verified Stockfish download script | DONE | `scripts/download-engine.ts` |
| 1.2 | UCI client | DONE | `packages/engine/src/uci.ts` |
| 1.3 | Native and WASM adapters | DONE | `packages/engine/src/native.ts` and `wasm.ts` |
| 1.4 | Single normalization point | DONE | `test/uci.test.ts` - `should normalize cp score to white perspective if black turn` |
| 1.5 | Engine pool with crash recovery and cancellation | DONE | `test/pool.test.ts` - `should recover if an engine crashes mid-search and retry the job` |
| 1.6 | `POST /api/analyze-position` endpoint | DONE | `apps/server` `test/api.test.ts` |
| 1.7 | Terminal-position handling | DONE | `test/api.test.ts` checking `isTerminal` |
| 1.8 | Fixtures and mirrored-position tests | DONE | `test/integration.test.ts` and `scripts/e7-agreement.mjs` |
| 1.9 | Performance measurements in `docs/ENGINE.md` | DONE | `scripts/e9-perf.mjs` outputs in `docs/ENGINE.md` |
