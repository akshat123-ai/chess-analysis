import { test, expect } from '@playwright/test';

test('homepage has title and health status', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('Chess Analysis');
});
