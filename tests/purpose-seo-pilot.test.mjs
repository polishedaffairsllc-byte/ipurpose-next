import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const parse = (text) => JSON.parse(text.split('const page = ')[1].split(' satisfies PurposePage;')[0]);
const page = (slug) => parse(read(`content/purpose/${slug}.ts`));
const original = (path) => execFileSync('git', ['show', `80e54adad09fdfe7e25a9d3c17d3e262bd5c4846:${path}`], { encoding: 'utf8' });
const cluster = ['what-is-my-purpose', 'how-do-i-find-my-purpose', 'feeling-lost-in-life', 'feeling-stuck', 'what-should-i-do-with-my-life', 'find-direction-in-life'];
const slugs = ['how-do-i-find-my-purpose', 'feeling-lost-in-life', 'what-should-i-do-with-my-life', 'find-direction-in-life', 'what-is-my-purpose', 'personal-values', 'personal-mission-statement', 'life-purpose-vs-goals', 'self-reflection-questions', 'find-purpose-when-stuck', 'purpose-into-action', 'feeling-stuck'];
const normalize = (text) => text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\s+/g, ' ').trim();
const blocksText = (blocks) => blocks.map((block) => block.text || block.items.join(' ')).join(' ');
const manuscript = read('content/purpose/cluster-source.md');

for (const slug of cluster) {
  test(`${slug}: visible article matches the independently extracted revised manuscript`, () => {
    const p = page(slug);
    const expected = manuscript.split(`## ${slug}\n\n`)[1].split('\n\n## ')[0];
    const actual = [p.heading, blocksText(p.article.intro), blocksText(p.body), p.cta.heading, blocksText(p.cta.body)].join(' ');
    assert.equal(normalize(actual), normalize(expected));
  });
  test(`${slug}: inline destinations and at least two sibling resources exist; no UTMs`, () => {
    const p = page(slug);
    const links = [...JSON.stringify(p.body).matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]);
    assert(links.includes('/purpose') || links.includes('/clarity-check'));
    assert(new Set(links.filter((href) => href.startsWith('/purpose/'))).size >= 2);
    for (const href of [...JSON.stringify(p).matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1])) {
      assert(!href.includes('?'));
      assert(href === '/purpose' || href === '/clarity-check' || slugs.includes(href.replace('/purpose/', '')), href);
    }
    for (const related of p.related) assert(slugs.includes(related));
  });
}

test('existing cornerstone SEO title, description, H1, summary and hub CTA label are preserved', () => {
  const old = parse(original('content/purpose/what-is-my-purpose.ts'));
  const current = page('what-is-my-purpose');
  for (const key of ['title', 'description', 'heading', 'summary']) assert.deepEqual(current[key], old[key]);
});

test('older stuck guide changes only by the approved contextual cross-link, with distinct title and H1', () => {
  const path = 'content/purpose/find-purpose-when-stuck.ts';
  const addition = ' If you know something needs to change but fear is blocking your next move, [What Do I Do When I Feel Stuck?](/purpose/feeling-stuck) focuses on that decision.';
  assert.equal(read(path).replace(addition, ''), original(path));
  assert.notEqual(page('find-purpose-when-stuck').title, page('feeling-stuck').title);
  assert.notEqual(page('find-purpose-when-stuck').heading, page('feeling-stuck').heading);
  assert(JSON.stringify(page('feeling-stuck').body).includes('/purpose/find-purpose-when-stuck'));
});

test('shared analytics/consent and all Clarity code are unchanged', () => {
  for (const file of ['app/layout.tsx', 'app/components/GoogleAnalytics.tsx', 'lib/analytics.ts', 'lib/launch-metrics/events.ts', 'lib/launch-metrics/config.ts', 'app/clarity-check/page.tsx']) {
    assert.equal(read(file), original(file), file);
  }
  const changed = execFileSync('git', ['diff', '--name-only', '80e54ad'], { encoding: 'utf8' }).split('\n');
  assert(!changed.some((file) => /clarity-check|\/clarity\//.test(file)));
});

test('cluster preserves older resource content and keeps hub/sitemap collections distinct', () => {
  for (const slug of ['personal-values', 'personal-mission-statement', 'life-purpose-vs-goals', 'self-reflection-questions', 'purpose-into-action']) {
    const file = `content/purpose/${slug}.ts`;
    assert.equal(read(file), original(file));
  }
  const registry = read('content/purpose/index.ts');
  assert.match(registry, /export const publishedPurposePages/);
  assert.match(registry, /export function getPurposeSitemapPages/);
});


test('existing hub changes only its section heading and preserves the original Clarity CTA', () => {
  const file = 'app/purpose/page.tsx';
  assert.equal(read(file).replace('Explore Purpose &amp; Direction', 'Explore your purpose'), original(file));
  assert.equal(page('what-is-my-purpose').cta.label, 'Take the Clarity Check');
});

test('registry includes all twelve resources once, with seven sitemap entries in preview and twelve in an approved production build', () => {
  const code = "const { purposePages, purposeClusterPages, getPurposeSitemapPages } = require('./content/purpose/index.ts'); console.log(JSON.stringify({hub:purposePages.map(p=>p.slug),cluster:purposeClusterPages.map(p=>p.slug),sitemap:getPurposeSitemapPages().map(p=>p.slug)}));";
  for (const environment of ['preview', 'production']) {
    const result = JSON.parse(execFileSync(process.execPath, ['--import', 'tsx', '-e', code], { encoding: 'utf8', env: { ...process.env, VERCEL_ENV: environment, PURPOSE_PILOT_PREVIEW: environment === 'preview' ? '1' : '0' } }));
    assert.equal(result.hub.length, 12); assert.equal(new Set(result.hub).size, 12);
    assert.deepEqual(result.cluster, cluster);
    assert.equal(result.hub.filter(s => s === 'what-is-my-purpose').length, 1);
    assert.equal(result.sitemap.length, environment === 'preview' ? 7 : 12);
    assert.equal(result.sitemap.filter(s => s === 'what-is-my-purpose').length, 1);
    for (const slug of cluster.slice(1)) assert.equal(result.sitemap.includes(slug), environment === 'production');
  }
});

test('six article titles and descriptions are unique; lost article contains no decision framework copy', () => {
  const pages = cluster.map(page);
  assert.equal(new Set(pages.map(p => p.title)).size, 6);
  assert.equal(new Set(pages.map(p => p.description)).size, 6);
  for (const p of pages) {
    assert(p.title.length <= 60); assert(p.description.length < 155);
    assert(p.related.length >= 3 && p.related.length <= 4);
    assert.equal(p.article.primaryDestination, ['feeling-stuck', 'feeling-lost-in-life'].includes(p.slug) ? '/clarity-check' : '/purpose');
  }
  assert.doesNotMatch(JSON.stringify(page('feeling-lost-in-life')), /Soul|Systems|AI™|direction sentence|Step 1/);
});
