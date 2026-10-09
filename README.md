# Chess Analysis

A web-based chess analysis product.

## Prerequisites
- Node.js >= 20
- pnpm

## Setup
1. `pnpm install`
2. `pnpm dev`

## Scripts
- `dev`: Run all apps locally
- `build`: Build all projects
- `test`: Run unit tests
- `lint`: Run linting
- `typecheck`: Typecheck all projects

## Features
- **Interactive Chessboard**: Fully responsive, high-performance chessboard with click-to-move, drag-and-drop, board flipping (`f`), legal move highlights, check indicators, promotion dialogs, and SVG pieces.
- **Game Notation Move List**: Purely memoized (not virtualized) move list rendering with custom prop equality; only the 2 affected move spans re-render on navigation, preserving full DOM stability and native scrolling.
- **Full Game Analysis UI**:
  - **Evaluation Bar**: Real-time White-perspective eval bar with winning percentage height fill, numeric display (`+1.4`, `-0.8`), and checkmate formatting (`M1`, `M2`, `1-0`, `0-1`).
  - **Interactive Evaluation Graph**: SVG eval chart with hover tooltips, turn-based white/black filled segments, clickable ply markers, mistake/blunder highlight dots, and full keyboard seeking support.
  - **Dynamic Best-Move Arrows**: Board overlay showing engine-recommended best moves with curved arrowhead rendering and classification color coding.
  - **Engine Lines Panel (Multi-PV)**: Displays top engine variations with depth, score, and clickable PV moves that provide ephemeral board previews with a "Back to Game" restore action.
  - **Move Classification & Marks**: Accessible badges showing classification symbols and text (Brilliant `!!`, Great `!`, Best `★`, Excellent `✓`, Good `+`, Inaccuracy `⁈`, Mistake `?`, Missed Win `✕`, Blunder `⁇`, Forced `□`, Book `📖`).
  - **Game Summary Panel**: Volatility-weighted game accuracy for both White and Black, average centipawn loss (ACPL), classification count breakdown tables, and critical moments list.
  - **Engine Controls**: Target depth selector (10–30), live status indicators, Start/Cancel full analysis buttons, and in-browser WASM live engine analysis toggle.
  - **Position Details**: Live FEN display with copy-to-clipboard, active color indicator, castling rights, en passant target, halfmove clock, and material balance difference.
- **PGN & FEN Support**: Fast parsing of games with variations, comments, NAGs, and clocks. Built-in Game Picker with famous historical games (Opera Game, Evergreen Game, Kasparov vs Topalov, Byrne vs Fischer).
- **Zero Chess Logic in Web**: All move legality, SAN formatting, FEN serialization, material counting, and arrow coordinates originate purely from `@chess/core`.

## Keyboard Shortcuts
| Key / Shortcut | Action |
| --- | --- |
| `ArrowLeft` | Go to previous ply |
| `ArrowRight` | Go to next ply |
| `ArrowUp` | Cycle to previous variation branch |
| `ArrowDown` | Cycle to next variation branch |
| `Home` | Jump to game start (ply 0) |
| `End` | Jump to game end |
| `f` | Flip board orientation (White / Black) |
| `m` or `]` | Jump to next critical mistake / blunder / inaccuracy |
| `Shift+M` or `[` | Jump to previous critical mistake / blunder / inaccuracy |
| `ArrowLeft` / `ArrowRight` (in Eval Graph) | Seek evaluation marker across plies without jumping |
| `Enter` (in Eval Graph) | Jump board to focused ply on evaluation graph |
| `Escape` | Clear engine line preview and restore current position |

## Dev Workflow
During `pnpm dev`, `apps/web` automatically picks up source changes in `@chess/core` without needing a manual rebuild via:
1. `transpilePackages: ['@chess/core']` in `apps/web/next.config.ts`
2. Continuous watch compilation (`tsc --watch`) run concurrently via `pnpm dev` for `@chess/core`
Any edits in `packages/core/src` trigger immediate recompilation and Fast Refresh in the web development server.

## Repo Layout
- `apps/web`: Next.js frontend
- `apps/server`: Fastify backend
- `packages/core`: Shared chess and engine types/logic
- `packages/engine`: Engine wrappers
