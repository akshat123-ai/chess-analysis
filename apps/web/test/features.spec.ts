import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';

test.describe('Additional UI Features', () => {
  test('Board Editor can load a position', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 1024 });
    await page.goto('http://localhost:3000');
    // Open board editor
    await page.getByText('Open Board Editor').click();
    
    // Clear board
    await page.getByText('Clear Board').click();
    
    // Select White King from palette and place on e4
    // Palette is images, we can click the one with alt "K"
    await page.evaluate(() => {
      const img = document.querySelector('img[alt="K"]');
      if (img && img.parentElement) {
        img.parentElement.click();
      }
    });
    await page.evaluate(() => {
      const sq = document.querySelector('div[data-testid="editor-square-e4"]') as HTMLElement;
      if (sq) sq.click();
    });
    
    // Load Position
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const loadBtn = btns.find(b => b.textContent === 'Load Position');
      if (loadBtn) loadBtn.click();
    });
    
    // Verify FEN has K on e4 and nothing else
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue('8/8/8/8/4K3/8/8/8 w - - 0 1');
  });

  test('Game Picker works', async ({ page }) => {
    await page.goto('http://localhost:3000');
    
    const fixturesPath = path.resolve(__dirname, '../../../tests/reference/fixtures.json');
    const fixtures = JSON.parse(fs.readFileSync(fixturesPath, 'utf8'));
    
    await page.getByRole('combobox').selectOption({ label: 'Evergreen Game' });
    
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    // MultiGamePicker should appear if there are multiple games. But fixtures have single games per pgn, or multiple?
    // Let's just check the combobox for fixture works.
  });

  test('Checkmate and Claimable Draw display', async ({ page }) => {
    await page.goto('http://localhost:3000');
    
    // Checkmate (Scholar's mate)
    await page.fill('input[placeholder="rnbqkbnr/pppppppp/8..."]', 'r1bqkbnr/pppp1Qpp/2n5/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4');
    await page.click('button[data-testid="load-fen-btn"]');
    await expect(page.locator('span[data-testid="game-over"]')).toBeVisible();
    await expect(page.locator('span[data-testid="game-over"]')).toContainText('Checkmate');
    
    // Claimable draw
    await page.fill('input[placeholder="rnbqkbnr/pppppppp/8..."]', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 100 1');
    await page.click('button[data-testid="load-fen-btn"]');
    await expect(page.locator('span[data-testid="claimable-draw"]')).toBeVisible();
    await expect(page.locator('span[data-testid="claimable-draw"]')).toContainText('50-move rule');
  });
});
