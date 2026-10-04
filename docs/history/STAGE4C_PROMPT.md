**E7. Native vs WASM agreement.** Run the mate and tactic fixtures through both adapters at the same depth. If WASM cannot run under Node, run it in a real browser through Playwright. Paste a table: fixture, native best move and eval, WASM best move and eval, agree yes or no. Sign must agree on all fixtures. Best move must agree on mate and tactic fixtures.

**E8. Web debug panel.** A Vitest + Testing Library test for the panel's loading, result, and error states (mock the server). The web hook must call the server for native analysis and the worker for WASM.

**E9. Real performance measurements.** Do not use "one depth-15 run on the start position". Use a fixed set of at least 20 positions taken from a real reference game (opening, middlegame, endgame). Report positions per second and total time at depth 12 and depth 16, for pool sizes 1, 2, and 4, plus at least two Threads values and two Hash values, with the machine's CPU core count and RAM. Put the table in `docs/ENGINE.md` and pick laptop defaults with a short justification.

**E10. Provenance.** In `docs/ENGINE.md` record: the Stockfish version actually downloaded, the exact download URL and asset name, and the SHA-256 and where it came from (official release page, not computed on a random download). Show that `pnpm engine:download` rejects a file with a wrong checksum (a test or a demo with a tampered hash, with output). Record the `stockfish` npm package version, the build variant used (single vs multi-thread, lite vs full), its license, and whether the build needs COOP/COEP headers (and what you configured). Confirm the binary is not committed (`git ls-files engines`).

**E11. Robustness.** Run the full engine and server suites twice in a row and paste both summaries to show no flakiness. After the runs, paste `Get-Process *stockfish*` (expect empty). Confirm every spawn uses `child_process.spawn` with an argument array, and paste the grep for `exec(` and template-string spawns (expect none). Confirm the paths with a space (`d:\app\chess engine`) work.

**E12. Clean run and commit.** Delete all `node_modules`, `pnpm install --frozen-lockfile`, then `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:ref`, `pnpm build`. Paste the tail of each and the test counts per package. Update `docs/PROGRESS.md` (Stage 4: what changed, why, tested, remaining, limitations) and `.env.example`. Commit as `feat(engine): server-side pool, UCI normalization, adapters, tests`. Paste `git status` (clean) and `git log --oneline`. No remote; do not push.

**Rules**
- Fix root causes. Do not skip or loosen a test to make it pass. If an item is BLOCKED, say exactly why.
- If real Stockfish is not present, say so plainly, do not fake output, and mark dependent items NOT DONE.
- `@chess/core` is the single source of truth. The web app contains no chess logic, no engine code, and no process spawning. All evals are White-perspective, converted in ONE place (the shared UCI parsing code).
- Do not touch Stage 3 items in this stage.

**Output report (required)**
1. `docs/STAGE4C_CHECKLIST.md` pasted in full (all rows E1 to E12)
2. Files changed
3. Bugs found and fixed
4. Performance table
5. Known limitations
6. Confirmation that Stage 5 (analysis pipeline) can start, or a list of what still blocks it
