import { parse as parsePgnTree } from '@mliebelt/pgn-parser';
import { ChessPosition, TerminalState } from './position';
import { GameTree, PlyNode } from './gametree';
import { InvalidPgnError, UnsupportedVariantError } from './errors';
import { Arrow, SquareHighlight } from './game-analysis-store';

export const MAX_PGN_GAMES_CAP = 200;
export const MAX_PGN_HEADER_COUNT = 100;
export const MAX_PGN_COMMENT_LENGTH = 10000;
export const MAX_PGN_VARIATION_DEPTH = 50;
export const MAX_PGN_PLIES_CAP = 2000;

// ─────────────────────────────────────────────────────────────────────────────
// Annotation serialization (Phase 05 – D-19/D-20/D-21)
// ─────────────────────────────────────────────────────────────────────────────

/** Lichess-compatible PGN annotation tags for a single position. */
export interface PositionAnnotations {
  arrows: Arrow[];
  /** Highlights export as [%csl]; local `ring` vs `square` style is retained in app state but not round-tripped. */
  highlights: (SquareHighlight & { shape?: 'ring' | 'square' })[];
}

/**
 * Per-FEN annotation map. Keys are 4-field normalized FENs
 * (piece placement + side to move + castling + en passant).
 */
export type AnnotationsByFen = Record<string, PositionAnnotations>;

/** Normalizes a FEN to its position-defining 4 fields (no validation — tolerant of partial FENs). */
export function normalizeFenKey(fen: string): string {
  return fen.trim().split(/\s+/).slice(0, 4).join(' ');
}

/** Maps a token color (--accent/--success/--warning/--danger) to its Lichess PGN color letter (D-19). */
function colorLetter(colorVar: string): string {
  switch (colorVar) {
    case '--success': return 'G';
    case '--warning': return 'Y';
    case '--danger': return 'R';
    case '--accent':
    default: return 'B';
  }
}

/** Maps a Lichess PGN color letter back to its token color name. */
function colorFromLetter(letter: string): string {
  switch (letter) {
    case 'G': return '--success';
    case 'Y': return '--warning';
    case 'R': return '--danger';
    case 'B':
    default: return '--accent';
  }
}

/** Builds the `[%cal ...] [%csl ...]` tag string for a position's annotations. */
function buildAnnotationTags(annotations: PositionAnnotations): string {
  const parts: string[] = [];
  if (annotations.arrows.length > 0) {
    const squares = annotations.arrows
      .map((a) => `${colorLetter(a.color)}${a.from.toLowerCase()}${a.to.toLowerCase()}`)
      .join(',');
    parts.push(`[%cal ${squares}]`);
  }
  if (annotations.highlights.length > 0) {
    const squares = annotations.highlights
      .map((h) => `${colorLetter(h.color)}${h.square.toLowerCase()}`)
      .join(',');
    parts.push(`[%csl ${squares}]`);
  }
  return parts.join(' ');
}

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

/**
 * Exports a PGN with Lichess-compatible annotation tags ([%cal] for arrows,
 * [%csl] for highlights) embedded in move comments.
 * Only user annotations are exported; engine best/played arrows and Show Threat
 * are naturally excluded since they are not in the annotationsByFen map.
 *
 * Per D-19/D-20: Annotations are attached to the node whose fenAfter matches
 * the position. Root-position annotations export as a pre-move comment.
 *
 * @param tree - The game tree to export
 * @param annotationsByFen - Map of per-FEN annotations (keyed by normalizeFenKey)
 * @returns Lichess-compatible PGN string
 */
