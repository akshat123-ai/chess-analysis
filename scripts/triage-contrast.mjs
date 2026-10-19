import { chromium } from 'playwright';
import fs from 'node:fs';

async function triage() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1916, height: 877 } });

  const results = [];

  for (const theme of ['dark', 'light']) {
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
    if (theme === 'light') {
      const toggle = page.locator('[data-testid="theme-toggle-btn"]');
      if (await toggle.isVisible()) {
        const title = await toggle.getAttribute('title');
        if (title?.includes('light') || (await toggle.textContent())?.includes('light')) {
          await toggle.click();
          await page.waitForTimeout(300);
        }
      }
    }

    const findings = await page.evaluate((currTheme) => {
      function parseColor(str) {
        if (!str || str === 'transparent' || str === 'inherit') return null;
        const rgbaMatch = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
        if (rgbaMatch) {
          return {
            r: parseInt(rgbaMatch[1], 10),
            g: parseInt(rgbaMatch[2], 10),
            b: parseInt(rgbaMatch[3], 10),
            a: rgbaMatch[4] !== undefined ? parseFloat(rgbaMatch[4]) : 1,
          };
        }
        return null;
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

      function getCssSelector(el) {
        if (el.getAttribute('data-testid')) return `[data-testid="${el.getAttribute('data-testid')}"]`;
        if (el.id) return `#${el.id}`;
        let sel = el.tagName.toLowerCase();
        if (el.className && typeof el.className === 'string') {
          const classes = el.className.trim().split(/\s+/).slice(0, 2).join('.');
          if (classes) sel += `.${classes}`;
        }
        return sel;
      }

      const elements = Array.from(document.querySelectorAll('p, span, h1, h2, h3, button, label, a, kbd, .chess-coord-file, .chess-coord-rank'));
      const themeBaseBg = currTheme === 'dark' ? { r: 22, g: 21, b: 18, a: 1 } : { r: 241, g: 242, b: 244, a: 1 };
      const lowList = [];

      for (const node of elements) {
        const text = node.textContent?.trim();
        if (!text) continue;
        const nStyle = window.getComputedStyle(node);
        if (nStyle.display === 'none' || nStyle.visibility === 'hidden') continue;

        const fg = parseColor(nStyle.color);
        if (!fg || fg.a === 0) continue;

        // Ancestor bg stack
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
        const isBold = parseInt(nStyle.fontWeight, 10) >= 600 || nStyle.fontWeight === 'bold';
        const isLarge = fontSize >= 18 || (fontSize >= 14 && isBold);
        const minCr = isLarge ? 3.0 : 4.5;

        const isDisabled = node.hasAttribute('disabled') || !!node.closest('[disabled]');
        const isAriaHidden = node.getAttribute('aria-hidden') === 'true' || !!node.closest('[aria-hidden="true"]');

        if (cr < minCr) {
          lowList.push({
            selector: getCssSelector(node),
            text: text.slice(0, 30),
            ratio: cr.toFixed(2),
            required: minCr,
            isDisabled,
            isAriaHidden,
            color: nStyle.color,
            bg: `rgb(${effectiveBg.r}, ${effectiveBg.g}, ${effectiveBg.b})`,
          });
        }
      }

      return lowList;
    }, theme);

    results.push({ theme, findings });
  }

  await browser.close();
  console.log(JSON.stringify(results, null, 2));
}

triage().catch(console.error);
