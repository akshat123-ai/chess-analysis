import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { classifyMove } from '../packages/core/src/classification/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const analysisDir = path.resolve(__dirname, '../tests/reference/analysis');

const games = [
  { name: 'Opera Game (Morphy vs Duke of Brunswick & Count Isouard, 1858)', file: 'opera-game.json' },
  { name: 'Evergreen Game (Adolf Anderssen vs Jean Dufresne, 1852)', file: 'evergreen-game.json' },
  { name: 'Blunder Game (Synthetic / Obvious Blunder Demonstration)', file: 'blunder-game.json' },
];

function formatEval(evalObj) {
  if (!evalObj) return 'N/A';
  if (evalObj.mate !== undefined && evalObj.mate !== null) {
    return evalObj.mate > 0 ? `#+${evalObj.mate}` : `#${evalObj.mate}`;
  }
  if (evalObj.cp !== undefined && evalObj.cp !== null) {
    const val = (evalObj.cp / 100).toFixed(2);
    return evalObj.cp > 0 ? `+${val}` : `${val}`;
  }
  return '0.00';
}

function getMoverEval(pos, color) {
  if (!pos || !pos.lines || pos.lines.length === 0) return null;
  const top = pos.lines[0];
  const mult = color === 'w' ? 1 : -1;
  if (top.score?.kind === 'mate') {
    return { mate: top.score.value * mult };
  }
  if (top.score?.kind === 'cp') {
    return { cp: top.score.value * mult };
  }
  return { cp: 0 };
}

let report = `# Classification Review Report

This report summarizes the move classifications and the top 10 largest win-percent swings for each of the three golden benchmark games analyzed with Stockfish 19 (depth 14, MultiPV 2). Stored analysis files are located in \`tests/reference/analysis/\`.

All evaluations and win percentages in the tables below are presented from the **mover's perspective**.

---
`;

for (const gameInfo of games) {
  const filePath = path.join(analysisDir, gameInfo.file);
  if (!fs.existsSync(filePath)) {
    console.error(`Missing fixture: ${filePath}`);
    continue;
  }
  const fixture = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  
  const classifiedMoves = [];

  for (let i = 0; i < fixture.moves.length; i++) {
    const move = fixture.moves[i];
    const beforePos = fixture.positions[i];
    const afterPos = fixture.positions[i + 1];

    const result = classifyMove(
      {
        fenBefore: move.fenBefore,
        fenAfter: move.fenAfter,
        before: beforePos,
        after: afterPos,
        playedUci: move.uci,
        color: move.color,
        legalMoveCount: move.legalMoveCount,
      },
      move.ply
    );

    const bestMoveUci = beforePos?.lines?.[0]?.pv?.[0] || 'N/A';
    
    // Mover evals
    const beforeMoverEval = getMoverEval(beforePos, move.color);
    
    // For after eval from mover view: afterPos is opponent's turn, so invert opponent's eval
    let afterMoverEval = null;
    if (afterPos && afterPos.lines && afterPos.lines.length > 0) {
      const oppEval = getMoverEval(afterPos, move.color === 'w' ? 'b' : 'w');
      if (oppEval) {
        if (oppEval.mate !== undefined && oppEval.mate !== null) {
          afterMoverEval = { mate: -oppEval.mate };
        } else if (oppEval.cp !== undefined && oppEval.cp !== null) {
          afterMoverEval = { cp: -oppEval.cp };
        }
      }
    }

    classifiedMoves.push({
      ply: move.ply,
      moveNumber: Math.ceil(move.ply / 2),
      color: move.color,
      san: move.san,
      uci: move.uci,
      bestMove: bestMoveUci,
      beforeEval: formatEval(beforeMoverEval),
      afterEval: formatEval(afterMoverEval),
      winPctBefore: result.winPctBefore.toFixed(1) + '%',
      winPctAfter: result.winPctAfter.toFixed(1) + '%',
      winPctLoss: result.winPctLoss,
      class: result.class,
    });
  }

  // Sort descending by winPctLoss
  const topSwings = [...classifiedMoves]
    .sort((a, b) => b.winPctLoss - a.winPctLoss)
    .slice(0, 10);

  report += `\n## ${gameInfo.name}\n\n`;
  report += `**Engine:** ${fixture.engine} | **Depth:** ${fixture.depth} | **MultiPV:** ${fixture.multipv} | **Total Plies:** ${fixture.moves.length}\n\n`;
  report += `### Top 10 Win-Percent Swings\n\n`;
  report += `| Rank | Ply | Move | Played UCI | Best Move | Eval Before (Mover) | Eval After (Mover) | Win% Before | Win% After | Swing (Loss) | Assigned Class |\n`;
  report += `|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|\n`;

  topSwings.forEach((m, idx) => {
    const moveNotation = m.color === 'w' ? `${m.moveNumber}. ${m.san}` : `${m.moveNumber}... ${m.san}`;
    report += `| ${idx + 1} | ${m.ply} | ${moveNotation} | \`${m.uci}\` | \`${m.bestMove}\` | ${m.beforeEval} | ${m.afterEval} | ${m.winPctBefore} | ${m.winPctAfter} | **-${m.winPctLoss.toFixed(1)}%** | **${m.class}** |\n`;
  });

  report += `\n`;
}

const outputPath = path.resolve(__dirname, '../docs/CLASSIFICATION_REVIEW.md');
fs.writeFileSync(outputPath, report, 'utf8');
console.log(`Generated review report at ${outputPath}`);
