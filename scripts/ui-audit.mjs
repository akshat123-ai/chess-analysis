import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import http from 'node:http';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const VIEWPORTS = [
  { width: 1912, height: 877, name: '1912x877' },
  { width: 1920, height: 876, name: '1920x876' },
  { width: 1916, height: 877, name: '1916x877' },
  { width: 1536, height: 700, name: '1536x700' },
  { width: 1536, height: 650, name: '1536x650' },
  { width: 1366, height: 590, name: '1366x590' },
  { width: 1280, height: 620, name: '1280x620' },
  { width: 1280, height: 600, name: '1280x600' },
  { width: 1100, height: 650, name: '1100x650' },
  { width: 1024, height: 700, name: '1024x700' },
  { width: 820, height: 1100, name: '820x1100' },
  { width: 390, height: 700, name: '390x700' },
  { width: 360, height: 600, name: '360x600' },
];

const THEMES = ['dark', 'light'];

const STATES = [
  'initial',
  'piece_selected',
  'analysed',
  'import',
  'play',
  'board_editor',
  'promotion',
  'error',
];

const iterArg = process.argv[2] || '1';
const iterDir = path.join(rootDir, 'docs', 'ui', `iter-${iterArg}`);

if (!fs.existsSync(iterDir)) {
  fs.mkdirSync(iterDir, { recursive: true });
}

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

  console.log('Starting Next.js production server for audit on port 3000...');
  
  // Ensure standalone has static and public files if standalone server is used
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
      env: { ...process.env, PORT: '3000', NEXT_PUBLIC_E2E: '1' },
      stdio: 'ignore',
    });
  } else {
    proc = spawn('npx', ['next', 'start', '-p', '3000'], {
      cwd: path.join(rootDir, 'apps', 'web'),
      env: { ...process.env, NEXT_PUBLIC_E2E: '1', PORT: '3000' },
      stdio: 'ignore',
      shell: true,
    });
  }

  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 500));
    if (await checkServer(3000)) {
      console.log('Server is ready on port 3000.');
      return proc;
    }
  }
  throw new Error('Failed to start Next.js production server on port 3000 within 20s');
}

