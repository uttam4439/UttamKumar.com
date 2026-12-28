import { useEffect } from 'react';
import { DEFAULT_OG_IMAGE, SITE_ORIGIN } from '../utils/seoMetadata';

export interface PageSeoOptions {
  title: string;
  description?: string;
  canonicalPath?: string;
  robots?: string;
  ogType?: 'website' | 'article' | 'profile';
  ogImage?: string;
  ogImageAlt?: string;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
}

const DEFAULT_IMAGE = DEFAULT_OG_IMAGE;

function upsertMeta(attrName: 'name' | 'property', attrValue: string, content: string): void {
  let element = document.querySelector<HTMLMetaElement>(`meta[${attrName}="${attrValue}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attrName, attrValue);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

/**
 * Dynamically synchronizes document `<title>`, `<meta>`, `<link rel="canonical">`,
 * Open Graph / Twitter tags, and JSON-LD structured data on SPA navigation.
 */
export function usePageSeo({
  title,
  description,
  canonicalPath = '/',
  robots = 'index, follow',
  ogType = 'website',
  ogImage = DEFAULT_IMAGE,
  ogImageAlt = 'Opportunity Finder — Verified Company Career Portals',
  jsonLd,
}: PageSeoOptions): void {
  const jsonLdSerialized = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    document.title = title;

    const cleanPath = canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`;
    const canonicalUrl = `${SITE_ORIGIN}${cleanPath}`;

    let linkCanonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!linkCanonical) {
      linkCanonical = document.createElement('link');
      linkCanonical.setAttribute('rel', 'canonical');
      document.head.appendChild(linkCanonical);
    }
    linkCanonical.setAttribute('href', canonicalUrl);

    upsertMeta('name', 'robots', robots);

    if (description) {
      upsertMeta('name', 'description', description);
      upsertMeta('property', 'og:description', description);
      upsertMeta('name', 'twitter:description', description);
    }

    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', ogImage);
    upsertMeta('property', 'og:image:alt', ogImageAlt);

    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:url', canonicalUrl);
    upsertMeta('name', 'twitter:image', ogImage);
    upsertMeta('name', 'twitter:image:alt', ogImageAlt);

    const existingScripts = Array.from(
      document.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]'),
    );

    if (jsonLdSerialized) {
      let targetScript =
        existingScripts.find((node) => node.dataset.seoManaged === 'true') || existingScripts[0];

      if (!targetScript) {
        targetScript = document.createElement('script');
        targetScript.type = 'application/ld+json';
        document.head.appendChild(targetScript);
      }

      targetScript.dataset.seoManaged = 'true';
      targetScript.textContent = jsonLdSerialized;

      // Remove extra stale JSON-LD blocks left from previous routes or static fallback
      for (const scriptNode of existingScripts) {
        if (scriptNode !== targetScript) {
          scriptNode.remove();
        }
      }
    } else {
      // Drop managed structured data on routes without explicit schema (e.g., noindex/search states)
      for (const scriptNode of existingScripts) {
        if (scriptNode.dataset.seoManaged === 'true') {
          scriptNode.remove();
        }
      }
    }
  }, [title, description, canonicalPath, robots, ogType, ogImage, ogImageAlt, jsonLdSerialized]);
}
