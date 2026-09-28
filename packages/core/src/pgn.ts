import { parse as parsePgnTree } from '@mliebelt/pgn-parser';
import { ChessPosition, TerminalState } from './position.js';
import { GameTree, PlyNode } from './gametree.js';
import { InvalidPgnError, UnsupportedVariantError } from './errors.js';

export function parsePgn(pgnText: string): GameTree[] {
  let parsedGames;
  try {
    parsedGames = parsePgnTree(pgnText, { startRule: 'games' }) as any[];
  } catch (e: any) {
    throw new InvalidPgnError(`Failed to parse PGN: ${e.message}`);
  }

  const result: GameTree[] = [];

  for (const [gameIndex, game] of parsedGames.entries()) {
    const headers: Record<string, string> = {};
    if (game.tags) {
      for (const [key, value] of Object.entries(game.tags)) {
        headers[key] = value as string;
      }
    }

    if (headers.Variant && headers.Variant.toLowerCase() !== 'standard') {
      throw new UnsupportedVariantError(`Variant not supported: ${headers.Variant}`);
    }

    let startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    if (headers.SetUp === '1' && headers.FEN) {
      startFen = headers.FEN;
    }

    let position = ChessPosition.fromFen(startFen);

    const root: PlyNode = {
      san: '',
      uci: '',
      fenBefore: startFen,
      fenAfter: startFen,
      moveNumber: 0,
      color: 'b', // root node before any move is technically just a placeholder
      isTerminal: position.terminalState !== 'none',
      terminalState: position.terminalState,
      children: []
    };

    function processMoves(moves: any[], parentNode: PlyNode, currentPosition: ChessPosition) {
      for (const move of moves) {
        const color = currentPosition.turn();
        let moveResult;
        try {
          moveResult = currentPosition.applyMove(move.notation.notation);
        } catch (e) {
          throw new InvalidPgnError(`Game ${gameIndex}, ply ${move.turn || '?'}: Illegal move ${move.notation.notation} at FEN ${currentPosition.fenStr}`);
        }

        const fenAfter = moveResult.position.fenStr;
        
        let clock = move.commentDiag?.clk;
        let commentStr = move.commentAfter || move.commentDiag?.comment || '';

        const nags = move.nags || [];

        const node: PlyNode = {
          san: moveResult.san,
          uci: moveResult.uci,
          fenBefore: currentPosition.fenStr,
          fenAfter,
          moveNumber: parentNode.color === 'b' ? parentNode.moveNumber + 1 : parentNode.moveNumber,
          color,
          comment: commentStr || undefined,
          clock,
          nags: nags.length > 0 ? nags : undefined,
          isTerminal: moveResult.position.terminalState !== 'none',
          terminalState: moveResult.position.terminalState,
          children: []
        };
        parentNode.children.push(node);

        if (move.variations) {
          for (const variation of move.variations) {
            processMoves(variation, parentNode, currentPosition);
          }
        }

        currentPosition = moveResult.position;
        parentNode = node;
      }
    }

    if (game.moves && game.moves.length > 0) {
      processMoves(game.moves, root, position);
    }

    result.push({ headers, root });
  }

  return result;
}

export function buildGameTree(input: string): GameTree {
  if (input.includes('[') || input.includes('1.')) {
    const trees = parsePgn(input);
    if (trees.length === 0) throw new InvalidPgnError('No games found in PGN');
    return trees[0];
  } else {
    // Treat as FEN
    const position = ChessPosition.fromFen(input);
    return {
      headers: { SetUp: '1', FEN: input },
      root: {
        san: '',
        uci: '',
        fenBefore: input,
        fenAfter: input,
        moveNumber: 0,
        color: 'b',
        isTerminal: position.terminalState !== 'none',
        terminalState: position.terminalState,
        children: []
      }
    };
  }
}

export function exportPgn(tree: GameTree): string {
  let result = '';
  for (const [key, value] of Object.entries(tree.headers)) {
    result += `[${key} "${value}"]\n`;
  }
  if (Object.keys(tree.headers).length > 0) {
    result += '\n';
  }

  function serializeNode(node: PlyNode, isFirstOfVariation: boolean): string {
    let str = '';
    if (node.color === 'w' || isFirstOfVariation) {
      str += `${node.moveNumber}${node.color === 'w' ? '.' : '...'} `;
    }
    str += `${node.san} `;
    
    if (node.nags && node.nags.length > 0) {
      str += node.nags.map(n => `$${n}`).join(' ') + ' ';
    }

    let commentParts = [];
    if (node.comment) commentParts.push(node.comment);
    if (node.clock) commentParts.push(`[%clk ${node.clock}]`);
    
    if (commentParts.length > 0) {
      str += `{${commentParts.join(' ')}} `;
    }

    // variations (children > 1)
    for (let i = 1; i < node.children.length; i++) {
      str += `( ${serializeNode(node.children[i], true)}) `;
    }
    
    if (node.children[0]) {
      str += serializeNode(node.children[0], false);
    }

    return str;
  }

  if (tree.root.children.length > 0) {
    result += serializeNode(tree.root.children[0], true).trim();
  }
  
  if (tree.headers.Result) {
    result += ` ${tree.headers.Result}`;
  }

  return result.trim() + '\n';
}
