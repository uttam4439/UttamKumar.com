import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_COMPANIES } from '../../data/companiesRepository';
import { getPublishedCategoryPages, MIN_CATEGORY_COMPANY_COUNT } from '../../data/categoryPages';

const rootDir = path.resolve(__dirname, '../../..');
const publicDir = path.join(rootDir, 'public');
const sitemapPath = path.join(publicDir, 'sitemap.xml');
const robotsPath = path.join(publicDir, 'robots.txt');
const BASE_URL = 'https://uttam4439.github.io/UttamKumar.com';

describe('Technical SEO & Search Console Audit', () => {
  it('generates public/robots.txt with correct directives and absolute sitemap reference', () => {
    expect(fs.existsSync(robotsPath)).toBe(true);
    const robots = fs.readFileSync(robotsPath, 'utf-8');

    expect(robots).toContain('User-agent: *');
    expect(robots).toContain('Allow: /');
    expect(robots).toContain(`Sitemap: ${BASE_URL}/sitemap.xml`);
  });

  it('publishes only non-thin, unique Category SEO hub pages', () => {
    const publishedCategories = getPublishedCategoryPages(ALL_COMPANIES);
    expect(publishedCategories.length).toBeGreaterThanOrEqual(8);

    const slugs = new Set<string>();
    const titles = new Set<string>();
    const descriptions = new Set<string>();

    for (const cat of publishedCategories) {
      expect(cat.companyCount).toBeGreaterThanOrEqual(MIN_CATEGORY_COMPANY_COUNT);
      expect(slugs.has(cat.slug)).toBe(false);
      expect(titles.has(cat.seoTitle)).toBe(false);
      expect(descriptions.has(cat.seoDescription)).toBe(false);
      slugs.add(cat.slug);
      titles.add(cat.seoTitle);
      descriptions.add(cat.seoDescription);
    }
  });

  it('generates public/sitemap.xml with valid XML declaration and schema', () => {
    expect(fs.existsSync(sitemapPath)).toBe(true);
    const xml = fs.readFileSync(sitemapPath, 'utf-8');

    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml.trim().endsWith('</urlset>')).toBe(true);
  });

  it('contains all canonical core and category URLs without query strings or fragments', () => {
    const xml = fs.readFileSync(sitemapPath, 'utf-8');
    const publishedCategories = getPublishedCategoryPages(ALL_COMPANIES);

    const corePages = [
      `${BASE_URL}/`,
      `${BASE_URL}/companies`,
      `${BASE_URL}/categories`,
      `${BASE_URL}/career-guard`,
      `${BASE_URL}/jobs`,
      `${BASE_URL}/about`,
      `${BASE_URL}/contact`,
      ...publishedCategories.map((cat) => `${BASE_URL}/categories/${cat.slug}`),
    ];

    for (const page of corePages) {
      expect(xml).toContain(`<loc>${page}</loc>`);
    }

    const locMatches = xml.match(/<loc>(.*?)<\/loc>/g) ?? [];
    for (const loc of locMatches) {
      expect(loc).not.toContain('?');
      expect(loc).not.toContain('#');
      expect(loc).not.toContain('undefined');
      expect(loc).not.toContain('null');
    }
  });

  it('indexes all verified companies plus core and category hubs in sitemap.xml', () => {
    const xml = fs.readFileSync(sitemapPath, 'utf-8');
    const publishedCategories = getPublishedCategoryPages(ALL_COMPANIES);

    expect(ALL_COMPANIES.length).toBeGreaterThanOrEqual(150);

    for (const company of ALL_COMPANIES) {
      const companyUrl = `${BASE_URL}/companies/${company.id}`;
      expect(xml).toContain(`<loc>${companyUrl}</loc>`);
    }

    const locMatches = xml.match(/<loc>(.*?)<\/loc>/g) ?? [];
    expect(locMatches.length).toBe(7 + publishedCategories.length + ALL_COMPANIES.length);
  });

  it('avoids crawlable query-parameter contact links in navigation components', () => {
    const navbar = fs.readFileSync(path.join(rootDir, 'src/components/Navbar.tsx'), 'utf-8');
    const footer = fs.readFileSync(path.join(rootDir, 'src/components/Footer.tsx'), 'utf-8');

    expect(navbar).not.toContain('/contact?type=');
    expect(footer).not.toContain('/contact?type=');
  });

  it('includes Google site verification, OG image, and sitemap reference in index.html', () => {
    const indexPath = path.join(rootDir, 'index.html');
    const html = fs.readFileSync(indexPath, 'utf-8');

    expect(html).toContain('<meta name="google-site-verification" content="google51a53ff36ad48535" />');
    expect(html).toContain('href="https://uttam4439.github.io/UttamKumar.com/sitemap.xml"');
    expect(html).toContain('https://uttam4439.github.io/UttamKumar.com/og-image.png');
    expect(html).toContain('"@type": "WebSite"');
    expect(html).not.toContain('150+');
  });
});
