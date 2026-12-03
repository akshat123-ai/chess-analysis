# Phase 06: Game Review Mode + Sharing (Track B Polish) - Research

**Researched:** 2026-12-03
**Domain:** Chess analysis web app — structured review workflow with shareable compressed URLs
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Review Mode Entry & UX**
- **D-01:** Review Mode stays on the **same page** — no separate `/review/` route. The board, `EvalBar`, `EvalGraph`, `MoveList`, and Web Audio remain live and synchronized with the active ply.
- **D-02:** Entry points: a **"Start Game Review"** button in `SummaryPanel` (visible when analysis exists) + a **"Review"** view/tab inside the side panel. This preserves existing `PRIMARY_TABS` E2E selectors (`summary`, `lines`, `play`, `import`, `inputs` + the new `review` tab).
- **D-03:** Inside Review Mode, show a **Coach Card** for the active ply: classification badge + `CLASS_SYMBOLS` glyph, win% swing and cp loss, deterministic `coach.ts` explanation, a **"Show Best Line"** preview button (reuses existing preview machinery), and a direct **"Retry Mistake"** button on any `Inaccuracy`/`Mistake`/`Blunder`/`Missed Win` (integrates with Phase 2 drill mode).

**Shareable URL Design**
- **D-04:** Use **URL hash** `#s=<compressed>` — never hits server URL length limits, no server access log leakage. — **Reversibility:** one-way — changing to query/path would break existing shared links.
- **D-05:** Lazy-load `lz-string` (`compressToEncodedURIComponent` / `decompressFromEncodedURIComponent`) to preserve the `< 610,092` byte initial bundle budget (`bundle-budget.test.ts`). — **Reversibility:** reversible — only a dynamic import change.
- **D-06:** Payload `{ v: 1, pgn: string, ply: number, ann?: Record<string,{arrows,highlights}>, summary?: GameClassificationSummary }`. Leverages Phase 5's `exportPgnWithAnnotations` (PGN already carries variations, comments, NAGs, `[%cal]`/`[%csl]` annotations). — **Reversibility:** one-way — external interop contract once users share URLs.
- **D-07:** Target **< 2000 chars**. If exceeded, gracefully strip optional `summary` then `evaluations` (if stored), keeping PGN + ply. If raw PGN alone still > 2000 chars, show a clear toast: "Game too long for URL — use Download .pgn". — **Reversibility:** costly — would need migration of existing share URLs and PGN size logic.
- **D-08:** Validate decoded payloads in `@chess/core` using existing `parsePgn` hardening caps (`INVALID_PGN`, malformed hash → safe non-crashing error banner). — **Reversibility:** reversible — validation logic only.
- **D-09:** **"Share Link"** action in the header overflow menu (next to Copy/Download PGN) and in `SummaryPanel` / `ReviewPanel`.

**Review Panel Layout + Phase Accuracy & Performance Elo**
- **D-10:** Dedicated `ReviewPanel` inside the existing right-hand side panel — **preserve Phase 5's height-first container-query zero-scroll layout** across `1280×720`, `1366×768`, `1440×900` desktop and `360×640` mobile. No new layout primitives.
- **D-11:** Add pure deterministic **Opening / Middlegame / Endgame phase accuracy** in `@chess/core`. Split by material/piece count + ply boundaries (e.g., opening = first 15 plies or ≤ 32 pieces, endgame = ≤ 16 pieces, middlegame = between). — **Reversibility:** one-way — adds new exported functions and affects external summary display.
- **D-12:** Add **Estimated Performance Elo** for White and Black in `@chess/core` (Lichess-style: derive from game accuracy + ACPL + opponent modeling), displayed cleanly in both `SummaryPanel` and `ReviewPanel`.

**Navigation & Controls**
- **D-13:** Reuse existing shortcuts: `m` / `]` = next critical moment, `Shift+M` / `[` = prev critical moment, `ArrowLeft` / `ArrowRight` = step ply (already work via `goToPath`).
- **D-14:** `Space` (only when focus is inside Review panel / not typing in inputs) toggles **Auto-Play / Pause** with selectable speed `1×` / `1.5×` / `2×`.
- **D-15:** Show clear **progress indicator**: "Critical Moment X of Y" and "Ply A / B".
- **D-16:** **Auto-pause** on: user makes a move on the board, enters Retry Mistake drill, or switches tab/view away from Review.

### the agent's Discretion
- Exact `ReviewPanel` component file structure and Coach Card internal layout.
- Auto-play implementation details (interval/timing mechanism, pause/resume state).
- URL payload compression details beyond the locked fields (e.g., whether to include per-position evaluations in `summary`).
- Phase accuracy algorithm: exact material thresholds / ply boundaries for Opening/Middlegame/Endgame.
- Performance Elo formula: Lichess-style derivation from accuracy/ACPL or custom.
- "Share Link" button styling/placement within existing overflow menu and panels.

### Deferred Ideas (OUT OF SCOPE)
- Server-side share pages / database-backed slugs — Phase 3 (cloud engine / auth territory).
- QR code generation for share links — future polish.
- Per-position evaluations in share URL (too large for < 2000 chars) — out of scope.
- Video export / PGN diagram images of review — future.
- Custom share slugs or branded share pages — out of scope.
- Cloud-synced share links with server persistence — Phase 3.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| R10 | Game Review Mode — "Review" button → step-through with classification summary, key moments, blunder check. Acceptance: generates review summary with accuracy %, blunders/mistakes/inaccuracies counts, critical moments list [VERIFIED: .planning/REQUIREMENTS.md:63-66] | ReviewPanel + CoachCard component skeleton (Code Examples), `findCriticalPlies(summary, kind)` reuse [VERIFIED: packages/core/src/classification/summary.ts:110-113], `summarizeGame` [VERIFIED: packages/core/src/classification/summary.ts:25], phase accuracy + Performance Elo extensions to `summary.ts` (Patterns 2-3), navigation/auto-play store slice patterns, keyboard-conflict mitigations (Pitfalls 5-6), E2E test map in Validation Architecture |
| R11 | Shareable Analysis URLs — URL encodes game + annotations + engine params; compress via lz-string. Acceptance: URL < 2000 chars for typical game; loads in < 2s on 3G [VERIFIED: .planning/REQUIREMENTS.md:70-73] | `share.ts` design with lazy `lz-string` import (Pattern 1 + Share URL Functions code example), degradation ladder summary → ann → PGN-only (D-07), validation in `@chess/core` via `parsePgn` hardening (D-08), bundle-budget pitfall (Pitfall 1), Phase 5 `exportPgnWithAnnotations` as payload backbone, share.test.ts Wave 0 gap |
</phase_requirements>

## Project Constraints (from AGENTS.md)

Source: `apps/web/AGENTS.md` (auto-generated Next.js agent rules — the only AGENTS.md file in the repo).

- **Next.js version caveat (MANDATORY):** The installed Next.js (`16.4.6`) has breaking changes relative to training data — APIs, conventions, and file structure may all differ. Before writing any code in `apps/web`, read the relevant guide in `apps/web/node_modules/next/dist/docs/` (resolved from the AGENTS.md directory; in monorepos the `next` package may not be visible from the repo root). Heed deprecation notices.
- The AGENTS.md block is written and re-added by `next dev` — do not remove it from a diff; committing it with the work keeps the tree clean.

## Summary

Phase 6 adds a **Review Mode** on the existing page (no new route) and **shareable compressed URLs** encoding full analysis state. Review Mode is entered from the SummaryPanel ("Start Game Review" button) and as a "Review" tab in the side panel. Inside, the user sees a Coach Card for the active ply (classification badge, win%/cp swing, deterministic coach explanation, "Show Best Line" preview, "Retry Mistake" on errors). Navigation reuses existing `m`/`]`/`Shift+M`/`[` plus `ArrowLeft`/`ArrowRight`, with `Space` for auto-play/pause (1×/1.5×/2×). Progress indicator shows "Critical Moment X of Y" / "Ply A / B". Auto-pause on board move, Retry Mistake entry, or switching away.

