# Architecture

## Components
- **Core**: Pure logic, types, interfaces for chess engines, evaluation normalization, and PGN-to-game tree conversion.
- **Engine**: Adapters for running UCI engines (like Stockfish).
- **Server**: Fastify API serving endpoints.
- **Web**: Next.js React frontend.

## Data Flow
1. PGN/FEN input
2. Validation
3. Game reconstruction
4. Engine analysis
5. Evaluation processing
6. Move classification
7. Statistics and Visualization

## Core Rules
- **Single Source of Truth**: The `GameTree` built in `packages/core` is the single source of truth for game state.
- **UI Constraints**: The UI must never compute legality itself.
- **White-Perspective Evaluation**: All evals are White-perspective. Conversion from the engine's side-to-move perspective happens exactly once, at the engine adapter boundary.
- **Engine Abstraction**: The engine sits behind a `ChessEngine` interface.
