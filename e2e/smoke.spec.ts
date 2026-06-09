import { test, expect } from 'playwright/test';

test('homepage loads and shows key sections', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('#demo')).toBeVisible();
});

test('demo scans a sample file and shows results', async ({ page }) => {
  await page.goto('/');

  const demo = page.locator('#demo');
  await demo.scrollIntoViewIfNeeded();
  await expect(demo).toBeVisible();

  const sampleBtn = demo.locator('button', { hasText: 'package.json' });
  await sampleBtn.click();

  await expect(demo.locator('text=Scanning')).toBeVisible({ timeout: 5000 });
  await expect(demo.locator('text=Score')).toBeVisible({ timeout: 30000 });
  await expect(demo.locator('text=Critical').first()).toBeVisible({ timeout: 10000 });
});

test('demo scans a pom.xml sample and shows maven results', async ({ page }) => {
  await page.goto('/');

  const demo = page.locator('#demo');
  await demo.scrollIntoViewIfNeeded();

  const sampleBtn = demo.locator('button', { hasText: 'pom.xml' });
  await sampleBtn.click();

  await expect(demo.locator('text=Score')).toBeVisible({ timeout: 30000 });
});

test('health endpoint returns ok', async ({ request }) => {
  const res = await request.get('/api/health');
  expect(res.ok()).toBe(true);
});
