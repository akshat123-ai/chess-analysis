import { chromium } from 'playwright';

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 876 } });
  await page.goto('http://localhost:3000');
  await page.waitForSelector('[data-testid="chess-board"]');

  const info = await page.evaluate(() => {
    const main = document.querySelector('.app-main');
    const boardSec = document.querySelector('.board-section');
    const board = document.querySelector('[data-testid="chess-board"]');
    const panelSec = document.querySelector('.side-panels-section');
    return {
      window: { w: window.innerWidth, h: window.innerHeight },
      main: main?.getBoundingClientRect(),
      mainComputed: main ? window.getComputedStyle(main).display + ' ' + window.getComputedStyle(main).flexDirection : null,
      boardSec: boardSec?.getBoundingClientRect(),
      board: board?.getBoundingClientRect(),
      panelSec: panelSec?.getBoundingClientRect(),
    };
  });

  console.log(JSON.stringify(info, null, 2));
  await browser.close();
}

main().catch(console.error);
