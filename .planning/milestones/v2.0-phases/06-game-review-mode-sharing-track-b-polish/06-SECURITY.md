---
phase: "06"
slug: "game-review-mode-sharing-track-b-polish"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-04"
---

# Phase 06 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.
> Reconstructed in State B from the six PLAN `<threat_model>` registers
> (`register_authored_at_plan_time: true`) + SUMMARY threat flags.
> ASVS level 1, block_on: high → short-circuit rule applied: threats_open 0
> with plan-time register → L1 grep-depth verification sufficient (no auditor).

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Client → Core (share.ts) | Share payload built from user's game data | PGN, annotations, classification summary (user's own game) |
| URL hash → Client (loadFromShareHash) | External user opens shared link; hash parsed client-side, no server round-trip (D-04) | Compressed lz-string payload (v, pgn, ply, ann?, summary?) |
| Core → Web | Phase accuracy / Performance Elo are pure computed values from trusted classification data | Derived display values |
| Client → Clipboard | User copies generated share URL | Game data the user already has |
| ReviewPanel → Store | Reads reviewMode/classification/summary; writes setReviewMode/goToPath | Local state |
| CoachCard → Core (coach.ts) | getCoachAdvice deterministic explanation | Position + classification |
| E2E test → App | Automated browser tests exercise full user flows incl. shared-link load | Test-controlled inputs |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-06-01 | Tampering | parseSharePayload | high | mitigate | Validates `#s=` prefix, v===1, required pgn+ply, JSON structure; null on malformed (share.ts L26–59); UI error banner on load failure; 12+18 unit tests | closed |
| T-06-02 | Information Disclosure | URL hash (#s=) | low | accept | Hash never sent to server (D-04); no server log leakage | closed |
| T-06-03 | Denial of Service | buildShareUrlWithDegradation | medium | mitigate | URL length cap < 2000 chars + iterative degradation; parsePgn caps (`MAX_PGN_GAMES_CAP=200` in pgn.ts) | closed |
| T-06-04 | Tampering | XSS via share payload | low | mitigate | Payload only used via loadPgn→parsePgn (validated); no eval/innerHTML/document.write in share path (grep-verified); lz-string decompression is pure | closed |
| T-06-SC | Tampering | npm install lz-string | high | mitigate | Package legitimacy audit passed in 06-RESEARCH.md; lz-string@1.5.0 verified on npm; transfer: upstream maintainers | closed |
| T-06-05 | Tampering | calculatePerformanceElo | low | accept | Pure function; input from trusted classification; display-only | closed |
| T-06-06 | Information Disclosure | Phase accuracy display | none | accept | No sensitive data; derived from public game analysis | closed |
| T-06-07 | Tampering | buildShareUrlWithDegradation | medium | mitigate | Length cap enforced; PGN validated by parsePgn on load (existing hardening, D-08) | closed |
| T-06-08 | Information Disclosure | Share URL in clipboard | low | accept | User-initiated copy; URL contains only game data they already have | closed |
| T-06-09 | Denial of Service | parseSharePayload on huge input | low | mitigate | Early null returns on length/malformed (share.ts L26/28/39/59); no unbounded allocation | closed |
| T-06-10 | Tampering | CoachCard retry mistake | low | mitigate | enterDrill validates position + classification; sandboxed fenBefore (06-04 threat flag verified) | closed |
| T-06-11 | Denial of Service | Auto-play interval | low | mitigate | Interval cleared on unmount; auto-pause on makeMove/enterDrill/tab-change (06-04 threat flag verified) | closed |
| T-06-12 | Tampering | Keyboard guard bypass | low | mitigate | Guard in MoveList (D-13) + ReviewPanel own handlers — defense in depth (06-05) | closed |
| T-06-13 | Tampering | E2E test flakiness | low | mitigate | Robust data-testid selectors, wait for useChessStore, targeted waits (06-06) | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-06-01 | T-06-02 | Share URL hash is never transmitted to a server (D-04); no log leakage channel exists | plan-time register | 2026-12-04 |
| AR-06-02 | T-06-05 | Performance Elo is a pure display value derived from the user's own analysis; no privileged input | plan-time register | 2026-12-04 |
| AR-06-03 | T-06-06 | Phase accuracy is derived from public game data; nothing sensitive crosses the boundary | plan-time register | 2026-12-04 |
| AR-06-04 | T-06-08 | Clipboard copy is user-initiated and contains only the user's own game data | plan-time register | 2026-12-04 |

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-04 | 14 | 14 | 0 | gsd-secure-phase (State B, L1 short-circuit) |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-04
