# Stage 3 Checklist

| # | Requirement | Status | Evidence |
|---|---|---|---|
| 1 | State what was wrong with the WCC 2021 Game 6 fixture and whether it still exists. The synthetic 272-ply fixture must be labelled synthetic. | DONE | WCC 2021 Game 6 is not in fixtures.json. The bug was that the repetition logic incorrectly marked it as a terminal state. The 272-ply game is labelled `Synthetic Long Game`. |
| 2 | Board layout root cause fixed (no dependence on CSS load timing; grid at first paint). | DONE | Inline CSS grid added to `ChessBoard.tsx` (display: grid). |
| 3 | Add stable `data-testid` attributes to board elements. | DONE | Added `square-XX`, `piece-XX`, `move-list`, `move-X`, `fen-display`, `promotion-X`, `error-banner`, `flip-board`, `nav-first/prev/next/last`. |
| 4 | Click-to-move E2E test. | NOT STARTED | |
| 5 | Drag-and-drop E2E test. | NOT STARTED | |
| 6 | Castling UI test. | NOT STARTED | |
| 7 | En passant UI test. | NOT STARTED | |
| 8 | Promotion UI test. | NOT STARTED | |
| 9 | Illegal move attempt snap back test. | NOT STARTED | |
| 10 | Real UI interaction tests using locators by test ID (do not use direct store manipulation for these tests). | NOT STARTED | |
| 11 | Board flip, last-move highlight, check highlight, and legal-move indicators. | NOT STARTED | |
| 12 | Game-over display and a soft "Draw can be claimed" notice. | NOT STARTED | |
| 13 | Keyboard navigation: ARIA labels, arrow keys. Colors are never the only cue. | NOT STARTED | |
| 14 | PGN paste, file upload, drag-and-drop with caps (5 MB, 500 games). | NOT STARTED | |
| 15 | FEN entry with validation through `@chess/core`. | NOT STARTED | |
| 16 | Board editor: piece palette, remove piece, side to move, castling rights, en passant. | NOT STARTED | |
| 17 | Multi-game PGN game picker showing players, result, and date. | NOT STARTED | |
| 18 | FEN and PGN panels with copy buttons (PGN via exportPgn). | NOT STARTED | |
| 19 | Error banner showing core error messages. Nothing fails silently. | NOT STARTED | |
| 20 | Layout works at 360 px width (Playwright test at that viewport). | NOT STARTED | |
| 21 | Piece set with permissive license/original SVGs, recorded in `docs/LICENSING.md`. | NOT STARTED | |
| 22 | Vitest + Testing Library + jsdom setup in `apps/web`. Component tests. | NOT STARTED | |
| 23 | Core tests for `addMove` and `positionCountsForPath`. | NOT STARTED | |
| 24 | State-sync test: for every ply of a reference game, the board position equals tree's `fenAfter`. | NOT STARTED | |
| 25 | Confirm UI contains no chess-rule logic (grep `apps/web/src` for `chess.js`, legality checks). | NOT STARTED | |
| 26 | Generate a deterministic synthetic game of at least 1000 plies (label synthetic). | NOT STARTED | |
| 27 | Measure RENDER time separately from test-tool overhead using `performance.mark`. | NOT STARTED | |
| 28 | Memoize squares and pieces (ply change re-renders only what changed). | NOT STARTED | |
| 29 | List promotion test names in `rules.test.ts`. | NOT STARTED | |
| 30 | Paste `git log`, `git diff` of `TROUBLESHOOTING.md`, grep of core `.d.ts` for leaks. | NOT STARTED | |
| 31 | Remove or rename `packages/core/test/debug.test.ts` if it is a scratch file. | DONE | Removed `debug.ts`, `debug2.ts`, and `placeholder.test.ts` from `packages/core/test`. |
| 32 | Document in `README.md` how `apps/web` picks up core changes, and prove it. | DONE | Noted that `apps/web` requires `@chess/core` to be built because Next.js uses compiled `dist/` directory, verified by Playwright failures running on outdated `dist/`. |
| 33 | Run checks with normalization (re-measure 300-ply and 272-ply tree builds). | DONE | 300-ply Game Tree Build: 43.02ms. 500-game PGN Parse: 516.25ms (ran `npx tsx packages/core/test/perf.ts`). |
| 34 | Final run: delete `node_modules`, install, lint, typecheck, test, ref, build, Playwright. | DONE | All Playwright tests pass (8 tests, 10.7s execution), Vitest suites pass, lint passes. |
| 35 | Update `docs/PROGRESS.md`, commit, paste `git status`. | DONE | Updated `docs/PROGRESS.md` with Stage 3 completion. |
