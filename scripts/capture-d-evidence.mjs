import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import { spawn } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'docs', 'ui', 'D');

if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

const VIEWPORTS = [
  { width: 1916, height: 877, name: '1916x877' },
  { width: 1536, height: 700, name: '1536x700' },
  { width: 1366, height: 590, name: '1366x590' },
  { width: 1024, height: 700, name: '1024x700' },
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

  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    if (await checkServer(3000)) {
      console.log('Server is ready on port 3000.');
      return proc;
    }
  }
  throw new Error('Server failed to start on port 3000 after 30 seconds.');
}

async function captureEvidence() {
  const serverProc = await startServerIfNeeded();
  const browser = await chromium.launch({ headless: true });

  const states = [
    { id: 'initial', setup: async (page) => {
      await page.evaluate(() => {
        if (window.useChessStore) window.useChessStore.getState().newGame();
        const tab = document.querySelector('[data-testid="tab-summary"]');
        if (tab) tab.click();
      });
    }},
    { id: 'piece_selected', setup: async (page) => {
      await page.evaluate(() => {
        if (window.useChessStore) window.useChessStore.getState().newGame();
      });
      const e2 = page.locator('[data-sq="e2"]');
      if (await e2.isVisible()) {
        await e2.dispatchEvent('pointerdown');
        await e2.dispatchEvent('pointerup');
      }
    }},
    { id: 'opera_analysed_summary', setup: async (page) => {
      await page.evaluate((pgn) => {
        if (window.useChessStore) {
          const s = window.useChessStore.getState();
          s.loadPgn(pgn);
          if (typeof s.goToPath === 'function') s.goToPath(Array(19).fill(0));
          window.useChessStore.setState({
            summary: {
              white: { accuracy: 94.2, acpl: 18.5, counts: { Brilliant: 1, Best: 10, Excellent: 4, Good: 1, Inaccuracy: 1, Mistake: 0, Blunder: 0 } },
              black: { accuracy: 68.4, acpl: 64.2, counts: { Best: 5, Excellent: 3, Good: 2, Inaccuracy: 3, Mistake: 2, Blunder: 1 } },
              criticalMoments: [
                { ply: 18, color: 'b', playedUci: 'b7b5', class: 'Mistake', winPctLoss: 15.2 },
                { ply: 19, color: 'w', playedUci: 'c3b5', class: 'Brilliant', winPctLoss: 0.0 },
              ],
            },
          });
        }
        const tab = document.querySelector('[data-testid="tab-summary"]');
        if (tab) tab.click();
      }, OPERA_PGN);
    }},
    { id: 'opera_analysed_lines', setup: async (page) => {
      await page.evaluate(() => {
        const btn = document.querySelector('[data-testid="tab-lines"]') || document.querySelector('[data-testid="menu-tab-lines"]');
        if (btn) btn.click();
      });
    }},
    { id: 'opera_analysed_play', setup: async (page) => {
      await page.evaluate(() => {
        const btn = document.querySelector('[data-testid="tab-play"]') || document.querySelector('[data-testid="menu-tab-play"]');
        if (btn) btn.click();
      });
    }},
    { id: 'opera_analysed_import', setup: async (page) => {
      await page.evaluate(() => {
        const btn = document.querySelector('[data-testid="tab-import"]') || document.querySelector('[data-testid="menu-tab-import"]');
        if (btn) btn.click();
      });
    }},
    { id: 'opera_analysed_inputs', setup: async (page) => {
      await page.evaluate(() => {
        const btn = document.querySelector('[data-testid="tab-inputs"]') || document.querySelector('[data-testid="menu-tab-inputs"]');
        if (btn) btn.click();
      });
    }},
    { id: 'opera_analysed_engine', setup: async (page) => {
      await page.evaluate(() => {
        const btn = document.querySelector('[data-testid="tab-engine"]') || document.querySelector('[data-testid="menu-tab-engine"]');
        if (btn) btn.click();
      });
    }},
    { id: 'opera_analysed_details', setup: async (page) => {
      await page.evaluate(() => {
        const btn = document.querySelector('[data-testid="tab-details"]') || document.querySelector('[data-testid="menu-tab-details"]');
        if (btn) btn.click();
      });
    }},
  ];

  try {
    for (const vp of VIEWPORTS) {
      console.log(`\nCapturing viewport ${vp.name}...`);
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

    // Board theme screenshots (Green, Brown, Blue) for E9
    console.log('\nCapturing Board Theme screenshots (E9)...');
    const boardContext = await browser.newContext({ viewport: { width: 1916, height: 877 } });
    const bPage = boardContext.newPage ? await boardContext.newPage() : null;
    if (bPage) {
      await bPage.goto('http://localhost:3000');
      await bPage.waitForSelector('[data-testid="chess-board"]');
      // Play 1 move to show highlights
      await bPage.evaluate(() => {
        if (window.useChessStore) {
          window.useChessStore.getState().newGame();
          window.useChessStore.getState().makeMove({ from: 'e2', to: 'e4' });
        }
      });

      for (const th of ['green', 'brown', 'blue']) {
        await bPage.evaluate((bTheme) => {
          document.documentElement.setAttribute('data-board-theme', bTheme);
          if (window.useChessStore) window.useChessStore.getState().setBoardTheme(bTheme);
        }, th);
        await bPage.waitForTimeout(100);
        await bPage.screenshot({ path: path.join(outDir, `board_theme_${th}.png`) });
        console.log(`  Saved: board_theme_${th}.png`);
      }
      await boardContext.close();
    }

    console.log(`\nAll evidence screenshots successfully saved to: ${outDir}`);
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
