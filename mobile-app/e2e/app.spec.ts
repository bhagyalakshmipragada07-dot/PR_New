import { expect, test } from '@playwright/test';

test('shows the store login screen', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Trendy Threads' })).toBeVisible();
});
