import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import { spawn } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'docs', 'ui', 'E');
const dDir = path.join(rootDir, 'docs', 'ui', 'D');

if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

// 6 viewports required by F9
const VIEWPORTS = [
  { width: 1912, height: 877, name: '1912x877' },
  { width: 1536, height: 700, name: '1536x700' },
  { width: 1366, height: 590, name: '1366x590' },
  { width: 1024, height: 700, name: '1024x700' },
  { width: 820, height: 1100, name: '820x1100' },
  { width: 390, height: 700, name: '390x700' },
];

const THEMES = ['dark', 'light'];

const OPERA_PGN = `[Event "Paris"]
[Site "Paris FRA"]
[Date "1858.??.??"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;

function checkServer(port = 3000) {
  return new Promise((resolve) => {
    const req = http.get(`http://localhost:${port}`, (res) => {
      resolve(res.statusCode === 200 || res.statusCode === 304);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(1000, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function startServerIfNeeded() {
  const isUp = await checkServer(3000);
  if (isUp) return null;

  console.log('Starting Next.js server on port 3000...');
  const standaloneStatic = path.join(rootDir, 'apps', 'web', '.next', 'standalone', 'apps', 'web', '.next', 'static');
  const sourceStatic = path.join(rootDir, 'apps', 'web', '.next', 'static');
  if (fs.existsSync(sourceStatic)) {
    fs.cpSync(sourceStatic, standaloneStatic, { recursive: true, force: true });
  }
  const standalonePublic = path.join(rootDir, 'apps', 'web', '.next', 'standalone', 'apps', 'web', 'public');
  const sourcePublic = path.join(rootDir, 'apps', 'web', 'public');
  if (fs.existsSync(sourcePublic)) {
    fs.cpSync(sourcePublic, standalonePublic, { recursive: true, force: true });
  }

  const serverPath = path.join(rootDir, 'apps', 'web', '.next', 'standalone', 'apps', 'web', 'server.js');
  let proc;
  if (fs.existsSync(serverPath)) {
    proc = spawn('node', [serverPath], {
      cwd: path.join(rootDir, 'apps', 'web', '.next', 'standalone', 'apps', 'web'),
      env: { ...process.env, PORT: '3000', HOSTNAME: '0.0.0.0' },
      stdio: 'ignore',
    });
  } else {
    proc = spawn('pnpm', ['--filter', 'web', 'start'], {
      cwd: rootDir,
      env: { ...process.env, PORT: '3000' },
      stdio: 'ignore',
      shell: true,
    });
  }

  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    if (await checkServer(3000)) {
      console.log('Server is ready on port 3000.');
      return proc;
    }
  }
  throw new Error('Server failed to start on port 3000 after 40 seconds.');
}