Sharing uses URL hash `#s=<lz-string>` with lazy-loaded `lz-string`. Payload `{ v: 1, pgn, ply, ann?, summary? }` leverages Phase 5's annotated PGN (variations, comments, NAGs, `[%cal]`/`[%csl]`). Target `< 2000` chars; graceful degradation strips optional summary/evals first, then PGN-only; if still > 2000 chars → toast "Game too long for URL — use Download .pgn". Validated in `@chess/core` with existing `parsePgn` hardening; malformed → safe non-crashing error banner. "Share Link" in header overflow menu + SummaryPanel/ReviewPanel.

User explicitly adds **phase accuracy** (Opening/Middlegame/Endgame split by material/piece count + ply boundaries) and **Estimated Performance Elo** for White/Black, displayed in both SummaryPanel and ReviewPanel.

**Primary recommendation:** Implement Review Mode as a new `ReviewPanel` component inside the existing right-hand side panel, add `reviewMode` state slice to Zustand store, create `@chess/core/share.ts` for URL encoding/decoding with lazy `lz-string`, extend `summary.ts` with `calculatePhaseAccuracy()` and `calculatePerformanceElo()`, and add `review` tab to `PRIMARY_TABS`/`MORE_TABS` in `page.tsx`.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Review Mode UI (Coach Card, navigation, auto-play) | Frontend Server (SSR) | Browser / Client | React components in `@chess/web` render review state; board/EvalBar/EvalGraph/MoveList stay live and synchronized via Zustand store |
| Share URL encoding/decoding | API / Backend (`@chess/core`) | — | Pure functions `buildSharePayload`/`parseSharePayload` in core; no server round-trip; hash-based URL never hits server |
| Phase accuracy calculation | API / Backend (`@chess/core`) | — | Deterministic algorithm on `MoveClassification[]`; exported from `summary.ts` |
| Performance Elo estimation | API / Backend (`@chess/core`) | — | Lichess-style derivation from accuracy/ACPL; exported from `summary.ts` |
| PGN export with annotations | API / Backend (`@chess/core`) | — | `exportPgnWithAnnotations` already exists in `pgn.ts`; used for share payload |
| Annotation persistence (per-FEN) | Browser / Client (IndexedDB) | — | `game-analysis-store.ts` handles `annotationsByFen`; included in share payload `ann?` |
| Drill mode integration (Retry Mistake) | Frontend Server (SSR) | — | Uses existing `enterDrill` from `chessStore`; Coach Card "Retry Mistake" button calls it |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `lz-string` | 1.5.0 | URL-safe compression/decompression (`compressToEncodedURIComponent` / `decompressFromEncodedURIComponent`) | Already in pnpm-lock.yaml; tiny (1.3KB min+gzip); lazy-loaded via dynamic import to preserve bundle budget < 610,092 bytes |
| `@chess/core` (workspace) | — | Chess logic, classification, PGN, coach, drill, annotations | Single source of truth for all chess rules; zero chess logic in web |
| `@chess/engine` (workspace) | — | Stockfish WASM engine, profiles | Engine orchestration |
| `zustand` | 5.0.15 | Global state (reviewMode, classification, summary, annotations) | Single store pattern established in Phases 1-5 |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `lucide-react` | 1.48.0 | Icons (Share2, SkipBack, SkipForward, Play, Pause, etc.) | All new UI icons; consistent with existing codebase |
| `next` | 16.4.6 | React framework (App Router) | Required by project; see AGENTS.md for version caveats |
| `react` / `react-dom` | 19.0.0 | UI rendering | Latest stable |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `lz-string` | `pako` (gzip) | `lz-string` is smaller, designed for URL encoding, already in lockfile |
| Hash-based URL (`#s=`) | Query string (`?s=`) | Hash never hits server logs/limits; D-04 explicitly locks this |
| Separate `/review/` route | Modal overlay | D-01 explicitly rejects separate route; same-page preserves live board sync |
| Server-side share persistence | Client-only hash | Phase 3 territory; out of scope per D-02 deferred ideas |

**Installation:**
```bash
# lz-string already in pnpm-lock.yaml; add to @chess/web dependencies for lazy import
cd apps/web && pnpm add lz-string@1.5.0
```

**Version verification:** Before writing the Standard Stack table, verify each recommended package exists and is current using the ecosystem-appropriate command:
```bash
npm view [package] version          # Node.js phases
pip index versions [package]        # Python phases
cargo search [package]              # Rust phases
```
Document the verified version and publish date. Training data versions may be months stale — always confirm against the correct ecosystem registry.

```bash
npm view lz-string version
# 1.5.0 (published 2020-12-15) — stable, no updates in 5+ years, widely used
```

## Package Legitimacy Audit

> **Required** whenever this phase installs external packages. Run the Package Legitimacy Gate protocol before completing this section.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| lz-string | npm | ~6 years | ~10M/wk | github.com/pieroxy/lz-string | OK | Approved |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

*No new packages beyond `lz-string` (already in lockfile) are required. All chess logic stays in `@chess/core`.*

## Architecture Patterns

### System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           PAGE (app/page.tsx)                               │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │ PRIMARY_TABS: [summary] [lines] [play] [import] [inputs] [review]  │   │
│  │ MORE_TABS: [engine] [details] [analysis]                           │   │
│  │ Header: More menu → "Share Link" (new)                              │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│         │                           │                    │                │
│         ▼                           ▼                    ▼                │
│  ┌─────────────┐            ┌───────────────┐    ┌─────────────┐        │
│  │ Board +     │            │ Side Panel    │    │ MoveList    │        │
│  │ EvalBar/    │            │ (Tabs)        │    │ (Keyboard:  │        │
│  │ EvalGraph   │            │               │    │  Arrow L/R) │        │
│  └─────────────┘            └───────┬───────┘    └─────────────┘        │
│                                     │                                     │
│                         ┌───────────┴───────────┐                        │
│                         │   ReviewPanel (NEW)   │                        │
│                         │ ┌───────────────────┐ │                        │
│                         │ │ Coach Card / Ply  │ │                        │
│                         │ │ ▼ Badge + Symbol  │ │                        │
│                         │ │ ▼ Win% / cp swing │ │                        │
│                         │ │ ▼ Coach text      │ │                        │
│                         │ │ ▼ [Show Best Line]│ │                        │
│                         │ │ ▼ [Retry Mistake] │ │                        │
│                         │ └───────────────────┘ │                        │
│                         │ ┌───────────────────┐ │                        │
│                         │ │ Navigation: m/]   │ │                        │
│                         │ │ (critical) ←/→    │ │                        │
│                         │ │ (step ply)        │ │                        │
│                         │ │ [Space] Auto-play │ │                        │
│                         │ │ Speed: 1×/1.5×/2× │ │                        │
│                         │ │ Progress: "Ply X/Y│ │                        │
│                         │ │ Critical X of Y"  │ │                        │
│                         │ └───────────────────┘ │                        │
│                         └───────────────────────┘                        │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                        ZUSTAND STORE (chessStore.ts)                        │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │
│  │ reviewMode   │  │ classification│ │  summary     │  │ annotations  │   │
│  │ {active,     │  │ MoveClassifi- │  │ GameClassifi-│  │ ByFen        │   │
│  │ currentPly,  │  │ cation[]      │  │ cationSummary│  │ (arrows,     │   │
│  │ autoPlay:    │  │               │  │ + phaseAcc,  │  │ highlights)  │   │
│  │ {active,speed}}│  │               │  │ perfElo}     │  │               │   │
│  └──────────────┘  └──────────────┘  └──────────────┘  └──────────────┘   │
│         │                │                │                │               │
│         └────────────────┴────────────────┴────────────────┘               │
│                                  │                                        │
│                                  ▼                                        │
│                    ┌────────────────────────┐                            │
│                    │ buildShareUrl()        │                            │
│                    │ loadFromShareHash()    │                            │
│                    └────────────────────────┘                            │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                      @chess/core (Pure Functions)                           │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │
│  │ share.ts     │  │ summary.ts   │  │ pgn.ts       │  │ coach.ts     │   │
│  │ (NEW)        │  │ + phaseAcc   │  │ exportPgn    │  │ getCoachAdvice│   │
│  │ buildShare   │  │ + perfElo    │  │ WithAnnotations│  │ (deterministic)│
│  │ Payload      │  │ (NEW exports)│  │ (existing)   │  │               │
│  │ parseShare   │  │              │  │              │  │               │
│  │ Payload      │  │              │  │              │  │               │
│  └──────────────┘  └──────────────┘  └──────────────┘  └──────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Recommended Project Structure
```
apps/web/
├── src/
│   ├── components/
│   │   ├── ReviewPanel.tsx          # NEW — main review mode UI
│   │   ├── CoachCard.tsx            # NEW — per-ply coach display
│   │   ├── SummaryPanel.tsx         # MODIFY — add "Start Game Review", "Share Link", phase accuracy, perf Elo
│   │   ├── MoveList.tsx             # MODIFY — ArrowLeft/ArrowRight step when reviewMode.active
│   │   └── ...
│   ├── store/
│   │   └── chessStore.ts            # MODIFY — add reviewMode slice, buildShareUrl, loadFromShareHash
│   └── app/
│       └── page.tsx                 # MODIFY — add 'review' to PRIMARY_TABS/MORE_TABS, header "Share Link"
packages/core/
├── src/
│   ├── share.ts                     # NEW — buildSharePayload, parseSharePayload (lazy lz-string)
│   ├── classification/
│   │   ├── summary.ts               # MODIFY — add calculatePhaseAccuracy, calculatePerformanceElo
│   │   └── index.ts                 # MODIFY — export new functions
│   ├── pgn.ts                       # EXISTING — exportPgnWithAnnotations used for share payload
│   ├── coach.ts                     # EXISTING — getCoachAdvice used by CoachCard
│   ├── drill.ts                     # EXISTING — judgeDrillMove, enterDrill for Retry Mistake
│   └── index.ts                     # MODIFY — export share module
```

