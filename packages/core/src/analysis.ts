import { parsePgn } from './pgn';
import { ChessPosition } from './position';
import { GameTree } from './gametree';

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
  const positions: AnalysisPosition[] = [];
  
  // We need to traverse the main line of the game and collect FENs.
  // We also need the FEN after each move.
  
  const startPos = ChessPosition.fromFen(game.headers?.FEN || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  
  // The first position is the root
  let currentPly = 0;
  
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
    
    positions.push({
      fen: pos.fenStr,
      ply,
      moveNumber: Math.floor(ply / 2) + 1,
      colorToMove: pos.turn()
    });
  };
  
  addPosition(startPos, currentPly);
  
  let currentNode = game.root;
  let currentPos = startPos;
  
  while (currentNode.children.length > 0) {
    const nextNode = currentNode.children[0];
    const { position: newPos } = currentPos.applyMove(nextNode.san);
    currentPly++;
    addPosition(newPos, currentPly);
    currentNode = nextNode;
    currentPos = newPos;
  }
  
  return positions;
}

export function getPositionsFromTree(tree: GameTree, options: AnalysisFilterOptions = {}): AnalysisPosition[] {
  const positions: AnalysisPosition[] = [];
  
  const startPos = ChessPosition.fromFen(tree.headers?.FEN || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  
  let currentPly = 0;
  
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
    
    positions.push({
      fen: pos.fenStr,
      ply,
      moveNumber: Math.floor(ply / 2) + 1,
      colorToMove: pos.turn()
    });
  };
  
  addPosition(startPos, currentPly);
  
  let currentNode = tree.root;
  let currentPos = startPos;
  
  while (currentNode.children.length > 0) {
    const nextNode = currentNode.children[0];
    const { position: newPos } = currentPos.applyMove(nextNode.san);
    currentPly++;
    addPosition(newPos, currentPly);
    currentNode = nextNode;
    currentPos = newPos;
  }
  
  return positions;
}