async function captureEvidence() {
  const serverProc = await startServerIfNeeded();
  const browser = await chromium.launch({ headless: true });

  const states = [
    {
      id: 'initial',
      setup: async (page) => {
        await page.evaluate(() => {
          if (window.useChessStore) {
            const s = window.useChessStore.getState();
            s.newGame();
            window.useChessStore.setState({ evaluations: [], summary: null });
          }
          const tab = document.querySelector('[data-testid="tab-summary"]');
          if (tab) tab.click();
        });
      },
    },
    {
      id: 'piece_selected',
      setup: async (page) => {
        await page.evaluate(() => {
          if (window.useChessStore) {
            const s = window.useChessStore.getState();
            s.newGame();
            window.useChessStore.setState({ evaluations: [], summary: null });
          }
        });
        const e2 = page.locator('[data-sq="e2"]');
        if (await e2.isVisible()) {
          await e2.dispatchEvent('pointerdown');
          await e2.dispatchEvent('pointerup');
        }
      },
    },
    {
      id: 'opera_analysed_summary',
      setup: async (page) => {
        await page.evaluate((pgn) => {
          if (window.useChessStore) {
            const s = window.useChessStore.getState();
            s.loadPgn(pgn);
            if (typeof s.goToPath === 'function') s.goToPath(Array(19).fill(0));
            window.useChessStore.setState({
              evaluations: [
                { fen: 'start', score: 0.2, depth: 18, winRate: 50 },
                { fen: 'mid', score: 2.4, depth: 18, winRate: 75 },
              ],
              summary: {
                white: { accuracy: 94.2, acpl: 18.5, counts: { Brilliant: 1, Best: 10, Excellent: 4, Good: 1, Inaccuracy: 1, Mistake: 0, Blunder: 0 } },
                black: { accuracy: 68.4, acpl: 64.2, counts: { Best: 5, Excellent: 3, Good: 2, Inaccuracy: 3, Mistake: 2, Blunder: 1 } },
                criticalMoments: [
                  { ply: 18, color: 'b', playedUci: 'b7b5', class: 'Mistake', winPctLoss: 15.2 },
                  { ply: 19, color: 'w', playedUci: 'c3b5', class: 'Brilliant', winPctLoss: 0.0 },
                  { ply: 30, color: 'b', playedUci: 'd8d7', class: 'Blunder', winPctLoss: 24.2 },
                ],
              },
            });
          }
          const tab = document.querySelector('[data-testid="tab-summary"]');
          if (tab) tab.click();
        }, OPERA_PGN);
      },
    },
    {
      id: 'lines',
      setup: async (page) => {
        await page.evaluate(() => {
          const btn = document.querySelector('[data-testid="tab-lines"]') || document.querySelector('[data-testid="menu-tab-lines"]');
          if (btn) btn.click();
        });
      },
    },
    {
      id: 'play_before',
      setup: async (page) => {
        await page.evaluate(() => {
          const btn = document.querySelector('[data-testid="tab-play"]') || document.querySelector('[data-testid="menu-tab-play"]');
          if (btn) btn.click();
        });
      },
    },
    {
      id: 'play_during',
      setup: async (page) => {
        await page.evaluate(() => {
          const btn = document.querySelector('[data-testid="tab-play"]') || document.querySelector('[data-testid="menu-tab-play"]');
          if (btn) btn.click();
          if (window.useChessStore) {
            const s = window.useChessStore.getState();
            s.makeMove('e2e4');
          }
        });
      },
    },
    {
      id: 'import_results',
      setup: async (page) => {
        await page.evaluate(() => {
          const btn = document.querySelector('[data-testid="tab-import"]') || document.querySelector('[data-testid="menu-tab-import"]');
          if (btn) btn.click();
        });
      },
    },
    {
      id: 'inputs',
      setup: async (page) => {
        await page.evaluate(() => {
          const btn = document.querySelector('[data-testid="tab-inputs"]') || document.querySelector('[data-testid="menu-tab-inputs"]');
          if (btn) btn.click();
        });
      },
    },
    {
      id: 'engine',
      setup: async (page) => {
        await page.evaluate(() => {
          let btn = document.querySelector('[data-testid="tab-engine"]');
          if (btn) {
            btn.click();
          } else {
            const moreBtn = document.querySelector('[data-testid="tab-more-btn"]');
            if (moreBtn) moreBtn.click();
            btn = document.querySelector('[data-testid="menu-tab-engine"]');
            if (btn) btn.click();
          }
        });
      },
    },
    {
      id: 'details',
      setup: async (page) => {
        await page.evaluate(() => {
          let btn = document.querySelector('[data-testid="tab-details"]');
          if (btn) {
            btn.click();
          } else {
            const moreBtn = document.querySelector('[data-testid="tab-more-btn"]');
            if (moreBtn) moreBtn.click();
            btn = document.querySelector('[data-testid="menu-tab-details"]');
            if (btn) btn.click();
          }
        });
      },
    },
    {
      id: 'board_editor',
      setup: async (page) => {
        await page.evaluate(() => {
          const btn = document.querySelector('[data-testid="toggle-board-editor-btn"]');
          if (btn && btn.textContent.includes('Open')) {
            btn.click();
          }
        });
        await page.waitForSelector('[role="dialog"][aria-label="Board Editor"]', { timeout: 3000 }).catch(() => {});
      },
    },
    {
      id: 'promotion_dialog',
      setup: async (page) => {
        // Close board editor if open
        await page.evaluate(() => {
          const btn = document.querySelector('[data-testid="toggle-board-editor-btn"]');
          if (btn && btn.textContent.includes('Close')) {
            btn.click();
          }
          if (window.useChessStore) {
            window.useChessStore.getState().loadFen('8/4P3/8/8/8/8/8/4K2k w - - 0 1');
          }
        });
        await page.waitForTimeout(100);
        const e7 = page.locator('[data-sq="e7"]');
        const e8 = page.locator('[data-sq="e8"]');
        if (await e7.isVisible()) {
          await e7.dispatchEvent('pointerdown');
          await e7.dispatchEvent('pointerup');
        }
        if (await e8.isVisible()) {
          await e8.dispatchEvent('pointerdown');
          await e8.dispatchEvent('pointerup');
        }
        await page.waitForSelector('[data-testid="promotion-dialog"]', { timeout: 3000 }).catch(() => {});
      },
    },
  ];

  try {
    console.log('Capturing F9 state screenshots across 6 viewports and 2 themes...');
    for (const vp of VIEWPORTS) {
      console.log(`\n--- Viewport: ${vp.name} ---`);
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await context.newPage();
      await page.goto('http://localhost:3000');
      await page.waitForSelector('[data-testid="chess-board"]', { timeout: 15000 });

      for (const theme of THEMES) {
        await page.evaluate((th) => {
          document.documentElement.setAttribute('data-theme', th);
          if (window.useChessStore) window.useChessStore.getState().setTheme(th);
        }, theme);

        for (const st of states) {
          // Teardown any promotion or modal
          await page.evaluate(() => {
            const btn = document.querySelector('[data-testid="toggle-board-editor-btn"]');
            if (btn && btn.textContent.includes('Close')) {
              btn.click();
            }
          }).catch(() => {});
          await page.keyboard.press('Escape').catch(() => {});

          await st.setup(page);
          await page.waitForTimeout(100);

          const filename = `${vp.name}_${theme}_${st.id}.png`;
          const filePath = path.join(outDir, filename);
          await page.screenshot({ path: filePath });
          console.log(`  Saved: ${filename}`);
        }
      }
      await context.close();
    }

    // Board theme screenshots (Green, Brown, Blue) in dark & light
    console.log('\nCapturing Board Theme screenshots...');
    const boardContext = await browser.newContext({ viewport: { width: 1912, height: 877 } });
    const bPage = await boardContext.newPage();
    await bPage.goto('http://localhost:3000');
    await bPage.waitForSelector('[data-testid="chess-board"]');

    await bPage.evaluate(() => {
      if (window.useChessStore) {
        window.useChessStore.getState().newGame();
        window.useChessStore.getState().makeMove('e2e4');
      }
    });

    for (const th of ['green', 'brown', 'blue']) {
      for (const mode of ['dark', 'light']) {
        await bPage.evaluate(({ theme, bTheme }) => {
          document.documentElement.setAttribute('data-theme', theme);
          document.documentElement.setAttribute('data-board-theme', bTheme);
          if (window.useChessStore) {
            window.useChessStore.getState().setTheme(theme);
            window.useChessStore.getState().setBoardTheme(bTheme);
          }
        }, { theme: mode, bTheme: th });
        await bPage.waitForTimeout(100);
        await bPage.screenshot({ path: path.join(outDir, `board_theme_${th}_${mode}.png`) });
        console.log(`  Saved: board_theme_${th}_${mode}.png`);
      }
      // Also save unqualified baseline name
      await bPage.screenshot({ path: path.join(outDir, `board_theme_${th}.png`) });
    }
    await boardContext.close();

    // Close-up crops
    console.log('\nCapturing Close-up Crops...');
    const cropContext = await browser.newContext({ viewport: { width: 1912, height: 877 } });
    const cPage = await cropContext.newPage();
    await cPage.goto('http://localhost:3000');
    await cPage.waitForSelector('[data-testid="chess-board"]');

    // Load analysed Opera game for rich close-ups
    await cPage.evaluate((pgn) => {
      if (window.useChessStore) {
        const s = window.useChessStore.getState();
        s.loadPgn(pgn);
        if (typeof s.goToPath === 'function') s.goToPath(Array(19).fill(0));
        window.useChessStore.setState({
          evaluations: [
            { fen: 'start', score: 0.2, depth: 18, winRate: 50 },
            { fen: 'mid', score: 2.4, depth: 18, winRate: 75 },
          ],
          summary: {
            white: { accuracy: 94.2, acpl: 18.5, counts: { Brilliant: 1, Best: 10, Excellent: 4, Good: 1, Inaccuracy: 1, Mistake: 0, Blunder: 0 } },
            black: { accuracy: 68.4, acpl: 64.2, counts: { Best: 5, Excellent: 3, Good: 2, Inaccuracy: 3, Mistake: 2, Blunder: 1 } },
          },
        });
      }
      const tab = document.querySelector('[data-testid="tab-summary"]');
      if (tab) tab.click();
    }, OPERA_PGN);
    await cPage.waitForTimeout(200);

    // 1. Header close-up
    const headerEl = cPage.locator('.app-header');
    if (await headerEl.isVisible()) {
      await headerEl.screenshot({ path: path.join(outDir, 'closeup-header.png') });
      console.log('  Saved: closeup-header.png');
    }

    // 2. Tab bar close-up
    const tabBarEl = cPage.locator('[role="tablist"], .side-panel-tabs').first();
    if (await tabBarEl.isVisible()) {
      await tabBarEl.screenshot({ path: path.join(outDir, 'closeup-tab-bar.png') });
      console.log('  Saved: closeup-tab-bar.png');
    }

    // 3. Move list close-up
    const moveListEl = cPage.locator('.side-panel-movelist');
    if (await moveListEl.isVisible()) {
      await moveListEl.screenshot({ path: path.join(outDir, 'closeup-move-list.png') });
      console.log('  Saved: closeup-move-list.png');
    }

    // 4. Player strips close-up
    const boardWrapperEl = cPage.locator('.chess-board-wrapper');
    if (await boardWrapperEl.isVisible()) {
      await boardWrapperEl.screenshot({ path: path.join(outDir, 'closeup-player-strips.png') });
      console.log('  Saved: closeup-player-strips.png');
    }

    // 5. Eval graph card close-up
    const evalCardEl = cPage.locator('[data-testid="eval-graph"], .eval-graph-card').first();
    if (await evalCardEl.isVisible()) {
      await evalCardEl.screenshot({ path: path.join(outDir, 'closeup-eval-card.png') });
      console.log('  Saved: closeup-eval-card.png');
    }

    await cropContext.close();

    // Generate Before & After side-by-side comparison crops for defects F1 through F8
    console.log('\nGenerating Before & After comparison crops (F1 - F8)...');
    const compPage = await browser.newPage({ viewport: { width: 1200, height: 1000 } });

    // Helper to render before & after canvas comparison and individual crops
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
      console.log(`  Saved comparison: ${outFile} (+ individual ${prefix}_before.png & ${prefix}_after.png)`);
    };

    const dRef = path.join(dDir, '1916x877_dark_opera_analysed_summary.png');
    const eRef = path.join(outDir, '1912x877_dark_opera_analysed_summary.png');

    // F1: Tab Label Truncation ("S..." vs "Summary")
    await generateComparison({
      title: 'F1: Tab Label Truncation (Active Tab Fit Without Truncation)',
      beforeFile: dRef,
      afterFile: eRef,
      beforeCrop: { x: 1300, y: 170, w: 200, h: 56 },
      afterCrop: { x: 1300, y: 170, w: 200, h: 56 },
      prefix: 'f1_tabs',
      outFile: 'f1_tabs_comparison.png',
    });

    // F2: Tab Bar Discoverability (desktop full labels + More menu)
    await generateComparison({
      title: 'F2: Tab Bar Discoverability (Primary Tabs with Icon+Text & More Menu)',
      beforeFile: dRef,
      afterFile: eRef,
      beforeCrop: { x: 1300, y: 170, w: 580, h: 56 },
      afterCrop: { x: 1300, y: 170, w: 580, h: 56 },
      prefix: 'f2_tabs',
      outFile: 'f2_tabs_comparison.png',
    });

    // F3: Move List (accessible table layout, collapsible legend, >=8 rows)
    await generateComparison({
      title: 'F3: Move List - Accessible Table Rendering & Collapsible Legend',
      beforeFile: dRef,
      afterFile: eRef,
      beforeCrop: { x: 1300, y: 550, w: 580, h: 290 },
      afterCrop: { x: 1300, y: 550, w: 580, h: 290 },
      prefix: 'f3_movelist',
      outFile: 'f3_movelist_comparison.png',
    });

    // F4: Visual Hierarchy (header height <= 56px, secondary Open Board Editor button)
    await generateComparison({
      title: 'F4: Visual Hierarchy - Header Controls Consistency & Single Primary Button',
      beforeFile: dRef,
      afterFile: eRef,
      beforeCrop: { x: 0, y: 0, w: 1000, h: 64 },
      afterCrop: { x: 0, y: 0, w: 1000, h: 56 },
      prefix: 'f4_hierarchy',
      outFile: 'f4_hierarchy_comparison.png',
    });

    // F5: Player Strips (32px height, PGN Morphy header, pure material diff)
    await generateComparison({
      title: 'F5: Player Strips - 32px Height, PGN Names, Material Difference Badges',
      beforeFile: dRef,
      afterFile: eRef,
      beforeCrop: { x: 650, y: 60, w: 620, h: 100 },
      afterCrop: { x: 650, y: 55, w: 620, h: 100 },
      prefix: 'f5_playerstrips',
      outFile: 'f5_playerstrips_comparison.png',
    });

    // F6: Eval Card (constant 120px height, SVG faint chart frame)
    await generateComparison({
      title: 'F6: Eval Graph Card - Constant 120px Height & Faint Frame',
      beforeFile: dRef,
      afterFile: eRef,
      beforeCrop: { x: 1300, y: 55, w: 580, h: 130 },
      afterCrop: { x: 1300, y: 50, w: 580, h: 130 },
      prefix: 'f6_evalcard',
      outFile: 'f6_evalcard_comparison.png',
    });

    // F7: Piece sets comparison
    await generateComparison({
      title: 'F7: Piece Sets - Spatial & Chessnut Permissive Open-Source Sets Added',
      beforeFile: dRef,
      afterFile: eRef,
      beforeCrop: { x: 400, y: 10, w: 250, h: 44 },
      afterCrop: { x: 400, y: 8, w: 250, h: 44 },
      prefix: 'f7_piecesets',
      outFile: 'f7_piecesets_comparison.png',
    });

    // F8: Footer (clean attribution, height <= 28px)
    await generateComparison({
      title: 'F8: Footer - Clean Attribution String & Height <= 28px',
      beforeFile: dRef,
      afterFile: eRef,
      beforeCrop: { x: 600, y: 840, w: 700, h: 36 },
      afterCrop: { x: 600, y: 850, w: 700, h: 26 },
      prefix: 'f8_footer',
      outFile: 'f8_footer_comparison.png',
    });

    await compPage.close();
    console.log(`\nAll evidence successfully captured and saved to: ${outDir}`);
  } finally {
    await browser.close();
    if (serverProc) {
      serverProc.kill();
    }
  }
}

captureEvidence().catch((err) => {
  console.error('Evidence capture failed:', err);
  process.exit(1);
});
