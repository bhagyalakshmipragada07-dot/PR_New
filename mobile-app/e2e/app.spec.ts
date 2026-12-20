import { expect, test } from '@playwright/test';

test('shows the MultiMart login screen', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'MultiMart' })).toBeVisible();
});
