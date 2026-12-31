import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_COMPANIES } from '../../data/companiesRepository';
import { ALL_CATEGORY_DEFINITIONS, findPublishedCategoryBySlug, getPublishedCategoryPages } from '../../data/categoryPages';
import { FEATURE_FLAGS } from '../../config/features';
import { assignUniqueCompanySlugs, getCompanyPath, resolveCompanyParam, slugifyCompanyName } from '../companySlug';
import { VERIFIED_OPPORTUNITIES } from '../../data/verifiedOpportunitiesRepository';
import { buildOpportunityPageSeoData, resolveOpportunitySlugPath } from '../jobPostingSeo';
import {
  SITE_ORIGIN,
  buildCategoriesIndexSeoData,
  buildCategoryLandingSeoData,
  buildCompanySeoData,
  buildCompaniesDirectorySeoData,
  buildHomeSeoData,
  extractConciseCompanyOverview,
  filterRelevantCategoryHubs,
  isDuplicateSummary,
  shouldIndexCompany,
} from '../seoMetadata';

const BASE_URL = SITE_ORIGIN;
const rootDir = path.resolve(__dirname, '../../..');
const sitemapPath = path.join(rootDir, 'public', 'sitemap.xml');
const robotsPath = path.join(rootDir, 'public', 'robots.txt');

