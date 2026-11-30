import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = process.env.BASE_URL?.replace(/\/$/, '');
assert(base && (new URL(base).hostname.endsWith('.vercel.app') || ['localhost', '127.0.0.1'].includes(new URL(base).hostname)), 'Use an isolated preview or local server.');
const guard = await fetch(`${base}/purpose/what-is-my-purpose`);
assert.match(guard.headers.get('x-robots-tag') || '', /noindex/);
assert.match(guard.headers.get('content-security-policy') || '', /script-src 'self'/);
await guard.body?.cancel();
const out = process.env.PURPOSE_ARTIFACTS || '/private/tmp/purpose-pilot-verification';
await mkdir(out, { recursive: true });
const cluster = ['what-is-my-purpose', 'how-do-i-find-my-purpose', 'feeling-lost-in-life', 'feeling-stuck', 'what-should-i-do-with-my-life', 'find-direction-in-life'];
const browser = await chromium.launch({ headless: true });
const report = { base, pages: [], events: [], completedAnalyticsRequests: [], blockedAnalyticsRequests: [], errors: [] };
const analyticsHost = /google-analytics\.com|analytics\.google\.com|googletagmanager\.com|googleadservices\.com|connect\.facebook\.net/;
const queued = (page) => page.evaluate(() => Array.from(window.dataLayer || []).map((entry) => Array.from(entry)).filter((entry) => entry[0] === 'event'));
async function ready(page, path) {
  await page.goto(`${base}${path}`, { waitUntil: 'domcontentloaded' });
  await page.locator('main h1').waitFor();
  await page.waitForFunction(() => typeof window.gtag === 'function');
  if (cluster.some(slug => path === `/purpose/${slug}`)) {
    await page.waitForFunction(() => Array.from(window.dataLayer || []).some((entry) => entry[1] === 'purpose_article_view'));
  }
}
function luminance(rgb) {
  const values = rgb.map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722;
}
function contrast(a, b) { const pair = [luminance(a), luminance(b)].sort((x, y) => y - x); return (pair[0] + 0.05) / (pair[1] + 0.05); }
try {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 1000 } });
    const page = await context.newPage();
    page.on('pageerror', (error) => report.errors.push(error.message));
    page.on('requestfinished', (request) => { if (analyticsHost.test(request.url())) report.completedAnalyticsRequests.push(request.url()); });
    page.on('requestfailed', (request) => { if (analyticsHost.test(request.url())) report.blockedAnalyticsRequests.push({ url: request.url(), reason: request.failure()?.errorText }); });
    for (const slug of cluster) {
      await ready(page, `/purpose/${slug}`);
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.locator('main h1').count(), 1);
      const layout = await page.evaluate(() => ({
        viewport: innerWidth, documentWidth: document.documentElement.scrollWidth,
        mainWidth: document.querySelector('main').clientWidth, mainScrollWidth: document.querySelector('main').scrollWidth,
        headings: Array.from(document.querySelectorAll('main h1, main h2, main h3')).map((el) => Number(el.tagName[1])),
        unnamedLinks: Array.from(document.querySelectorAll('main a')).filter((el) => !(el.getAttribute('aria-label') || el.textContent).trim()).length,
        textColors: [...new Set(Array.from(document.querySelectorAll('main p, main h1, main h2, main li')).map((el) => getComputedStyle(el).color))],
        ga4ConfigPresent: !!document.querySelector('#ga4-config'),
      }));
      assert(layout.documentWidth <= width + 1, `${slug}: page overflow at ${width}px`);
      assert(layout.mainScrollWidth <= layout.mainWidth + 1, `${slug}: article overflow`);
      assert.equal(layout.unnamedLinks, 0);
      assert(layout.headings.every((level, index, levels) => index === 0 || level <= levels[index - 1] + 1));
      assert.deepEqual(layout.textColors, ['rgb(75, 78, 109)']);
      assert.equal(layout.ga4ConfigPresent, false);
      const colors = { bodyOnMist: contrast([75, 78, 109], [245, 247, 250]), buttonOnSalmon: contrast([75, 78, 109], [252, 196, 183]), ctaOnTint: contrast([75, 78, 109], [237, 236, 251]) };
      assert(Object.values(colors).every((ratio) => ratio >= 4.5));
      await page.screenshot({ path: `${out}/${slug}-${width}-full.png`, fullPage: true, animations: 'disabled' });
      await page.screenshot({ path: `${out}/${slug}-${width}-top.png`, animations: 'disabled' });
      await page.locator('section[aria-labelledby="purpose-cta-heading"]').screenshot({ path: `${out}/${slug}-${width}-cta.png`, animations: 'disabled' });
      const view = (await queued(page)).filter((entry) => entry[1] === 'purpose_article_view');
      assert.equal(view.length, 1);
      assert.equal(view[0][2].article_slug, slug);
      assert.equal(view[0][2].page_path, `/purpose/${slug}`);
      report.events.push({ slug, width, event: view[0] });
      // Prevent navigation only in this disposable test context. React's real
      // delegated handler and the unchanged helper still run normally.
      await page.locator('article a').evaluateAll((links) => links.forEach((link) => link.addEventListener('click', (event) => event.preventDefault())));
      const selections = [
        ['inline', page.locator('article > [data-purpose-position="inline"] a').first()],
        ['end_primary', page.locator('[data-purpose-position="end_primary"] a')],
        ['end_secondary', page.locator('[data-purpose-position="end_secondary"] a')],
        ['related', page.locator('[data-purpose-position="related"] a').first()],
      ];
      for (const [position, link] of selections) {
        const before = (await queued(page)).length;
        const href = await link.getAttribute('href');
        const label = await link.innerText();
        await link.click();
        const added = (await queued(page)).slice(before);
        assert.equal(added.length, 1, `${slug}/${position}: duplicate or missing event`);
        assert.deepEqual(added[0], ['event', 'purpose_article_cta_click', { article_slug: slug, cta_destination: href, cta_label: label, cta_position: position }]);
        report.events.push({ slug, width, event: added[0] });
      }
      const primary = selections[1][1];
      assert.equal(await primary.getAttribute('href'), ['feeling-stuck', 'feeling-lost-in-life'].includes(slug) ? '/clarity-check' : '/purpose');
      assert.equal(await primary.innerText(), ['feeling-stuck', 'feeling-lost-in-life'].includes(slug) ? 'Take the Clarity Check' : 'Explore Your Purpose');
      await page.keyboard.press('Tab');
      await primary.focus();
      const focus = await primary.evaluate((el) => ({ style: getComputedStyle(el).outlineStyle, width: parseFloat(getComputedStyle(el).outlineWidth), color: getComputedStyle(el).outlineColor }));
      assert.notEqual(focus.style, 'none'); assert(focus.width >= 2); assert.equal(focus.color, 'rgb(75, 78, 109)');
      const beforeKeyboard = (await queued(page)).length;
      await page.keyboard.press('Enter');
      const keyboard = (await queued(page)).slice(beforeKeyboard);
      assert.equal(keyboard.length, 1); assert.equal(keyboard[0][1], 'purpose_article_cta_click');
      report.events.push({ slug, width, activation: 'keyboard', event: keyboard[0] });
      assert(!(await queued(page)).some((entry) => entry[1] === 'purpose_cta_click'));
      report.pages.push({ slug, width, layout, contrast: colors, focus, eventsPassed: true });
    }
    await ready(page, '/purpose');
    const hubLinks = page.locator('section[aria-labelledby="purpose-guides"] h3 a');
    const cardUrls = await hubLinks.evaluateAll(links => links.map(link => link.getAttribute('href')));
    assert.equal(cardUrls.length, 12); assert.equal(new Set(cardUrls).size, 12);
    assert.equal(cardUrls.filter(href => href === '/purpose/what-is-my-purpose').length, 1);
    assert.equal(await page.locator('section[aria-labelledby="purpose-guides"] ol').count(), 1);
    assert.equal(await page.locator('#purpose-guides').innerText(), 'Explore Purpose & Direction');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    const hubCta = page.locator('main [data-purpose-cta="index"]');
    assert.equal(await hubCta.count(), 1); assert.equal(await hubCta.innerText(), 'Take the Clarity Check');
    await page.screenshot({ path: `${out}/purpose-hub-${width}-full.png`, fullPage: true, animations: 'disabled' });
    await page.screenshot({ path: `${out}/purpose-hub-${width}-top.png`, animations: 'disabled' });
    await page.locator('section[aria-labelledby="purpose-guides"]').screenshot({ path: `${out}/purpose-hub-${width}-grid.png`, animations: 'disabled' });
    await page.keyboard.press('Tab'); await hubLinks.first().focus();
    assert(await hubLinks.first().evaluate(el => getComputedStyle(el).outlineStyle !== 'none' && parseFloat(getComputedStyle(el).outlineWidth) >= 2));
    await hubCta.evaluate(el => el.addEventListener('click', event => event.preventDefault()));
    await hubCta.click();
    const hubEvents = (await queued(page)).filter(entry => entry[1].startsWith('purpose_'));
    assert.equal(hubEvents.length, 1); assert.equal(hubEvents[0][1], 'purpose_cta_click');
    report.events.push({ slug: 'index', width, event: hubEvents[0] });
    report.hub = { gridCount: 1, cardCount: 12, cornerstoneCardCount: 1, originalCtaPresent: true, keyboardFocusPassed: true };
    await ready(page, '/purpose/personal-values');
    const legacy = page.locator('main [data-purpose-cta="personal-values"]');
    await legacy.evaluate((el) => el.addEventListener('click', (event) => event.preventDefault()));
    await legacy.click();
    const legacyEvents = (await queued(page)).filter((entry) => entry[1].startsWith('purpose_'));
    assert.equal(legacyEvents.length, 1); assert.equal(legacyEvents[0][1], 'purpose_cta_click');
    assert.equal(legacyEvents[0][2].page_slug, 'personal-values');
    report.events.push({ slug: 'personal-values', width, event: legacyEvents[0] });
    await context.close();
  }
  assert.deepEqual(report.completedAnalyticsRequests, []);
  assert(report.blockedAnalyticsRequests.some((entry) => entry.url.includes('googletagmanager.com')));
  assert.deepEqual(report.errors, []);
  await writeFile(`${out}/browser-report.json`, JSON.stringify(report, null, 2));
  console.log('PASS: all six articles and the integrated hub at 1440px and 390px; screenshots, contrast, overflow, focus, keyboard, exact event payloads, no duplicate legacy events, preserved legacy tracking and no completed external analytics requests.');
  console.log(`Evidence: ${out}`);
} finally {
  await browser.close();
}
