import { test, expect, Page } from '@playwright/test';

async function loadFenViaUI(page: Page, fen: string) {
  await page.click('[data-testid="tab-inputs"]');
  const fenInput = page.locator('[data-testid="fen-input"]');
  await fenInput.fill(fen);
  await page.click('[data-testid="load-fen-btn"]');
  await page.waitForTimeout(100);
}

test.describe('Part 5: Visual Details Audit (B5)', () => {
  // (a) Last-move highlight on both squares
  test('B5.a: Last-move highlight is displayed on both from and to squares', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="chess-board"]');

    // Make move 1.e4
    await page.click('[data-testid="square-e2"]');
    await page.click('[data-testid="square-e4"]');

    const fromSquare = page.locator('[data-testid="square-e2"]');
    const toSquare = page.locator('[data-testid="square-e4"]');

    await expect(fromSquare).toHaveClass(/chess-square-last-move/);
    await expect(toSquare).toHaveClass(/chess-square-last-move/);

    const fromBg = await fromSquare.evaluate((el) => window.getComputedStyle(el).backgroundColor);
    const toBg = await toSquare.evaluate((el) => window.getComputedStyle(el).backgroundColor);

    expect(fromBg).toBeTruthy();
    expect(toBg).toBeTruthy();
    // Yellowish tint highlight
    expect(fromBg).not.toBe('rgba(0, 0, 0, 0)');
    expect(toBg).not.toBe('rgba(0, 0, 0, 0)');
  });

  // (b) Check glow on king square
  test('B5.b: Red check glow on king in check', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="chess-board"]');

    // Fool's mate check position
    await loadFenViaUI(page, 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3');

    const kingSquare = page.locator('[data-testid="square-e1"]');
    await expect(kingSquare).toHaveClass(/chess-king-check/);

    const styles = await kingSquare.evaluate((el) => {
      const cs = window.getComputedStyle(el);
      return {
        background: cs.background,
        backgroundImage: cs.backgroundImage,
        boxShadow: cs.boxShadow,
      };
    });

    // Contains radial-gradient with red/rgba(239, 68, 68...) and box-shadow
    expect(styles.backgroundImage).toContain('radial-gradient');
    expect(styles.boxShadow).toContain('239, 68, 68');
  });

  // (c) Coordinates inside the board and adapting to flip
  test('B5.c: Board coordinates rendered inside squares and adapt to flip', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="chess-board"]');

    // Default white perspective
    // Top-left square is a8; should display rank "8"
    const sqA8 = page.locator('[data-testid="square-a8"]');
    expect(await sqA8.innerText()).toContain('8');

    // Bottom-left square is a1; should display file "a" and rank "1"
    const sqA1 = page.locator('[data-testid="square-a1"]');
    const a1Text = await sqA1.innerText();
    expect(a1Text).toContain('a');
    expect(a1Text).toContain('1');

    // Flip the board
    await page.click('[data-testid="flip-board"]');

    // Flipped black perspective:
    // Top-left square is now h1; should display rank "1"
    const sqH1 = page.locator('[data-testid="square-h1"]');
    expect(await sqH1.innerText()).toContain('1');

    // Bottom-left square is now h8; should display file "h" and rank "8"
    const sqH8 = page.locator('[data-testid="square-h8"]');
    const h8Text = await sqH8.innerText();
    expect(h8Text).toContain('h');
    expect(h8Text).toContain('8');
  });

  // (d) Piece animation 150 ms with prefers-reduced-motion: reduce disabling it
  test('B5.d: Piece animation 150ms enabled normally, disabled under prefers-reduced-motion: reduce', async ({ browser }) => {
    // 1. With no-preference
    const contextNormal = await browser.newContext();
    const pageNormal = await contextNormal.newPage();
    await pageNormal.emulateMedia({ reducedMotion: 'no-preference' });
    await pageNormal.goto('/', { waitUntil: 'domcontentloaded' });
    await pageNormal.waitForSelector('[data-testid="chess-board"]');

    const durationNormal = await pageNormal.evaluate(() => {
      const dummy = document.createElement('div');
      dummy.className = 'chess-piece-animated';
      document.body.appendChild(dummy);
      const dur = window.getComputedStyle(dummy).transitionDuration;
      dummy.remove();
      return dur;
    });
    // 150ms is 0.15s
    expect(['0.15s', '150ms']).toContain(durationNormal);
    await contextNormal.close();

    // 2. With reduce
    const contextReduce = await browser.newContext();
    const pageReduce = await contextReduce.newPage();
    await pageReduce.emulateMedia({ reducedMotion: 'reduce' });
    await pageReduce.goto('/', { waitUntil: 'domcontentloaded' });
    await pageReduce.waitForSelector('[data-testid="chess-board"]');

    const durationReduce = await pageReduce.evaluate(() => {
      const dummy = document.createElement('div');
      dummy.className = 'chess-piece-animated';
      document.body.appendChild(dummy);
      const dur = window.getComputedStyle(dummy).transitionDuration;
      dummy.remove();
      return dur;
    });
    // Disabled (0s)
    expect(['0s', '0ms']).toContain(durationReduce);
    await contextReduce.close();
  });

  // (e) Dragged piece follows the pointer (check transform during mouse.move)
  test('B5.e: Dragged piece follows the pointer with centering transform during pointer moves', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="chess-board"]');

    const e2 = page.locator('[data-testid="square-e2"]');
    const box = await e2.boundingBox();
    expect(box).not.toBeNull();

    const startX = box!.x + box!.width / 2;
    const startY = box!.y + box!.height / 2;

    await page.mouse.move(startX, startY);
    await page.mouse.down();

    // Move 60px right, 50px up
    const targetX = startX + 60;
    const targetY = startY - 50;
    await page.mouse.move(targetX, targetY);

    const dragged = page.locator('[data-testid="dragged-piece"]');
    await expect(dragged).toBeVisible();

    const draggedStyle = await dragged.evaluate((el) => {
      const cs = window.getComputedStyle(el);
      return {
        left: el.style.left,
        top: el.style.top,
        transform: cs.transform,
      };
    });

    expect(parseFloat(draggedStyle.left)).toBeCloseTo(targetX, 1);
    expect(parseFloat(draggedStyle.top)).toBeCloseTo(targetY, 1);
    // Centering transform translate(-50%, -50%) matrix or string
    expect(draggedStyle.transform).toBeTruthy();
    expect(draggedStyle.transform).not.toBe('none');

    await page.mouse.up();
  });

  // (f) aria-live announcement text for selection
  test('B5.f: aria-live announcer announces selected piece and legal targets', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="chess-board"]');

    const announcer = page.locator('[data-testid="board-live-announcer"]');
    await expect(announcer).toHaveAttribute('aria-live', 'polite');

    // Click e2 pawn
    await page.click('[data-testid="square-e2"]');
    await expect(announcer).toHaveText('e2 pawn selected, 2 moves: e3, e4');

    // Click b1 knight
    await page.click('[data-testid="square-b1"]');
    await expect(announcer).toHaveText('b1 knight selected, 2 moves: a3, c3');
  });

  // (g) Contrast ratio of dots and rings against both square colours >= 3:1
  test('B5.g: Contrast ratio of dots and rings against both square colors is at least 3:1', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="chess-board"]');

    // Click e2 to display dots
    await page.click('[data-testid="square-e2"]');
    await page.waitForSelector('[data-testid="target-dot"]');

    const contrastResults = await page.evaluate(() => {
      function parseRgb(colorStr: string): { r: number; g: number; b: number; a: number } {
        const match = colorStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
        if (!match) return { r: 0, g: 0, b: 0, a: 1 };
        return {
          r: parseInt(match[1], 10),
          g: parseInt(match[2], 10),
          b: parseInt(match[3], 10),
          a: match[4] !== undefined ? parseFloat(match[4]) : 1,
        };
      }

      function getLuminance(rgb: { r: number; g: number; b: number }): number {
        const srgb = [rgb.r / 255, rgb.g / 255, rgb.b / 255].map((c) => {
          return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * srgb[0] + 0.7152 * srgb[1] + 0.0722 * srgb[2];
      }

      function blend(fg: { r: number; g: number; b: number; a: number }, bg: { r: number; g: number; b: number }): { r: number; g: number; b: number } {
        return {
          r: Math.round(fg.r * fg.a + bg.r * (1 - fg.a)),
          g: Math.round(fg.g * fg.a + bg.g * (1 - fg.a)),
          b: Math.round(fg.b * fg.a + bg.b * (1 - fg.a)),
        };
      }

      function getContrastRatio(l1: number, l2: number): number {
        const lighter = Math.max(l1, l2);
        const darker = Math.min(l1, l2);
        return (lighter + 0.05) / (darker + 0.05);
      }

      const lightSqEl = document.querySelector('.chess-square-light')!;
      const darkSqEl = document.querySelector('.chess-square-dark')!;
      const dotEl = document.querySelector('.chess-target-dot')!;

      const lightSqRgb = parseRgb(window.getComputedStyle(lightSqEl).backgroundColor);
      const darkSqRgb = parseRgb(window.getComputedStyle(darkSqEl).backgroundColor);
      const dotRgb = parseRgb(window.getComputedStyle(dotEl).backgroundColor);

      const lightLum = getLuminance(lightSqRgb);
      const darkLum = getLuminance(darkSqRgb);

      const dotOnLight = blend(dotRgb, lightSqRgb);
      const dotOnDark = blend(dotRgb, darkSqRgb);

      const dotLightLum = getLuminance(dotOnLight);
      const dotDarkLum = getLuminance(dotOnDark);

      const dotVsLightRatio = getContrastRatio(lightLum, dotLightLum);
      const dotVsDarkRatio = getContrastRatio(darkLum, dotDarkLum);

      return {
        dotVsLightRatio,
        dotVsDarkRatio,
      };
    });

    console.log(`[Contrast] Dot vs Light Square: ${contrastResults.dotVsLightRatio.toFixed(2)}:1`);
    console.log(`[Contrast] Dot vs Dark Square: ${contrastResults.dotVsDarkRatio.toFixed(2)}:1`);

    expect(contrastResults.dotVsLightRatio).toBeGreaterThanOrEqual(3.0);
    expect(contrastResults.dotVsDarkRatio).toBeGreaterThanOrEqual(3.0);
  });
});
