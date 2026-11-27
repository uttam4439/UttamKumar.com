import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const BASE_URL = 'https://uttam4439.github.io/UttamKumar.com';
const TODAY = new Date().toISOString().split('T')[0];

// Load verified companies data
const companiesPath = path.join(rootDir, 'src', 'data', 'companies.json');
const companies = JSON.parse(fs.readFileSync(companiesPath, 'utf-8'));

// Static public pages
const staticPages = [
  { path: '', priority: '1.0', changefreq: 'daily', lastmod: TODAY },
  { path: '/companies', priority: '0.9', changefreq: 'daily', lastmod: TODAY },
  { path: '/categories', priority: '0.8', changefreq: 'weekly', lastmod: TODAY },
  { path: '/jobs', priority: '0.8', changefreq: 'daily', lastmod: TODAY },
  { path: '/about', priority: '0.7', changefreq: 'monthly', lastmod: TODAY },
  { path: '/contact', priority: '0.7', changefreq: 'monthly', lastmod: TODAY },
];

// Company pages
const companyPages = companies.map((c) => ({
  path: `/companies/${c.id}`,
  priority: c.featured ? '0.8' : '0.7',
  changefreq: 'weekly',
  lastmod: c.lastVerified && /^\d{4}-\d{2}-\d{2}$/.test(c.lastVerified) ? c.lastVerified : TODAY,
}));

const allPages = [...staticPages, ...companyPages];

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

// Ensure public directory exists
const publicDir = path.join(rootDir, 'public');
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

// 1. Write sitemap.xml to public/
const sitemapPath = path.join(publicDir, 'sitemap.xml');
fs.writeFileSync(sitemapPath, sitemapXml, 'utf-8');
console.log(`[SEO] Generated sitemap.xml with ${allPages.length} URLs at ${sitemapPath}`);

// 2. Write robots.txt to public/
const robotsTxt = `# https://www.robotstxt.org/robotstxt.html
User-agent: *
Allow: /

Sitemap: ${BASE_URL}/sitemap.xml
`;
const robotsPath = path.join(publicDir, 'robots.txt');
fs.writeFileSync(robotsPath, robotsTxt, 'utf-8');
console.log(`[SEO] Generated robots.txt referencing ${BASE_URL}/sitemap.xml`);
