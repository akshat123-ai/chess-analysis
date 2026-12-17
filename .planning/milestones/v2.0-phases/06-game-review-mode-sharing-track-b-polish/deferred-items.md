# Phase 06 — Deferred Items

## Out-of-scope discoveries (logged, not fixed per scope boundary)

### 1. Pre-existing lint error in chessStore.ts (found during 06-05 Task 2 verification)
- **File:** `apps/web/src/store/chessStore.ts:578`
- **Issue:** `@typescript-eslint/no-explicit-any` — `ann: state.annotations.annotationsByFen as any` in `buildShareUrl`
- **Origin:** Pre-existing at base commit 41d2b15 (introduced by 06-01/06-03 share module work, committed before 06-05 started)
- **Why deferred:** chessStore.ts is not in 06-05's allowed file set (06-05 scope: SummaryPanel.tsx, page.tsx, MoveList.tsx, summaryPanel.test.tsx). Parallel 06-04 plan also shares the store file. Fix belongs to a store-owning plan or a lint-cleanup pass.
- **Impact:** `pnpm lint` exits 1 with this single error; all 06-05 files are lint-clean. Typecheck and all 287 web unit tests pass.
  status: acknowledged
