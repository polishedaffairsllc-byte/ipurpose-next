import type { PurposePage } from './types';
import page0 from './what-is-my-purpose';
import page1 from './personal-values';
import page2 from './personal-mission-statement';
import page3 from './life-purpose-vs-goals';
import page4 from './self-reflection-questions';
import page5 from './find-purpose-when-stuck';
import page6 from './purpose-into-action';
import feelingStuck from './feeling-stuck';
import findPurpose from './how-do-i-find-my-purpose';
import feelingLost from './feeling-lost-in-life';
import lifeDecision from './what-should-i-do-with-my-life';
import direction from './find-direction-in-life';

export const publishedPurposePages: PurposePage[] = [page0, page1, page2, page3, page4, page5, page6];
export const purposeClusterPages: PurposePage[] = [page0, findPurpose, feelingLost, feelingStuck, lifeDecision, direction];

// One collection powers the existing grid: six cluster articles followed by
// the six older resources, with the cornerstone present exactly once.
export const purposePages: PurposePage[] = [...purposeClusterPages, page1, page2, page3, page4, page5, page6];
export const purposeRoutePages = purposePages;

export function getPurposeSitemapPages() {
  // New routes are reviewable on preview but cannot leak into a public sitemap.
  // An approved production build includes all registered articles once.
  return process.env.VERCEL_ENV === 'preview' || process.env.PURPOSE_PILOT_PREVIEW === '1'
    ? publishedPurposePages
    : purposePages;
}

export function getPurposePage(slug: string) {
  return purposeRoutePages.find((page) => page.slug === slug);
}