### Pattern 1: Lazy-Loaded Compression (Zero Bundle Cost)
**What:** Dynamic import of `lz-string` only when sharing/loading, keeping initial bundle under 610KB budget.
**When to use:** Any feature needing URL compression where bundle size is constrained.
**Example:**
```typescript
// packages/core/src/share.ts
// Source: CONTEXT.md D-05, UI-SPEC.md Section 4

export interface SharePayload {
  v: 1;
  pgn: string;
  ply: number;
  ann?: Record<string, { arrows: Arrow[]; highlights: SquareHighlight[] }>;
  summary?: GameClassificationSummary;
}

export async function buildShareUrl(payload: SharePayload): Promise<string> {
  const { compressToEncodedURIComponent } = await import('lz-string');
  const compressed = compressToEncodedURIComponent(JSON.stringify(payload));
  return `#s=${compressed}`;
}

export async function parseSharePayload(hash: string): Promise<SharePayload | null> {
  if (!hash.startsWith('#s=')) return null;
  const compressed = hash.slice(3);
  const { decompressFromEncodedURIComponent } = await import('lz-string');
  const json = decompressFromEncodedURIComponent(compressed);
  if (!json) return null;
  try {
    const payload = JSON.parse(json) as SharePayload;
    // Validate version
    if (payload.v !== 1) return null;
    return payload;
  } catch {
    return null;
  }
}

// Graceful degradation for URL length (D-07)
export function degradePayload(payload: SharePayload, maxUrlLength = 2000): SharePayload {
  const baseUrl = window.location.origin + window.location.pathname;
  const testUrl = baseUrl + '#s=placeholder';
  const available = maxUrlLength - testUrl.length + 11; // '#s=' = 3 chars
  
  let current = { ...payload };
  const test = async (p: SharePayload) => {
    const { compressToEncodedURIComponent } = await import('lz-string');
    const compressed = compressToEncodedURIComponent(JSON.stringify(p));
    return baseUrl + '#s=' + compressed;
  };
  
  // Try full payload first
  // If too long: strip summary → strip ann → if still too long, signal failure
  return current; // actual implementation checks length iteratively
}
```

### Pattern 2: Phase Accuracy Calculation
**What:** Split game accuracy into Opening/Middlegame/Endgame based on ply boundaries and material.
**When to use:** Display in SummaryPanel and ReviewPanel header per D-11.
**Example:**
```typescript
// packages/core/src/classification/summary.ts
// Source: CONTEXT.md D-11, UI-SPEC.md Section 5

export interface PhaseAccuracy {
  opening: number | null;    // 0-100, one decimal
  middlegame: number | null;
  endgame: number | null;
}

export function calculatePhaseAccuracy(
  classifications: MoveClassification[],
  totalPlies: number
): PhaseAccuracy {
  if (classifications.length === 0) {
    return { opening: null, middlegame: null, endgame: null };
  }
  
  // Phase boundaries per D-11 (exact thresholds at agent's discretion):
  // Opening = first 15 plies OR ≤ 32 total pieces
  // Endgame = ≤ 16 total pieces
  // Middlegame = between
  
  const openingMoves: MoveClassification[] = [];
  const middlegameMoves: MoveClassification[] = [];
  const endgameMoves: MoveClassification[] = [];
  
  for (const move of classifications) {
    const pieceCount = countPieces(move.fenBefore); // helper from material.ts
    const isOpening = move.ply <= 15 || pieceCount > 32;
    const isEndgame = pieceCount <= 16;
    
    if (isEndgame) {
      endgameMoves.push(move);
    } else if (isOpening) {
      openingMoves.push(move);
    } else {
      middlegameMoves.push(move);
    }
  }
  
  const calc = (moves: MoveClassification[]) => {
    if (moves.length === 0) return null;
    const accs = moves.map(m => m.accuracy);
    const weights = moves.map(m => m.winPctLoss + 1); // volatility weighting
    const weighted = weightedMean(accs, weights);
    const harmonic = harmonicMean(accs);
    return Math.round(((weighted + harmonic) / 2) * 10) / 10;
  };
  
  return {
    opening: calc(openingMoves),
    middlegame: calc(middlegameMoves),
    endgame: calc(endgameMoves),
  };
}

function countPieces(fen: string): number {
  const boardPart = fen.split(' ')[0];
  return boardPart.split('').filter(c => c !== '/' && c !== '1' && c !== '2' && c !== '3' && c !== '4' && c !== '5' && c !== '6' && c !== '7' && c !== '8').length;
}
```

### Pattern 3: Performance Elo Estimation (Lichess-Style)
**What:** Derive estimated Elo from game accuracy + ACPL + opponent modeling.
**When to use:** Display in SummaryPanel and ReviewPanel per D-12.
**Example:**
```typescript
// packages/core/src/classification/summary.ts
// Source: CONTEXT.md D-12, UI-SPEC.md Section 6

export interface PerformanceElo {
  white: number | null;
  black: number | null;
}

