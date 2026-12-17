# Phase 6: Game Review Mode + Sharing (Track B Polish) - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-03
**Phase:** 06-game-review-mode-sharing-track-b-polish
**Areas discussed:** Review Mode Entry & UX, Shareable URL Design, Review Panel Layout + Phase Accuracy & Performance Elo, Navigation & Controls

---

## Review Mode Entry & UX

| Option | Description | Selected |
|--------|-------------|----------|
| Separate `/review/` route | New Next.js route with independent state; board/EvalBar/EvalGraph/MoveList re-mounted | |
| Same page, mode toggle | Keep board/EvalBar/EvalGraph/MoveList/audio live and synchronized; Review as a tab/view | ✓ |
| Modal / bottom sheet | Overlay on current view; hides analysis panel | |

**User's choice:** Same page (no separate `/review/` route). Board, `EvalBar`, `EvalGraph`, `MoveList`, and Web Audio stay live and synchronized.

**Notes:**
- Entry points: **"Start Game Review"** button in `SummaryPanel` (when analysis exists) + **"Review"** view/tab inside the side panel (preserving existing `PRIMARY_TABS` E2E selectors).
- Inside Review Mode: **Coach Card** for active ply — classification badge + `CLASS_SYMBOLS` glyph, win% swing and cp loss, deterministic `coach.ts` explanation, **"Show Best Line"** preview button, **"Retry Mistake"** button on `Inaccuracy`/`Mistake`/`Blunder`/`Missed Win` (integrates with Phase 2 drill mode).

---

## Shareable URL Design

| Option | Description | Selected |
|--------|-------------|----------|
| Query param `?s=<payload>` | Standard URL encoding; hits server logs, length limits | |
| Path `/share/<id>` | Requires server-side DB; couples sharing to backend | |
| Hash `#s=<payload>` | Never hits server; no length limit; log-safe | ✓ |
| lz-string vs custom binary | `lz-string` lazy-loaded for bundle budget; `compressToEncodedURIComponent` | ✓ |

**User's choice:** URL hash `#s=<compressed>` with lazy-loaded `lz-string` (`compressToEncodedURIComponent` / `decompressFromEncodedURIComponent`).

**Notes:**
- Payload `{ v: 1, pgn, ply, ann?, summary? }` — leverages Phase 5's `exportPgnWithAnnotations` (PGN already carries variations, comments, NAGs, `[%cal]`/`[%csl]` annotations).
- Target **< 2000 chars**. Graceful degradation: strip optional `summary` then `evaluations` first; if raw PGN alone > 2000 chars → toast "Game too long for URL — use Download .pgn".
- Validate decoded payloads in `@chess/core` using existing `parsePgn` hardening caps (`INVALID_PGN` / malformed hash → safe non-crashing error banner).
- **"Share Link"** action in header overflow menu + `SummaryPanel` / `ReviewPanel`.
- Add `lz-string` to `@chess/web` `dependencies` for lazy import.

---

## Review Panel Layout + Phase Accuracy & Performance Elo

| Option | Description | Selected |
|--------|-------------|----------|
| Full-screen review view | Replaces board/analysis; separate layout | |
| Dedicated panel in existing side panel | Preserves Phase 5 height-first zero-scroll layout | ✓ |
| Modal / drawer | Overlays; mobile bottom sheet | |

**User's choice:** Dedicated `ReviewPanel` inside existing right-hand side panel — preserve Phase 5's height-first container-query zero-scroll layout across `1280×720`, `1366×768`, `1440×900`, `360×640`.

**Notes:**
- Add **pure deterministic Opening / Middlegame / Endgame phase accuracy** in `@chess/core` (split by material/piece count + ply boundaries).
- Add **Estimated Performance Elo** for White and Black in `@chess/core` (Lichess-style: derive from game accuracy + ACPL + opponent modeling).
- Both displayed in `SummaryPanel` and `ReviewPanel`.
- This extends ROADMAP R10 ("accuracy %") — planner should update ROADMAP/REQUIREMENTS.

---

## Navigation & Controls

| Option | Description | Selected |
|--------|-------------|----------|
| New custom shortcuts | Dedicated review-only keybindings | |
| Reuse existing `m`/`Shift+M` + add `Space` auto-play | `m`/`]` next critical, `Shift+M`/`[` prev critical, `ArrowLeft`/`ArrowRight` step, `Space` play/pause | ✓ |
| Mouse-only controls | Buttons only; no keyboard shortcuts | |

**User's choice:** Reuse existing shortcuts + `Space` auto-play.

**Notes:**
- `m` / `]` = next critical moment, `Shift+M` / `[` = prev critical moment, `ArrowLeft` / `ArrowRight` = step ply (already work via `goToPath`).
- `Space` (only when focus inside Review panel / not typing) toggles **Auto-Play / Pause** with speeds `1×` / `1.5×` / `2×`.
- Progress indicator: "Critical Moment X of Y" / "Ply A / B".
- **Auto-pause** on: board move, Retry Mistake entry, switching away from Review.

---

## the agent's Discretion

- Exact `ReviewPanel` component file structure and Coach Card internal layout.
- Auto-play implementation details (interval/timing mechanism, pause/resume state).
- URL payload compression details beyond locked fields (e.g., whether to include per-position evaluations in `summary`).
- Phase accuracy algorithm: exact material thresholds / ply boundaries for Opening/Middlegame/Endgame.
- Performance Elo formula: Lichess-style derivation from accuracy/ACPL or custom.
- "Share Link" button styling/placement within existing overflow menu and panels.

---

## Deferred Ideas

- Server-side share pages / database-backed slugs — Phase 3 (cloud engine / auth territory).
- QR code generation for share links — future polish.
- Per-position evaluations in share URL (too large for < 2000 chars) — out of scope.
- Video export / PGN diagram images of review — future.
- Custom share slugs or branded share pages — out of scope.
- Cloud-synced share links with server persistence — Phase 3.