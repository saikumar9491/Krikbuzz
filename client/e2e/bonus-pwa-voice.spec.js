import { test, expect } from '@playwright/test';

test.describe('Bonus Verification: PWA Offline Scorecard & Voice Ask AI', () => {
  test('serves valid installable PWA web app manifest', async ({ request }) => {
    const res = await request.get('/manifest.json');
    expect(res.ok()).toBe(true);
    const manifest = await res.json();
    expect(manifest.name).toBe('Krikbuzz Live');
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('/');
    expect(Array.isArray(manifest.icons) && manifest.icons.length > 0).toBe(true);
  });

  test('renders cached offline scorecard when API becomes unreachable after initial load', async ({
    page
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/matches/demo');
    await expect(page.getByRole('region', { name: /Live match scoreboard/i })).toBeVisible();

    const heading = await page.getByRole('heading', { name: /India vs Australia/i }).textContent();
    expect(heading).toContain('India vs Australia');

    // Confirm snapshot is persisted for offline use
    const cachedExists = await page.evaluate(() => Boolean(localStorage.getItem('krikbuzz_offline_demo')));
    expect(cachedExists).toBe(true);

    // Block actual REST API requests only (not Vite source module /src/api/client.js)
    await page.route(/\/api\/matches/, (route) => route.abort('failed'));
    await page.reload();

    await expect(page.getByText(/cached offline scorecard/i)).toBeVisible();
    await expect(page.getByRole('region', { name: /Live match scoreboard/i })).toBeVisible();
  });

  test('Voice Ask the Match submits recognized transcript to grounded Gemini AI endpoint', async ({
    page
  }) => {
    await page.addInitScript(() => {
      class MockSpeechRecognition {
        start() {
          setTimeout(() => {
            this.onresult?.({
              results: [[{ transcript: 'Who is the top scorer?' }]]
            });
            this.onend?.();
          }, 50);
        }
      }
      window.SpeechRecognition = MockSpeechRecognition;
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/matches/demo');
    await page.getByRole('tab', { name: 'AI Insights', exact: true }).click();

    const askRegion = page.getByRole('region', { name: /Ask the match AI analyst/i });
    await askRegion.getByRole('button', { name: /Ask using voice/i }).click();

    await expect(askRegion.getByText(/Source:\s*ai/i)).toBeVisible({ timeout: 15000 });
    await expect(askRegion.getByText('Who is the top scorer?').first()).toBeVisible();
  });
});
