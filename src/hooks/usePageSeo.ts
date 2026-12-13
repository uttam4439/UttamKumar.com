import { useEffect } from 'react';

export interface PageSeoOptions {
  title: string;
  description?: string;
  canonicalPath?: string;
  robots?: string;
  ogImage?: string;
}

const SITE_ORIGIN = 'https://uttam4439.github.io/UttamKumar.com';
const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/og-image.png`;

function upsertMeta(attrName: 'name' | 'property', attrValue: string, content: string): void {
  let tag = document.querySelector<HTMLMetaElement>(`meta[${attrName}="${attrValue}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attrName, attrValue);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

/**
 * Technical SEO Hook
 * Synchronizes document.title, robots directive, canonical URL, and Open Graph / Twitter tags
 * across SPA route changes without diverging from statically prerendered HTML metadata.
 */
export function usePageSeo({
  title,
  description,
  canonicalPath = '/',
  robots = 'index, follow',
  ogImage = DEFAULT_OG_IMAGE,
}: PageSeoOptions): void {
  useEffect(() => {
    document.title = title;

    const normalized = canonicalPath === '/' ? '/' : canonicalPath.replace(/\/+$/, '');
    const cleanPath = normalized.startsWith('/') ? normalized : `/${normalized}`;
    const canonicalUrl = `${SITE_ORIGIN}${cleanPath}`;

    let canonicalTag = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalTag) {
      canonicalTag = document.createElement('link');
      canonicalTag.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalTag);
    }
    canonicalTag.setAttribute('href', canonicalUrl);

    upsertMeta('name', 'robots', robots);

    if (description) {
      upsertMeta('name', 'description', description);
      upsertMeta('property', 'og:description', description);
      upsertMeta('name', 'twitter:description', description);
    }

    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', ogImage);

    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:url', canonicalUrl);
    upsertMeta('name', 'twitter:image', ogImage);
  }, [title, description, canonicalPath, robots, ogImage]);
}
