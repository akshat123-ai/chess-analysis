import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

async function main() {
  const outDir = path.resolve(process.cwd(), 'docs/ui/screenshots');
  fs.mkdirSync(outDir, { recursive: true });

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1916, height: 877 } });

  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  const evalBar = page.locator('[data-testid="eval-bar"]');
  await evalBar.waitFor({ state: 'visible' });

  // 1. Start position (0.0)
  await evalBar.screenshot({ path: path.join(outDir, 'evalbar-start.png') });
  console.log('Saved evalbar-start.png');

  const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  // 2. +3.2
  await page.evaluate((fen) => {
    window.useChessStore.setState({
      evaluationsByFen: {
        [fen]: { evaluation: { kind: 'cp', value: 320, depth: 20 } },
      },
    });
  }, startFen);
  await page.waitForTimeout(300);
  await evalBar.screenshot({ path: path.join(outDir, 'evalbar-plus-3-2.png') });
  console.log('Saved evalbar-plus-3-2.png');

  // 3. -3.2
  await page.evaluate((fen) => {
    window.useChessStore.setState({
      evaluationsByFen: {
        [fen]: { evaluation: { kind: 'cp', value: -320, depth: 20 } },
      },
    });
  }, startFen);
  await page.waitForTimeout(300);
  await evalBar.screenshot({ path: path.join(outDir, 'evalbar-minus-3-2.png') });
  console.log('Saved evalbar-minus-3-2.png');

  // 4. M3
  await page.evaluate((fen) => {
    window.useChessStore.setState({
      evaluationsByFen: {
        [fen]: { evaluation: { kind: 'mate', value: 3, depth: 25 } },
      },
    });
  }, startFen);
  await page.waitForTimeout(300);
  await evalBar.screenshot({ path: path.join(outDir, 'evalbar-m3.png') });
  console.log('Saved evalbar-m3.png');

  // 5. -M3
  await page.evaluate((fen) => {
    window.useChessStore.setState({
      evaluationsByFen: {
        [fen]: { evaluation: { kind: 'mate', value: -3, depth: 25 } },
      },
    });
  }, startFen);
  await page.waitForTimeout(300);
  await evalBar.screenshot({ path: path.join(outDir, 'evalbar-minus-m3.png') });
  console.log('Saved evalbar-minus-m3.png');

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
