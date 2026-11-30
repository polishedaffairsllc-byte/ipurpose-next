'use client';

import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { trackEvent } from '@/lib/analytics';

export default function PurposeArticleTracking({ slug, children }: { slug: string; children: ReactNode }) {
  const viewed = useRef<string | null>(null);

  useEffect(() => {
    // Let the site's existing afterInteractive gtag initializer run first.
    const timer = window.setTimeout(() => {
      if (viewed.current === slug) return;
      viewed.current = slug;
      trackEvent('purpose_article_view', { article_slug: slug, page_path: `/purpose/${slug}` });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [slug]);

  function trackLink(event: MouseEvent<HTMLElement>) {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>('a[href]');
    if (!link || !event.currentTarget.contains(link)) return;
    const destination = link.getAttribute('href') || '';
    if (!/^\/purpose(?:\/[^?#]*)?$|^\/clarity-check$/.test(destination)) return;
    const position = link.closest('[data-purpose-position]')?.getAttribute('data-purpose-position') || 'inline';
    trackEvent('purpose_article_cta_click', {
      article_slug: slug,
      cta_destination: destination,
      cta_label: link.textContent?.trim() || '',
      cta_position: position,
    });
  }

  // Server-rendered children keep the article readable without JavaScript.
  // One delegated handler records pointer and native keyboard link activation.
  return <article onClick={trackLink}>{children}</article>;
}
