# Phase 07 — Deferred / Out-of-Scope Items

| Category | Item | Status | Deferred At | Detail |
|----------|------|--------|-------------|--------|
| pre-existing-test | `play.test.ts` "exact stockfish process count: equals pool size while pool is up and 0 after disposePool()" fails on this Windows host | environmental | 2026-12-05 | Asserts live `Get-Process stockfish` count equals pool size / 0. 2 stray `stockfish.exe` processes from prior runs make the count non-zero. Unrelated to Plan 07-04 (server route/cache tests). Not caused by this plan. |
| pre-existing-test | `shutdown.test.ts` "…asserts exit 0, logs, and zero orphan engines" fails with "expected 0 to be +2" | environmental | 2026-12-05 | Same root cause — stray `stockfish.exe` processes on the host. Counts orphan engines after a subprocess server shutdown. Not a code regression. |

Note: `architecture-errors.test.ts` (doc-vs-code error-code guard) WAS failing (27 emitted vs hardcoded 24) because two codes emitted by `@chess/server` (`IMPORT_TOO_LARGE`, `UPSTREAM_AUTH_FAILED`) were missing from `docs/ARCHITECTURE.md`. This was repaired in Plan 07-04 (added both codes to the Server Error Codes table and updated the guard to the accurate count of 27), so it now passes.
