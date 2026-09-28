import { test, expect } from '@playwright/test';

test('homepage has title and health status', async ({ page }) => {
  await page.goto('http://localhost:3000');
  await expect(page.locator('h1')).toHaveText('Chess Analysis');
  await expect(page.locator('text=Server Health:')).toBeVisible();
});
