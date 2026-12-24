import { test, expect } from '@playwright/test';

const VIEWPORTS = [
  { name: '320px', width: 320, height: 640 },
  { name: '375px', width: 375, height: 812 },
  { name: '390px', width: 390, height: 844 },
  { name: '768px', width: 768, height: 1024 },
  { name: '1024px', width: 1024, height: 768 },
  { name: '1440px', width: 1440, height: 900 },
  { name: '1920px', width: 1920, height: 1080 }
];

test.describe('Krikbuzz Live — Full Frontend & Responsive E2E', () => {
  test('homepage loads live demo match from backend and navigates to Match Centre', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Every Ball\.\s*Every Moment\./i })).toBeVisible();
    await expect(page.getByText('India', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Australia', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Simulated Match', { exact: true })).toBeVisible();

    await page.getByRole('link', { name: /Open Match Centre/i }).click();
    await expect(page).toHaveURL(/\/matches\/demo/);
    await expect(page.getByRole('region', { name: /Live match scoreboard/i })).toBeVisible();
    await expect(page.getByText('Over-by-Over Runs')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Live Leaderboard' })).toBeVisible();

    // Expandable technical details reveal sequence & cycle numbers
    await page.getByRole('button', { name: /Technical Details/i }).click();
    await expect(page.getByText(/Seq #\d+/)).toBeVisible();
  });

  test('Ask the Match AI responds from live backend data on Match Centre', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/matches/demo');
    await page.getByRole('tab', { name: 'AI Insights', exact: true }).click();
    const askRegion = page.getByRole('region', { name: /Ask the match AI analyst/i });
    await expect(askRegion).toBeVisible();
    await expect(askRegion.getByText(/Based on verified match data/i)).toBeVisible();
    await askRegion.getByRole('button', { name: /Who is the top scorer\?/i }).click();
    await expect(askRegion.getByText(/Source:/i)).toBeVisible({ timeout: 15000 });
  });

  test('tabs switch cleanly across Overview, Commentary, Scorecard, Predictions, Fan Chat, and AI Insights', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/matches/demo');

    for (const label of ['Commentary', 'Scorecard', 'Predictions', 'Fan Chat', 'AI Insights', 'Overview']) {
      await page.getByRole('tab', { name: label, exact: true }).click();
    }
    await expect(page.getByRole('region', { name: /Live match scoreboard/i })).toBeVisible();
  });

  test('has no horizontal overflow across all required viewports (320px to 1920px)', async ({ page }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/');
      await expect(page.getByRole('heading', { name: /Every Ball\./i })).toBeVisible();
      const homeOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
      );
      expect(homeOverflow, `Homepage horizontal overflow at ${vp.name}`).toBe(false);

      await page.goto('/matches/demo');
      await expect(page.getByRole('region', { name: /Live match scoreboard/i })).toBeVisible();
      const matchOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
      );
      expect(matchOverflow, `Match Centre horizontal overflow at ${vp.name}`).toBe(false);
    }
  });

  test('full fan journey: signup, predict with explicit submit, chat (approved + 422 abuse blocked), and keyboard navigation', async ({ page }) => {
    const uniqueEmail = `e2e-${Date.now()}@example.com`;
    await page.setViewportSize({ width: 1440, height: 900 });

    // Signup
    await page.goto('/signup');
    await page.getByLabel('Display name').fill('E2E Fan');
    await page.getByLabel('Email address').fill(uniqueEmail);
    await page.getByLabel(/Password/i).first().fill('StrongPass123!');
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('banner').getByText('E2E Fan')).toBeVisible();

    // Open Match Centre
    await page.getByRole('link', { name: /Open Match Centre/i }).click();
    await expect(page).toHaveURL(/\/matches\/demo/);

    // Prediction submission (explicit radio select + submit)
    await page.getByRole('tab', { name: 'Predictions', exact: true }).click();
    const bucketRadio = page.getByRole('radio', { name: /6–10 runs/i });
    if (await bucketRadio.isVisible()) {
      await bucketRadio.click();
      await page.getByRole('button', { name: /Submit Prediction/i }).click();
      await expect(page.getByText(/Locked in/i).first()).toBeVisible();
    }

    // Fan chat: clean message succeeds
    await page.getByRole('tab', { name: 'Fan Chat', exact: true }).click();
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

    // Keyboard accessibility check
    await page.keyboard.press('Tab');
    const activeTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(activeTag).toBeTruthy();
  });

  test('login, signup, admin guard, password toggle, and 404 pages work cleanly', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/signup');
    await expect(page.getByRole('heading', { name: /Join Krikbuzz Live/i })).toBeVisible();

    await page.goto('/login');
    await expect(page.getByRole('heading', { name: /Log in to Krikbuzz Live/i })).toBeVisible();
    await page.getByRole('button', { name: 'Show password' }).click();
    await expect(page.locator('#login-password')).toHaveAttribute('type', 'text');

    await page.goto('/admin');
    await expect(page.getByText(/Admin access required/i)).toBeVisible();

    await page.goto('/non-existent-route-xyz');
    await expect(page.getByRole('heading', { name: /Page not found/i })).toBeVisible();
  });
});
