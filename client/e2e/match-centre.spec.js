import { test, expect } from '@playwright/test';

test.describe('Krikbuzz Live E2E', () => {
  test('loads live demo match scoreboard and switches tabs', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Krikbuzz Live')).toBeVisible();
    await expect(page.getByRole('heading', { name: /India vs Australia/i })).toBeVisible();
    await expect(page.getByRole('status')).toBeVisible();

    await page.getByRole('tab', { name: /Scorecard/i }).click();
    await expect(page.getByText(/Batter/i)).toBeVisible();
  });

  test('navigates to signup and login pages', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: /Sign up/i }).click();
    await expect(page.getByRole('heading', { name: /Join Krikbuzz Live/i })).toBeVisible();

    await page.getByRole('link', { name: /Log in/i }).click();
    await expect(page.getByRole('heading', { name: /Log in to Krikbuzz Live/i })).toBeVisible();
  });
});