async function runAudit() {
  const serverProc = await startServerIfNeeded();
  const browser = await chromium.launch({
    headless: true,
    args: ['--disable-gpu-vsync', '--no-sandbox'],
  });

  const auditReport = {
    iteration: parseInt(iterArg, 10),
    timestamp: new Date().toISOString(),
    summary: {
      totalScreenshots: 0,
      totalChecks: 0,
      blocking: 0,
      major: 0,
      minor: 0,
    },
    results: [],
    lessonsChecks: [],
  };

  const consoleMessages = [];
  const failedRequests = [];

  try {
    for (const vp of VIEWPORTS) {
      console.log(`Auditing viewport: ${vp.name}...`);
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: 1,
      });

      await context.addInitScript(() => {
        try {
          window.localStorage.setItem('chess-theme', 'dark');
        } catch (e) {
          void e;
        }
      });

      const page = await context.newPage();

      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          consoleMessages.push({ viewport: vp.name, type: 'error', text: msg.text() });
        }
      });

      page.on('requestfailed', (req) => {
        failedRequests.push({ viewport: vp.name, url: req.url(), error: req.failure()?.errorText });
      });

      await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('[data-testid="chess-board"]', { timeout: 15000 }).catch(() => {});

      for (const theme of THEMES) {
        await page.evaluate((th) => {
          try {
            window.localStorage.setItem('chess-theme', th);
          } catch (e) {
            void e;
          }
          document.documentElement.setAttribute('data-theme', th);
          if (window.useChessStore) {
            window.useChessStore.getState().setTheme(th);
          }
        }, theme);
        await page.waitForTimeout(100);

        for (const state of STATES) {
          // Teardown any modals / reset before state transition
          try {
            await page.evaluate(() => {
              if (window.useChessStore) {
                const store = window.useChessStore.getState();
                store.clearError();
                if (typeof store.newGame === 'function') store.newGame();
                else if (typeof store.reset === 'function') store.reset();
              }
            });

            // If board editor is currently open, close it
            await page.evaluate(() => {
              const editorToggle = document.querySelector('[data-testid="toggle-board-editor-btn"]');
              if (editorToggle && editorToggle.textContent && editorToggle.textContent.includes('Close')) {
                editorToggle.click();
              }
            }).catch(() => {});

            // Close any promotion dialog if active
            await page.keyboard.press('Escape').catch(() => {});
          } catch {
            // Ignore teardown errors
          }

          // Transition to state
          try {
            if (state === 'initial') {
              await page.evaluate(() => {
                if (window.useChessStore) {
                  const store = window.useChessStore.getState();
                  if (typeof store.newGame === 'function') store.newGame();
                  else if (typeof store.reset === 'function') store.reset();
                }
                const summaryTab = document.querySelector('[data-testid="tab-summary"]');
                if (summaryTab) summaryTab.click();
              });
            } else if (state === 'piece_selected') {
              await page.evaluate(() => {
                if (window.useChessStore) {
                  const store = window.useChessStore.getState();
                  if (typeof store.newGame === 'function') store.newGame();
                  else if (typeof store.reset === 'function') store.reset();
                }
              });
              const e2Sq = page.locator('[data-sq="e2"]');
              if (await e2Sq.isVisible()) {
                await e2Sq.dispatchEvent('pointerdown');
                await e2Sq.dispatchEvent('pointerup');
              }
            } else if (state === 'analysed') {
              await page.evaluate(() => {
                if (window.useChessStore) {
                  const operaPgn = '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0';
                  const store = window.useChessStore.getState();
                  store.loadPgn(operaPgn);
                  // Mid-game state (ply 19: Morphy's 10.Nxb5 piece sacrifice)
                  if (typeof store.goToPath === 'function') {
                    store.goToPath(Array(19).fill(0));
                  }
                  window.useChessStore.setState({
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
                const summaryTab = document.querySelector('[data-testid="tab-summary"]');
                if (summaryTab) summaryTab.click();
              });
            } else if (state === 'import') {
              await page.evaluate(() => {
                const importTab = document.querySelector('[data-testid="tab-import"]');
                if (importTab) importTab.click();
              });
            } else if (state === 'play') {
              await page.evaluate(() => {
                const playTab = document.querySelector('[data-testid="tab-play"]');
                if (playTab) playTab.click();
              });
            } else if (state === 'board_editor') {
              await page.evaluate(() => {
                const editorToggle = document.querySelector('[data-testid="toggle-board-editor-btn"]');
                if (editorToggle && editorToggle.textContent && editorToggle.textContent.includes('Open')) {
                  editorToggle.click();
                }
              });
              await page.waitForSelector('[role="dialog"][aria-label="Board Editor"]', { timeout: 2000 }).catch(() => {});
            } else if (state === 'promotion') {
              await page.evaluate(() => {
                if (window.useChessStore) {
                  window.useChessStore.getState().loadFen('8/4P3/8/8/8/8/8/4K2k w - - 0 1');
                }
              });
              await page.waitForTimeout(100);
              const e7Sq = page.locator('[data-sq="e7"]');
              const e8Sq = page.locator('[data-sq="e8"]');
              if (await e7Sq.isVisible()) {
                await e7Sq.dispatchEvent('pointerdown');
                await e7Sq.dispatchEvent('pointerup');
              }
              if (await e8Sq.isVisible()) {
                await e8Sq.dispatchEvent('pointerdown');
                await e8Sq.dispatchEvent('pointerup');
              }
              await page.waitForSelector('[data-testid="promotion-dialog"]', { timeout: 2000 }).catch(() => {});
            } else if (state === 'error') {
              await page.evaluate(() => {
                if (window.useChessStore) {
                  window.useChessStore.setState({ error: 'Illegal move: piece cannot move through occupied square' });
                }
              });
              await page.waitForSelector('[data-testid="global-error-banner"], [data-testid="error-banner"]', { timeout: 2000 }).catch(() => {});
            }
          } catch (e) {
            console.warn(`Warning transitioning to state ${state} at ${vp.name}: ${e.message}`);
          }

          // Small pause for layout/animations
          await page.waitForTimeout(60);

          // Save screenshot
          const screenshotName = `${state}-${vp.name}-${theme}.png`;
          const screenshotPath = path.join(iterDir, screenshotName);
          await page.screenshot({ path: screenshotPath, fullPage: false });
          auditReport.summary.totalScreenshots++;

          // Execute In-Browser Objective Audit Checks
          const auditData = await page.evaluate(async (cfg) => {
            const { vp, theme, state } = cfg;
            const findings = [];

            // 1. Styling active check
            const bodyStyle = window.getComputedStyle(document.body);
            const fontFamily = bodyStyle.fontFamily.toLowerCase();
            const isSerif = (fontFamily.includes('times') || fontFamily.includes('serif')) && !fontFamily.includes('sans-serif');
            if (isSerif) {
              findings.push({ severity: 'blocking', check: 'styling_active', message: 'Body font uses browser default serif' });
            }

            const surface0 = bodyStyle.getPropertyValue('--surface-0').trim();
            if (!surface0) {
              findings.push({ severity: 'blocking', check: 'styling_active', message: 'Theme token --surface-0 is unresolved' });
            }

            // Check default buttons
            const buttons = Array.from(document.querySelectorAll('button'));
            for (const btn of buttons) {
              const bStyle = window.getComputedStyle(btn);
              if (bStyle.appearance === 'auto' && bStyle.backgroundColor === 'rgb(239, 239, 239)') {
                findings.push({ severity: 'blocking', check: 'styling_active', message: `Button "${btn.textContent?.trim()}" has browser default styling` });
                break;
              }
            }

            // 2. Strict Clipping and Ancestor Rectangle Checks (C0.1)
            const winW = window.innerWidth;
            const winH = window.innerHeight;
            const isDesktopStrict = winW >= 1100 && winH >= 560;

            const mustBeVisibleSelectors = [
              '[data-testid="player-strip-top"]',
              '[data-testid="player-strip-bottom"]',
              '[data-testid^="square-"]',
              '[data-sq]',
              '[data-testid="board-toolbar"] button',
              '[role="tab"]',
              '[data-testid="eval-bar"]',
              '.app-header button',
              '.app-header select',
              '.app-header a',
              'header button',
              'header select',
            ];

            const mustVisibleEls = Array.from(new Set(
              mustBeVisibleSelectors.flatMap(sel => Array.from(document.querySelectorAll(sel)))
            ));

            for (const el of mustVisibleEls) {
              const rect = el.getBoundingClientRect();
              if (rect.width === 0 || rect.height === 0) continue;

              // Check if descendant of [data-scroll-region]
              let isScrollDescendant = false;
              let curr = el.parentElement;
              while (curr && curr !== document.body) {
                if (curr.hasAttribute('data-scroll-region')) {
                  isScrollDescendant = true;
                  break;
                }
                curr = curr.parentElement;
              }

              // Only descendants of [data-scroll-region] may be partly hidden
              if (!isScrollDescendant) {
                // Must be fully inside viewport
                if (rect.left < -1 || rect.top < -1 || rect.right > winW + 1 || rect.bottom > winH + 1) {
                  findings.push({
                    severity: 'blocking',
                    check: 'clipping',
                    message: `Element [${el.tagName} ${el.getAttribute('data-testid') || el.className || ''}] clipped outside viewport (${Math.round(rect.left)}, ${Math.round(rect.top)}, ${Math.round(rect.right)}, ${Math.round(rect.bottom)}) at ${winW}x${winH}`
                  });
                  break;
                }

                // Must be fully inside every ancestor's clipping rectangle (any ancestor with overflow other than visible)
                let ancestor = el.parentElement;
                while (ancestor && ancestor !== document.documentElement) {
                  const aStyle = window.getComputedStyle(ancestor);
                  const isClippingOverflow = (
                    (aStyle.overflow !== 'visible' && aStyle.overflow !== '') ||
                    (aStyle.overflowX !== 'visible' && aStyle.overflowX !== '') ||
                    (aStyle.overflowY !== 'visible' && aStyle.overflowY !== '')
                  );

                  if (isClippingOverflow) {
                    const aRect = ancestor.getBoundingClientRect();
                    if (
                      rect.left < aRect.left - 1.5 ||
                      rect.top < aRect.top - 1.5 ||
                      rect.right > aRect.right + 1.5 ||
                      rect.bottom > aRect.bottom + 1.5
                    ) {
                      findings.push({
                        severity: 'blocking',
                        check: 'ancestor_clipping',
                        message: `Element [${el.tagName} ${el.getAttribute('data-testid') || el.className || ''}] clipped by ancestor [${ancestor.tagName} ${ancestor.className || ''}] (el: ${Math.round(rect.left)},${Math.round(rect.top)},${Math.round(rect.right)},${Math.round(rect.bottom)} vs ancestor: ${Math.round(aRect.left)},${Math.round(aRect.top)},${Math.round(aRect.right)},${Math.round(aRect.bottom)}) at ${winW}x${winH}`
                      });
                      break;
                    }
                  }
                  ancestor = ancestor.parentElement;
                }
              }
            }

            // The board column itself must not be a scroll region on viewports of at least 1100 x 560
            if (isDesktopStrict) {
              const boardColumn = document.querySelector('.board-section, .chess-board-wrapper, .board-container-area');
              if (boardColumn) {
                const bStyle = window.getComputedStyle(boardColumn);
                const isScrollable = (bStyle.overflowY === 'auto' || bStyle.overflowY === 'scroll') && boardColumn.scrollHeight > boardColumn.clientHeight + 1;
                if (boardColumn.hasAttribute('data-scroll-region') || isScrollable) {
                  findings.push({
                    severity: 'blocking',
                    check: 'board_scroll_forbidden',
                    message: `Board column must not be a scroll region on >= 1100x560 (found scrollable ${boardColumn.className})`
                  });
                }
              }
            }

            // 3. Overlap and Centering checks (C0.2)
            const board = document.querySelector('[data-testid="chess-board"]');
            const panel = document.querySelector('[data-testid="panel-column"], .side-panels-section, [data-testid="analysis-panel"]');
            const footer = document.querySelector('footer, [data-testid="attribution-footer"]');

            let boardToPanelGap = null;
            if (board && panel && winW >= 1100) {
              const bRect = board.getBoundingClientRect();
              const pRect = panel.getBoundingClientRect();
              boardToPanelGap = Math.round(pRect.left - bRect.right);
              if (bRect.right > pRect.left) {
                findings.push({ severity: 'blocking', check: 'overlap', message: `Board and Panel overlap horizontally by ${bRect.right - pRect.left}px` });
              }
              if (winW >= 1920 && boardToPanelGap > 64) {
                findings.push({ severity: 'blocking', check: 'whitespace', message: `Board-to-panel gap at 1920px is ${boardToPanelGap}px (> 64px limit)` });
              }
            }

            // Footer intersection check: no element's bounding box intersects the footer
            if (footer) {
              const fRect = footer.getBoundingClientRect();
              if (fRect.height > 0 && fRect.top < winH) {
                const candidateEls = Array.from(document.querySelectorAll(
                  '[data-testid="chess-board"], [data-testid="board-toolbar"], [data-testid="player-strip-bottom"], [data-testid="eval-bar"], .side-panels-section, .board-section'
                ));
                for (const cel of candidateEls) {
                  const cRect = cel.getBoundingClientRect();
                  if (cRect.width === 0 || cRect.height === 0) continue;
                  const intersects = !(
                    cRect.right <= fRect.left ||
                    cRect.left >= fRect.right ||
                    cRect.bottom <= fRect.top ||
                    cRect.top >= fRect.bottom
                  );
                  if (intersects) {
                    findings.push({
                      severity: 'blocking',
                      check: 'footer_intersection',
                      message: `Element [${cel.getAttribute('data-testid') || cel.className}] intersects footer: el bottom ${Math.round(cRect.bottom)}px > footer top ${Math.round(fRect.top)}px at ${winW}x${winH}`
                    });
                    break;
                  }
                }
              }
            }

            // Horizontal centering of the content group: left and right margins within 16 px of each other at widths of at least 1100 px (E5)
            let marginDiff = 0;
            let leftMargin = 0;
            let rightMargin = 0;
            let boardWidth = 0;
            let boardHeight = 0;

            const boardElForSize = document.querySelector('[data-testid="chess-board"]');
            if (boardElForSize) {
              const bRect = boardElForSize.getBoundingClientRect();
              boardWidth = Math.round(bRect.width);
              boardHeight = Math.round(bRect.height);
            }

            if (winW >= 1100) {
              const boardCol = document.querySelector('[data-testid="chess-board-wrapper"]') || document.querySelector('.chess-board-wrapper') || document.querySelector('[data-testid="chess-board"]');
              const panelCol = document.querySelector('.side-panels-section') || document.querySelector('[data-testid="panel-column"]');
              if (boardCol && panelCol) {
                const bRect = boardCol.getBoundingClientRect();
                const pRect = panelCol.getBoundingClientRect();
                const groupLeft = Math.min(bRect.left, pRect.left);
                const groupRight = Math.max(bRect.right, pRect.right);
                leftMargin = Math.round(groupLeft);
                rightMargin = Math.round(winW - groupRight);
                marginDiff = Math.abs(leftMargin - rightMargin);
                if (marginDiff > 16) {
                  findings.push({
                    severity: 'blocking',
                    check: 'horizontal_centering',
                    message: `Content group is not centered: left margin ${leftMargin}px vs right margin ${rightMargin}px (diff: ${marginDiff}px > 16px limit) at ${winW}x${winH}`
                  });
                }
              }
            }

            // Tab bar buttons visibility: all tab buttons are visible without scrolling at widths of at least 1100 px (or extra tabs live in a visible "More" menu)
            if (winW >= 1100) {
              const tabContainer = document.querySelector('.side-panel-tab-bar') || document.querySelector('[role="tablist"]');
              const tabButtons = Array.from(document.querySelectorAll('[role="tab"]'));
              const moreMenuBtn = document.querySelector('[data-testid="tab-more-btn"], [data-testid="tab-more-menu"]');
              if (tabContainer && tabButtons.length > 0) {
                const tcRect = tabContainer.getBoundingClientRect();
                for (const tbtn of tabButtons) {
                  const tbRect = tbtn.getBoundingClientRect();
                  if (tbRect.right > tcRect.right + 2 || tbRect.left < tcRect.left - 2) {
                    if (!moreMenuBtn) {
                      findings.push({
                        severity: 'blocking',
                        check: 'tab_bar_clipped',
                        message: `Tab "${tbtn.textContent?.trim()}" is clipped or requires scrolling (tab right ${Math.round(tbRect.right)} > tabbar right ${Math.round(tcRect.right)}) at ${winW}x${winH} without a More menu`
                      });
                      break;
                    }
                  }
                }
              }
            }

            // Prompt E Regression Guard: Tab label truncation check (F1)
            const allTabs = Array.from(document.querySelectorAll('[role="tab"], .tab-item, [data-testid^="tab-"]'));
            for (const t of allTabs) {
              const label = t.querySelector('span, .tab-label') || t;
              if (label && label.textContent?.trim() && t.offsetParent !== null) {
                const lStyle = window.getComputedStyle(label);
                const hasEllipsis = lStyle.textOverflow === 'ellipsis';
                const isTruncated = label.scrollWidth > label.clientWidth + 1;
                if (hasEllipsis || isTruncated) {
                  findings.push({
                    severity: 'blocking',
                    check: 'tab_label_truncation',
                    message: `Tab label "${label.textContent?.trim()}" has truncation (scrollWidth: ${label.scrollWidth} > clientWidth: ${label.clientWidth}, ellipsis: ${hasEllipsis}) at ${winW}x${winH}`
                  });
                }
              }
            }

            // Prompt E Regression Guard: Eval card constant height & layout shift guard (F6)
            const evalGraphCard = document.querySelector('[data-testid="eval-graph"], .eval-graph-card');
            if (evalGraphCard && evalGraphCard.offsetParent !== null) {
              const egRect = evalGraphCard.getBoundingClientRect();
              if (Math.round(egRect.height) !== 120) {
                findings.push({
                  severity: 'blocking',
                  check: 'eval_graph_height',
                  message: `Eval graph card must have constant 120px height (found ${Math.round(egRect.height)}px) at ${winW}x${winH}`
                });
              }
            }

            // Move list consistency check (C0.2):
            // Check ply count vs move items and header text:
            const moveListHeaderEl = document.querySelector('.side-panel-movelist h2')?.parentElement?.querySelector('span');
            const moveSpans = Array.from(document.querySelectorAll('[data-testid^="move-"]'));
            const validMoveSpans = moveSpans.filter(el => {
              const id = el.getAttribute('data-testid') || '';
              return /^move-\d/.test(id);
            });

            // Store state check & C0.2 move-list item count equals ply count:
            const store = window.useChessStore ? window.useChessStore.getState() : null;
            if (store) {
              const currentPlyCount = store.currentPath ? store.currentPath.length : 0;
              // Check move list item count equals the game's ply count
              if (state === 'initial') {
                if (validMoveSpans.length !== 0) {
                  findings.push({
                    severity: 'blocking',
                    check: 'movelist_ply_count',
                    message: `Empty game must show 0 moves in move list (found ${validMoveSpans.length})`
                  });
                }

                // Test 3 moves and undo verification (C0.2, D4)
                try {
                  store.newGame();
                  await new Promise((r) => setTimeout(r, 50));
                  store.makeMove('e2e4');
                  store.makeMove('e7e5');
                  store.makeMove('g1f3');
                  await new Promise((r) => setTimeout(r, 60));
                  const after3Moves = Array.from(document.querySelectorAll('[data-testid^="move-"]')).filter(el => /^move-\d/.test(el.getAttribute('data-testid') || ''));
                  if (after3Moves.length !== 3) {
                    findings.push({
                      severity: 'blocking',
                      check: 'movelist_ply_count',
                      message: `After 3 moves, move list has ${after3Moves.length} moves (expected 3)`
                    });
                  }
                  const headerAfter3 = document.querySelector('.side-panel-movelist h2')?.parentElement?.querySelector('span')?.textContent?.trim() || '';
                  const match3 = headerAfter3.match(/(\d+)\s+plies?/i);
                  const headerCount3 = match3 ? parseInt(match3[1], 10) : 0;
                  if (headerCount3 !== 3) {
                    findings.push({
                      severity: 'blocking',
                      check: 'movelist_header_mismatch',
                      message: `After 3 moves, header shows "${headerAfter3}" (${headerCount3} plies) but expected 3 plies`
                    });
                  }

                  // Undo back to start position
                  store.undoMove();
                  store.undoMove();
                  store.undoMove();
                  await new Promise((r) => setTimeout(r, 60));
                  const afterUndoMoves = Array.from(document.querySelectorAll('[data-testid^="move-"]')).filter(el => /^move-\d/.test(el.getAttribute('data-testid') || ''));
                  const afterUndoHeader = document.querySelector('.side-panel-movelist h2')?.parentElement?.querySelector('span')?.textContent?.trim() || '';
                  if (afterUndoMoves.length > 0) {
                    findings.push({
                      severity: 'blocking',
                      check: 'movelist_undo_state',
                      message: `After undo to start position, move list shows ${afterUndoMoves.length} moves (${afterUndoMoves.map(s => s.textContent?.trim()).join(', ')}) while header shows "${afterUndoHeader}" (D4 bug)`
                    });
                  }
                  store.newGame();
                  await new Promise((r) => setTimeout(r, 50));
                } catch {
                  // Ignore move simulation errors
                }
              } else if (state === 'analysed') {
                // Opera game has 33 plies
                if (validMoveSpans.length !== 33) {
                  findings.push({
                    severity: 'blocking',
                    check: 'movelist_ply_count',
                    message: `Opera Game analysed must show 33 moves in move list (found ${validMoveSpans.length})`
                  });
                }
              }

              // D4 check: if board is at start position and header says "0 plies" but move list shows moves
              if (currentPlyCount === 0 && validMoveSpans.length > 0) {
                findings.push({
                  severity: 'blocking',
                  check: 'movelist_ply_count',
                  message: `Board shows start position ("0 plies") but move list shows ${validMoveSpans.length} moves (${validMoveSpans.map(s => s.textContent?.trim()).join(', ')})`
                });
              }
            }

            if (moveListHeaderEl) {
              const headerText = moveListHeaderEl.textContent?.trim() || '';
              const match = headerText.match(/(\d+)\s+plies?/i);
              if (match) {
                const headerCount = parseInt(match[1], 10);
                const expectedPlies = validMoveSpans.length;
                if (headerCount !== expectedPlies) {
                  findings.push({
                    severity: 'blocking',
                    check: 'movelist_header_mismatch',
                    message: `Move history header text "${headerText}" (${headerCount} plies) does not match move count (${expectedPlies} plies)`
                  });
                }
              }
            }

            // Nav counter check (E4):
            const navCounterEl = document.querySelector('[data-testid="nav-counter"]');
            if (navCounterEl) {
              const navText = navCounterEl.textContent?.trim() || '';
              if (!/^ply\s+\d+\s*\/\s*\d+$/i.test(navText)) {
                findings.push({
                  severity: 'blocking',
                  check: 'nav_counter_format',
                  message: `Nav counter must show "ply X / N" (found "${navText}")`
                });
              }
            }

            // 4. Scroll checks
            const docEl = document.documentElement;
            const hasHorizScroll = docEl.scrollWidth > winW + 1;
            const hasVertScroll = docEl.scrollHeight > winH + 1;

            if (hasHorizScroll) {
              findings.push({ severity: 'blocking', check: 'horizontal_scroll', message: `Horizontal scroll detected: scrollWidth (${docEl.scrollWidth}) > clientWidth (${winW})` });
            }

            if (isDesktopStrict && hasVertScroll) {
              findings.push({ severity: 'blocking', check: 'vertical_scroll', message: `Forbidden vertical page scroll at ${winW}x${winH}: scrollHeight (${docEl.scrollHeight}) > clientHeight (${winH})` });
            }

            // 5. Contrast checks helper
            // 5. Contrast checks helper with true alpha compositing
            function parseColor(c) {
              if (!c) return null;
              const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
              if (!m) return null;
              return { r: parseInt(m[1]), g: parseInt(m[2]), b: parseInt(m[3]), a: m[4] !== undefined ? parseFloat(m[4]) : 1 };
            }

            function blend(fg, bg) {
              const alpha = fg.a;
              return {
                r: Math.round(fg.r * alpha + bg.r * (1 - alpha)),
                g: Math.round(fg.g * alpha + bg.g * (1 - alpha)),
                b: Math.round(fg.b * alpha + bg.b * (1 - alpha)),
                a: 1,
              };
            }

            function lum(rgb) {
              const a = [rgb.r, rgb.g, rgb.b].map((v) => {
                v /= 255;
                return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
              });
              return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
            }

            function contrast(c1, c2) {
              const l1 = lum(c1);
              const l2 = lum(c2);
              return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
            }

            const textNodes = Array.from(document.querySelectorAll('p, span, h1, h2, h3, button, label')).slice(0, 50);
            let lowContrastCount = 0;
            const failedNodes = [];
            const themeBaseBg = theme === 'dark' ? { r: 22, g: 21, b: 18, a: 1 } : { r: 241, g: 242, b: 244, a: 1 };
            for (const node of textNodes) {
              if (!node.textContent?.trim()) continue;
              const nStyle = window.getComputedStyle(node);
              if (node.offsetParent === null && nStyle.position !== 'fixed') continue;
              if (node.getAttribute('aria-hidden') === 'true' || !!node.closest('[aria-hidden="true"]')) continue;

              const fg = parseColor(nStyle.color);
              if (!fg || fg.a === 0) continue;

              // Build ancestor background stack
              const bgLayers = [];
              let curr = node;
              while (curr && curr !== document.documentElement) {
                const cBg = parseColor(window.getComputedStyle(curr).backgroundColor);
                if (cBg && cBg.a > 0) {
                  bgLayers.unshift(cBg);
                }
                curr = curr.parentElement;
              }

              let effectiveBg = themeBaseBg;
              for (const layer of bgLayers) {
                effectiveBg = blend(layer, effectiveBg);
              }

              const effectiveFg = fg.a < 1 ? blend(fg, effectiveBg) : fg;
              const cr = contrast(effectiveFg, effectiveBg);
              const fontSize = parseFloat(nStyle.fontSize);
              const isBoardCoord = node.classList.contains('chess-coord-file') || node.classList.contains('chess-coord-rank');
              const isDisabled = node.hasAttribute('disabled') || !!node.closest('[disabled]');

              if (isDisabled) {
                if (cr < 3.0) {
                  lowContrastCount++;
                  failedNodes.push({
                    text: node.textContent.trim().slice(0, 30),
                    tag: node.tagName,
                    className: node.className,
                    testid: node.getAttribute('data-testid') || node.closest('[data-testid]')?.getAttribute('data-testid') || '',
                    cr: Number(cr.toFixed(2)),
                    minCr: 3.0,
                    isDisabled: true
                  });
                }
                continue;
              }

              const minCr = fontSize >= 18 || (fontSize >= 14 && parseInt(nStyle.fontWeight, 10) >= 600) || isBoardCoord ? 3.0 : 4.5;
              if (cr < minCr - 0.2) {
                lowContrastCount++;
                failedNodes.push({
                  text: node.textContent.trim().slice(0, 30),
                  tag: node.tagName,
                  className: node.className,
                  testid: node.getAttribute('data-testid') || node.closest('[data-testid]')?.getAttribute('data-testid') || '',
                  cr: Number(cr.toFixed(2)),
                  minCr,
                  isDisabled: false
                });
              }
            }
            if (lowContrastCount > 0) {
              findings.push({
                severity: 'major',
                check: 'contrast',
                message: `${lowContrastCount} text elements have contrast below WCAG AA thresholds`,
                failedNodes
              });
            }

            // Lesson 1.1: Board 8x8 Grid Display Topology
            const boardEl = document.querySelector('[data-testid="chess-board"]');
            if (boardEl) {
              const bStyle = window.getComputedStyle(boardEl);
              const isGrid = bStyle.display === 'grid';
              const cols = bStyle.gridTemplateColumns.trim().split(/\s+/).length;
              if (!isGrid || cols !== 8) {
                findings.push({
                  severity: 'blocking',
                  check: 'board_topology',
                  message: `Chess board must compute to display: grid with 8 columns (found ${bStyle.display}, ${cols} cols) at ${winW}x${winH}`,
                });
              }
            }

            // Lesson 1.2: Dialog Bounds and Clipping
            const dialog = document.querySelector('[role="dialog"]');
            if (dialog) {
              const dRect = dialog.getBoundingClientRect();
              const dStyle = window.getComputedStyle(dialog);
              const hasScroll = dStyle.overflowY === 'auto' || dStyle.overflowY === 'scroll';
              if (dRect.bottom > winH && !hasScroll && isDesktopStrict) {
                findings.push({
                  severity: 'blocking',
                  check: 'dialog_clipping',
                  message: `Dialog overflows bottom of window (${Math.round(dRect.bottom)} > ${winH}) without internal scrolling`,
                });
              }
            }

            // 6. Font sizes & touch targets
            if (winW <= 820) {
              const touchTargets = Array.from(document.querySelectorAll('button:not([disabled]), [role="tab"], .btn-primary, .btn-secondary'));
              let smallTouchCount = 0;
              for (const btn of touchTargets) {
                const r = btn.getBoundingClientRect();
                if (r.width > 0 && r.height > 0 && (r.width < 32 || r.height < 32)) {
                  smallTouchCount++;
                }
              }
              if (smallTouchCount > 2) {
                findings.push({ severity: 'minor', check: 'touch_target', message: `${smallTouchCount} interactive elements have tap target < 32px on mobile` });
              }
            }

            // 7. Fonts check
            const fontsLoaded = document.fonts ? document.fonts.status === 'loaded' : true;
            if (!fontsLoaded) {
              findings.push({ severity: 'major', check: 'fonts', message: 'Document fonts status is not loaded' });
            }

            // 9. Lesson 0.3: Duplicate data-testid
            const allowedMultiples = new Set(['chess-square', 'target-dot', 'target-ring', 'board-class-badge', 'nav-move-row']);
            const allTestIds = Array.from(document.querySelectorAll('[data-testid]')).map(el => el.getAttribute('data-testid'));
            const idCounts = {};
            for (const id of allTestIds) {
              idCounts[id] = (idCounts[id] || 0) + 1;
              if (idCounts[id] === 2 && !allowedMultiples.has(id) && !id.startsWith('piece-')) {
                findings.push({ severity: 'blocking', check: 'duplicate_testid', message: `Duplicate data-testid found: "${id}"` });
              }
            }

            // Lesson 1.3 & E1: Luminance check
            // Dark theme: no element outside board squares, light pieces and eval bar has bg luminance > 0.5
            if (theme === 'dark') {
              const allEls = Array.from(document.querySelectorAll('body *'));
              for (const el of allEls) {
                if (!el || (el.offsetParent === null && window.getComputedStyle(el).position !== 'fixed')) continue;
                if (el.closest('[data-testid="chess-board"]') || el.closest('.chess-board-aspect') || el.closest('[data-piece]') || el.closest('.eval-bar-white-fill') || el.closest('[data-testid="eval-bar-white-fill"]') || el.closest('[data-testid="eval-bar-root"]') || el.closest('[data-testid^="editor-square-"]')) continue;
                if (el.tagName.toLowerCase() === 'svg' || el.tagName.toLowerCase() === 'path' || el.closest('svg')) continue;

                const bgStr = window.getComputedStyle(el).backgroundColor;
                const bgRgb = parseColor(bgStr);
                if (bgRgb && bgRgb.a > 0.1) {
                  const bgLum = lum(bgRgb);
                  if (bgLum > 0.5) {
                    findings.push({
                      severity: 'blocking',
                      check: 'dark_theme_luminance',
                      message: `Element <${el.tagName.toLowerCase()} class="${el.className}" data-testid="${el.getAttribute('data-testid') || ''}"> has high background luminance (${bgLum.toFixed(3)} > 0.5, bg: ${bgStr}) in dark theme at ${winW}x${winH}`
                    });
                    break;
                  }
                }
              }
            }

            // Panel column check: ensure background luminance matches surface token
            const panelColEl = document.querySelector('.side-panels-section') || document.querySelector('[data-testid="panel-column"]');
            if (panelColEl) {
              const pEls = Array.from(panelColEl.querySelectorAll('*'));
              for (const el of pEls) {
                if (!el || (el.offsetParent === null && window.getComputedStyle(el).position !== 'fixed')) continue;
                if (el.tagName.toLowerCase() === 'svg' || el.tagName.toLowerCase() === 'path' || el.closest('svg')) continue;
                const bgStr = window.getComputedStyle(el).backgroundColor;
                const bgRgb = parseColor(bgStr);
                if (bgRgb && bgRgb.a > 0.1) {
                  const bgLum = lum(bgRgb);
                  if (theme === 'dark' && bgLum > 0.5) {
                    findings.push({
                      severity: 'blocking',
                      check: 'panel_column_luminance',
                      message: `Panel element <${el.tagName.toLowerCase()} class="${el.className}" data-testid="${el.getAttribute('data-testid') || ''}"> has high background luminance (${bgLum.toFixed(3)} > 0.5, bg: ${bgStr}) in dark theme at ${winW}x${winH}`
                    });
                    break;
                  }
                }
              }
            }

            // Board chrome elements visibility check
            const stripTopEl = document.querySelector('[data-testid="player-strip-top"]');
            const stripBottomEl = document.querySelector('[data-testid="player-strip-bottom"]');
            const toolbarEl = document.querySelector('[data-testid="board-toolbar"]');
            const isElVis = (el) => {
              if (!el) return false;
              const r = el.getBoundingClientRect();
              return r.width > 0 && r.height > 0 && r.bottom <= winH + 1 && r.top >= -1;
            };
            const stripTopVis = isElVis(stripTopEl);
            const stripBottomVis = isElVis(stripBottomEl);
            const toolbarVis = isElVis(toolbarEl);

            if (winW >= 1100 && state !== 'board_editor') {
              if (!stripTopVis || !stripBottomVis || !toolbarVis) {
                findings.push({
                  severity: 'blocking',
                  check: 'board_chrome_visibility',
                  message: `Board chrome not fully visible at ${winW}x${winH}: stripTop=${stripTopVis}, stripBottom=${stripBottomVis}, toolbar=${toolbarVis}`
                });
              }
            }

            return {
              boardToPanelGap,
              marginDiff,
              leftMargin,
              rightMargin,
              boardWidth,
              boardHeight,
              stripTopVis,
              stripBottomVis,
              toolbarVis,
              hasHorizScroll,
              hasVertScroll,
              fontsLoaded,
              findings,
            };
          }, { vp, theme, state });

          // Record results
          for (const f of auditData.findings) {
            if (f.severity === 'blocking') auditReport.summary.blocking++;
            else if (f.severity === 'major') auditReport.summary.major++;
            else if (f.severity === 'minor') auditReport.summary.minor++;
          }

          auditReport.summary.totalChecks++;
          auditReport.results.push({
            viewport: vp.name,
            theme,
            state,
            screenshot: screenshotName,
            boardToPanelGap: auditData.boardToPanelGap,
            marginDiff: auditData.marginDiff,
            leftMargin: auditData.leftMargin,
            rightMargin: auditData.rightMargin,
            boardWidth: auditData.boardWidth,
            boardHeight: auditData.boardHeight,
            stripTopVis: auditData.stripTopVis,
            stripBottomVis: auditData.stripBottomVis,
            toolbarVis: auditData.toolbarVis,
            horizontalScroll: auditData.hasHorizScroll,
            verticalScroll: auditData.hasVertScroll,
            findings: auditData.findings,
          });
        }
      }

      await context.close();
    }
  } finally {
    await browser.close();
    if (serverProc) {
      serverProc.kill();
    }
  }

  // Check console errors
  if (consoleMessages.length > 0) {
    auditReport.summary.blocking += consoleMessages.length;
    for (const cm of consoleMessages) {
      auditReport.results.push({
        viewport: cm.viewport,
        theme: 'any',
        state: 'console',
        findings: [{ severity: 'blocking', check: 'console_error', message: cm.text }],
      });
    }
  }

  // Write audit.json
  const auditPath = path.join(iterDir, 'audit.json');
  fs.writeFileSync(auditPath, JSON.stringify(auditReport, null, 2), 'utf8');
  console.log(`\nAudit completed for iteration ${iterArg}! Written to: ${auditPath}`);
  console.log(`Summary: Total Screenshots: ${auditReport.summary.totalScreenshots}, Blocking: ${auditReport.summary.blocking}, Major: ${auditReport.summary.major}, Minor: ${auditReport.summary.minor}\n`);

  console.log('\n--- E5 Content Group & Board Sizing Matrix ---');
  console.log('| Viewport | Board Size | Left Margin | Right Margin | Diff | Top Strip | Bottom Strip | Toolbar | Centered (<=16px) |');
  console.log('|---|---|---|---|---|---|---|---|---|');
  const targetVps = ['1916x877', '1536x700', '1366x590', '1280x620'];
  for (const vpName of targetVps) {
    const r = auditReport.results.find(item => item.viewport === vpName && item.theme === 'dark' && item.state === 'initial');
    if (r) {
      const diff = Math.abs(r.leftMargin - r.rightMargin);
      const centered = diff <= 16 ? 'YES' : 'NO';
      console.log(`| ${vpName} | ${r.boardWidth}x${r.boardHeight}px | ${r.leftMargin}px | ${r.rightMargin}px | ${diff}px | ${r.stripTopVis ? 'Visible' : 'Hidden'} | ${r.stripBottomVis ? 'Visible' : 'Hidden'} | ${r.toolbarVis ? 'Visible' : 'Hidden'} | ${centered} |`);
    }
  }
  console.log('----------------------------------------------\n');

  if (auditReport.summary.blocking > 0) {
    console.error(`❌ Audit failed with ${auditReport.summary.blocking} blocking finding(s).`);
    process.exit(1);
  } else {
    console.log('✅ Audit passed with 0 blocking findings.');
    process.exit(0);
  }
}

runAudit().catch((err) => {
  console.error('Fatal audit error:', err);
  process.exit(1);
});
