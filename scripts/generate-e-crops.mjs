import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'docs', 'ui', 'E');
const dDir = path.join(rootDir, 'docs', 'ui', 'D');

async function main() {
  const browser = await chromium.launch({ headless: true });

  // 1. Capture closeup-eval-card.png directly from page
  console.log('Capturing closeup-eval-card.png...');
  const page = await browser.newPage({ viewport: { width: 1912, height: 877 } });
  
  // Start server if needed
  const serverPath = path.join(rootDir, 'apps', 'web', '.next', 'standalone', 'apps', 'web', 'server.js');
  let proc = null;
  const isUp = await fetch('http://localhost:3000').then(r => r.ok).catch(() => false);
  if (!isUp) {
    const { spawn } = await import('node:child_process');
    proc = spawn('node', [serverPath], {
      cwd: path.join(rootDir, 'apps', 'web', '.next', 'standalone', 'apps', 'web'),
      env: { ...process.env, PORT: '3000', HOSTNAME: '0.0.0.0' },
      stdio: 'ignore',
    });
    for (let i = 0; i < 30; i++) {
      await new Promise(r => setTimeout(r, 500));
      const up = await fetch('http://localhost:3000').then(r => r.ok).catch(() => false);
      if (up) break;
    }
  }

  await page.goto('http://localhost:3000');
  await page.waitForSelector('[data-testid="chess-board"]');
  const evalCard = page.locator('[data-testid="eval-graph"], .eval-graph-card').first();
  await evalCard.screenshot({ path: path.join(outDir, 'closeup-eval-card.png') });
  console.log('Saved: closeup-eval-card.png');
  await page.close();

  // 2. Generate Before & After individual crops and composite comparisons
  const compPage = await browser.newPage({ viewport: { width: 1200, height: 1000 } });

  const generateComparison = async ({ title, beforeFile, afterFile, beforeCrop, afterCrop, prefix, outFile }) => {
    const beforeBase64 = fs.existsSync(beforeFile) ? fs.readFileSync(beforeFile).toString('base64') : null;
    const afterBase64 = fs.existsSync(afterFile) ? fs.readFileSync(afterFile).toString('base64') : null;

    if (!beforeBase64 || !afterBase64) {
      console.warn(`Skipping comparison ${title}: missing source image.`);
      return;
    }

    // Save individual before crop
    await compPage.setContent(`
      <html><body style="margin:0;background:transparent;">
        <canvas id="c" width="${beforeCrop.w}" height="${beforeCrop.h}"></canvas>
        <script>
          const c = document.getElementById('c');
          const ctx = c.getContext('2d');
          const img = new Image();
          img.onload = () => ctx.drawImage(img, ${beforeCrop.x}, ${beforeCrop.y}, ${beforeCrop.w}, ${beforeCrop.h}, 0, 0, ${beforeCrop.w}, ${beforeCrop.h});
          img.src = 'data:image/png;base64,' + "${beforeBase64}";
        </script>
      </body></html>
    `);
    await compPage.waitForTimeout(150);
    await compPage.locator('#c').screenshot({ path: path.join(outDir, `${prefix}_before.png`) });

    // Save individual after crop
    await compPage.setContent(`
      <html><body style="margin:0;background:transparent;">
        <canvas id="c" width="${afterCrop.w}" height="${afterCrop.h}"></canvas>
        <script>
          const c = document.getElementById('c');
          const ctx = c.getContext('2d');
          const img = new Image();
          img.onload = () => ctx.drawImage(img, ${afterCrop.x}, ${afterCrop.y}, ${afterCrop.w}, ${afterCrop.h}, 0, 0, ${afterCrop.w}, ${afterCrop.h});
          img.src = 'data:image/png;base64,' + "${afterBase64}";
        </script>
      </body></html>
    `);
    await compPage.waitForTimeout(150);
    await compPage.locator('#c').screenshot({ path: path.join(outDir, `${prefix}_after.png`) });

    // Save combined side-by-side card
    await compPage.setContent(`
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { margin: 0; background: #0f172a; color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 20px; box-sizing: border-box; }
          h2 { font-size: 16px; margin: 0 0 12px; color: #38bdf8; font-weight: 700; }
          .container { display: flex; gap: 16px; align-items: flex-start; }
          .card { background: #1e293b; border: 1px solid #334155; border-radius: 8px; padding: 12px; display: flex; flex-direction: column; gap: 8px; }
          .badge { font-size: 12px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.05em; padding: 2px 8px; border-radius: 4px; width: fit-content; }
          .badge-before { background: #ef4444; color: white; }
          .badge-after { background: #10b981; color: white; }
          canvas { border: 1px solid #475569; border-radius: 4px; max-width: 100%; }
        </style>
      </head>
      <body>
        <h2>${title}</h2>
        <div class="container">
          <div class="card">
            <span class="badge badge-before">Round D (Before)</span>
            <canvas id="canvas-before" width="${beforeCrop.w}" height="${beforeCrop.h}"></canvas>
          </div>
          <div class="card">
            <span class="badge badge-after">Round E Fix (After)</span>
            <canvas id="canvas-after" width="${afterCrop.w}" height="${afterCrop.h}"></canvas>
          </div>
        </div>
        <script>
          function drawCrop(canvasId, base64, crop) {
            const canvas = document.getElementById(canvasId);
            const ctx = canvas.getContext('2d');
            const img = new Image();
            img.onload = () => {
              ctx.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, crop.w, crop.h);
            };
            img.src = 'data:image/png;base64,' + base64;
          }
          drawCrop('canvas-before', "${beforeBase64}", ${JSON.stringify(beforeCrop)});
          drawCrop('canvas-after', "${afterBase64}", ${JSON.stringify(afterCrop)});
        </script>
      </body>
      </html>
    `);

    await compPage.waitForTimeout(200);
    const containerEl = compPage.locator('body');
    await containerEl.screenshot({ path: path.join(outDir, outFile) });
    console.log(`Saved: ${outFile} + ${prefix}_before.png & ${prefix}_after.png`);
  };

  const dRef = path.join(dDir, '1916x877_dark_opera_analysed_summary.png');
  const eRef = path.join(outDir, '1912x877_dark_opera_analysed_summary.png');

  // F1: Tab Label Truncation (Summary tab button)
  await generateComparison({
    title: 'F1: Tab Label Truncation (Active Tab Fit Without Truncation)',
    beforeFile: dRef,
    afterFile: eRef,
    beforeCrop: { x: 1090, y: 180, w: 160, h: 42 },
    afterCrop: { x: 1090, y: 180, w: 160, h: 42 },
    prefix: 'f1_tabs',
    outFile: 'f1_tabs_comparison.png',
  });

  // F2: Tab Bar Discoverability (desktop full labels + More menu)
  await generateComparison({
    title: 'F2: Tab Bar Discoverability (Primary Tabs with Icon+Text & More Menu)',
    beforeFile: dRef,
    afterFile: eRef,
    beforeCrop: { x: 1090, y: 180, w: 460, h: 42 },
    afterCrop: { x: 1090, y: 180, w: 460, h: 42 },
    prefix: 'f2_tabs',
    outFile: 'f2_tabs_comparison.png',
  });

  // F3: Move List (accessible table layout, collapsible legend, >=8 rows)
  await generateComparison({
    title: 'F3: Move List - Accessible Table Rendering & Collapsible Legend',
    beforeFile: dRef,
    afterFile: eRef,
    beforeCrop: { x: 1085, y: 515, w: 480, h: 335 },
    afterCrop: { x: 1085, y: 515, w: 480, h: 335 },
    prefix: 'f3_movelist',
    outFile: 'f3_movelist_comparison.png',
  });

  // F4: Visual Hierarchy (header height <= 56px, secondary Open Board Editor button)
  await generateComparison({
    title: 'F4: Visual Hierarchy - Header Controls Consistency & Single Primary Button',
    beforeFile: dRef,
    afterFile: eRef,
    beforeCrop: { x: 1250, y: 0, w: 660, h: 48 },
    afterCrop: { x: 1250, y: 0, w: 660, h: 48 },
    prefix: 'f4_hierarchy',
    outFile: 'f4_hierarchy_comparison.png',
  });

  // F5: Player Strips (32px height, PGN Morphy header, pure material diff)
  await generateComparison({
    title: 'F5: Player Strips - 32px Height, PGN Names, Material Difference Badges',
    beforeFile: dRef,
    afterFile: eRef,
    beforeCrop: { x: 345, y: 50, w: 720, h: 40 },
    afterCrop: { x: 345, y: 50, w: 720, h: 40 },
    prefix: 'f5_playerstrips',
    outFile: 'f5_playerstrips_comparison.png',
  });

  // F6: Eval Card (constant 120px height, SVG faint chart frame)
  await generateComparison({
    title: 'F6: Eval Graph Card - Constant 120px Height & Faint Frame',
    beforeFile: dRef,
    afterFile: eRef,
    beforeCrop: { x: 1085, y: 50, w: 480, h: 125 },
    afterCrop: { x: 1085, y: 50, w: 480, h: 125 },
    prefix: 'f6_evalcard',
    outFile: 'f6_evalcard_comparison.png',
  });

  // F7: Piece sets comparison (header selector area)
  await generateComparison({
    title: 'F7: Piece Sets - Spatial & Chessnut Permissive Open-Source Sets Added',
    beforeFile: dRef,
    afterFile: eRef,
    beforeCrop: { x: 1450, y: 0, w: 320, h: 48 },
    afterCrop: { x: 1450, y: 0, w: 320, h: 48 },
    prefix: 'f7_piecesets',
    outFile: 'f7_piecesets_comparison.png',
  });

  // F8: Footer (clean attribution, height <= 28px)
  await generateComparison({
    title: 'F8: Footer - Clean Attribution String & Height <= 28px',
    beforeFile: dRef,
    afterFile: eRef,
    beforeCrop: { x: 600, y: 845, w: 712, h: 32 },
    afterCrop: { x: 600, y: 845, w: 712, h: 32 },
    prefix: 'f8_footer',
    outFile: 'f8_footer_comparison.png',
  });

  await compPage.close();
  await browser.close();
  if (proc) proc.kill();
  console.log('All crops and comparisons successfully generated.');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
