import { parsePgn } from './pgn';
import { ChessPosition } from './position';
import { GameTree, PlyNode } from './gametree';

export interface AnalysisPosition {
  fen: string;
  ply: number;
  moveNumber: number;
  colorToMove: 'w' | 'b';
}

export interface AnalysisFilterOptions {
  onlyWhite?: boolean;
  onlyBlack?: boolean;
  skipFirstNPlies?: number;
}

export function getPositionsToAnalyze(pgn: string, options: AnalysisFilterOptions = {}): AnalysisPosition[] {
  const game = parsePgn(pgn)[0];
  return getPositionsFromTree(game, options);
}

export function getPositionsFromTree(tree: GameTree, options: AnalysisFilterOptions = {}): AnalysisPosition[] {
  const positions: AnalysisPosition[] = [];
  
  const startPos = ChessPosition.fromFen(tree.headers?.FEN || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  
  const currentPly = 0;
  
  const seenFens = new Set<string>();
  
  const addPosition = (pos: ChessPosition, ply: number) => {
    if (options.skipFirstNPlies !== undefined && ply < options.skipFirstNPlies) {
      return;
    }
    if (options.onlyWhite && pos.turn() !== 'w') {
      return;
    }
    if (options.onlyBlack && pos.turn() !== 'b') {
      return;
    }
    
    // Terminal skipping: Only true terminals (checkmate, stalemate, insufficient material, 5-fold, 75-move) skip analysis.
    // Claimable draws (threefold repetition, 50-move) must still be analyzed.
    const { terminal } = pos.getTerminalState();
    if (terminal !== 'none') {
      return;
    }
    
    // Dedupe by normalized FEN (transpositions)
    // Keep pieces, active color, castling, en passant (first 4 fields)
    const normalizedFen = pos.fenStr.split(' ').slice(0, 4).join(' ');
    if (seenFens.has(normalizedFen)) {
      return;
    }
    seenFens.add(normalizedFen);
    
    positions.push({
      fen: pos.fenStr,
      ply,
      moveNumber: Math.floor(ply / 2) + 1,
      colorToMove: pos.turn()
    });
  };
  
  addPosition(startPos, currentPly);
  
  // Also collect from all variations to handle transpositions correctly
  const traverse = (node: PlyNode, pos: ChessPosition, ply: number) => {
    for (const child of node.children) {
      const { position: newPos } = pos.applyMove(child.san);
      addPosition(newPos, ply + 1);
      traverse(child, newPos, ply + 1);
    }
  };
  
  traverse(tree.root, startPos, currentPly);
  
  return positions;
}
