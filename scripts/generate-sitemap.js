import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const BASE_URL = 'https://uttam4439.github.io/UttamKumar.com';
const TODAY = new Date().toISOString().split('T')[0];
const MIN_CATEGORY_COMPANIES = 10;

// Load verified companies and category definitions
const companiesPath = path.join(rootDir, 'src', 'data', 'companies.json');
const companies = JSON.parse(fs.readFileSync(companiesPath, 'utf-8'));

const categoryDefsPath = path.join(rootDir, 'src', 'data', 'categoryDefinitions.json');
const categoryDefs = JSON.parse(fs.readFileSync(categoryDefsPath, 'utf-8'));

function matchesCategoryRule(company, rule = {}) {
  if (
    Array.isArray(rule.categories) &&
    rule.categories.some((cat) => Array.isArray(company.categories) && company.categories.includes(cat))
  ) {
    return true;
  }
  if (Array.isArray(rule.industries) && rule.industries.includes(company.industry)) {
    return true;
  }
  if (
    Array.isArray(rule.workModes) &&
    rule.workModes.some((mode) => Array.isArray(company.workModes) && company.workModes.includes(mode))
  ) {
    return true;
  }
  return false;
}

// Static public canonical pages (no query-parameter or duplicate URLs)
const staticPages = [
  { path: '', priority: '1.0', changefreq: 'daily', lastmod: TODAY },
  { path: '/companies', priority: '0.9', changefreq: 'daily', lastmod: TODAY },
  { path: '/categories', priority: '0.8', changefreq: 'weekly', lastmod: TODAY },
  { path: '/career-guard', priority: '0.9', changefreq: 'weekly', lastmod: TODAY },
  { path: '/jobs', priority: '0.7', changefreq: 'weekly', lastmod: TODAY },
  { path: '/about', priority: '0.7', changefreq: 'monthly', lastmod: TODAY },
  { path: '/contact', priority: '0.7', changefreq: 'monthly', lastmod: TODAY },
];

// Non-thin category hub pages
const categoryPages = categoryDefs
  .filter((def) => companies.filter((c) => matchesCategoryRule(c, def.matchRule)).length >= MIN_CATEGORY_COMPANIES)
  .map((def) => ({
    path: `/categories/${def.slug}`,
    priority: '0.8',
    changefreq: 'weekly',
    lastmod: TODAY,
  }));

// Verified company pages
const companyPages = companies.map((c) => ({
  path: `/companies/${c.id}`,
  priority: c.featured ? '0.8' : '0.7',
  changefreq: 'weekly',
  lastmod: c.lastVerified && /^\d{4}-\d{2}-\d{2}$/.test(c.lastVerified) ? c.lastVerified : TODAY,
}));

const allPages = [...staticPages, ...categoryPages, ...companyPages];

// Build valid XML sitemap
const xmlEntries = allPages
  .map(
    (page) => `  <url>
    <loc>${BASE_URL}${page.path === '' ? '/' : page.path}</loc>
    <lastmod>${page.lastmod}</lastmod>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`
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
  `[SEO] Generated sitemap.xml with ${allPages.length} URLs (${staticPages.length} core, ${categoryPages.length} categories, ${companyPages.length} companies) at ${sitemapPath}`
);

const robotsTxt = `# https://www.robotstxt.org/robotstxt.html
User-agent: *
Allow: /

Sitemap: ${BASE_URL}/sitemap.xml
`;
const robotsPath = path.join(publicDir, 'robots.txt');
fs.writeFileSync(robotsPath, robotsTxt, 'utf-8');
console.log(`[SEO] Generated robots.txt referencing ${BASE_URL}/sitemap.xml`);
