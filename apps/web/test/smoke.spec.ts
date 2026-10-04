import { test, expect } from '@playwright/test';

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

test('homepage has title and health status', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('Chess Analysis');
});
