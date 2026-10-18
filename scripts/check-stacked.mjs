import { chromium } from 'playwright';

async function check() {
  const browser = await chromium.launch();
  for (const vp of [{ w: 820, h: 1180 }, { w: 390, h: 844 }, { w: 1920, h: 1080 }, { w: 1366, h: 768 }]) {
    const page = await browser.newPage({ viewport: { width: vp.w, height: vp.h } });
    await page.goto('http://localhost:3000');
    await page.waitForSelector('[data-testid="chess-board"]');
    const info = await page.evaluate(() => {
      const board = document.querySelector('[data-testid="chess-board"]')?.getBoundingClientRect();
      const panel = document.querySelector('[data-testid="summary-panel"]')?.getBoundingClientRect();
      const tabs = document.querySelector('[role="tablist"]')?.getBoundingClientRect();
      const appContainer = document.querySelector('.app-container')?.getBoundingClientRect();
      const panelsSection = document.querySelector('.panels-section')?.getBoundingClientRect();
      return {
        innerHeight: window.innerHeight,
        board: board ? { top: board.top, bottom: board.bottom, w: board.width, h: board.height } : null,
        tabs: tabs ? { top: tabs.top, bottom: tabs.bottom, h: tabs.height } : null,
        panel: panel ? { top: panel.top, bottom: panel.bottom, h: panel.height } : null,
        panelsSection: panelsSection ? { top: panelsSection.top, bottom: panelsSection.bottom, h: panelsSection.height } : null,
      };
    });
    console.log(`${vp.w}x${vp.h}:`, JSON.stringify(info));
    await page.close();
  }
  await browser.close();
}

check().catch(console.error);
