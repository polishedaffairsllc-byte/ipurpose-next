import { expect, test } from '@playwright/test';

const pages = ['/privacy', '/ai-data-sharing'];
const references = [
  'https://developers.openai.com/api/docs/guides/your-data',
  'https://openai.com/policies/data-processing-addendum/',
];

for (const width of [375, 820, 1366]) {
  test(`Compass disclosures stay public and independent of sales navigation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 950 });
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      return ['localhost', '127.0.0.1'].includes(url.hostname) ? route.continue() : route.abort();
    });
    for (const path of pages) {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        path === '/privacy' ? 'Privacy Policy — iPurpose' : 'AI Data Sharing — iPurpose'
      );
      const nav = page.getByRole('navigation', { name: 'Privacy and AI' });
      await expect(nav.locator('[aria-current=page]')).toHaveAttribute('href', path);
      await expect(page.locator('main')).toContainText('OpenAI');
      await expect(page.locator('body')).not.toContainText(/starter[ -]?pack|purchase|checkout|AI Blueprint/i);
      await expect(page.getByText('Contact support', { exact: true })).toHaveAttribute('href', 'mailto:support@ipurposesoul.com');
      await expect(page.locator('footer')).toContainText('Delete account');
      const links = await page.locator('a').evaluateAll(nodes => nodes.map(a => a.getAttribute('href')));
      for (const href of links) {
        if (href?.startsWith('mailto:')) continue;
        expect([...pages, ...references]).toContain(href);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const other = pages.find(url => url !== path)!;
      await nav.locator(`a[href="${other}"]`).click();
      await expect(page).toHaveURL(other);
    }
  });
}

test('website privacy and AI pages retain the website menu and link to each other', async ({ page }) => {
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    return ['localhost', '127.0.0.1'].includes(url.hostname) ? route.continue() : route.abort();
  });
  await page.goto('/privacy/website');
  const footer = page.getByRole('navigation', { name: 'Footer navigation' });
  await expect(footer.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
  await expect(footer.getByRole('link', { name: 'Accelerator' })).toHaveAttribute('href', '/program');
  await page.getByRole('link', { name: 'Read the full AI data-sharing disclosure' }).click();
  await expect(page).toHaveURL('/ai-data-sharing/website');
  await expect(page.getByRole('main').getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy/website');
  await footer.getByRole('link', { name: 'Privacy Policy' }).click();
  await expect(page).toHaveURL('/privacy/website');
  await expect(page.getByRole('banner').getByRole('link', { name: 'Home' })).toBeVisible();
});

test('a returning website visitor gets the same clean Compass links', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'ipurpose_logged_in', value: 'true', url: baseURL! }]);
  await page.addInitScript(() => localStorage.setItem('clarityCheckCompleted', 'true'));
  for (const path of pages) {
    await page.goto(path);
    await expect(page.getByRole('navigation', { name: 'Privacy and AI' })).toBeVisible();
    await expect(page.locator('a[href^="/"]:not([href="/privacy"]):not([href="/ai-data-sharing"])')).toHaveCount(0);
  }
});
