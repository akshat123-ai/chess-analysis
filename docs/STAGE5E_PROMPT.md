Do the following in order, and put raw pasted command output (no descriptions) in one flat file, `docs/STAGE5E_EVIDENCE.md`. Do not recreate or delete any test. Earlier reports of "19 core tests" and "35 engine tests" were wrong: all test files exist on disk and in git.

A1. Run each of these and paste the complete verbose output (every file, every test name, the totals):
`pnpm --filter @chess/core exec vitest run --reporter=verbose`
`pnpm --filter @chess/engine exec vitest run --reporter=verbose`
`pnpm --filter @chess/server exec vitest run --reporter=verbose`
`pnpm --filter @chess/web exec vitest run --reporter=verbose`
Then kill any dev server on port 3000 and run `pnpm --filter @chess/web exec playwright test --reporter=list`. End with a table: package, test files, passed, failed, skipped. If a test fails or is skipped, fix the cause, not the test.

A2. Create `scripts/check-test-counts.mjs` and a committed `test-baseline.json` using the counts from A1. Run it at the end of `pnpm test`. It must fail if any package's count falls below its baseline. Show a passing run and a failing demo (move a test file away temporarily, then restore it).

A3. Commit 98ccbc8 tracks `engines_temp/`, `temp_engines_clean/` and many log files (`test.log`, `tests.log`, `pool_test.log`, `test_ref.log`, `test_sf.txt`, `test.txt`, `tests_f2.log`, `web_test1.log`, `web_test2.log`, `web_tests.log`). Add them to `.gitignore`, `git rm -r --cached` them, delete them, and paste `git ls-files` afterward.

A4. Explain what the uncommitted change in `packages/engine/src/pool.ts` does and which test covers it (add one if none). Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` and paste the tails. Run `Get-Process *stockfish*` after the engine and server suites. Commit as `chore(tests): verify counts, add count guard, remove tracked junk`. Paste `git status` and `git log --oneline -3`. No remote; do not push.

Reply with the contents of `docs/STAGE5E_EVIDENCE.md`, then one line per item you could not complete and why.
