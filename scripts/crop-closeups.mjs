import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

async function main() {
  const outDir = path.resolve(process.cwd(), 'docs/ui/screenshots');
  fs.mkdirSync(outDir, { recursive: true });

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1916, height: 877 } });

  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });

  // 1. Board column close-up
  const boardCol = page.locator('.chess-board-wrapper');
  await boardCol.waitFor({ state: 'visible' });
  await boardCol.screenshot({ path: path.join(outDir, 'closeup-board-column.png') });
  console.log('Saved closeup-board-column.png');

  // 2. Tab bar close-up
  const tabBar = page.locator('.side-panel-tabs');
  await tabBar.waitFor({ state: 'visible' });
  await tabBar.screenshot({ path: path.join(outDir, 'closeup-tab-bar.png') });
  console.log('Saved closeup-tab-bar.png');

  // 3. Eval bar close-up
  const evalBar = page.locator('[data-testid="eval-bar"]');
  await evalBar.waitFor({ state: 'visible' });
  await evalBar.screenshot({ path: path.join(outDir, 'closeup-eval-bar.png') });
  console.log('Saved closeup-eval-bar.png');

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
