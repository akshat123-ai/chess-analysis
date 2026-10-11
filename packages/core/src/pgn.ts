import { parse as parsePgnTree } from '@mliebelt/pgn-parser';
import { ChessPosition, TerminalState } from './position';
import { GameTree, PlyNode } from './gametree';
import { InvalidPgnError, UnsupportedVariantError } from './errors';

export const MAX_PGN_GAMES_CAP = 200;
export const MAX_PGN_HEADER_COUNT = 100;
export const MAX_PGN_COMMENT_LENGTH = 10000;
export const MAX_PGN_VARIATION_DEPTH = 50;
export const MAX_PGN_PLIES_CAP = 2000;

export function parsePgn(pgnText: string): GameTree[] {
  const sanitizedText = pgnText.replace(/^\uFEFF/, '');
  if (sanitizedText.includes('\0')) {
    throw new InvalidPgnError('Null bytes not allowed in PGN');
  }

  interface RawParsedPgnMove {
    notation: { notation: string };
    variations?: Array<RawParsedPgnMove[] | { moves: RawParsedPgnMove[] }>;
    commentDiag?: {
      colorArrows?: string[];
      colorFields?: string[];
      clk?: string;
      comment?: string;
      eval?: string | number;
    };
    commentAfter?: string;
    comments?: Array<{ comment: string }>;
    nag?: string[];
    nags?: string[];
  }

  interface RawParsedPgnGame {
    tags?: Record<string, string>;
    moves: RawParsedPgnMove[];
  }

  let parsedGames: RawParsedPgnGame[];
  try {
    // External parser @mliebelt/pgn-parser returns untyped AST
    parsedGames = parsePgnTree(sanitizedText, { startRule: 'games' }) as unknown as RawParsedPgnGame[];
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new InvalidPgnError(`Failed to parse PGN: ${msg}`);
  }

  if (parsedGames.length > MAX_PGN_GAMES_CAP) {
    throw new InvalidPgnError(`Exceeded maximum games cap (${MAX_PGN_GAMES_CAP})`);
  }

  const result: GameTree[] = [];

  for (const [gameIndex, game] of parsedGames.entries()) {
    if (game.tags && Object.keys(game.tags).length > MAX_PGN_HEADER_COUNT) {
      throw new InvalidPgnError(`Exceeded maximum header count (${MAX_PGN_HEADER_COUNT})`);
    }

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

    const position = ChessPosition.fromFen(startFen);

    const initialCounts = new Map<string, number>();
    const startNormalized = ChessPosition.normalizeFenForRepetition(startFen);
    initialCounts.set(startNormalized, 1);

    const root: PlyNode = {
      san: '',
      uci: '',
      fenBefore: startFen,
      fenAfter: startFen,
      moveNumber: 0,
      color: 'b', // root node before any move is technically just a placeholder
      isTerminal: position.getTerminalState(initialCounts).terminal !== 'none',
      terminalState: position.getTerminalState(initialCounts).terminal,
      claimableDraw: position.getTerminalState(initialCounts).claimableDraw,
      children: []
    };

    function processMoves(
      moves: RawParsedPgnMove[],
      parentNode: PlyNode,
      currentPosition: ChessPosition,
      positionCounts: Map<string, number>,
      variationDepth = 0
    ) {
      if (variationDepth > MAX_PGN_VARIATION_DEPTH) {
        throw new InvalidPgnError(`Variation nesting exceeds maximum depth (${MAX_PGN_VARIATION_DEPTH})`);
      }
      for (const move of moves) {
        const color = currentPosition.turn();
        let moveResult;
        try {
          moveResult = currentPosition.applyMove(move.notation.notation);
        } catch (e) {
          const mNum = parentNode.color === 'b' ? parentNode.moveNumber + 1 : parentNode.moveNumber;
          const ply = (mNum - 1) * 2 + (color === 'w' ? 1 : 2);
          const movePrefix = color === 'w' ? `${mNum}.` : `${mNum}...`;
          throw new InvalidPgnError(`Game ${gameIndex + 1}, ply ${ply} (${movePrefix} ${move.notation.notation}): illegal move "${move.notation.notation}" in position ${currentPosition.fenStr}`);
        }

        const fenAfter = moveResult.position.fenStr;
        
        const clock = move.commentDiag?.clk;
        let commentStr = move.commentAfter || move.commentDiag?.comment || '';
        if (move.commentDiag?.eval !== undefined) {
          commentStr = `[%eval ${move.commentDiag.eval}] ${commentStr}`.trim();
        }

        if (commentStr.length > MAX_PGN_COMMENT_LENGTH) {
          throw new InvalidPgnError(`Comment exceeds maximum length cap (${MAX_PGN_COMMENT_LENGTH})`);
        }

        const nags = move.nag ? move.nag.map((n: string) => parseInt(n.replace('$', ''), 10)) : [];

        // Mutate map for the mainline of this loop
        // We use normalizeFenForRepetition which handles en passant correctly.
        const nextNormalized = ChessPosition.normalizeFenForRepetition(fenAfter);
        positionCounts.set(nextNormalized, (positionCounts.get(nextNormalized) || 0) + 1);

        const ts = moveResult.position.getTerminalState(positionCounts);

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
          isTerminal: ts.terminal !== 'none',
          terminalState: ts.terminal,
          claimableDraw: ts.claimableDraw,
          children: []
        };
        parentNode.children.push(node);

        // For variations, we must clone the map
        if (move.variations) {
          for (const variation of move.variations) {
            const varMoves = Array.isArray(variation) ? variation : variation.moves;
            processMoves(varMoves, parentNode, currentPosition, new Map(positionCounts), variationDepth + 1);
          }
        }

        currentPosition = moveResult.position;
        parentNode = node;
      }
    }

    if (game.moves && game.moves.length > 0) {
      processMoves(game.moves, root, position, initialCounts);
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
        isTerminal: position.getTerminalState().terminal !== 'none',
        terminalState: position.getTerminalState().terminal,
        claimableDraw: position.getTerminalState().claimableDraw,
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

    const commentParts = [];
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
