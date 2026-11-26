// GENERATED BUILD SCRIPT — DO NOT EDIT MANUALLY
// Builds ECO opening book from Lichess TSV files
// Run with: pnpm --filter @chess/core run build:eco

import { Chess } from 'chess.js';
import { writeFileSync, mkdirSync } from 'fs';
import { dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

interface RawOpening {
  eco: string;
  name: string;
  pgn: string;
}

interface EcoNode {
  openings?: { eco: string; name: string; ply: number }[];
  children?: Record<string, EcoNode>;
}

interface ParsedOpening {
  eco: string;
  name: string;
  moves: string[]; // UCI moves from startpos
  fen: string; // Normalized 4-field FEN
  ply: number; // Half-moves from startpos
}

const LICHESS_BASE_URL = 'https://raw.githubusercontent.com/lichess-org/chess-openings/master/';
const ECO_FILES = ['a.tsv', 'b.tsv', 'c.tsv', 'd.tsv', 'e.tsv'];
const OUTPUT_PATH = `${__dirname}/../src/eco/eco.ts`;

// Check if --force flag is passed
const FORCE_REBUILD = process.argv.includes('--force');

/**
 * Normalize FEN to 4 fields (piece placement, active color, castling, en passant)
 * Drops halfmove clock and fullmove number
 */
function normalizeFen(fen: string): string {
  const parts = fen.trim().split(/\s+/);
  return parts.length >= 4 ? parts.slice(0, 4).join(' ') : fen;
}

/**
 * Parse PGN moves string into UCI move array using chess.js
 * Returns moves array and final FEN
 */
function parsePgnToUci(pgn: string): { moves: string[]; fen: string; ply: number } {
  const chess = new Chess();
  const moves: string[] = [];

  // Remove move numbers (1., 2., etc.) and split by whitespace
  const sanitized = pgn.replace(/\d+\.\s*/g, '').trim();
  if (!sanitized) return { moves: [], fen: chess.fen(), ply: 0 };

  const moveStrings = sanitized.split(/\s+/);

  for (const san of moveStrings) {
    try {
      const move = chess.move(san, { sloppy: true });
      if (move) {
        moves.push(move.from + move.to + (move.promotion || ''));
      }
    } catch {
      // Invalid move in PGN - skip this opening
      console.warn(`Failed to parse move "${san}" in PGN: ${pgn}`);
      return { moves: [], fen: chess.fen(), ply: moves.length };
    }
  }

  return { moves, fen: chess.fen(), ply: moves.length };
}

/**
 * Download and parse a single TSV file
 */
async function downloadAndParseTsv(filename: string): Promise<RawOpening[]> {
  const url = `${LICHESS_BASE_URL}${filename}`;
  console.log(`Downloading ${url}...`);

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download ${filename}: ${response.statusText}`);
  }

  const text = await response.text();
  const lines = text.trim().split('\n');
  const openings: RawOpening[] = [];

  for (const line of lines) {
    const [eco, name, pgn] = line.split('\t');
    if (eco && name && pgn) {
      openings.push({ eco, name, pgn });
    }
  }

  console.log(`  Parsed ${openings.length} openings from ${filename}`);
  return openings;
}

/**
 * Build prefix tree (trie) from parsed openings
 */
function buildEcoTree(openings: ParsedOpening[]): EcoNode {
  const root: EcoNode = {};

  for (const op of openings) {
    let node = root;

    for (let i = 0; i < op.moves.length; i++) {
      const move = op.moves[i];

      if (!node.children) {
        node.children = {};
      }
      if (!node.children[move]) {
        node.children[move] = {};
      }
      node = node.children[move];
    }

    // At the final node, add this opening
    if (!node.openings) {
      node.openings = [];
    }
    node.openings.push({
      eco: op.eco,
      name: op.name,
      ply: op.ply,
    });
  }

  // Sort openings at each node: fewer plies first, then lexicographic ECO code
  function sortNode(node: EcoNode): void {
    if (node.openings) {
      node.openings.sort((a, b) => {
        if (a.ply !== b.ply) return a.ply - b.ply;
        return a.eco.localeCompare(b.eco);
      });
    }
    if (node.children) {
      for (const child of Object.values(node.children)) {
        sortNode(child);
      }
    }
  }

  sortNode(root);
  return root;
}

/**
 * Serialize EcoNode to TypeScript source code
 */
function serializeEcoNode(node: EcoNode, indent: string = '  '): string {
  const parts: string[] = [];

  if (node.openings && node.openings.length > 0) {
    parts.push(`${indent}openings: [`);
    for (const op of node.openings) {
      parts.push(`${indent}  { eco: "${op.eco}", name: "${escapeString(op.name)}", ply: ${op.ply} },`);
    }
    parts.push(`${indent}],`);
  }

  if (node.children && Object.keys(node.children).length > 0) {
    parts.push(`${indent}children: {`);
    for (const [move, child] of Object.entries(node.children)) {
      parts.push(`${indent}  "${move}": {`);
      parts.push(serializeEcoNode(child, indent + '    '));
      parts.push(`${indent}  },`);
    }
    parts.push(`${indent}},`);
  }

  return parts.join('\n');
}

function escapeString(str: string): string {
  return str.replace(/"/g, '\\"').replace(/\\/g, '\\\\');
}

/**
 * Count nodes in tree for stats
 */
function countNodes(node: EcoNode): number {
  let count = 1;
  if (node.children) {
    for (const child of Object.values(node.children)) {
      count += countNodes(child);
    }
  }
  return count;
}

/**
 * Count total openings in tree
 */
function countOpenings(node: EcoNode): number {
  let count = node.openings?.length || 0;
  if (node.children) {
    for (const child of Object.values(node.children)) {
      count += countOpenings(child);
    }
  }
  return count;
}

/**
 * Get max depth of tree
 */
function getMaxDepth(node: EcoNode, currentDepth: number = 0): number {
  let max = currentDepth;
  if (node.children) {
    for (const child of Object.values(node.children)) {
      max = Math.max(max, getMaxDepth(child, currentDepth + 1));
    }
  }
  return max;
}

async function main(): Promise<void> {
  console.log('Building ECO opening book...\n');

  // Check if output already exists and we're not forcing a rebuild
  if (!FORCE_REBUILD) {
    try {
      const { statSync } = await import('fs');
      statSync(OUTPUT_PATH);
      console.log(`ECO file already exists at ${OUTPUT_PATH}. Use --force to rebuild.`);
      console.log('Skipping download and build.\n');
      return;
    } catch {
      // File doesn't exist, continue with build
    }
  }

  // Download and parse all TSV files
  let allRawOpenings: RawOpening[] = [];
  for (const file of ECO_FILES) {
    const openings = await downloadAndParseTsv(file);
    allRawOpenings = allRawOpenings.concat(openings);
  }

  console.log(`\nTotal raw openings: ${allRawOpenings.length}`);

  // Parse PGN to UCI and build FEN map
  const parsedOpenings: ParsedOpening[] = [];
  let skipped = 0;

  for (const raw of allRawOpenings) {
    const { moves, fen, ply } = parsePgnToUci(raw.pgn);
    if (moves.length > 0) {
      parsedOpenings.push({
        eco: raw.eco,
        name: raw.name,
        moves,
        fen: normalizeFen(fen),
        ply,
      });
    } else {
      skipped++;
    }
  }

  console.log(`Successfully parsed: ${parsedOpenings.length}`);
  console.log(`Skipped (empty/invalid): ${skipped}`);

  // Build prefix tree
  const ecoTree = buildEcoTree(parsedOpenings);

  // Generate stats
  const nodeCount = countNodes(ecoTree);
  const openingCount = countOpenings(ecoTree);
  const maxDepth = getMaxDepth(ecoTree);

  console.log(`\nTree stats:`);
  console.log(`  Nodes: ${nodeCount}`);
  console.log(`  Openings: ${openingCount}`);
  console.log(`  Max depth: ${maxDepth} plies`);

  // Generate TypeScript output
  const tsOutput = `// GENERATED — DO NOT EDIT
// Built from Lichess chess-openings (CC0) on ${new Date().toISOString()}
// Source: ${LICHESS_BASE_URL}{a,b,c,d,e}.tsv
// Tree nodes: ${nodeCount}, Openings: ${openingCount}, Max depth: ${maxDepth}

export interface EcoNode {
  openings?: { eco: string; name: string; ply: number }[];
  children?: Record<string, EcoNode>;
}

export const ecoTree: EcoNode = {
${serializeEcoNode(ecoTree)}
};
`;

  // Ensure output directory exists
  mkdirSync(dirname(OUTPUT_PATH), { recursive: true });

  // Write generated file
  writeFileSync(OUTPUT_PATH, tsOutput, 'utf-8');
  console.log(`\nWritten to ${OUTPUT_PATH}`);
  console.log('\nECO build complete!');
}

main().catch((err) => {
  console.error('Build failed:', err);
  process.exit(1);
});