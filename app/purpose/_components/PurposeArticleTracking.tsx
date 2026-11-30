'use client';

import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { trackEvent } from '@/lib/analytics';
import { getLaunchMeasurementIds } from '@/lib/launch-metrics/config';

// Honor the website's existing internal/QA exclusion and GA disable signals.
function canTrackArticle() {
  if (typeof window.gtag !== 'function') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('ipurpose_qa') === '1' || params.get('utm_source')?.toLowerCase() === 'codex_qa') return false;
  try {
    if (window.localStorage.getItem('ipurpose_internal_traffic') === '1' || window.localStorage.getItem('ipurpose_qa_traffic') === '1') return false;
  } catch { /* Storage can be unavailable. Honor GA disable flags below. */ }
  const gaWindow = window as typeof window & Record<string, unknown>;
  return !getLaunchMeasurementIds().some(id => gaWindow[`ga-disable-${id}`] === true);
}

export default function PurposeArticleTracking({ slug, children }: { slug: string; children: ReactNode }) {
  const viewed = useRef<string | null>(null);

  useEffect(() => {
    function recordView() {
      if (viewed.current === slug || !canTrackArticle()) return;
      const gaWindow = window as typeof window & Record<string, unknown>;
      if (gaWindow.__ipurposeGA4Ready !== true) return;
      trackEvent('purpose_article_view', { article_slug: slug, page_path: `/purpose/${slug}` });
      viewed.current = slug;
    }
    // Register before checking readiness so slow initialization cannot lose a view.
    window.addEventListener('ipurpose:ga4-ready', recordView);
    recordView();
    return () => window.removeEventListener('ipurpose:ga4-ready', recordView);
  }, [slug]);

  function trackLink(event: MouseEvent<HTMLElement>) {
    if (!canTrackArticle() || !(event.target instanceof Element)) return;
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
