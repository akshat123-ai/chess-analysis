# Research Summary: Chess Analysis Web App v3.0

**Domain:** Chess Analysis Platform
**Researched:** 2026-12-04
**Overall confidence:** HIGH

## Executive Summary

The v3.0 milestone targets "Full Release" polish for an established 4-package pnpm monorepo (`@chess/core`, `@chess/engine`, `@chess/server`, `@chess/web`). The application already runs a robust local-first analysis engine powered by Stockfish WASM with Lichess-grade classification and a sophisticated state management layer in Zustand.

The three primary features (Interactive Eval Graph, Play-mode Premoves, Lichess Opening Explorer) integrate cleanly into the existing boundaries. Crucially, the architecture already supports extension points for all three: `EvalGraph` is a self-contained SVG component, the server has a dedicated `SafeFetcher` for external API access with SSRF/byte-cap protections, and `ChessBoard`/`chessStore` have clear separation between UI interactions and game logic via `@chess/core`.

The highest-risk integration point is the Premove system, which requires modifying the strict synchronous flow of `chessStore.makeMove` to handle a deferred queue state. However, since the existing `ChessPosition` (built on chess.js) can validate moves at any FEN, premove validation can be implemented with high fidelity.

## Key Findings

**Stack:** Next.js 16 + React 19 + Zustand 5 (Web), Fastify 5 + node:sqlite (Server), pnpm monorepo.
**Architecture:** Strict layer separation; UI logic lives exclusively in `@chess/web`, rules in `@chess/core`.
**Critical pitfall:** Premove state must be cleared on game reset/undo to prevent "ghost" moves executing in a new game context.

## Implications for Roadmap

1.  **Phase 1: Server & Explorer Infrastructure**
    - Addresses: P14 (Lichess Explorer Proxy), Offline fallback.
    - Rationale: Server-side changes are independent and unlock the UI work.
2.  **Phase 2: Interactive Eval Graph**
    - Addresses: R6/R7 (Graph Interaction, Tooltips).
    - Rationale: UI-heavy but isolated to `EvalGraph.tsx`.
3.  **Phase 3: Play-mode Premoves**
    - Addresses: P13 (Premove queue, visual highlight).
    - Rationale: Deep integration with `ChessBoard` and `chessStore`.
4.  **Phase 4: Polish (A11y/Perf/Theme)**
    - Addresses: R12, NFR2, NFR3.
    - Rationale: Final validation pass across all new UI surfaces.

**Phase ordering rationale:** Server routes first (unblocks client), then independent UI features, then global cross-cutting polish (Accessibility/Perf) last so it covers the final state of all new components.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Verified existing package.json files. |
| Architecture | HIGH | Verified by reading all source files. |
| Features | HIGH | Standard patterns for chess platforms. |
| Pitfalls | MEDIUM | Premove edge cases require careful testing. |

## Gaps to Address

- Exact performance impact of SVG pan/zoom on low-end devices with 60+ move games.
- Lichess API rate-limit ceilings for the proxy under heavy usage.

---
*Research for: Chess Analysis Web App v3.0*
