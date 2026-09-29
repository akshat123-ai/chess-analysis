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

## Error Model
The `@chess/core` package uses a typed error hierarchy deriving from `ChessError`:
- `InvalidFenError` ('INVALID_FEN'): Thrown for structurally malformed FEN strings.
- `InvalidPgnError` ('INVALID_PGN'): Thrown when PGN syntax is invalid or moves are illegal within the PGN context.
- `IllegalMoveError` ('ILLEGAL_MOVE'): Thrown when a move is attempted that violates chess rules in a given position.
- `UnsupportedVariantError` ('UNSUPPORTED_VARIANT'): Thrown when parsing PGN with variants other than standard (e.g. `[Variant "Chess960"]`).

## FEN Limitation
A single FEN string only encodes the immediate board state, castling rights, en passant target, and half-move clock. It does not encode move history. Therefore, it is mathematically impossible to detect threefold repetition from a raw FEN alone. `ChessPosition.getTerminalState()` supports passing an optional `positionCounts` Map to track repetition incrementally across a game tree; otherwise, threefold repetition checks will silently return false for single FEN initializations.
