import { test, expect } from './fixtures';

test.describe('A0.4 Styling Pipeline Guard', () => {
  test('styling pipeline loads Tailwind CSS properly and satisfies style assertions', async ({ page }) => {
    const cssResponses: { url: string; status: number }[] = [];

    page.on('response', (response) => {
      const url = response.url();
      const headers = response.headers();
      const contentType = headers['content-type'] || '';
      if (contentType.includes('text/css') || url.endsWith('.css') || url.includes('.css?')) {
        cssResponses.push({ url, status: response.status() });
      }
    });

    await page.goto('/');
    await page.waitForSelector('[data-testid="chess-board"]');

    // 1. Ensure at least one CSS file was requested and all CSS files returned 200
    expect(cssResponses.length).toBeGreaterThan(0);
    for (const res of cssResponses) {
      expect(res.status).toBe(200);
    }

    // 2. Computed styles and rule counts
    const evalData = await page.evaluate(() => {
      const bodyStyle = window.getComputedStyle(document.body);
      const bodyFont = bodyStyle.fontFamily.toLowerCase();

      // Find an element with class flex or containing flex
      const flexEl = document.querySelector('.flex') || document.querySelector('[class*="flex"]');
      const flexDisplay = flexEl ? window.getComputedStyle(flexEl).display : null;

      // Primary button
      const primaryBtn = document.querySelector('[data-variant="primary"]') || document.querySelector('button.btn-primary');
      const btnBg = primaryBtn ? window.getComputedStyle(primaryBtn).backgroundColor : null;

      // Total CSS rules across stylesheets
      let totalRules = 0;
      for (let i = 0; i < document.styleSheets.length; i++) {
        try {
          const sheet = document.styleSheets[i];
          if (sheet.cssRules) {
            totalRules += sheet.cssRules.length;
          }
        } catch {
          // Cross-origin sheets ignored
        }
      }

      return {
        bodyFont,
        flexDisplay,
        btnBg,
        totalRules,
        styleSheetCount: document.styleSheets.length,
      };
    });

    // Assert body font is not the browser default serif (Times New Roman / Times / serif)
    expect(evalData.bodyFont).not.toMatch(/^times/i);
    expect(evalData.bodyFont).not.toBe('serif');

    // Assert flex element computes to display: flex
    expect(evalData.flexDisplay).toBe('flex');

    // Assert primary button has non-default styled background
    expect(evalData.btnBg).not.toBeNull();
    expect(evalData.btnBg).not.toBe('rgba(0, 0, 0, 0)');
    expect(evalData.btnBg).not.toBe('transparent');

    // Assert page has more than N CSS rules (broken pipeline had 42, working has 70+)
    expect(evalData.totalRules).toBeGreaterThan(70);
  });
});