export function exportPgnWithAnnotations(
  tree: GameTree,
  annotationsByFen: AnnotationsByFen
): string {
  let result = '';
  for (const [key, value] of Object.entries(tree.headers)) {
    result += `[${key} "${value}"]\n`;
  }
  if (Object.keys(tree.headers).length > 0) {
    result += '\n';
  }

  // Root-position annotations (pre-move comment) — keyed by start FEN
  const rootFenKey = normalizeFenKey(tree.root.fenBefore);
  const rootAnnotations = annotationsByFen[rootFenKey];
  if (rootAnnotations && (rootAnnotations.arrows.length > 0 || rootAnnotations.highlights.length > 0)) {
    result += `{${buildAnnotationTags(rootAnnotations)}} `;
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

    // Build comment parts: existing human comment + annotation tags + clock
    const commentParts: string[] = [];

    // Annotation tags for this position (keyed by fenAfter)
    const fenKey = normalizeFenKey(node.fenAfter);
    const annotations = annotationsByFen[fenKey];
    if (annotations && (annotations.arrows.length > 0 || annotations.highlights.length > 0)) {
      commentParts.push(buildAnnotationTags(annotations));
    }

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

/**
 * Parses PGN text and extracts both the game tree(s) and per-FEN annotations
 * from `[%cal]` and `[%csl]` tags in move comments.
 *
 * Per D-21: Round-trips annotations. Tag payloads are parsed out; remaining
 * human comment text is preserved in PlyNode.comment.
 *
 * Implementation: `@mliebelt/pgn-parser` places `[%cal]` content in
 * `commentDiag.colorArrows` and `[%csl]` content in `commentDiag.colorFields`,
 * NOT in `commentAfter` / `commentDiag.comment`.  We therefore re-parse the
 * raw PGN to access those fields and walk the move tree while tracking the
 * position with `ChessPosition`.
 *
 * @param pgn - PGN text to parse
 * @returns Object containing parsed GameTree[] and AnnotationsByFen map
 */
export function parsePgnAnnotations(pgn: string): { trees: GameTree[]; annotationsByFen: AnnotationsByFen } {
  const trees = parsePgn(pgn);
  const annotationsByFen: AnnotationsByFen = {};

  if (trees.length === 0) return { trees, annotationsByFen };

  // ── Re-parse raw PGN to access colorArrows / colorFields ────────────────
  interface RawMove {
    notation: { notation: string };
    variations?: Array<RawMove[] | { moves: RawMove[] }>;
    commentDiag?: {
      colorArrows?: string[];
      colorFields?: string[];
      comment?: string;
      eval?: string | number;
    };
    commentAfter?: string;
  }
  interface RawGame {
    tags?: Record<string, string>;
    moves: RawMove[];
  }

  const sanitizedText = pgn.replace(/^\uFEFF/, '');
  let rawGames: RawGame[];
  try {
    rawGames = parsePgnTree(sanitizedText, { startRule: 'games' }) as unknown as RawGame[];
  } catch {
    return { trees, annotationsByFen };
  }

  // Helper: parse a single colorArrows/colorFields entry string
  // e.g. "Gg1f3,Ye2e4" → [{ letter:'G', squares:'g1f3' }, { letter:'Y', squares:'e2e4' }]
  function parseColorEntries(raw: string): { letter: string; squares: string }[] {
    return raw
      .split(',')
      .map((e) => e.trim())
      .filter((e) => e.length >= 2)
      .map((e) => ({ letter: e[0], squares: e.slice(1).toLowerCase() }));
  }

  function addArrows(fenKey: string, arrows: { letter: string; squares: string }[]) {
    if (!annotationsByFen[fenKey]) annotationsByFen[fenKey] = { arrows: [], highlights: [] };
    for (const a of arrows) {
      if (a.squares.length >= 4) {
        annotationsByFen[fenKey].arrows.push({
          id: `arrow-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          from: a.squares.slice(0, 2),
          to: a.squares.slice(2, 4),
          color: colorFromLetter(a.letter),
        });
      }
    }
  }

  function addHighlights(fenKey: string, fields: { letter: string; squares: string }[]) {
    if (!annotationsByFen[fenKey]) annotationsByFen[fenKey] = { arrows: [], highlights: [] };
    for (const f of fields) {
      if (f.squares.length >= 2) {
        annotationsByFen[fenKey].highlights.push({
          id: `highlight-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          square: f.squares.slice(0, 2),
          color: colorFromLetter(f.letter),
        });
      }
    }
  }

  // ── Walk raw moves, tracking position ───────────────────────────────────
  function processRawMoves(moves: RawMove[], position: ChessPosition) {
    for (const move of moves) {
      const posBefore = position;
      let moveResult;
      try {
        moveResult = posBefore.applyMove(move.notation.notation);
      } catch {
        continue;
      }

      const fenKey = normalizeFenKey(moveResult.position.fenStr);
      const colorArrows = move.commentDiag?.colorArrows ?? [];
      const colorFields = move.commentDiag?.colorFields ?? [];

      if (colorArrows.length > 0 || colorFields.length > 0) {
        const arrows = colorArrows.flatMap((s) => parseColorEntries(s));
        const fields = colorFields.flatMap((s) => parseColorEntries(s));
        addArrows(fenKey, arrows);
        addHighlights(fenKey, fields);
      }

      // Process variations (they start from the position BEFORE the mainline move)
      if (move.variations) {
        for (const variation of move.variations) {
          const varMoves: RawMove[] = Array.isArray(variation) ? variation : variation.moves;
          if (varMoves.length > 0) {
            processRawMoves(varMoves, posBefore);
          }
        }
      }

      position = moveResult.position;
    }
  }

  for (let gi = 0; gi < rawGames.length && gi < trees.length; gi++) {
    const rawGame = rawGames[gi];
    const tree = trees[gi];
    const startPos = ChessPosition.fromFen(tree.root.fenBefore);
    processRawMoves(rawGame.moves, startPos);
  }

  // ── Root-position annotations from pre-move comment in raw PGN text ─────
  const rootAnnotationMatch = pgn.match(/^\s*\{([^}]*)\}\s*(?=\d+\.)/m);
  if (rootAnnotationMatch && rootAnnotationMatch[1] && trees.length > 0) {
    const rootComment = rootAnnotationMatch[1];
    const rootFenKey = normalizeFenKey(trees[0].root.fenBefore);

    const calMatches = rootComment.match(/\[%cal\s+([^\]]+)\]/g) ?? [];
    const cslMatches = rootComment.match(/\[%csl\s+([^\]]+)\]/g) ?? [];

    if (calMatches.length > 0 || cslMatches.length > 0) {
      if (!annotationsByFen[rootFenKey]) {
        annotationsByFen[rootFenKey] = { arrows: [], highlights: [] };
      }
      for (const m of calMatches) {
        const content = m.replace(/\[%cal\s+/, '').replace(/\]$/, '').trim();
        addArrows(rootFenKey, parseColorEntries(content));
      }
      for (const m of cslMatches) {
        const content = m.replace(/\[%csl\s+/, '').replace(/\]$/, '').trim();
        addHighlights(rootFenKey, parseColorEntries(content));
      }
    }
  }

  // ── Strip leftover [%cal]/[%csl] tags from node comments (if any) ──────
  // parsePgn may have placed tags in node.comment if the parser included
  // them in commentAfter / commentDiag.comment.  Remove them so that
  // human text is preserved.
  for (const tree of trees) {
    (function walk(node: PlyNode) {
      if (node.comment) {
        const cleaned = node.comment
          .replace(/\[\%cal\s+[^\]]*\]\s*/g, '')
          .replace(/\[\%csl\s+[^\]]*\]\s*/g, '')
          .trim();
        node.comment = cleaned || undefined;
      }
      for (const child of node.children) walk(child);
    })(tree.root);
  }

  return { trees, annotationsByFen };
}
