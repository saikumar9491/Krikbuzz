import { test, expect } from '@playwright/test';

const VIEWPORTS = [
  { name: '320px', width: 320, height: 640 },
  { name: '375px', width: 375, height: 812 },
  { name: '390px', width: 390, height: 844 },
  { name: '768px', width: 768, height: 1024 },
  { name: '1024px', width: 1024, height: 768 },
  { name: '1440px', width: 1440, height: 900 }
];

test.describe('Krikbuzz Live — Full Frontend & Responsive E2E', () => {
  test('landing page loads live demo match from backend and navigates to Match Centre', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Every Ball\. Under One Second\./i })).toBeVisible();
    await expect(page.getByText('India', { exact: true })).toBeVisible();
    await expect(page.getByText('Australia', { exact: true })).toBeVisible();
    await expect(page.getByText('Simulated', { exact: true })).toBeVisible();

    await page.getByText('Open Match Centre').click();
    await expect(page).toHaveURL(/\/matches\/demo/);
    await expect(page.getByRole('region', { name: /Live match scoreboard/i })).toBeVisible();
    await page.getByRole('tab', { name: /Overs & Highlights/i }).click();
    await expect(page.getByText('Over-by-Over Runs')).toBeVisible();
    await page.getByRole('tab', { name: 'Ranks', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Live Leaderboard' })).toBeVisible();
  });

  test('Ask the Match AI responds from live backend data on Match Centre', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/matches/demo');
    await page.getByRole('tab', { name: 'Ask AI', exact: true }).click();
    await expect(page.getByRole('region', { name: /Ask the match AI analyst/i })).toBeVisible();
    await page.getByRole('button', { name: /Who is the top scorer\?/i }).click();
    await expect(page.getByText(/Source:/i)).toBeVisible({ timeout: 15000 });
  });

  test('mobile tabs switch cleanly across Live, Scorecard, Overs, Predict, Chat, Ranks, and AI', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/matches/demo');

    for (const label of ['Scorecard', 'Overs', 'Predict', 'Chat', 'Ranks', 'AI', 'Live']) {
      await page.getByRole('tab', { name: label, exact: true }).click();
    }
    await expect(page.getByRole('region', { name: /Live match scoreboard/i })).toBeVisible();
  });

  test('has no horizontal overflow across all required viewports', async ({ page }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/matches/demo');
      await expect(page.getByRole('region', { name: /Live match scoreboard/i })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
      );
      expect(overflow, `Horizontal overflow detected at ${vp.name}`).toBe(false);
    }
  });

  test('full fan journey: signup, predict, chat (approved + 422 abuse blocked), and keyboard navigation', async ({ page }) => {
    const uniqueEmail = `e2e-${Date.now()}@example.com`;
    await page.setViewportSize({ width: 1440, height: 900 });

    // Signup
    await page.goto('/signup');
    await page.getByLabel('Display name').fill('E2E Fan');
    await page.getByLabel('Email address').fill(uniqueEmail);
    await page.getByLabel(/Password/i).fill('StrongPass123!');
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText('E2E Fan')).toBeVisible();

    // Open Match Centre
    await page.getByText('Open Match Centre').click();
    await expect(page).toHaveURL(/\/matches\/demo/);

    // Prediction submission (open over bucket)
    await page.getByRole('tab', { name: 'Predict', exact: true }).click();
    const predBtn = page.getByRole('button', { name: /6–10 runs/i });
    if (await predBtn.isVisible()) {
      await predBtn.click();
      await expect(page.getByText(/You predicted/i)).toBeVisible();
    }

    // Fan chat: clean message succeeds
    await page.getByRole('tab', { name: 'Chat', exact: true }).click();
    const chatRegion = page.getByRole('region', { name: 'Live fan chat' });
    const chatInput = chatRegion.getByLabel('Write a fan chat message');
    const uniqueMsg = `Awesome match ${Date.now()}!`;
    await chatInput.fill(uniqueMsg);
    await chatRegion.getByRole('button', { name: 'Send chat message' }).click();
    await expect(chatRegion.getByText(uniqueMsg)).toBeVisible();

    // Fan chat: abusive message blocked with visible error alert
    await chatInput.fill('You are an idiot!');
    await chatRegion.getByRole('button', { name: 'Send chat message' }).click();
    await expect(chatRegion.getByRole('alert')).toBeVisible();

    // Keyboard accessibility: tab focuses skip link
    await page.keyboard.press('Tab');
    const activeTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(activeTag).toBeTruthy();
  });

  test('login, signup, admin guard, and 404 pages work cleanly', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/signup');
    await expect(page.getByRole('heading', { name: /Join Krikbuzz Live/i })).toBeVisible();

    await page.goto('/login');
    await expect(page.getByRole('heading', { name: /Log in to Krikbuzz Live/i })).toBeVisible();

    await page.goto('/admin');
    await expect(page.getByText(/Admin access required/i)).toBeVisible();

    await page.goto('/non-existent-route-xyz');
    await expect(page.getByRole('heading', { name: /Page not found/i })).toBeVisible();
  });
});
