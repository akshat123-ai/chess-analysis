# Project context

Build a web app that lets users import chess games (PGN upload/paste, FEN, manual board setup, and later Lichess/Chess.com import), replay them on an interactive board, evaluate every position with Stockfish, classify each move (Best, Excellent, Good, Inaccuracy, Mistake, Blunder, Missed Win, Great, Brilliant where justified), and show an eval bar, eval graph, principal variations, candidate moves, depth, accuracy statistics, and mistake navigation. It should feel like a real chess analysis product, with an original UI design (no copying proprietary assets or code).

Priorities, in order: correctness, stability, testability, performance, maintainability, scalability, UI polish.

## Non-negotiable rules
- Never hand-write chess rules. Use a mature library (planned: chess.js) in a later stage.
- One single source of truth for game state.
- The engine sits behind a `ChessEngine` interface so it can be replaced (native Stockfish, WASM Stockfish, remote engine, neural engine later).
- All evaluations are stored from White's perspective. Conversion from the engine's side-to-move perspective happens in exactly one place: the engine adapter boundary.
- Do not overengineer: no microservices, no Kubernetes, no database, no ML models, no Docker in this stage.
- Never claim the software is bug-free. Reliability comes from tests and repeated validation.
- The project runs locally on the developer's laptop (CPU only; Stockfish uses the CPU). No cloud dependency for development.
