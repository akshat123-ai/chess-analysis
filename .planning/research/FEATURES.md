# Feature Landscape: v3.0 New Features

**Domain:** Chess Analysis Platform
**Researched:** 2026-12-04

## Table Stakes

Features users expect in a modern chess analysis tool.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Interactive Eval Graph | Static graphs feel like "images"; users want to click to jump to positions. | Medium | Requires sync between SVG coordinates and ply indices. |
| Single Premove | Playing vs engine without premove feels sluggish. | Medium | Needs legality check *after* engine moves. |
| Opening Explorer | Critical for game review to see where theory was left. | Medium | API reliability and offline fallback are key. |
| Dark/Light Theme | Essential for long sessions and accessibility. | Low | CSS Variables are already in place; just needs audit. |

## Differentiators

Features that set this product apart.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Premove Queuing | Rare in basic analysis tools; allows playing entire forced sequences instantly. | High | Needs state management for multiple moves. |
| Proximity-based Tooltips | Showing coach summary on graph hover provides immediate "vibe" of the game. | Medium | Combines `@chess/core` coach logic with graph hover. |
| Local-first Explorer | Proxied for privacy and rate-limiting, but appears integrated into the local UI. | Medium | Graceful fallback to ECO book when offline. |

## Anti-Features

Features to explicitly NOT build in v3.0.

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| Real-time Multiplayer | Out of scope; massive architectural shift. | Focus on "Analysis" and "vs Stockfish" only. |
| Cloud Engine | v3.0 goal is local WASM engine performance. | Maintain Stockfish WASM optimization. |

## Feature Dependencies

```
Server Proxy → Opening Explorer Panel
@chess/core Legality → Premove Execution
Zustand Path State → Graph Click-to-Navigate
```

## MVP Recommendation

Prioritize:
1.  **Interactive Graph** (Table stake for analysis).
2.  **Single Premove** (Table stake for play).
3.  **Lichess Explorer Proxy** (Value add for analysis).

Defer:
*   Complex multi-premove queuing (if single premove takes too long).

## Sources

- [Lichess.org Feature Set](https://lichess.org/features)
- [Chess.com Analysis Tooling](https://www.chess.com/analysis)
