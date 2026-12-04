# Technology Stack (Verified Existing)

**Project:** Chess Analysis Web App v3.0
**Researched:** 2026-12-04
**Context:** No new technologies recommended; v3.0 utilizes the existing stack.

## Verified Stack

| Category | Technology | Version | Purpose |
|----------|------------|---------|---------|
| Web Framework | Next.js | 16.4.6 | Client app routing, SSR (where applicable). |
| UI Library | React | 19.0.0 | Component tree. |
| State Management | Zustand | 5.0.15 | Global state slices (`chessStore`). |
| Styling | Tailwind CSS | 4.3.3 | Utility-first styling. |
| Backend | Fastify | 5.12.5 | API server, routing. |
| Rules Engine | @chess/core (chess.js wrapper) | local | Legality checks, FEN/PGN parsing. |
| Database | node:sqlite | Node native | Persistent analysis cache. |
| Testing | Vitest / Playwright | 5.0.2 / 1.63.0 | Unit and E2E testing. |

## Existing Utilities to Reuse

- **`SafeFetcher` (`@chess/server/src/importers/fetcher.ts`)**: For the Lichess Explorer proxy (handles SSRF, byte-caps, 429s).
- **`ChessPosition` (`@chess/core`)**: For validating premove legality after engine responses.
- **`CLASS_SYMBOLS` & `formatEvalLabel` (`@chess/core`)**: For graph tooltips.

## Installation Notes

No new package installations are required. All v3.0 features (Graph interaction, Premoves, Explorer) can be implemented with the existing dependency set.
