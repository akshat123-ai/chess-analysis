import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

async function measure(mode, port = 3000) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1920, height: 875 }
  });
  const page = await context.newPage();

  const cssResponses = [];
  page.on('response', async (response) => {
    const url = response.url();
    const headers = response.headers();
    const contentType = headers['content-type'] || '';
    if (contentType.includes('text/css') || url.endsWith('.css') || url.includes('.css?')) {
      let size;
      try {
        const buf = await response.body();
        size = buf.length;
      } catch (e) {
        size = parseInt(headers['content-length'] || '0', 10);
      }
      cssResponses.push({ url, status: response.status(), size });
    }
  });

  await page.goto(`http://localhost:${port}`, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="chess-board"]', { timeout: 10000 }).catch(() => {});

  const data = await page.evaluate(() => {
    let totalRules = 0;
    const sheetDetails = [];
    for (let i = 0; i < document.styleSheets.length; i++) {
      const sheet = document.styleSheets[i];
      let ruleCount;
      try {
        ruleCount = sheet.cssRules ? sheet.cssRules.length : 0;
      } catch (e) {
        ruleCount = -1; // CORS or access error
      }
      if (ruleCount > 0) totalRules += ruleCount;
      sheetDetails.push({ href: sheet.href, ruleCount });
    }

    const bodyStyle = window.getComputedStyle(document.body);
    const flexEl = document.querySelector('.flex');
    const flexDisplay = flexEl ? window.getComputedStyle(flexEl).display : null;

    return {
      styleSheetsLength: document.styleSheets.length,
      totalRules,
      sheetDetails,
      bodyFontFamily: bodyStyle.fontFamily,
      bodyBgColor: bodyStyle.backgroundColor,
      flexElementDisplay: flexDisplay,
    };
  });

  const screensDir = path.resolve('docs/evidence/screens');
  if (!fs.existsSync(screensDir)) {
    fs.mkdirSync(screensDir, { recursive: true });
  }
  const screenshotPath = path.join(screensDir, `diagnose-${mode}.png`);
  await page.screenshot({ path: screenshotPath, fullPage: false });

  await browser.close();

  return {
    mode,
    ...data,
    cssResponses,
    screenshotPath,
  };
}

const mode = process.argv[2] || 'prod';
const port = parseInt(process.argv[3] || '3000', 10);
measure(mode, port).then(res => {
  console.log(JSON.stringify(res, null, 2));
}).catch(err => {
  console.error(err);
  process.exit(1);
});
