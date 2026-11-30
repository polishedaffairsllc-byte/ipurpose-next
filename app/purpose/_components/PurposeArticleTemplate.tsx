import Link from 'next/link';
import type { PurposePage } from '@/content/purpose/types';
import { getPurposePage } from '@/content/purpose';
import { purposeAuthor, purposeCtaLabels } from '@/content/purpose/article-author';
import { getCanonicalUrl } from '@/lib/canonical';
import { purposeBreadcrumbs } from '../seo';
import PurposeBody, { purposeLinkClass } from './PurposeBody';
import PurposeCta from './PurposeCta';
import PurposeArticleTracking from './PurposeArticleTracking';

export default function PurposeArticleTemplate({ page, article }: {
  page: PurposePage;
  article: NonNullable<PurposePage['article']>;
}) {
  const date = process.env.PURPOSE_ARTICLE_DEPLOY_DATE;
  // GitHub's isolated, non-deploying CI build has no actual publication date.
  // Never allow the missing-date exception in a Vercel deployment.
  const testBuild = process.env.GITHUB_ACTIONS === 'true'
    && process.env.CI === 'true' && !process.env.VERCEL_ENV;
  if (date ? !/^\d{4}-\d{2}-\d{2}$/.test(date)
    || Number.isNaN(Date.parse(`${date}T00:00:00Z`))
    || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date
    : !testBuild) {
    throw new Error('Set PURPOSE_ARTICLE_DEPLOY_DATE to the real deployment date (YYYY-MM-DD).');
  }
  const displayDate = date ? new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`)) : undefined;
  const isExistingCornerstone = page.slug === 'what-is-my-purpose';
  const url = getCanonicalUrl(`/purpose/${page.slug}`);
  const structuredData = [
    {
      '@context': 'https://schema.org', '@type': 'Article',
      '@id': `${url}#article`, headline: page.heading,
      description: page.description, url, mainEntityOfPage: url,
      image: getCanonicalUrl('/images/my-logo.png'),
      inLanguage: 'en-US', articleSection: 'Purpose',
      author: { '@type': 'Person', name: purposeAuthor.name, url: getCanonicalUrl('/about') },
      publisher: { '@type': 'Organization', name: 'iPurpose', url: getCanonicalUrl('/') },
      ...(date ? { dateModified: date, ...(!isExistingCornerstone ? { datePublished: date } : {}) } : {}),
    },
    purposeBreadcrumbs(page.heading, page.slug),
  ];
  const primary = article.primaryDestination;
  const secondary = primary === '/purpose' ? '/clarity-check' : '/purpose';
  const relatedPages = page.related.flatMap((slug) => {
    const related = getPurposePage(slug);
    return related ? [related] : [];
  });

  return (
    <main id="purpose-content" className="purpose:mx-auto purpose:max-w-3xl purpose:px-5 purpose:py-10 purpose:font-marcellus purpose:text-base purpose:leading-relaxed purpose:text-indigoDeep purpose:sm:px-8 purpose:sm:py-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }} />
      <nav aria-label="Breadcrumb" className="purpose:mb-8 purpose:text-sm">
        <ol className="purpose:flex purpose:list-none purpose:p-0 purpose:flex-wrap purpose:items-center purpose:gap-2">
          <li><Link href="/" className={purposeLinkClass}>Home</Link></li>
          <li aria-hidden="true">/</li>
          <li><Link href="/purpose" className={purposeLinkClass}>Purpose</Link></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">{page.heading}</li>
        </ol>
      </nav>
      <PurposeArticleTracking slug={page.slug}>
        <header className="purpose:mb-8 purpose:border-b purpose:border-indigoDeep/20 purpose:pb-8">
          <h1 className="purpose:mb-6 purpose:font-italiana purpose:text-display-h2 purpose:text-indigoDeep">{page.heading}</h1>
          <PurposeBody blocks={article.intro} />
          <p className="purpose:mt-6 purpose:text-sm">{purposeAuthor.byline}</p>
          {date && <p className="purpose:mt-3 purpose:text-sm">{!isExistingCornerstone && <>Published <time dateTime={date}>{displayDate}</time> · </>}Last updated <time dateTime={date}>{displayDate}</time></p>}
        </header>
        <div data-purpose-position="inline"><PurposeBody blocks={page.body} /></div>
        <section aria-labelledby="purpose-cta-heading" className="purpose:mt-12 purpose:rounded-2xl purpose:border purpose:border-indigoDeep/20 purpose:bg-lavenderViolet/10 purpose:px-5 purpose:py-8 purpose:sm:px-8 purpose:sm:py-10">
          <h2 id="purpose-cta-heading" className="purpose:mb-6 purpose:font-italiana purpose:text-display-h2 purpose:text-indigoDeep">{page.cta.heading}</h2>
          <div data-purpose-position="inline"><PurposeBody blocks={page.cta.body} /></div>
          <div className="purpose:flex purpose:flex-wrap purpose:gap-x-5">
            <div data-purpose-position="end_primary"><PurposeCta slug={page.slug} label={purposeCtaLabels[primary]} destination={primary} article /></div>
            <div data-purpose-position="end_secondary"><PurposeCta slug={page.slug} label={purposeCtaLabels[secondary]} destination={secondary} article /></div>
          </div>
        </section>
        {relatedPages.length > 0 && (
          <aside aria-labelledby="related-pages" data-purpose-position="related" className="purpose:mt-12 purpose:border-t purpose:border-indigoDeep/20 purpose:pt-8">
            <h2 id="related-pages" className="purpose:font-italiana purpose:text-display-h2 purpose:text-indigoDeep">Related Purpose resources</h2>
            <ul className="purpose:mt-5 purpose:list-none purpose:p-0 purpose:space-y-4">
              {relatedPages.map((related) => <li key={related.slug}><Link href={`/purpose/${related.slug}`} className={purposeLinkClass}>{related.heading}</Link></li>)}
            </ul>
          </aside>
        )}
      </PurposeArticleTracking>
    </main>
  );
}
