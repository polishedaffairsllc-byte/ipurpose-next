'use client';

import Link from 'next/link';
import { trackEvent } from '@/lib/analytics';

// Verified against app/clarity-check/page.tsx and its canonical metadata.
export const CLARITY_CHECK_ROUTE = '/clarity-check';

export default function PurposeCta({ slug, label, destination = CLARITY_CHECK_ROUTE, article = false }: {
  slug: string;
  label?: string;
  destination?: '/purpose' | '/clarity-check';
  article?: boolean;
}) {
  if (!label) return null;

  return (
    <Link
      href={destination}
      data-purpose-cta={slug}
      className={`purpose:mt-8 purpose:inline-flex purpose:min-h-12 purpose:max-w-full purpose:items-center purpose:justify-center purpose:rounded-full purpose:bg-salmonPeach purpose:px-6 purpose:py-4 purpose:text-center purpose:font-marcellus purpose:text-base purpose:font-semibold purpose:text-indigoDeep purpose:transition-colors purpose:hover:bg-lightMistGray purpose:focus-visible:outline-2 purpose:focus-visible:outline-offset-4 ${article ? 'purpose:focus-visible:outline-indigoDeep' : 'purpose:focus-visible:outline-lightMistGray'} purpose:sm:px-8`}
      onClick={article ? undefined : () => trackEvent('purpose_cta_click', {
        page_slug: slug,
        page_path: slug === 'index' ? '/purpose' : `/purpose/${slug}`,
        cta_text: label,
        link_url: CLARITY_CHECK_ROUTE,
        transport_type: 'beacon',
      })}
    >
      {label}
    </Link>
  );
}
