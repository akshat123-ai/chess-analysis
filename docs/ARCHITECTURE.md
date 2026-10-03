# Architecture

## Components
- **Core**: Pure logic, types, interfaces for chess engines, evaluation normalization, and PGN-to-game tree conversion.
- **Engine**: Adapters for running UCI engines (like Stockfish) and the AnalysisOrchestrator.
- **Server**: Fastify server handling analysis job orchestration, background EnginePool management, caching, and Server-Sent Events (SSE) streaming to the client.
- **Web**: Next.js React frontend. It only calls HTTP endpoints and does not run analysis orchestrators.

## Data Flow
1. PGN/FEN input
2. Validation
3. Game reconstruction
4. Web client requests analysis via HTTP POST to Fastify server
5. Fastify server routes positions through `AnalysisOrchestrator` and `AnalysisCache`
6. `EnginePool` runs Stockfish for cache misses
7. SSE streams progress back to Web client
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

## FEN Limitation and Repetition Semantics
A single FEN string only encodes the immediate board state, castling rights, en passant target, and half-move clock. It does not encode move history. Therefore, it is mathematically impossible to detect threefold repetition from a raw FEN alone. `ChessPosition.getTerminalState()` supports passing an optional `positionCounts` Map to track repetition incrementally across a game tree; otherwise, threefold repetition checks will silently return false for single FEN initializations.

For repetition checking, the `GameTree` intentionally drops the *en passant* target field from the FEN string. According to FIDE rules, two positions are only identical if the en passant possibilities are identical. However, `chess.js` (like many FEN generators) outputs a pseudo-legal en passant target for *any* double pawn push, even if no enemy pawn is adjacent to capture it. A true, legal en passant capture is only possible immediately after a double pawn push, meaning that specific board configuration (with the pawn on its starting square prior to the push) can never occur again in the game. Therefore, it is mathematically impossible for a position with a valid en passant capture to ever be repeated. Dropping the en passant field entirely is a deliberate, safe approximation that prevents pseudo-legal en passant targets from artificially breaking valid repetition claims, while preserving the mandatory checks for piece placement, side to move, and castling rights (the first three FEN fields).

## Variations
The `GameTree` structure fully supports nested variations of infinite depth.
- Variation moves retain their own comments (`comment`), Numeric Annotation Glyphs (`nags`), and clock times (`clock`).
- Variations are stored in the `children` array of a `PlyNode`, where `children[0]` is the mainline move and `children[1..n]` are alternative variation branches starting from the parent's `fenBefore`.
- Threefold repetition is tracked independently down each variation branch without polluting sibling branches.