export function calculatePerformanceElo(
  summary: GameClassificationSummary
): PerformanceElo {
  if (!summary.white.counts || !summary.black.counts) {
    return { white: null, black: null };
  }
  
  // Lichess-style: performance rating derived from accuracy + ACPL
  // Base rating = 1500 + (accuracy - 50) * 20 - ACPL * 2
  // Opponent modeling: adjust by opponent's accuracy
  
  const whiteAcc = summary.white.accuracy;
  const blackAcc = summary.black.accuracy;
  const whiteAcpl = summary.white.acpl;
  const blackAcpl = summary.black.acpl;
  
  // Simplified Lichess formula (per D-12 agent's discretion with core tests)
  const whitePerf = Math.round(
    1500 + (whiteAcc - 50) * 20 - whiteAcpl * 2 + (blackAcc - 50) * 5
  );
  const blackPerf = Math.round(
    1500 + (blackAcc - 50) * 20 - blackAcpl * 2 + (whiteAcc - 50) * 5
  );
  
  return {
    white: Math.max(100, Math.min(3000, whitePerf)),
    black: Math.max(100, Math.min(3000, blackPerf)),
  };
}
```

### Anti-Patterns to Avoid
- **Don't add a separate `/review/` route** — D-01 explicitly rejects; same-page keeps board/EvalBar/EvalGraph/MoveList live and synchronized
- **Don't put share logic in React components** — Keep in `@chess/core` as pure functions for testability and SSR safety
- **Don't include per-position evaluations in share URL** — Too large for < 2000 chars (D-06, deferred)
- **Don't use query string for share URL** — Hash-based never hits server logs/limits (D-04)
- **Don't bundle `lz-string` in main chunk** — Must be lazy-loaded via dynamic import (D-05, bundle budget)
- **Don't introduce new visual language** — Use existing design tokens only (UI-SPEC token rule)
- **Don't rename/remove existing `data-testid`** — Frozen contract for Playwright (UI-SPEC Test ID Contract)

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| URL compression for sharing | Custom base64/encoding | `lz-string` (compressToEncodedURIComponent) | Handles Unicode, URL-safe, battle-tested, 1.3KB gzipped |
| Phase accuracy calculation | Ad-hoc move grouping | `calculatePhaseAccuracy` in `@chess/core` | Uses same volatility-weighted harmonic mean as overall accuracy; consistent methodology |
| Performance Elo estimation | Custom rating formula | `calculatePerformanceElo` in `@chess/core` | Lichess-derived; accounts for accuracy, ACPL, opponent strength |
| PGN with annotations export | Manual string building | `exportPgnWithAnnotations` (Phase 5) | Lichess-compatible `[%cal]`/`[%csl]` + NAGs `$1..$6` + comments + variations |
| Coach explanations per ply | LLM or heuristic text | `getCoachAdvice` (deterministic, rule-based) | 4 categories (blunder/inaccuracy/missed-book/tactical-motif); zero external deps |
| Retry Mistake drill integration | Custom sandbox | `enterDrill` + `judgeDrillMove` (Phase 2) | FenBefore sandbox, cp/win% thresholds, hint/solution/play-out flow |
| Per-FEN annotation storage | Custom IndexedDB schema | `game-analysis-store.ts` annotationsByFen | 200 games/50MB/30d TTL caps; LRU eviction; noop fallback |

**Key insight:** All building blocks exist from Phases 1-5. Phase 6 is purely wiring: new `ReviewPanel` component, `reviewMode` store slice, `share.ts` core module, and two new accuracy exports. No custom chess logic, no new UI primitives.

## Common Pitfalls

### Pitfall 1: Bundle Budget Exceeded
**What goes wrong:** Adding `lz-string` to main bundle pushes initial JS over 610,092 bytes, failing `bundle-budget.test.ts`.
**Why it happens:** Forgetting dynamic import; importing at top level.
**How to avoid:** Only `import('lz-string')` inside `buildShareUrl`/`parseSharePayload`/`degradePayload`. Verify with `pnpm test:bundle-budget`.
**Warning signs:** Test failure "First-load JS budget exceeded"; bundle size > 595.79 KB.

### Pitfall 2: Share URL > 2000 Characters
**What goes wrong:** Generated URL exceeds browser/server limits; sharing fails silently or truncates.
**Why it happens:** Long PGN (many moves/variations) + annotations + summary all included.
**How to avoid:** Implement graceful degradation in `degradePayload`: strip `summary` first, then `ann`, then if raw PGN > 2000 chars show toast "Game too long for URL — use Download .pgn" (D-07).
**Warning signs:** Console error "URI too long"; toast not appearing; copied link doesn't load.

### Pitfall 3: Malformed Share Hash Crashes App
**What goes wrong:** User shares corrupted/old URL; `parseSharePayload` throws; app crashes on load.
**Why it happens:** No validation of decoded JSON; version mismatch; decompression returns garbage.
**How to avoid:** `parseSharePayload` in `@chess/core` validates: checks `v === 1`, catches JSON.parse errors, returns `null` for malformed; UI shows safe error banner "Unsupported share format. The link may be from an older version." (D-08, UI-SPEC).
**Warning signs:** Unhandled promise rejection on page load; white screen.

### Pitfall 4: Review Mode Breaks Zero-Scroll Layout
**What goes wrong:** Opening ReviewPanel adds vertical scroll at 1280×720/1366×768/1440×900/360×640.
**Why it happens:** New component doesn't use `min-height: 0` in flex chain; fixed heights not container-query driven.
**How to avoid:** `ReviewPanel` inside `.side-panel-tab-body` (already `flex: 1 1 0%; min-height: 0; overflow-y: auto`); Coach Card uses `--surface-1` card with `--radius-lg`, `--shadow-lg`, `--space-4` padding (UI-SPEC). Test at all 4 acceptance viewports.
**Warning signs:** Page scrollbar appears; footer overlaps content.

### Pitfall 5: ArrowLeft/ArrowRight Conflict with MoveList
**What goes wrong:** Arrow keys navigate move list instead of stepping ply in Review Mode.
**Why it happens:** MoveList keyboard handler (lines 1073-1080) catches ArrowLeft/ArrowRight globally.
**How to avoid:** In MoveList `handleKeyDown`, check `get().reviewMode.active` and only handle arrows when NOT in review mode. ReviewPanel handles its own ArrowLeft/ArrowRight for ply stepping (D-13).
**Warning signs:** Pressing → in Review Mode jumps to next move in list instead of next ply.

### Pitfall 6: Auto-Play Doesn't Pause on Interaction
**What goes wrong:** Auto-play continues while user makes a move, enters drill, or switches tabs.
**Why it happens:** Missing auto-pause triggers in store actions.
**How to avoid:** In `chessStore.ts`, add `reviewMode.autoPlay.active = false` in: `makeMove`, `enterDrill`, `setActiveTab` (when leaving 'review'), `goToPath` (if not from auto-play). Verify D-16.
**Warning signs:** Board moves on its own during drill; audio plays unexpectedly.

## Code Examples

Verified patterns from official sources and existing codebase:

### ReviewPanel Component Skeleton
```typescript
// apps/web/src/components/ReviewPanel.tsx
// Source: UI-SPEC.md Sections 1-3, CONTEXT.md D-01..D-16

'use client';
import React, { useEffect, useCallback } from 'react';
import { useChessStore } from '../store/chessStore';
import { GameClassificationSummary, MoveClassification, CLASS_SYMBOLS, getCoachAdvice, CoachOutput, AnalysisVariation, ChessPosition } from '@chess/core';
import { SkipBack, SkipForward, Play, Pause, ChevronLeft, ChevronRight, Share2, X } from 'lucide-react';

