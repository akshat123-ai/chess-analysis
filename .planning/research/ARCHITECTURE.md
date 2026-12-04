# Architecture Research: v3.0 New Features

**Domain:** Chess Analysis Platform
**Researched:** 2026-12-04
**Confidence:** HIGH

## System Overview

The project follows a monorepo architecture with a clear separation between rules, engine orchestration, server-side caching/proxies, and the React frontend.

```
┌─────────────────────────────────────────────────────────────┐
│                        @chess/web                           │
├─────────────────────────────────────────────────────────────┤
│  ┌───────────┐  ┌───────────┐  ┌───────────┐  ┌───────────┐ │
│  │ ChessBoard│  │ EvalGraph │  │ Explorer  │  │ PlayPanel │ │
│  └─────┬─────┘  └─────┬─────┘  └─────┬─────┘  └─────┬─────┘ │
│        │              │              │              │       │
├────────┴──────────────┴──────────────┴──────────────┴───────┤
│                        Zustand Store                        │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────────────────────────────────────────────┐    │
│  │   Slices: Play, Premove (NEW), Explorer (NEW),      │    │
│  │   Analysis, Tree, Annotations, Theme                │    │
│  └─────────────────────────────────────────────────────┘    │
├─────────────────────────────────────────────────────────────┤
│                        Data Layer                           │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐     │
│  │ @chess/  │  │ @chess/  │  │ @chess/  │  │ Lichess  │     │
│  │  core    │  │  engine  │  │  server  │  │   API    │     │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘     │
└─────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | New v3.0 logic |
|-----------|----------------|----------------|
| `EvalGraph` | SVG visualization of game evaluation curve. | Pan/Zoom transforms, Portal-based tooltips, navigation events. |
| `ChessBoard` | Piece rendering, move input, annotation layer. | Premove visual highlights, cancellation handlers (ESC/Right-click). |
| `OpeningExplorer` | Displaying masters/lichess opening stats. | **NEW Component**: Fetches via proxy, handles offline fallback. |
| `@chess/server` | Persistent cache, analysis orchestration, API proxy. | **NEW Routes**: `/api/proxy/lichess/explorer` with byte-cap/rate-limit. |

## Recommended Project Structure (Additions)

```
apps/
├── server/src/
│   └── routes/
│       └── explorer.ts      # NEW: Lichess API proxy
├── web/src/
│   ├── components/
│   │   └── ExplorerPanel.tsx # NEW: UI for opening stats
│   └── store/
│       └── premoveSlice.ts   # NEW: Slice for premove queue logic
└── packages/core/src/
    └── premove.ts            # NEW: Hypothetical validation logic (if needed beyond basic legality)
```

## Architectural Patterns

### Pattern 1: Premove Queue Flow

**What:** A client-side-only queue of moves intended to be played as soon as it is the user's turn.
**When to use:** In "Play vs Stockfish" mode to improve user flow.
**Trade-offs:** Needs rigorous legality checking after every opponent move as a premove might become illegal.

**Example:**
```typescript
// zustand/premoveSlice.ts
interface Premove {
  from: string;
  to: string;
  promotion?: string;
}

// In ChessBoard.tsx handleSquareDown:
if (playMode.active && isThinking) {
  const premove = { from: sq, to: targetSq };
  if (validatePremove(premove)) { // Basic check: piece exists at 'from'
    addPremove(premove);
  }
}
```

### Pattern 2: Server-Side Request Forgery (SSRF) Guarded Proxy

**What:** Reusing the existing `importers/fetcher.ts` to proxy Lichess Opening Explorer requests.
**When to use:** Whenever the client needs to talk to a 3rd party API but needs to avoid CORS issues or protect user privacy.
**Trade-offs:** Adds latency (client -> server -> lichess), but provides caching and 429 protection.

## Data Flow

### Premove Execution Flow

```
[User Move during Engine turn]
    ↓
[ChessBoard] → [addPremove Action] → [Zustand Premove Queue]
    ↓
[Board Rerender with Highlights]
    ↓
[Stockfish Reply Received]
    ↓
[chessStore Effect] → [Validate Premove 1] → [makeMove if Legal]
    ↓
[Shift Premove Queue] → [Repeat if Premove 2 exists and still Engine turn (multi-premove)]
```

### Opening Explorer Flow

```
[Navigation / goToPath]
    ↓
[chessStore] → [Debounced Fetch Explorer Data] → [Express /api/proxy/...]
    ↓
[SafeFetcher] → [Lichess API]
    ↓
[Zustand Store Update] → [ExplorerPanel Update]
```

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| Lichess Opening Explorer | Proxy via `@chess/server` | Use `SafeFetcher` for 10s TTL caching and 413 byte-cap. |
| Master Database Stats | Proxy via `@chess/server` | Integrated with Lichess Explorer endpoint. |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| `@chess/web` ↔ `@chess/server` | SSE / JSON API | Explorer data is a standard JSON fetch; Analysis is SSE. |
| `Zustand Store` ↔ `@chess/core` | Direct Import | Board legality and move execution MUST use `@chess/core` primitives. |

## Build Order & Dependencies

1.  **Explorer Backbone**:
    *   Create `@chess/server/routes/explorer.ts` and integrate with `SafeFetcher`.
    *   Add `OpeningExplorerSlice` to Zustand.
2.  **Interactive Graph**:
    *   Enhance `EvalGraph.tsx` with pan/zoom logic (suggest using `framer-motion` or manual SVG `viewBox` manipulation for perf).
    *   Implement Tooltip portal.
3.  **Premove System**:
    *   Add `PremoveSlice`.
    *   Update `ChessBoard.tsx` to handle "out-of-turn" clicks as premoves.
    *   Update `chessStore.ts` engine-reply effect to consume queue.
4.  **UI/UX Polish**:
    *   Theme parity audit.
    *   A11y keyboard/axe pass.
    *   Performance verification against budgets.

## Sources

- [Chess.js Documentation](https://github.com/jhlywa/chess.js) (Base for @chess/core)
- [Lichess API Documentation](https://lichess.org/api) (Explorer endpoints)
- [WCAG 2.1 AA Guidelines](https://www.w3.org/WAI/WCAG21/quickref/)

---
*Architecture research for: Chess Analysis Web App v3.0*
*Researched: 2026-12-04*
