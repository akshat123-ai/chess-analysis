---
phase: 06
review: 06-REVIEW.md
titles: json
findings:
  - id: CR-01
    severity: critical
    disposition: fixed
    title: "Phase Accuracy — classifyMove does not populate fenBefore, breaking phase detection"
  - id: CR-02
    severity: critical
    disposition: fixed
    title: "loadFromShareHash drops payload.summary — shared links never restore analysis summary"
  - id: CR-03
    severity: critical
    disposition: fixed
    title: "loadFromShareHash hardcodes ply clamp at 100 — long games land at wrong ply"
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "Async IndexedDB hydration in loadPgn may overwrite payload.ann and reset summary"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "setTimeout in loadFromShareHash has no cleanup — potential memory leak / stale navigation"
  - id: WR-03
    severity: warning
    disposition: fixed
    title: "ReviewPanel auto-play effect dependencies may cause double-interval on rapid state updates"
  - id: WR-04
    severity: warning
    disposition: skipped
    title: "MoveList keyboard handler reads reviewMode via getState() — bypasses React reactivity, but correct for event handler"
  - id: WR-05
    severity: warning
    disposition: fixed
    title: "share.ts parseSharePayload catches all errors from dynamic import and returns null — masks real module failures"
  - id: WR-06
    severity: warning
    disposition: fixed
    title: "summary.ts imports unused calculateMaterial — dead import"
  - id: IN-01
    severity: info
    disposition: skipped
    title: "Toast \"Undo\" label in ReviewPanel and SummaryPanel is misleading — doesn't undo clipboard copy"
  - id: IN-02
    severity: info
    disposition: skipped
    title: "ReviewPanel criticalIndex computation returns 0 when no critical moments exist — guarded by render condition"
  - id: IN-03
    severity: info
    disposition: skipped
    title: "ReviewPanel auto-play speed map uses magic numbers — consider constants"
  - id: IN-04
    severity: info
    disposition: skipped
    title: "buildShareUrlWithDegradation SSR prefix logic — empty string on server, correct for relative URLs"
open: 0
total: 13
recorded: 2026-12-04T15:10:00.000Z
---

# Phase 06: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| CR-01 | critical | fixed | c3e44f0 — classifyMove return now carries `fenBefore: input.fenBefore`; core classification tests 34/34, typecheck green |
| CR-02 | critical | fixed | c3e44f0 — loadFromShareHash restores `payload.summary` after loadPgn; hydration guard (WR-01) prevents clobber |
| CR-03 | critical | fixed | c3e44f0 — ply clamped to actual mainline depth (tree walk) instead of hardcoded 100 |
| WR-01 | warning | fixed | c3e44f0 — `_loadingFromShareHash` store flag; IndexedDB hydration skipped while share payload is authoritative |
| WR-02 | warning | fixed | c3e44f0 — timeout id tracked in `loadFromShareHashTimeout`, cleared at loadPgn start |
| WR-03 | warning | fixed | c3e44f0 — reviewer's suggested fix (drop currentPly from deps) broke the re-scheduling loop — E2E caught it (2 failures); corrected variant applied: fresh `getState()` read inside the timeout AND per-ply dependency restored, E2E 35/35 green |
| WR-04 | warning | skipped | No change — reviewer's own disposition: "No fix needed; this is the correct pattern for reading store state in event callbacks" |
| WR-05 | warning | fixed | c3e44f0 — catch narrowed; non-decompression failures re-thrown |
| WR-06 | warning | fixed | c3e44f0 — unused `calculateMaterial` import removed |
| IN-01 | info | skipped | Declined — the "Link copied" + Undo toast is the locked UAT-verified contract (Phase 06 UAT test 6, commit ade29d1); changing the label would regress accepted behavior |
| IN-02 | info | skipped | No action — render is guarded by `criticalPlies.length > 0`; reviewer: "No bug" |
| IN-03 | info | skipped | Accepted as-is — local 3-entry speed map, self-documenting at point of use |
| IN-04 | info | skipped | No action — reviewer: "No issue"; relative-URL-on-SSR intent noted in review record |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved.
Re-running the gate keeps every row it can.
