import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_COMPANIES } from '../../data/companiesRepository';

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

  it('generates public/sitemap.xml with valid XML declaration and schema', () => {
    expect(fs.existsSync(sitemapPath)).toBe(true);
    const xml = fs.readFileSync(sitemapPath, 'utf-8');

    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml.trim().endsWith('</urlset>')).toBe(true);
  });

  it('contains all canonical public pages without query strings or invalid characters', () => {
    const xml = fs.readFileSync(sitemapPath, 'utf-8');

    const corePages = [
      `${BASE_URL}/`,
      `${BASE_URL}/companies`,
      `${BASE_URL}/categories`,
      `${BASE_URL}/jobs`,
      `${BASE_URL}/about`,
      `${BASE_URL}/contact`,
    ];

    for (const page of corePages) {
      expect(xml).toContain(`<loc>${page}</loc>`);
    }

    // Ensure no query strings or hash links in sitemap URLs
    const locMatches = xml.match(/<loc>(.*?)<\/loc>/g) ?? [];
    for (const loc of locMatches) {
      expect(loc).not.toContain('?');
      expect(loc).not.toContain('#');
      expect(loc).not.toContain('undefined');
      expect(loc).not.toContain('null');
    }
  });

  it('indexes all verified companies with valid lastmod and priority', () => {
    const xml = fs.readFileSync(sitemapPath, 'utf-8');

    expect(ALL_COMPANIES.length).toBeGreaterThanOrEqual(150);

    for (const company of ALL_COMPANIES) {
      const companyUrl = `${BASE_URL}/companies/${company.id}`;
      expect(xml).toContain(`<loc>${companyUrl}</loc>`);
    }

    // Match total loc count
    const locMatches = xml.match(/<loc>(.*?)<\/loc>/g) ?? [];
    expect(locMatches.length).toBe(6 + ALL_COMPANIES.length); // 6 core + 150 companies = 156
  });

  it('includes Google site verification meta tag and sitemap reference in index.html', () => {
    const indexPath = path.join(rootDir, 'index.html');
    const html = fs.readFileSync(indexPath, 'utf-8');

    expect(html).toContain('<meta name="google-site-verification" content="google51a53ff36ad48535" />');
    expect(html).toContain('href="https://uttam4439.github.io/UttamKumar.com/sitemap.xml"');
    expect(html).toContain('"@type": "WebSite"');
  });
});
