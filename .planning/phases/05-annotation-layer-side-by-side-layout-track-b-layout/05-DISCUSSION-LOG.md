# Phase 5: Annotation Layer + Side-by-Side Layout (Track B Layout) - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-11-30
**Phase:** 05-Annotation Layer + Side-by-Side Layout (Track B Layout)
**Areas discussed:** Scope selection, Layout geometry, Mobile layout, Interactive variation editing, Annotation scoping/shapes/comments/PGN, Show Threat

---

## Scope Selection

The user answered the opening multi-select with an explicit expanded scope:

1. Keep the existing responsive container-query board layout intact; do not replace it with a rigid 70/30 split that causes vertical scrolling or re-clips `player-strip-top`. Keep zero vertical page scroll on desktop and mobile.
2. Interactive variation editing in `@chess/core` + `MoveList`: promote to mainline, promote up one level, delete variation / truncate from a node.
3. Move comments, NAGs, and annotated PGN export: comments and standard NAGs (`!`, `?`, `!!`, `??`, `!?`, `?!`), serialize `[%cal]`/`[%csl]` plus right-click circles/rings, variations, and comments into valid PGN; Copy PGN / Download `.pgn`.
4. Bonus Show Threat toggle in `MoveArrowsLegend`, showing the opponent's immediate strongest threat when an evaluation exists.

**Notes:** Variation editing, comments/NAGs, and Show Threat are additions beyond ROADMAP R8/R9; they are locked into Phase 5 by user instruction and flagged as a scope delta in CONTEXT.md.

---

## Layout Geometry

| Option | Description | Selected |
|--------|-------------|----------|
| Height-first, 70/30 aspirational | Keep container-query sizing + 444–480px clamp; zero scroll is the hard requirement | ✓ |
| 70/30 at ≥1440×900 | Literal ratio only on tall desktops | |
| Literal 70/30 ≥1280 | Force ratio, accepting clipping or scroll | |

**User's choice:** Height-first, 70/30 aspirational.
**Notes:** At 1280×720 a height-capped square board is ~500px and the panel ~444px (~53/47); a literal 70/30 would force scrolling and contradict the user's constraint.

---

## Mobile Layout

| Option | Description | Selected |
|--------|-------------|----------|
| Keep stacked board + tabs | Square board on top, existing tab bar, fixed MoveList strip, internal panel scrolling | ✓ |
| One-at-a-time tabs | Bottom segmented Board/Analysis control | |
| Collapsible bottom sheet | Analysis slides over a pinned board | |

**User's choice:** Keep stacked board + tabs.
**Notes:** Zero page scroll and existing store-based view sync are preserved.

---

## Interactive Variation Editing

### Promote-up semantics

| Option | Description | Selected |
|--------|-------------|----------|
| Reparent one level shallower | Branch becomes a sibling of its parent, carrying its subtree | ✓ |
| Raise priority one slot | Swap order with the sibling above; depth unchanged | |
| Jump straight to mainline | Same as promote-to-mainline from any depth | |

**User's choice:** Reparent one level shallower.
**Notes:** Promote to mainline = become first child at the current divergence.

### Destructive safety

| Option | Description | Selected |
|--------|-------------|----------|
| Confirm + undo toast | Confirm popover, then 5–8s undo restoring the tree snapshot | ✓ |
| Undo only | Immediate action, toast recovery | |
| Confirm only | Blocking dialog, no undo | |
| Immediate, no safety | No guard | |

**User's choice:** Confirm + undo toast.
**Notes:** Promotions are non-destructive and execute instantly.

### Edit UX placement

| Option | Description | Selected |
|--------|-------------|----------|
| Context menu on move | Right-click/long-press menu | |
| Inline hover icons | Per-move hover action icons | |
| Menu + selected-move kebab | Context menu plus kebab on selected move | ✓ |
| Selection toolbar | Single toolbar for the selected move | |

**User's choice:** Menu + selected-move kebab.
**Notes:** Keyboard access via `Shift+F10` / Menu key.

---

## Annotation Scoping, Shapes, Comments & PGN

### Annotation scoping

| Option | Description | Selected |
|--------|-------------|----------|
| Per position (FEN key) | Drawings follow the position; transpositions share | ✓ |
| Per move node (path key) | Drawings tied to exact path | |
| Per game (current) | One global set for the whole game | |

**User's choice:** Per position (FEN key).
**Notes:** Export attaches annotations to the move entering that FEN.

### Shapes

| Option | Description | Selected |
|--------|-------------|----------|
| Arrows + rings + squares | Right-drag arrow, right-click ring, Shift+right-click square | ✓ |
| Arrows + rings only | Defer square markers | |
| Explicit tool palette | Arrow/circle/square/eraser selector | |

**User's choice:** Arrows + rings + squares.
**Notes:** All highlights export as `[%csl]`; ring vs square styling stays local.

### Comment/NAG editing

| Option | Description | Selected |
|--------|-------------|----------|
| Selected-move inspector | Compact inspector below MoveList | ✓ (with refinement) |
| Annotations tab | New side-panel tab | |
| Inline in MoveList | Click-to-edit inline | |
| Context-menu modals | Modal from context menu | |

**User's choice:** Selected-move inspector, kept collapsed to a single compact bar (Comment button + six NAG chips) when empty; expands the textarea only when clicked or when the selected move already has a comment, so Move History keeps plenty of rows at 1366×768.
**Notes:** Preserve Move History row count on short laptop screens.

### PGN export

| Option | Description | Selected |
|--------|-------------|----------|
| Lichess tags + round-trip | `[%cal]`/`[%csl]`, `$1..$6`, variations; Copy + Download; import parses tags | ✓ |
| Lichess tags, no import | Export only | |
| Human-readable only | Non-interoperable text | |
| Both formats | Tags plus readable suffix | |

**User's choice:** Lichess tags + round-trip.
**Notes:** Copy PGN + Download `.pgn` in header More menu and MoveList toolbar.

---

## Show Threat

### Threat source

| Option | Description | Selected |
|--------|-------------|----------|
| Opponent reply from PV | `pv[1]` as the red Threat arrow | ✓ |
| Side-to-move best move | `pv[0]`, suppressed when it duplicates Best | |
| Context-aware both | `pv[0]` or `pv[1]` depending on Best visibility | |
| Null-move search | Separate search on a null-move position | |

**User's choice:** Opponent reply from PV.
**Notes:** No new engine call; hidden when PV has fewer than two moves.

### Threat toggle

| Option | Description | Selected |
|--------|-------------|----------|
| Off by default, persisted | `chess.showThreat` in localStorage | ✓ |
| On by default, persisted | Visible whenever eval exists | |
| Off, session-only | Resets each session | |
| On, session-only | Visible by default, resets | |

**User's choice:** Off by default, persisted.
**Notes:** Danger-token red arrow with `Threat: <SAN>` label.

---

## the agent's Discretion

- Core function names/signatures and file placement for tree mutations and annotation/PGN helpers.
- Undo snapshot shape, toast implementation, and shortcut letters beyond `Shift+F10`.
- Context-menu implementation and store slice organization.
- IndexedDB schema versioning/migration mechanics.
- PGN filename convention and exact button styling.
- Test file split and whether to extend `phase2-full-flow.spec.ts`.

## Deferred Ideas

- Shareable/compressed URLs and URL-encoded annotations — Phase 6 (R11).
- Explicit drawing tool palette.
- Full numeric NAG set beyond the six requested.
- Server-side/cross-device annotation sync.
- Mobile one-at-a-time views or bottom sheet.
- Literal 70/30 at short heights.
- Null-move threat search.
- Non-Lichess annotation import dialects.