describe('Technical SEO & Search Console Audit', () => {
  it('generates readable, collision-safe, deterministic slugs across all companies', () => {
    expect(slugifyCompanyName('Dribbble')).toBe('dribbble');
    expect(slugifyCompanyName("McDonald's")).toBe('mcdonalds');
    expect(slugifyCompanyName("Lowe's India")).toBe('lowes-india');
    expect(slugifyCompanyName('Schrödinger')).toBe('schrodinger');
    expect(slugifyCompanyName('AT&T')).toBe('at-and-t');
    expect(slugifyCompanyName('Tata Consultancy Services (TCS)')).toBe(
      'tata-consultancy-services-tcs',
    );
    expect(slugifyCompanyName('categories')).toBe('categories-company');

    const slugs = new Set<string>();
    for (const company of ALL_COMPANIES) {
      expect(company.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(company.slug).not.toMatch(/^comp-\d+$/i);
      expect(slugs.has(company.slug)).toBe(false);
      slugs.add(company.slug);
    }

    // Duplicate-name collision prevention for future additions
    const withDupes = assignUniqueCompanySlugs([
      { id: 'COMP-9001', name: 'Acme Labs' },
      { id: 'COMP-9002', name: 'Acme Labs' },
      { id: 'COMP-9003', name: 'Acme-Labs!' },
    ]);
    expect(withDupes.map((c) => c.slug)).toEqual(['acme-labs', 'acme-labs-2', 'acme-labs-3']);
  });

  it('resolves readable slugs directly and flags legacy COMP-XXX IDs for permanent redirect', () => {
    const dribbbleCanonical = resolveCompanyParam(ALL_COMPANIES, 'dribbble');
    expect(dribbbleCanonical.company?.id).toBe('COMP-097');
    expect(dribbbleCanonical.matchedBy).toBe('slug');
    expect(dribbbleCanonical.needsRedirect).toBe(false);

    const dribbbleUppercase = resolveCompanyParam(ALL_COMPANIES, 'Dribbble');
    expect(dribbbleUppercase.company?.id).toBe('COMP-097');
    expect(dribbbleUppercase.matchedBy).toBe('slug');
    expect(dribbbleUppercase.needsRedirect).toBe(true);

    const dribbbleLegacy = resolveCompanyParam(ALL_COMPANIES, 'COMP-097');
    expect(dribbbleLegacy.company?.id).toBe('COMP-097');
    expect(dribbbleLegacy.matchedBy).toBe('id');
    expect(dribbbleLegacy.needsRedirect).toBe(true);
    expect(getCompanyPath(dribbbleLegacy.company!)).toBe('/companies/dribbble');

    const unknown = resolveCompanyParam(ALL_COMPANIES, 'nonexistent-company-xyz');
    expect(unknown.company).toBeUndefined();
    expect(unknown.needsRedirect).toBe(false);
  });

  it('generates unique SEO titles, descriptions, canonicals, and factual JSON-LD per company without JobPosting misuse', () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();

    for (const company of ALL_COMPANIES) {
      const seo = buildCompanySeoData(company, ALL_CATEGORY_DEFINITIONS);
      expect(seo.canonicalPath).toBe(`/companies/${company.slug}`);
      expect(seo.title).toContain(company.name);
      expect(seo.title).toContain('Opportunity Finder');
      expect(seo.description.length).toBeGreaterThanOrEqual(70);
      expect(seo.description.length).toBeLessThanOrEqual(160);
      expect(titles.has(seo.title)).toBe(false);
      expect(descriptions.has(seo.description)).toBe(false);
      titles.add(seo.title);
      descriptions.add(seo.description);

      const serialized = JSON.stringify(seo.jsonLd);
      expect(serialized).toContain('"@type":"Organization"');
      expect(serialized).toContain('"@type":"BreadcrumbList"');
      expect(serialized).not.toContain('"@type":"JobPosting"');
    }

    const dribbble = ALL_COMPANIES.find((c) => c.slug === 'dribbble')!;
    const dribbbleSeo = buildCompanySeoData(dribbble, ALL_CATEGORY_DEFINITIONS);
    expect(dribbbleSeo.title).toContain('Dribbble Careers');
    expect(dribbbleSeo.description).toContain('dribbble.com');
    expect(isDuplicateSummary(dribbble.description, dribbble.famousFor)).toBe(true);

    // Thin/sample records automatically stay noindex until verified
    const thinSampleSeo = buildCompanySeoData(
      {
        ...dribbble,
        id: 'COMP-SAMPLE',
        slug: 'sample-co',
        isSample: true,
      },
      ALL_CATEGORY_DEFINITIONS,
    );
    expect(thinSampleSeo.robots).toBe('noindex, follow');
  });

  it('generates structured SEO specs for homepage, directory, and category hubs', () => {
    const published = getPublishedCategoryPages(ALL_COMPANIES);
    const home = buildHomeSeoData(ALL_COMPANIES.length, published.length);
    expect(home.canonicalPath).toBe('/');
    expect(home.description.toLowerCase()).toContain('i find opportunities, you just apply');
    expect(JSON.stringify(home.jsonLd)).toContain('"@type":"WebSite"');
    expect(JSON.stringify(home.jsonLd)).toContain('"@type":"Organization"');

    const directory = buildCompaniesDirectorySeoData(ALL_COMPANIES, false);
    expect(directory.robots).toBe('index, follow');
    expect(JSON.stringify(directory.jsonLd)).toContain('"@type":"ItemList"');

    const filteredDirectory = buildCompaniesDirectorySeoData(ALL_COMPANIES, true);
    expect(filteredDirectory.robots).toBe('noindex, follow');

    const categoriesIndex = buildCategoriesIndexSeoData(published);
    expect(JSON.stringify(categoriesIndex.jsonLd)).toContain('"@type":"ItemList"');

    const designHub = findPublishedCategoryBySlug(ALL_COMPANIES, 'design')!;
    const designSeo = buildCategoryLandingSeoData(designHub, designHub.companies);
    expect(designSeo.robots).toBe('index, follow');
    expect(designSeo.canonicalPath).toBe('/categories/design');
    expect(JSON.stringify(designSeo.jsonLd)).toContain('"@type":"CollectionPage"');
  });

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
    for (const cat of publishedCategories) {
      expect(cat.companyCount).toBeGreaterThanOrEqual(10);
      expect(slugs.has(cat.slug)).toBe(false);
      expect(titles.has(cat.seoTitle)).toBe(false);
      slugs.add(cat.slug);
      titles.add(cat.seoTitle);
    }
  });

  it('generates public/sitemap.xml with valid XML declaration and schema', () => {
    expect(fs.existsSync(sitemapPath)).toBe(true);
    const xml = fs.readFileSync(sitemapPath, 'utf-8');

    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml.trim().endsWith('</urlset>')).toBe(true);
  });

  it('contains canonical core, category, and slug company URLs without legacy IDs or query strings', () => {
    const xml = fs.readFileSync(sitemapPath, 'utf-8');
    const publishedCategories = getPublishedCategoryPages(ALL_COMPANIES);
    const indexableCompanies = ALL_COMPANIES.filter((c) => shouldIndexCompany(c));

    const corePages = [
      `${BASE_URL}/`,
      `${BASE_URL}/companies`,
      `${BASE_URL}/active-opportunities`,
      `${BASE_URL}/categories`,
      `${BASE_URL}/career-guard`,
      ...(FEATURE_FLAGS.PUBLIC_JOBS_PAGE ? [`${BASE_URL}/jobs`] : []),
      `${BASE_URL}/about`,
      `${BASE_URL}/contact`,
      ...publishedCategories.map((cat) => `${BASE_URL}/categories/${cat.slug}`),
    ];

    for (const page of corePages) {
      expect(xml).toContain(`<loc>${page}</loc>`);
    }

    if (!FEATURE_FLAGS.PUBLIC_JOBS_PAGE) {
      expect(xml).not.toContain(`<loc>${BASE_URL}/jobs</loc>`);
    }

    for (const company of indexableCompanies) {
      expect(xml).toContain(`<loc>${BASE_URL}/companies/${company.slug}</loc>`);
      expect(xml).not.toContain(`<loc>${BASE_URL}/companies/${company.id}</loc>`);
    }

    const expectedOppPaths = new Set(
      VERIFIED_OPPORTUNITIES.map((opp) => `${BASE_URL}${resolveOpportunitySlugPath(opp)}`),
    );
    for (const oppLoc of expectedOppPaths) {
      expect(xml).toContain(`<loc>${oppLoc}</loc>`);
    }

    const locMatches = xml.match(/<loc>(.*?)<\/loc>/g) ?? [];
    for (const loc of locMatches) {
      expect(loc).not.toContain('?');
      expect(loc).not.toContain('#');
      expect(loc).not.toMatch(/\/companies\/COMP-\d+/i);
      expect(loc).not.toContain('SAMPLE-');
    }
    const expectedCoreCount = FEATURE_FLAGS.PUBLIC_JOBS_PAGE ? 8 : 7;
    expect(locMatches.length).toBe(
      expectedCoreCount + publishedCategories.length + indexableCompanies.length + expectedOppPaths.size,
    );
  });

  it('hides public /jobs links and breadcrumb metadata when PUBLIC_JOBS_PAGE is disabled', () => {
    expect(FEATURE_FLAGS.PUBLIC_JOBS_PAGE).toBe(false);

    const sampleOpp = VERIFIED_OPPORTUNITIES[0];
    const oppSeo = buildOpportunityPageSeoData(sampleOpp);
    expect(JSON.stringify(oppSeo.jsonLd)).not.toContain('https://opportunityfinder.tech/jobs');

    const navbar = fs.readFileSync(path.join(rootDir, 'src/components/Navbar.tsx'), 'utf-8');
    const footer = fs.readFileSync(path.join(rootDir, 'src/components/Footer.tsx'), 'utf-8');
    const popularCats = fs.readFileSync(path.join(rootDir, 'src/components/PopularCategoriesSection.tsx'), 'utf-8');

    expect(navbar).toContain('FEATURE_FLAGS.PUBLIC_JOBS_PAGE');
    expect(footer).toContain('FEATURE_FLAGS.PUBLIC_JOBS_PAGE');
    expect(popularCats).toContain('FEATURE_FLAGS.PUBLIC_JOBS_PAGE');
  });

  it('avoids crawlable query-parameter contact links in navigation components', () => {
    const navbar = fs.readFileSync(path.join(rootDir, 'src/components/Navbar.tsx'), 'utf-8');
    const footer = fs.readFileSync(path.join(rootDir, 'src/components/Footer.tsx'), 'utf-8');

    expect(navbar).not.toContain('/contact?type=');
    expect(footer).not.toContain('/contact?type=');
  });

  it('includes Google site verification, OG image, SearchAction schema, and clean brand copy in index.html', () => {
    const indexPath = path.join(rootDir, 'index.html');
    const html = fs.readFileSync(indexPath, 'utf-8');

    expect(html).toContain('<meta name="google-site-verification" content="google51a53ff36ad48535" />');
    expect(html).toContain('href="https://opportunityfinder.tech/sitemap.xml"');
    expect(html).toContain('https://opportunityfinder.tech/og-image.png');
    expect(html).toContain('"@type": "WebSite"');
    expect(html).toContain('"@type": "SearchAction"');
    expect(html).not.toContain('150+');
  });

  it('produces concise non-redundant company overviews and relevant category hubs', () => {
    const linkedin = ALL_COMPANIES.find((c) => c.slug === 'linkedin')!;
    expect(extractConciseCompanyOverview(linkedin)).toBe(
      'Professional networking, hiring and economic graph platform.',
    );

    const sarvam = ALL_COMPANIES.find((c) => c.slug === 'sarvam-ai')!;
    expect(extractConciseCompanyOverview(sarvam)).toBe(
      'Sovereign generative AI and foundational multilingual voice/LLM models for India.',
    );

    expect(
      extractConciseCompanyOverview({
        name: 'Example Co',
        description: 'Official corporate career portal.',
        famousFor: '',
      }),
    ).toBe('');

    const dribbble = ALL_COMPANIES.find((c) => c.slug === 'dribbble')!;
    const hubs = filterRelevantCategoryHubs(dribbble, ALL_CATEGORY_DEFINITIONS);
    expect(hubs.some((h) => h.slug === 'design')).toBe(true);
    expect(hubs.some((h) => h.slug === 'remote-opportunities')).toBe(false);
    expect(hubs.length).toBeLessThanOrEqual(5);
  });

  it('prevents unstyled FOUC shells and recovers from stale hashed asset caches', () => {
    const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf-8');
    const mainTsx = fs.readFileSync(path.join(rootDir, 'src/main.tsx'), 'utf-8');
    const appTsx = fs.readFileSync(path.join(rootDir, 'src/App.tsx'), 'utf-8');
    const prerenderScript = fs.readFileSync(
      path.join(rootDir, 'scripts/prerender-routes.js'),
      'utf-8',
    );
    const homeSeo = buildHomeSeoData(ALL_COMPANIES.length, getPublishedCategoryPages(ALL_COMPANIES).length);

    expect(homeSeo.description.endsWith('with.')).toBe(false);
    expect(indexHtml).toContain("media=\"print\"");
    expect(indexHtml).toContain('of_asset_recovery_ts');
    expect(mainTsx).toContain('vite:preloadError');
    expect(mainTsx).toContain('ErrorBoundary');
    expect(mainTsx).toContain('hydrateRoot');
    expect(mainTsx).not.toContain('of-prerender-style');
    expect(appTsx).toContain("getElementById('of-prerender-style')?.remove()");
    expect(prerenderScript).toContain('renderHomeHtml');
    expect(prerenderScript).toContain("ssrPage: 'home'");
    expect(prerenderScript).not.toContain('class="of-ssr-hero"');
  });

  it('eliminates boilerplate repetition, duplicate About H1, category count drift, and legacy redirect noindex conflicts', () => {
    const zendesk = ALL_COMPANIES.find((c) => c.slug === 'zendesk')!;
    const zendeskSeo = buildCompanySeoData(zendesk, ALL_CATEGORY_DEFINITIONS);
    expect(zendeskSeo.description).not.toContain('Cloud software platforms, product engineering and scalable digital solutions');
    expect(zendeskSeo.description.toLowerCase()).toContain('workday');
    expect(zendeskSeo.title.length).toBeLessThanOrEqual(62);

    const behance = ALL_COMPANIES.find((c) => c.slug === 'behance')!;
    const behanceSeo = buildCompanySeoData(behance, ALL_CATEGORY_DEFINITIONS);
    expect(behanceSeo.description.toLowerCase()).toContain('workday');

    const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf-8');
    const publishedCount = getPublishedCategoryPages(ALL_COMPANIES).length;
    expect(indexHtml).toContain(`${publishedCount} career categories`);

    const aboutTsx = fs.readFileSync(path.join(rootDir, 'src/pages/About.tsx'), 'utf-8');
    expect(aboutTsx).toContain('title="About Opportunity Finder"');
    expect(aboutTsx).not.toContain('title="I FIND OPPORTUNITIES. YOU JUST APPLY."');

    const prerenderScript = fs.readFileSync(
      path.join(rootDir, 'scripts/prerender-routes.js'),
      'utf-8',
    );
    const legacySection = prerenderScript.slice(
      prerenderScript.indexOf('function buildLegacyRedirectHtml'),
      prerenderScript.indexOf('// 1. Update dist/index.html'),
    );
    expect(legacySection).toContain('<meta http-equiv="refresh"');
    expect(legacySection).not.toContain('content="noindex');
  });
});
