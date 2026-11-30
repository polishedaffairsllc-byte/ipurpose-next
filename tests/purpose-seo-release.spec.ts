import { test, expect } from '@playwright/test';

const slugs = [
  'what-is-my-purpose', 'how-do-i-find-my-purpose', 'feeling-lost-in-life',
  'feeling-stuck', 'what-should-i-do-with-my-life', 'find-direction-in-life',
];

test('Purpose cluster renders six distinct articles, twelve hub cards and production-mode sitemap', async ({ page, request, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await page.setViewportSize({ width: 390, height: 844 });
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  for (const slug of slugs) {
    const path = '/purpose/' + slug;
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator('main#purpose-content h1')).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://ipurposesoul.com' + path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /index, follow/);
    expect(await page.locator('meta[name="robots"]').getAttribute('content')).not.toContain('noindex');
    titles.add(await page.title());
    descriptions.add((await page.locator('meta[name="description"]').getAttribute('content'))!);
    const schema = await page.locator('main#purpose-content script[type="application/ld+json"]').textContent();
    const parsed = JSON.parse(schema!);
    expect(parsed.find((item: { '@type': string }) => item['@type'] === 'Article').url).toBe('https://ipurposesoul.com' + path);
    expect(parsed.some((item: { '@type': string }) => item['@type'] === 'BreadcrumbList')).toBeTruthy();
    await expect(page.locator('[data-purpose-position="end_primary"] a')).toHaveCount(1);
    await expect(page.locator('[data-purpose-position="end_secondary"] a')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy();
  }
  expect(titles.size).toBe(6);
  expect(descriptions.size).toBe(6);
  await page.goto('/purpose');
  const cards = await page.locator('section[aria-labelledby="purpose-guides"] a').evaluateAll(links => links.map(a => a.getAttribute('href')));
  expect(cards.length).toBe(12);
  expect(new Set(cards).size).toBe(12);
  await expect(page.locator('[data-purpose-cta="index"]')).toHaveCount(1);
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.ok()).toBeTruthy();
  const xml = await sitemap.text();
  for (const card of cards) expect(xml.split('<loc>https://ipurposesoul.com' + card + '</loc>').length - 1).toBe(1);
});

test('article view waits for analytics readiness, records once, tracks CTA and excludes QA', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await page.goto('/purpose/feeling-stuck');
  await expect(page.locator('article h1')).toBeVisible();
  // No actual GA configuration or request: inject only an in-memory event spy.
  await page.evaluate(() => {
    const w = window as unknown as { gtag: (...args: unknown[]) => void; __ipurposeGA4Ready: boolean; __purposeTestEvents: unknown[][] };
    w.__purposeTestEvents = [];
    w.gtag = (...args: unknown[]) => { w.__purposeTestEvents.push(args); };
    w.__ipurposeGA4Ready = true;
    window.dispatchEvent(new Event('ipurpose:ga4-ready'));
  });
  const events = () => page.evaluate(() => (window as unknown as { __purposeTestEvents: unknown[][] }).__purposeTestEvents);
  await expect.poll(async () => (await events()).filter(e => e[1] === 'purpose_article_view').length).toBe(1);
  await page.evaluate(() => window.dispatchEvent(new Event('ipurpose:ga4-ready')));
  expect((await events()).filter(e => e[1] === 'purpose_article_view').length).toBe(1);
  const cta = page.locator('[data-purpose-position="end_primary"] a');
  await cta.evaluate(el => el.addEventListener('click', e => e.preventDefault()));
  await cta.click();
  await expect.poll(async () => (await events()).filter(e => e[1] === 'purpose_article_cta_click').length).toBe(1);
  expect((await events()).find(e => e[1] === 'purpose_article_cta_click')?.[2]).toMatchObject({article_slug:'feeling-stuck',cta_destination:'/clarity-check',cta_position:'end_primary'});
  await page.evaluate(() => localStorage.setItem('ipurpose_qa_traffic', '1'));
  await cta.click();
  expect((await events()).filter(e => e[1] === 'purpose_article_cta_click').length).toBe(1);
});
