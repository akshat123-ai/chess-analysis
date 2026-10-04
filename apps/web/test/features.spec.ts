import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';

test.describe('Additional UI Features', () => {
  test.beforeEach(async ({ page }) => {
    page.on('console', msg => {
      if (msg.type() === 'error' || msg.type() === 'warning') {
        throw new Error(`Browser console ${msg.type()}: ${msg.text()}`);
      }
    });
    page.on('pageerror', err => {
      throw new Error(`Browser pageerror: ${err.message}`);
    });
  });

  test('Board Editor can load a position', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 1024 });
    await page.goto('http://localhost:3000');
    // Open board editor
    await page.getByText('Open Board Editor').click();
    
    // Clear board
    await page.getByRole('button', { name: 'Clear Board' }).click();
    
    // Select White King from palette and place on e4
    await page.locator('img[alt="K"]').dispatchEvent('click');
    await page.locator('div[data-testid="editor-square-e4"]').dispatchEvent('click');
    
    // Select Black King from palette and place on e8
    await page.locator('img[alt="k"]').dispatchEvent('click');
    await page.locator('div[data-testid="editor-square-e8"]').dispatchEvent('click');
    
    // Load Position
    await page.getByRole('button', { name: 'Load Position' }).dispatchEvent('click');
    
    // Verify FEN has K on e4 and k on e8
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue('4k3/8/8/8/4K3/8/8/8 w - - 0 1');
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
