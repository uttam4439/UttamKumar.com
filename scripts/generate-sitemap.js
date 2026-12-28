import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FEATURE_FLAGS } from '../src/config/features.ts';
import { assignUniqueCompanySlugs } from '../src/utils/companySlug.ts';
import {
  isOpportunityEligibleForPublicPage,
  resolveOpportunitySlugPath,
} from '../src/utils/jobPostingSeo.ts';
import {
  MIN_PUBLISHED_CATEGORY_SIZE,
  SITE_ORIGIN,
  shouldIndexCompany,
} from '../src/utils/seoMetadata.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const TODAY = new Date().toISOString().split('T')[0];

const companiesPath = path.join(rootDir, 'src', 'data', 'companies.json');
const rawCompanies = JSON.parse(fs.readFileSync(companiesPath, 'utf-8'));

// Automatically ensure every company has a unique, collision-free URL slug persisted in companies.json
const companies = assignUniqueCompanySlugs(rawCompanies);
const hasMissingOrChangedSlug = companies.some((c, idx) => rawCompanies[idx]?.slug !== c.slug);
if (hasMissingOrChangedSlug) {
  const ordered = companies.map(({ id, slug, ...rest }) => ({ id, slug, ...rest }));
  fs.writeFileSync(companiesPath, `${JSON.stringify(ordered, null, 2)}\n`, 'utf-8');
  console.log('✓ Synced unique URL slugs into src/data/companies.json');
}

const categoryDefsPath = path.join(rootDir, 'src', 'data', 'categoryDefinitions.json');
const categoryDefs = JSON.parse(fs.readFileSync(categoryDefsPath, 'utf-8'));

// Load verified active opportunities synced from Supabase (never emit sample/expired URLs)
const verifiedOppsPath = path.join(rootDir, 'src', 'data', 'verifiedOpportunities.json');
const rawVerifiedOpps = fs.existsSync(verifiedOppsPath)
  ? JSON.parse(fs.readFileSync(verifiedOppsPath, 'utf-8'))
  : [];

const seenOppPaths = new Set();
const eligibleOpportunities = rawVerifiedOpps.filter((opp) => {
  if (!isOpportunityEligibleForPublicPage(opp)) return false;
  const oppPath = resolveOpportunitySlugPath(opp);
  if (seenOppPaths.has(oppPath)) return false;
  seenOppPaths.add(oppPath);
  return true;
});

const indexableCompanies = companies.filter((company) => shouldIndexCompany(company));

function matchesCategoryRule(company, rule = {}) {
  if (Array.isArray(rule.categories) && rule.categories.length > 0) {
    if (company.categories.some((c) => rule.categories.includes(c))) return true;
  }
  if (Array.isArray(rule.industries) && rule.industries.length > 0) {
    if (rule.industries.includes(company.industry)) return true;
  }
  if (Array.isArray(rule.workModes) && rule.workModes.length > 0) {
    if (company.workModes.some((w) => rule.workModes.includes(w))) return true;
  }
  return false;
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// Core canonical, indexable pages (never include query-string URLs, disabled routes, or legacy ID URLs)
const staticPages = [
  { path: '', priority: '1.0', changefreq: 'daily', lastmod: TODAY },
  { path: '/companies', priority: '0.9', changefreq: 'daily', lastmod: TODAY },
  { path: '/categories', priority: '0.8', changefreq: 'weekly', lastmod: TODAY },
  { path: '/career-guard', priority: '0.9', changefreq: 'weekly', lastmod: TODAY },
  ...(FEATURE_FLAGS.PUBLIC_JOBS_PAGE
    ? [{ path: '/jobs', priority: '0.9', changefreq: 'daily', lastmod: TODAY }]
    : []),
  { path: '/about', priority: '0.7', changefreq: 'monthly', lastmod: TODAY },
  { path: '/contact', priority: '0.7', changefreq: 'monthly', lastmod: TODAY },
];

// Non-thin category hub pages meeting minimum threshold
const categoryPages = categoryDefs
  .filter(
    (def) =>
      indexableCompanies.filter((c) => matchesCategoryRule(c, def.matchRule)).length >=
      MIN_PUBLISHED_CATEGORY_SIZE,
  )
  .map((def) => ({
    path: `/categories/${def.slug}`,
    priority: '0.8',
    changefreq: 'weekly',
    lastmod: TODAY,
  }));

// Clean slug-based canonical company pages (never emit legacy COMP-XXX IDs)
const companyPages = indexableCompanies.map((company) => ({
  path: `/companies/${company.slug}`,
  priority: company.featured ? '0.8' : '0.7',
  changefreq: 'weekly',
  lastmod:
    company.lastVerified && /^\d{4}-\d{2}-\d{2}$/.test(company.lastVerified)
      ? company.lastVerified
      : TODAY,
}));

// Canonical individual verified active opportunity pages
const opportunityPages = eligibleOpportunities.map((opp) => {
  const rawDate = (opp.lastVerifiedAt || opp.postingDate || '').slice(0, 10);
  return {
    path: resolveOpportunitySlugPath(opp),
    priority: '0.8',
    changefreq: 'daily',
    lastmod: /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : TODAY,
  };
});

const allPages = [...staticPages, ...categoryPages, ...companyPages, ...opportunityPages];

const xmlEntries = allPages
  .map(
    (page) => `  <url>
    <loc>${escapeXml(`${SITE_ORIGIN}${page.path || '/'}`)}</loc>
    <lastmod>${escapeXml(page.lastmod)}</lastmod>
    <changefreq>${escapeXml(page.changefreq)}</changefreq>
    <priority>${escapeXml(page.priority)}</priority>
  </url>`,
  )
  .join('\n');

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${xmlEntries}
</urlset>
`;

const publicDir = path.join(rootDir, 'public');
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

const sitemapPath = path.join(publicDir, 'sitemap.xml');
fs.writeFileSync(sitemapPath, sitemapXml, 'utf-8');
console.log(
  `✓ Generated ${sitemapPath} with ${allPages.length} canonical URLs (${staticPages.length} core + ${categoryPages.length} categories + ${companyPages.length} companies + ${opportunityPages.length} opportunities)`,
);

const robotsTxt = `# https://www.robotstxt.org/robotstxt.html
User-agent: *
Allow: /

Sitemap: ${SITE_ORIGIN}/sitemap.xml
`;

const robotsPath = path.join(publicDir, 'robots.txt');
fs.writeFileSync(robotsPath, robotsTxt, 'utf-8');
console.log(`✓ Generated ${robotsPath}`);