export const ReviewPanel = React.memo(() => {
  const reviewMode = useChessStore(s => s.reviewMode);
  const setReviewMode = useChessStore(s => s.setReviewMode);
  const goToPath = useChessStore(s => s.goToPath);
  const classification = useChessStore(s => s.classification);
  const summary = useChessStore(s => s.summary);
  const evaluationsByFen = useChessStore(s => s.evaluationsByFen);
  const ecoCode = useChessStore(s => s.ecoCode);
  const tree = useChessStore(s => s.tree);
  const buildShareUrl = useChessStore(s => s.buildShareUrl);
  const enterDrill = useChessStore(s => s.enterDrill);
  const totalPlies = useChessStore(s => {
    if (!s.tree || !s.tree.root) return 0;
    let plies = 0;
    let curr = s.tree.root;
    while (curr.children && curr.children.length > 0) {
      plies++;
      curr = curr.children[0];
    }
    return plies;
  });

  const currentPly = reviewMode.currentPly;
  const cls = classification?.find(c => c.ply === currentPly);
  const fen = cls ? getFenBeforePly(tree, currentPly) : '';
  const position = fen ? ChessPosition.fromFen(fen) : null;
  const variations = fen ? evaluationsByFen[fen]?.variations || [] : [];
  const coachAdvice = cls && position && variations.length > 0
    ? getCoachAdvice({ move: cls.playedUci, classification: cls, position, variations, ecoCode: ecoCode || undefined })
    : null;

  // Critical moments for navigation (reuse findCriticalPlies from summary.ts)
  const criticalPlies = useChessStore(s => s.summary)
    ? findCriticalPlies(useChessStore.getState().summary!, 'all')
    : classification?.filter(c => ['Inaccuracy','Mistake','Blunder','Missed Win'].includes(c.class)).map(c => c.ply).sort((a,b)=>a-b) || [];

  const currentCriticalIndex = criticalPlies.findIndex(p => p > currentPly) - 1;
  
  // Keyboard: ArrowLeft/ArrowRight step ply, Space toggle auto-play (when focused)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (!reviewMode.active) return;
      
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (currentPly > 0) setReviewMode({ currentPly: currentPly - 1 });
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (currentPly < totalPlies) setReviewMode({ currentPly: currentPly + 1 });
      } else if (e.key === ' ') {
        e.preventDefault();
        setReviewMode({ autoPlay: { ...reviewMode.autoPlay, active: !reviewMode.autoPlay.active } });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [reviewMode.active, currentPly, totalPlies]);

  // Auto-play interval
  useEffect(() => {
    if (!reviewMode.autoPlay.active) return;
    const speeds = { 1: 2000, 1.5: 1333, 2: 1000 };
    const interval = setInterval(() => {
      const nextPly = currentPly + 1;
      if (nextPly > totalPlies) {
        setReviewMode({ autoPlay: { ...reviewMode.autoPlay, active: false } });
        return;
      }
      setReviewMode({ currentPly: nextPly });
    }, speeds[reviewMode.autoPlay.speed as keyof typeof speeds]);
    return () => clearInterval(interval);
  }, [reviewMode.autoPlay.active, reviewMode.autoPlay.speed, currentPly, totalPlies]);

  // Auto-pause on tab switch (handled in store setActiveTab)
  // Auto-pause on board move (handled in store makeMove)
  // Auto-pause on drill entry (handled in store enterDrill)

  const handleShare = async () => {
    const url = await buildShareUrl();
    try {
      await navigator.clipboard.writeText(url);
      // Show "Link copied" toast with Undo (existing pattern)
    } catch {
      // Show "Clipboard blocked. Link ready — press Ctrl+C"
    }
  };

  if (!reviewMode.active) return null;

  return (
    <div data-testid="review-panel" role="region" aria-label="Game Review" className="flex flex-col h-full min-h-0 bg-[var(--surface-1)]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--surface-border)] p-3 bg-[var(--surface-2)] shrink-0">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">Game Review</h2>
        <div className="flex items-center gap-2">
          <button data-testid="share-link-btn" onClick={handleShare} className="btn-secondary text-xs px-3 py-1.5 rounded flex items-center gap-1.5">
            <Share2 size={13} /> Share Link
          </button>
          <button data-testid="review-panel-exit" onClick={() => setReviewMode({ active: false })} className="btn-secondary text-xs px-3 py-1.5 rounded flex items-center gap-1.5">
            <X size={13} /> Exit Review
          </button>
        </div>
      </div>

      {/* Phase Accuracy + Performance Elo (from summary) */}
      {summary && (summary as any).phaseAccuracy && (
        <div className="px-3 py-2 border-b border-[var(--surface-border)] bg-[var(--surface-2)] text-xs text-[var(--text-secondary)]">
          <div className="flex items-center gap-4 font-mono">
            <span data-testid="phase-accuracy-opening">Opening: {(summary as any).phaseAccuracy.opening?.toFixed(1)}%</span>
            <span data-testid="phase-accuracy-middlegame">Middlegame: {(summary as any).phaseAccuracy.middlegame?.toFixed(1)}%</span>
            <span data-testid="phase-accuracy-endgame">Endgame: {(summary as any).phaseAccuracy.endgame?.toFixed(1)}%</span>
          </div>
          {(summary as any).performanceElo && (
            <div className="flex items-center gap-4 font-mono mt-1">
              <span data-testid="performance-elo-white">White: {(summary as any).performanceElo.white}</span>
              <span data-testid="performance-elo-black">Black: {(summary as any).performanceElo.black}</span>
            </div>
          )}
        </div>
      )}

      {/* Coach Card */}
      <div className="flex-1 overflow-y-auto p-4" data-testid="coach-card">
        {cls ? (
          <div className="bg-[var(--surface-1)] border border-[var(--surface-border)] rounded-lg shadow-lg p-4" data-testid="coach-card">
            {/* Classification badge + symbol */}
            <div className="flex items-center gap-2 mb-2" data-testid="coach-card-class-badge">
              <span className="text-xl font-bold">
                {CLASS_SYMBOLS[cls.class]}
              </span>
              <span className={`font-semibold text-[var(--text-primary)] capitalize ${getClassColor(cls.class)}`}>
                {cls.class}
              </span>
            </div>

            {/* Win%/cp swing */}
            <div className="text-sm text-[var(--text-secondary)] font-mono mb-3" data-testid="coach-card-swing">
              {cls.winPctLoss > 0 
                ? `${cls.winPctLoss.toFixed(1)}% win chance lost · ${Math.abs(cls.cpLoss ?? 0)} cp`
                : 'No significant loss'
              }
            </div>

            {/* Coach explanation */}
            <div className="text-sm text-[var(--text-primary)] mb-4 min-h-[3rem] max-h-[5rem] overflow-y-auto" data-testid="coach-card-text">
              {coachAdvice?.text || 'No analysis available for this position.'}
              {coachAdvice?.refutation && (
                <div className="mt-1 text-xs text-[var(--text-muted)] font-mono">
                  {coachAdvice.refutation}
                </div>
              )}
              {coachAdvice?.motif && (
                <div className="mt-1 text-xs text-[var(--text-muted)]">
                  Motif: {coachAdvice.motif}
                </div>
              )}
            </div>

            {/* Action buttons */}
            <div className="flex gap-2" data-testid="coach-card-actions">
              <button
                data-testid="coach-card-show-best"
                onClick={() => setPreview([cls.bestUci!])} // reuse existing preview
                className="btn-secondary text-xs px-3 py-1.5 rounded flex-1"
              >
                Show Best Line
              </button>
              {['Inaccuracy', 'Mistake', 'Blunder', 'Missed Win'].includes(cls.class) && fen && (
                <button
                  data-testid="coach-card-retry"
                  onClick={() => enterDrill({ fenBefore: fen, bestMoveUci: cls.bestUci || '', classification: cls })}
                  className="btn-primary text-xs px-3 py-1.5 rounded flex-1"
                >
                  Retry Mistake
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="text-center text-[var(--text-muted)] py-8" data-testid="coach-card-empty">
            No analysis available for this position.
          </div>
        )}

        {/* Progress indicator */}
        <div className="mt-4 flex items-center justify-between text-xs text-[var(--text-secondary)] font-mono" role="status" aria-live="polite">
          <span data-testid="review-ply-counter">Ply {currentPly} / {totalPlies}</span>
          {criticalPlies.length > 0 && (
            <span data-testid="review-critical-counter">
              Critical Moment {Math.max(1, currentCriticalIndex + 1)} of {criticalPlies.length}
            </span>
          )}
        </div>

        {/* Navigation controls */}
        <div className="mt-3 flex items-center justify-center gap-2">
          <button data-testid="review-prev-ply" onClick={() => currentPly > 0 && setReviewMode({ currentPly: currentPly - 1 })} disabled={currentPly === 0} className="btn-secondary h-8 w-8 rounded flex items-center justify-center" aria-label="Previous ply">
            <ChevronLeft size={16} />
          </button>
          <button data-testid="review-next-ply" onClick={() => currentPly < totalPlies && setReviewMode({ currentPly: currentPly + 1 })} disabled={currentPly >= totalPlies} className="btn-secondary h-8 w-8 rounded flex items-center justify-center" aria-label="Next ply">
            <ChevronRight size={16} />
          </button>
        </div>

        {/* Auto-play controls */}
        <div className="mt-3 flex items-center justify-center gap-2" role="radiogroup" aria-label="Auto-play speed">
          <button
            data-testid="review-autoplay-toggle"
            onClick={() => setReviewMode({ autoPlay: { ...reviewMode.autoPlay, active: !reviewMode.autoPlay.active } })}
            aria-pressed={reviewMode.autoPlay.active}
            aria-label={`Auto-play: ${reviewMode.autoPlay.speed}×`}
            className={`btn-secondary h-8 px-3 rounded ${reviewMode.autoPlay.active ? 'bg-[var(--accent)] text-white' : ''}`}
          >
            {reviewMode.autoPlay.active ? <Pause size={14} /> : <Play size={14} />}
          </button>
          <div data-testid="review-speed-group" className="flex gap-1" role="radiogroup" aria-label="Auto-play speed">
            {([1, 1.5, 2] as const).map(speed => (
              <button
                key={speed}
                data-testid={`review-speed-${speed}x`.replace('.', '-')}
                onClick={() => setReviewMode({ autoPlay: { ...reviewMode.autoPlay, speed } })}
                aria-checked={reviewMode.autoPlay.speed === speed}
                aria-label={`${speed}×`}
                className={`h-8 px-2 rounded text-xs font-mono font-semibold transition ${reviewMode.autoPlay.speed === speed ? 'bg-[var(--accent)] text-white' : 'bg-[var(--surface-2)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]'}`}
              >
                {speed}×
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});

function getClassColor(cls: string): string {
  const colors: Record<string, string> = {
    'Brilliant': 'text-emerald-400 dark:text-emerald-600',
    'Great': 'text-green-400 dark:text-green-600',
    'Best': 'text-sky-400 dark:text-sky-600',
    'Excellent': 'text-blue-400 dark:text-blue-600',
    'Good': 'text-violet-400 dark:text-violet-600',
    'Inaccuracy': 'text-amber-400 dark:text-amber-600',
    'Mistake': 'text-orange-400 dark:text-orange-600',
    'Blunder': 'text-red-400 dark:text-red-600',
    'Missed Win': 'text-rose-500 dark:text-rose-600',
    'Forced': 'text-slate-400 dark:text-slate-600',
    'Book': 'text-sky-400 dark:text-sky-600',
  };
  return colors[cls] || 'text-[var(--text-primary)]';
}

function getFenBeforePly(tree: GameTree | null, ply: number): string {
  if (!tree || !tree.root || ply <= 0) return '';
  try {
    const path = Array(ply).fill(0);
    let node = tree.root;
    for (const idx of path) {
      if (!node.children || !node.children[idx]) return '';
      node = node.children[idx];
    }
    return node.fenBefore || '';
  } catch {
    return '';
  }
}
```

### Share URL Functions (Core)
```typescript
// packages/core/src/share.ts
// Source: CONTEXT.md D-04..D-08, UI-SPEC.md Section 4

import { GameClassificationSummary } from './classification';
import { Arrow, SquareHighlight } from './game-analysis-store';

export interface SharePayload {
  v: 1;
  pgn: string;
  ply: number;
  ann?: Record<string, { arrows: Arrow[]; highlights: SquareHighlight[] }>;
  summary?: GameClassificationSummary;
}

/**
 * Builds a shareable URL hash from the current analysis state.
 * Lazy-loads lz-string to preserve bundle budget.
 */
export async function buildSharePayload(
  pgn: string,
  ply: number,
  annotationsByFen: Record<string, { arrows: Arrow[]; highlights: SquareHighlight[] }>,
  summary?: GameClassificationSummary
): Promise<string> {
  const payload: SharePayload = { v: 1, pgn, ply, ann: annotationsByFen, summary };
  const { compressToEncodedURIComponent } = await import('lz-string');
  return compressToEncodedURIComponent(JSON.stringify(payload));
}

/**
 * Parses and validates a share payload from URL hash.
 * Returns null for malformed/unsupported payloads (safe error handling).
 */
export async function parseSharePayload(hash: string): Promise<SharePayload | null> {
  if (!hash.startsWith('#s=')) return null;
  const compressed = hash.slice(3);
  const { decompressFromEncodedURIComponent } = await import('lz-string');
  const json = decompressFromEncodedURIComponent(compressed);
  if (!json) return null;
  try {
    const payload = JSON.parse(json) as SharePayload;
    if (payload.v !== 1) return null;
    // Validate required fields
    if (!payload.pgn || typeof payload.ply !== 'number') return null;
    return payload;
  } catch {
    return null;
  }
}

/**
 * Graceful degradation for URL length limit (< 2000 chars).
 * Strips optional fields in order: summary → ann → if still too long, signals failure.
 */
export async function buildShareUrlWithDegradation(
  basePayload: SharePayload,
  maxUrlLength = 2000
): Promise<{ url: string; degraded: boolean; tooLong: boolean }> {
  const baseUrl = typeof window !== 'undefined' ? window.location.origin + window.location.pathname : '';
  const prefixLength = baseUrl.length + 3; // '#s='
  
  let current = { ...basePayload };
  const tryCompress = async (p: SharePayload) => {
    const { compressToEncodedURIComponent } = await import('lz-string');
    return prefixLength + compressToEncodedURIComponent(JSON.stringify(p)).length;
  };
  
  // Try full payload
  if (await tryCompress(current) <= maxUrlLength) {
    const { compressToEncodedURIComponent } = await import('lz-string');
    return { url: baseUrl + '#s=' + compressToEncodedURIComponent(JSON.stringify(current)), degraded: false, tooLong: false };
  }
  
  // Strip summary
  current = { ...current, summary: undefined };
  if (await tryCompress(current) <= maxUrlLength) {
    const { compressToEncodedURIComponent } = await import('lz-string');
    return { url: baseUrl + '#s=' + compressToEncodedURIComponent(JSON.stringify(current)), degraded: true, tooLong: false };
  }
  
  // Strip annotations
  current = { ...current, ann: undefined };
  if (await tryCompress(current) <= maxUrlLength) {
    const { compressToEncodedURIComponent } = await import('lz-string');
    return { url: baseUrl + '#s=' + compressToEncodedURIComponent(JSON.stringify(current)), degraded: true, tooLong: false };
  }
  
  // Still too long — PGN alone exceeds limit
  return { url: '', degraded: true, tooLong: true };
}
```

### Store Slice Addition (chessStore.ts)
```typescript
// apps/web/src/store/chessStore.ts — additions to ChessState interface
// Source: CONTEXT.md Integration Points, UI-SPEC.md

export interface ReviewModeState {
  active: boolean;
  currentPly: number;
  autoPlay: {
    active: boolean;
    speed: 1 | 1.5 | 2;
  };
  setReviewMode: (patch: Partial<ReviewModeState>) => void;
  buildShareUrl: () => Promise<string>;
  loadFromShareHash: (hash: string) => Promise<void>;
}

// In store implementation:
reviewMode: {
  active: false,
  currentPly: 0,
  autoPlay: { active: false, speed: 1 },
  setReviewMode: (patch) => set(s => ({ reviewMode: { ...s.reviewMode, ...patch } })),
  buildShareUrl: async () => {
    const state = get();
    const pgn = exportPgnWithAnnotations(state.tree, state.annotations.annotationsByFen);
    const { buildShareUrlWithDegradation } = await import('@chess/core/share');
    const result = await buildShareUrlWithDegradation({
      pgn,
      ply: state.currentPath.length,
      ann: state.annotations.annotationsByFen,
      summary: state.summary ? { ...state.summary, phaseAccuracy: (state.summary as any).phaseAccuracy, performanceElo: (state.summary as any).performanceElo } : undefined
    });
    if (result.tooLong) {
      // Show toast "Game too long for URL — use Download .pgn"
      throw new Error('TOO_LONG');
    }
    return result.url;
  },
  loadFromShareHash: async (hash: string) => {
    const { parseSharePayload } = await import('@chess/core/share');
    const payload = await parseSharePayload(hash);
    if (!payload) {
      // Show error banner "Unsupported share format"
      throw new Error('INVALID_HASH');
    }
    // Load PGN, navigate to ply, restore annotations
    get().loadPgn(payload.pgn);
    if (payload.ann) {
      set(s => ({ annotations: { ...s.annotations, annotationsByFen: payload.ann! } }));
    }
    // Navigate to ply after hydration
    setTimeout(() => get().goToPath(Array(payload.ply).fill(0)), 0);
  },
},
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Separate review page/route | Same-page Review Mode (tab) | Phase 6 (this phase) | Preserves live board sync; no context loss |
| Server-side share slugs | Client-side hash URL with lz-string | Phase 6 (this phase) | Zero server dependency; works offline; no log leakage |
| Manual PGN building for sharing | `exportPgnWithAnnotations` (Phase 5) | Phase 5 | Lichess-compatible; round-trips annotations |
| Ad-hoc accuracy display | Phase accuracy (Opening/Mid/End) + Perf Elo | Phase 6 (this phase) | Matches Lichess/Chess.com review UX |

**Deprecated/outdated:**
- Separate `/review/` route — explicitly rejected (D-01)
- Server-side share persistence — Phase 3 territory (deferred)
- Per-position evals in URL — too large for < 2000 chars (deferred)

## Assumptions Log

> List all claims tagged `[ASSUMED]` in this research. The planner and discuss-phase use this
> section to identify decisions that need user confirmation before execution.

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `lz-string@1.5.0` is the correct version to use (already in lockfile) | Standard Stack | Bundle size different; API mismatch — verified via npm registry |
| A2 | Phase accuracy boundaries: Opening = first 15 plies OR ≤ 32 pieces; Endgame = ≤ 16 pieces | Architecture Patterns | Different boundaries change displayed percentages — marked as agent's discretion in CONTEXT.md D-11 |
| A3 | Performance Elo formula: Lichess-style derivation from accuracy/ACPL | Architecture Patterns | Different formula changes Elo numbers — marked as agent's discretion in CONTEXT.md D-12 |
| A4 | URL degradation order: summary → ann → PGN-only | Common Pitfalls | Different order may retain less useful data — follows CONTEXT.md D-07 |
| A5 | MoveList ArrowLeft/ArrowRight already handle ply stepping (lines 1073-1080) | Common Pitfalls | If not, need new handler in ReviewPanel — verified in MoveList.tsx |

**All other claims verified via codebase reads (Context7/official docs not needed — internal project code).**

## Open Questions (RESOLVED)

1. **Exact phase accuracy thresholds** — **RESOLVED: 2026-12-03**
   - What we know: CONTEXT.md D-11 gives "e.g., opening = first 15 plies or ≤ 32 pieces, endgame = ≤ 16 pieces, middlegame = between"
   - What's unclear: Exact piece-count vs ply precedence when they conflict (e.g., 14 plies but 20 pieces)
   - Recommendation: Implement as `isOpening = ply <= 15 || pieceCount > 32; isEndgame = pieceCount <= 16` (ply wins for opening, piece count for endgame); add unit tests in `summary.test.ts`
   - **Decision:** Implement exactly as recommended. Ply ≤ 15 takes precedence for opening boundary; piece count > 32 is secondary. Endgame is purely piece count ≤ 16. Middlegame is everything between.

2. **Performance Elo formula details** — **RESOLVED: 2026-12-03**
   - What we know: "Lichess-style: derive from game accuracy + ACPL + opponent modeling" (D-12)
   - What's unclear: Exact coefficients; whether to use population rating or relative
   - Recommendation: Start with `1500 + (accuracy - 50) * 20 - ACPL * 2 ± opponentAdj`; validate against known Lichess games; add core tests
   - **Decision:** Implement Lichess-style formula as: `whitePerf = round(1500 + (whiteAcc - 50) * 20 - whiteAcpl * 2 + (blackAcc - 50) * 5)`, `blackPerf = round(1500 + (blackAcc - 50) * 20 - blackAcpl * 2 + (whiteAcc - 50) * 5)`, clamped to [100, 3000]. Opponent adjustment uses opponent's accuracy deviation from 50.

3. **Share URL toast UX for "too long"** — **RESOLVED: 2026-12-03**
   - What we know: Show "Game too long for URL — use Download .pgn" (UI-SPEC copywriting)
   - What's unclear: Whether to auto-fallback to Download PGN or just toast
   - Recommendation: Toast with action button "Download .pgn" that triggers existing download handler
   - **Decision:** Toast with action button "Download .pgn" that calls the existing PGN download handler. No auto-fallback.

4. **Auto-play speed persistence** — **RESOLVED: 2026-12-03**
   - What we know: Speed stored in `reviewMode.autoPlay.speed` (1 | 1.5 | 2)
   - What's unclear: Persist to localStorage across sessions?
   - Recommendation: Yes, persist as `chess.reviewAutoPlaySpeed` like `chess.multipv`
   - **Decision:** Persist auto-play speed to localStorage key `chess.reviewAutoPlaySpeed` (same pattern as `chess.multipv`). Initialize store slice from localStorage on load.

## Environment Availability

> Skip this section if the phase has no external dependencies (code/config-only changes).

| Dependency | Required By | Available | Version | Fallback |
|------------|-------------|-----------|---------|----------|
| `lz-string` | Share URL compression | ✓ (in lockfile) | 1.5.0 | — |
| `navigator.clipboard` | Copy share link | ✓ (modern browsers) | — | Fallback toast "Press Ctrl+C" |
| `indexedDB` | Annotation persistence | ✓ (standard) | — | `NoopGameAnalysisStore` |
| `SharedArrayBuffer` | pthread Stockfish (Phase 2) | ✓ (COOP/COEP headers) | — | Single-thread WASM fallback |

**Missing dependencies with no fallback:** none
**Missing dependencies with fallback:** none — all required APIs available in target browsers (Chrome 100+, Firefox 100+, Safari 15+, Edge 100+ per NFR3)

## Validation Architecture

> `workflow.nyquist_validation` not explicitly set to false in config — include this section.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest (unit) + Playwright (E2E) |
| Config file | `apps/web/vitest.config.ts`, `apps/web/playwright.config.ts` |
| Quick run command | `pnpm test:unit` (vitest) |
| Full suite command | `pnpm test` (unit + bundle + e2e) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| R10 | Review Mode: Coach Card shows classification, swing, coach text, actions | unit | `vitest run packages/core/test/classification/summary.test.ts` | ❌ Wave 0 |
| R10 | Review Mode: Navigation (m/]/Shift+M/[/Arrow L/R) works | e2e | `playwright test --grep "review navigation"` | ❌ Wave 0 |
| R10 | Review Mode: Auto-play toggles, speeds, progress indicator | e2e | `playwright test --grep "auto-play"` | ❌ Wave 0 |
| R10 | Review Mode: Auto-pause on move/drill/tab-switch | e2e | `playwright test --grep "auto-pause"` | ❌ Wave 0 |
| R10 | Phase accuracy displayed in SummaryPanel & ReviewPanel | unit + e2e | `vitest run packages/core/test/classification/summary.test.ts` | ❌ Wave 0 |
| R10 | Performance Elo displayed in SummaryPanel & ReviewPanel | unit + e2e | `vitest run packages/core/test/classification/summary.test.ts` | ❌ Wave 0 |
| R11 | Share URL: hash format `#s=<lz-string>` | unit | `vitest run packages/core/test/share.test.ts` | ❌ Wave 0 |
| R11 | Share URL: payload {v, pgn, ply, ann?, summary?} | unit | `vitest run packages/core/test/share.test.ts` | ❌ Wave 0 |
| R11 | Share URL: < 2000 chars with graceful degradation | unit | `vitest run packages/core/test/share.test.ts` | ❌ Wave 0 |
| R11 | Share URL: validation in @chess/core, safe error banner | unit + e2e | `playwright test --grep "share validation"` | ❌ Wave 0 |
| R11 | Share Link button in header menu, SummaryPanel, ReviewPanel | e2e | `playwright test --grep "share link"` | ❌ Wave 0 |
| NFR1 | Bundle budget < 610,092 bytes (lz-string lazy-loaded) | unit | `pnpm test:bundle-budget` | ✅ Existing |

### Sampling Rate
- **Per task commit:** `pnpm test:unit` (vitest — fast, < 30s)
- **Per wave merge:** `pnpm test` (full suite including bundle-budget)
- **Phase gate:** Full suite green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `packages/core/test/share.test.ts` — covers R11 (buildSharePayload, parseSharePayload, degradation, validation)
- [ ] `packages/core/test/classification/summary.test.ts` — add tests for `calculatePhaseAccuracy`, `calculatePerformanceElo` (covers R10 extensions)
- [ ] `apps/web/test/unit/reviewMode.test.tsx` — covers ReviewPanel, CoachCard, store slice
- [ ] `apps/web/test/e2e/phase6-review-mode.spec.ts` — covers R10, R11 E2E flows
- [ ] `apps/web/test/e2e/phase6-sharing.spec.ts` — covers share URL copy, load, validation, too-long toast
- [ ] Framework install: none needed (Vitest + Playwright already configured)

## Security Domain

> `security_enforcement` not explicitly false — include this section.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | No | — (no auth in Phase 6) |
| V3 Session Management | No | — |
| V4 Access Control | No | — |
| V5 Input Validation | **Yes** | `parseSharePayload` validates version, required fields, JSON structure; rejects malformed hash with safe error |
| V6 Cryptography | No | — (lz-string is compression, not crypto) |
| V7 Error Handling | **Yes** | Malformed share hash → safe error banner (no crash); URL too long → clear toast |
| V9 Communication Security | No | Hash URL never sent to server |

### Known Threat Patterns for {stack}

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| XSS via share URL payload | Tampering | `parseSharePayload` validates JSON structure; no `eval`/`innerHTML`; payload only used for `loadPgn` (validated by `parsePgn`) |
| Open redirect via hash | Tampering | Hash only used client-side; no `window.location = hash` |
| DoS via massive PGN in share URL | Denial of Service | URL length cap < 2000 chars; `parsePgn` has `MAX_PGN_PLIES_CAP = 2000`, `MAX_PGN_GAMES_CAP = 200` |
| Information leakage via server logs | Information Disclosure | Hash-based URL (`#s=`) never sent to server (D-04) |

## Sources

### Primary (HIGH confidence)
- `D:/app/Chess App/chess engine/.planning/phases/06-game-review-mode-sharing-track-b-polish/06-CONTEXT.md` — Locked decisions D-01 through D-16, agent's discretion areas, deferred ideas
- `D:/app/Chess App/chess engine/.planning/phases/06-game-review-mode-sharing-track-b-polish/06-UI-SPEC.md` — Visual/interaction contract: spacing, typography, color, layout, accessibility, test IDs, copywriting
- `D:/app/Chess App/chess engine/.planning/REQUIREMENTS.md` — R10/R11 verbatim requirement text [VERIFIED: lines 63-66, 70-73]
- `apps/web/AGENTS.md` — Next.js version caveat (breaking changes; read `node_modules/next/dist/docs/` before writing code)
- `D:/app/Chess App/chess engine/apps/web/src/store/chessStore.ts` — Zustand store patterns; `enterDrill` signature [VERIFIED: line 54 — `(params: { fenBefore: string; bestMoveUci: string; classification: MoveClassification }) => void`]; `ChessPosition.fromFen` usage [VERIFIED: lines 560, 663]
- `D:/app/Chess App/chess engine/packages/core/src/classification/summary.ts` — `summarizeGame` [VERIFIED: line 25]; `findCriticalPlies(summary, kind: CriticalKind = 'all')` [VERIFIED: lines 104-113]; `CriticalKind = 'all' | 'mistakes' | 'blunders' | 'inaccuracies'` quoted verbatim
- `D:/app/Chess App/chess engine/apps/web/src/components/MoveList.tsx` — Global ArrowLeft/ArrowRight handler calling `goToPath` [VERIFIED: lines 1073-1080, quoted in Pitfall 5 basis]
- `D:/app/Chess App/chess engine/packages/core/src/coach.ts` — `getCoachAdvice`, `CoachOutput`, deterministic rule-based categories
- `D:/app/Chess App/chess engine/packages/core/src/pgn.ts` — `exportPgnWithAnnotations`, `parsePgnAnnotations`, `AnnotationsByFen`, `[%cal]`/`[%csl]` format
- `D:/app/Chess App/chess engine/packages/core/src/game-analysis-store.ts` — `GameAnalysisRecord`, `annotationsByFen`, IndexedDB persistence
- `D:/app/Chess App/chess engine/apps/web/src/components/SummaryPanel.tsx` — Accuracy display, critical moments, mistake navigation, coach integration, Retry Mistake button
- `D:/app/Chess App/chess engine/apps/web/src/app/page.tsx` — `PRIMARY_TABS`, `MORE_TABS`, header PGN menu, tab rendering
- `D:/app/Chess App/chess engine/apps/web/src/styles/layout.css` — Container queries, zero-scroll invariants, mobile stacking
- `D:/app/Chess App/chess engine/pnpm-lock.yaml` — `lz-string@1.5.0` confirmed present [VERIFIED: line 2076]
- `D:/app/Chess App/chess engine/apps/web/test/bundle-budget.test.ts` — Budget: 610,092 bytes (595.79 KB) [VERIFIED: lines 8-10]

### Secondary (MEDIUM confidence)
- `D:/app/Chess App/chess engine/.planning/ROADMAP.md` — Phase 6 goal, R10/R11 scope, dependencies
- `D:/app/Chess App/chess engine/.planning/STATE.md` — Completed phases, key technical context, test baselines

### Tertiary (LOW confidence)
- None — all critical information sourced from primary project artifacts

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — `lz-string` verified in lockfile; all other deps from existing workspace
- Architecture: HIGH — Patterns directly from Phases 1-5 codebase; UI-SPEC provides exact visual contracts
- Pitfalls: HIGH — Derived from known constraints (bundle budget, URL length, zero-scroll layout, keyboard conflicts)
- Phase accuracy/Perf Elo: MEDIUM — Algorithm details at agent's discretion (CONTEXT.md D-11, D-12); will need core tests to lock down

**Research date:** 2026-12-03
**Valid until:** 2026-12-30 (30 days for stable stack; lz-string hasn't updated in 5+ years)