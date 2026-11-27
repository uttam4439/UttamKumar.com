import { useEffect } from 'react';

export interface PageSeoOptions {
  title: string;
  description?: string;
  canonicalPath?: string;
}

const SITE_ORIGIN = 'https://uttam4439.github.io/UttamKumar.com';

/**
 * Technical SEO Hook
 * Synchronizes document.title, canonical URL, and meta tags for single-page routing.
 */
export function usePageSeo({ title, description, canonicalPath = '/' }: PageSeoOptions): void {
  useEffect(() => {
    // 1. Update Document Title
    document.title = title;

    // 2. Compute canonical URL
    const cleanPath = canonicalPath.startsWith('/')
      ? canonicalPath === '/'
        ? '/'
        : canonicalPath
      : `/${canonicalPath}`;
    const canonicalUrl = `${SITE_ORIGIN}${cleanPath}`;

    // 3. Update or inject Canonical <link rel="canonical">
    let canonicalTag = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalTag) {
      canonicalTag = document.createElement('link');
      canonicalTag.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalTag);
    }
    canonicalTag.setAttribute('href', canonicalUrl);

    // 4. Update Meta Description and OpenGraph / Twitter tags
    if (description) {
      let descTag = document.querySelector<HTMLMetaElement>('meta[name="description"]');
      if (!descTag) {
        descTag = document.createElement('meta');
        descTag.setAttribute('name', 'description');
        document.head.appendChild(descTag);
      }
      descTag.setAttribute('content', description);

      let ogDescTag = document.querySelector<HTMLMetaElement>('meta[property="og:description"]');
      if (ogDescTag) {
        ogDescTag.setAttribute('content', description);
      }

      let twitterDescTag = document.querySelector<HTMLMetaElement>('meta[name="twitter:description"]');
      if (twitterDescTag) {
        twitterDescTag.setAttribute('content', description);
      }
    }

    // 5. Update OpenGraph & Twitter Title and URL
    let ogTitleTag = document.querySelector<HTMLMetaElement>('meta[property="og:title"]');
    if (ogTitleTag) ogTitleTag.setAttribute('content', title);

    let twitterTitleTag = document.querySelector<HTMLMetaElement>('meta[name="twitter:title"]');
    if (twitterTitleTag) twitterTitleTag.setAttribute('content', title);

    let ogUrlTag = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (ogUrlTag) ogUrlTag.setAttribute('content', canonicalUrl);
  }, [title, description, canonicalPath]);
}
