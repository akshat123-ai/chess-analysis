import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const sets = [
  { id: 'cburnett', name: 'Cburnett', license: 'CC BY-SA 3.0 / GFDL', author: 'Colin M.L. Burnett' },
  { id: 'merida', name: 'Merida', license: 'GPLv2+', author: 'Armando Hernandez Marroquin' },
  { id: 'spatial', name: 'Spatial', license: 'MIT', author: 'Maurizio Monge' },
  { id: 'chessnut', name: 'Chessnut', license: 'Apache 2.0', author: 'Alexis Luengas' },
];

const pieceCodes = ['wK', 'wQ', 'wR', 'wB', 'wN', 'wP', 'bK', 'bQ', 'bR', 'bB', 'bN', 'bP'];

// Helper to get base64 data URI of local SVG
function getPieceDataUri(setId, code) {
  const filePath = path.join(rootDir, 'apps/web/public/pieces', setId, `${code}.svg`);
  const svgContent = fs.readFileSync(filePath, 'utf8');
  return `data:image/svg+xml;base64,${Buffer.from(svgContent).toString('base64')}`;
}

const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Piece Sets Comparison</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: #0f172a;
      color: #f8fafc;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      padding: 32px;
    }
    h1 { font-size: 24px; margin-bottom: 8px; font-weight: 800; color: #38bdf8; }
    .subtitle { font-size: 14px; color: #94a3b8; margin-bottom: 24px; }
    .section-title { font-size: 18px; margin: 24px 0 12px; font-weight: 700; color: #f1f5f9; border-bottom: 1px solid #334155; padding-bottom: 6px; }
    .grid { display: flex; flex-direction: column; gap: 16px; }
    .set-row { background: #1e293b; border: 1px solid #334155; border-radius: 8px; padding: 16px; display: flex; flex-direction: column; gap: 8px; }
    .set-meta { display: flex; justify-content: space-between; align-items: baseline; }
    .set-name { font-size: 16px; font-weight: bold; color: #38bdf8; }
    .set-license { font-size: 12px; color: #cbd5e1; font-mono; }
    .pieces-row { display: flex; gap: 4px; }
    .square-light { background: #eeeed2; }
    .square-dark { background: #769656; }
    .square {
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 4px;
    }
    .img-contain {
      object-fit: contain;
      pointer-events: none;
    }
  </style>
</head>
<body>
  <h1>Chess Piece Sets Comparison: 64 px vs 78 px (Board Size)</h1>
  <div class="subtitle">Audited and verified sets under permissive/open-source licenses (CC BY-SA, GPL, MIT, Apache 2.0). Zero NC/proprietary sets.</div>

  <div class="section-title">1. Icon / Square Size: 64 px</div>
  <div class="grid">
    ${sets.map(s => `
      <div class="set-row">
        <div class="set-meta">
          <span class="set-name">${s.name} (${s.author})</span>
          <span class="set-license">License: ${s.license}</span>
        </div>
        <div class="pieces-row">
          ${pieceCodes.map((code, idx) => `
            <div class="square ${idx % 2 === 0 ? 'square-light' : 'square-dark'}" style="width: 64px; height: 64px;">
              <img class="img-contain" style="width: 56px; height: 56px;" src="${getPieceDataUri(s.id, code)}" alt="${code}" />
            </div>
          `).join('')}
        </div>
      </div>
    `).join('')}
  </div>

  <div class="section-title">2. Actual Board Square Size: 78 px (1912x877 Viewport)</div>
  <div class="grid">
    ${sets.map(s => `
      <div class="set-row">
        <div class="set-meta">
          <span class="set-name">${s.name} (${s.author})</span>
          <span class="set-license">License: ${s.license}</span>
        </div>
        <div class="pieces-row">
          ${pieceCodes.map((code, idx) => `
            <div class="square ${idx % 2 === 0 ? 'square-light' : 'square-dark'}" style="width: 78px; height: 78px;">
              <img class="img-contain" style="width: 70px; height: 70px;" src="${getPieceDataUri(s.id, code)}" alt="${code}" />
            </div>
          `).join('')}
        </div>
      </div>
    `).join('')}
  </div>
</body>
</html>
`;

async function main() {
  const outDir = path.join(rootDir, 'docs/ui/E');
  fs.mkdirSync(outDir, { recursive: true });

  const tempHtml = path.join(outDir, 'temp-piece-comparison.html');
  fs.writeFileSync(tempHtml, htmlContent, 'utf8');

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 1600 } });
  await page.goto(`file://${tempHtml.replace(/\\/g, '/')}`);
  await page.waitForTimeout(500);

  const screenshotPath = path.join(outDir, 'piece_comparison.png');
  await page.screenshot({ path: screenshotPath, fullPage: true });
  console.log('Saved comparison screenshot to:', screenshotPath);

  await browser.close();
  fs.unlinkSync(tempHtml);
}

main().catch(err => { console.error(err); process.exit(1); });
