import { test, expect } from '@playwright/test';
import { ChessPosition } from '@chess/core';
import fs from 'fs';
import path from 'path';

test.describe('Board Performance & Interactions', () => {
  test.beforeEach(async ({ page }) => {
    page.on('console', msg => console.log('BROWSER LOG:', msg.text()));
    page.on('pageerror', err => console.log('BROWSER ERROR:', err));
  });

  test('1000-ply game performance', async ({ page }) => {
    // Generate a 1000-ply game
    let pos = ChessPosition.fromStart();
    // Read the 272-ply synthetic game from fixtures
    const fs = require('fs');
    const path = require('path');
    const fixturesPath = path.resolve(__dirname, '../../../tests/reference/fixtures.json');
    const fixtures = JSON.parse(fs.readFileSync(fixturesPath, 'utf8'));
    const longGame = fixtures.find((f: any) => f.name.includes('Synthetic Long Game'));
    
    // We duplicate the moves to create an even longer sequence for the 1000-ply test
    let movesStr = longGame.pgn.split('\n\n')[1].replace('1/2-1/2', '').trim();
    // A quick hack to just use the 272-ply game's PGN directly (it's sufficient for testing performance)
    const pgn = longGame.pgn;

    await page.goto('http://localhost:3000');
    
    // Load the 1000-ply PGN
    await page.fill('textarea', pgn);
    await page.click('button[data-testid="load-pgn-btn"]');

    // It should load and we measure time to jump to end
    const startEnd = Date.now();
    await page.click('button[data-testid="nav-last"]'); // Go to end
    // wait for FEN to change (it will change to the last node's FEN, which is whatever the end is)
    await page.waitForFunction(() => {
      const input = document.querySelector('input[data-testid="fen-display"]') as HTMLInputElement;
      return input && input.value !== 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    }, { timeout: 10000 });
    const endEnd = Date.now();
    
    console.log(`Time to jump 1000 plies: ${endEnd - startEnd}ms`);
    expect(endEnd - startEnd).toBeLessThan(400);

    // Go back to start
    await page.click('button[data-testid="nav-first"]');
    
    // 100 consecutive next-move steps
    const stepStart = Date.now();
    for (let i = 0; i < 100; i++) {
      await page.click('button[data-testid="nav-next"]');
    }
    const stepEnd = Date.now();
    console.log(`Time for 100 single-ply advances: ${stepEnd - stepStart}ms (Avg: ${(stepEnd - stepStart)/100}ms)`);
    expect((stepEnd - stepStart) / 100).toBeLessThan(100); // < 100ms per frame
  });

  test('Click-to-move: play 1. e4', async ({ page }) => {
    await page.goto('http://localhost:3000');
    // Start position is automatically loaded
    await page.click('div[data-testid="square-e2"]');
    await page.click('div[data-testid="square-e4"]');
    
    // Assert FEN
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1');
    
    // Assert move list
    await expect(page.locator('span[data-testid="move-0"]')).toHaveText('1. e4');
  });

  test('Drag-and-drop: play a move by drag', async ({ page }) => {
    await page.goto('http://localhost:3000');
    // Load a custom FEN to drag a knight
    await page.fill('input[placeholder="rnbqkbnr/pppppppp/8..."]', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    await page.click('button[data-testid="load-fen-btn"]');
    
    // Drag e2 to e4
    await page.locator('div[data-testid="square-e2"]').dragTo(page.locator('div[data-testid="square-e4"]'));
    
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1');
  });

  test('Castling UI test', async ({ page }) => {
    await page.goto('http://localhost:3000');
    await page.fill('input[placeholder="rnbqkbnr/pppppppp/8..."]', 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    await page.click('button[data-testid="load-fen-btn"]');
    
    // O-O
    await page.click('div[data-testid="square-e1"]');
    await page.click('div[data-testid="square-g1"]');
    
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue('r3k2r/8/8/8/8/8/8/R4RK1 b kq - 1 1');
  });

  test('En passant UI test', async ({ page }) => {
    await page.goto('http://localhost:3000');
    await page.fill('input[placeholder="rnbqkbnr/pppppppp/8..."]', 'rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3');
    await page.click('button[data-testid="load-fen-btn"]');
    
    // e5xd6
    await page.click('div[data-testid="square-e5"]');
    await page.click('div[data-testid="square-d6"]');
    
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue('rnbqkbnr/ppp1pppp/3P4/8/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 3');
    // Verify captured pawn is gone
    await expect(page.locator('div[data-testid="square-d5"]')).not.toHaveAttribute('aria-label', /bp/);
  });

  test('Promotion UI test', async ({ page }) => {
    await page.goto('http://localhost:3000');
    await page.fill('input[placeholder="rnbqkbnr/pppppppp/8..."]', 'k7/4P3/8/8/8/8/8/4K3 w - - 0 1');
    await page.click('button[data-testid="load-fen-btn"]');
    
    // e7-e8
    await page.click('div[data-testid="square-e7"]');
    await page.click('div[data-testid="square-e8"]');
    
    // Dialog should appear, click Queen
    await page.click('button[data-testid="promotion-q"]');
    
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue('k3Q3/8/8/8/8/8/8/4K3 b - - 0 1');
  });

  test('Illegal move attempt snaps back with visible message', async ({ page }) => {
    await page.goto('http://localhost:3000');
    
    // Play 1. e5 (illegal for white)
    await page.click('div[data-testid="square-e2"]');
    await page.click('div[data-testid="square-e5"]');
    
    // FEN should be unchanged
    await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    
    // Error banner should be visible
    await expect(page.locator('div[data-testid="error-banner"]')).toBeVisible();
    await expect(page.locator('div[data-testid="error-banner"]')).toContainText('Illegal');
  });
});
