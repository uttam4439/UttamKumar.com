/**
 * Post-build Static Route Prerenderer & Legacy Redirect Generator for GitHub Pages
 *
 * Emits:
 * 1. Canonical HTML entrypoints for Home, Core Pages, Category Hubs, and Slug Company Pages
 *    with exact synchronized `<title>`, `<meta>`, `<link rel="canonical">`, OG/Twitter, and JSON-LD.
 * 2. One-hop permanent-intent HTML redirect files for legacy `/companies/COMP-XXX` URLs
 *    (`noindex, follow` + canonical -> `/companies/<slug>` + meta refresh + instant location.replace)
 *    with ZERO redirect chains or loops on static GitHub Pages.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assignUniqueCompanySlugs } from '../src/utils/companySlug.ts';
import {
  DEFAULT_OG_IMAGE,
  MIN_PUBLISHED_CATEGORY_SIZE,
  SITE_ORIGIN,
  buildCategoriesIndexSeoData,
  buildCategoryLandingSeoData,
  buildCompaniesDirectorySeoData,
  buildCompanySeoData,
  buildHomeSeoData,
  buildStaticPageSeoData,
  shouldIndexCompany,
} from '../src/utils/seoMetadata.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

if (!fs.existsSync(distDir)) {
  console.error('dist directory not found. Run `vite build` before running prerender.');
  process.exit(1);
}

const templatePath = path.join(distDir, 'index.html');
if (!fs.existsSync(templatePath)) {
  console.error('dist/index.html not found.');
  process.exit(1);
}

const templateHtml = fs.readFileSync(templatePath, 'utf-8');

const rawCompanies = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'src', 'data', 'companies.json'), 'utf-8'),
);
const companies = assignUniqueCompanySlugs(rawCompanies);
const seoRoutes = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'src', 'data', 'seoRoutes.json'), 'utf-8'),
);
const categoryDefs = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'src', 'data', 'categoryDefinitions.json'), 'utf-8'),
);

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

const publishedCategoriesWithCounts = categoryDefs
  .map((def) => ({
    ...def,
    companies: companies.filter((c) => shouldIndexCompany(c) && matchesCategoryRule(c, def.matchRule)),
  }))
  .filter((entry) => entry.companies.length >= MIN_PUBLISHED_CATEGORY_SIZE)
  .map((entry) => ({
    ...entry,
    companyCount: entry.companies.length,
  }));

function escapeAttr(value) {
  return String(value ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function customizeHtml(template, seo) {
  const cleanPath = seo.canonicalPath.startsWith('/') ? seo.canonicalPath : `/${seo.canonicalPath}`;
  const canonicalUrl = cleanPath === '/' ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${cleanPath}`;
  const titleEscaped = escapeHtml(seo.title);
  const titleAttr = escapeAttr(seo.title);
  const descAttr = escapeAttr(seo.description);
  const robotsAttr = escapeAttr(seo.robots || 'index, follow');
  const ogImage = escapeAttr(seo.ogImage || DEFAULT_OG_IMAGE);
  const ogImageAlt = escapeAttr(seo.ogImageAlt || seo.title);

  let html = template;

  html = html.replace(/<title>.*?<\/title>/is, `<title>${titleEscaped}</title>`);
  html = html.replace(
    /<meta\s+name="description"[\s\S]*?content="[^"]*"\s*\/>/i,
    `<meta name="description" content="${descAttr}" />`,
  );
  html = html.replace(
    /<meta\s+name="robots"[\s\S]*?content="[^"]*"\s*\/>/i,
    `<meta name="robots" content="${robotsAttr}" />`,
  );
  html = html.replace(
    /<link\s+rel="canonical"[\s\S]*?href="[^"]*"\s*\/>/i,
    `<link rel="canonical" href="${canonicalUrl}" />`,
  );

  // Open Graph & Twitter
  html = html.replace(
    /<meta\s+property="og:url"[\s\S]*?content="[^"]*"\s*\/>/i,
    `<meta property="og:url" content="${canonicalUrl}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:title"[\s\S]*?content="[^"]*"\s*\/>/i,
    `<meta property="og:title" content="${titleAttr}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:description"[\s\S]*?content="[^"]*"\s*\/>/i,
    `<meta property="og:description" content="${descAttr}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:image"[\s\S]*?content="[^"]*"\s*\/>/i,
    `<meta property="og:image" content="${ogImage}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:image:alt"[\s\S]*?content="[^"]*"\s*\/>/i,
    `<meta property="og:image:alt" content="${ogImageAlt}" />`,
  );
  html = html.replace(
    /<meta\s+name="twitter:url"[\s\S]*?content="[^"]*"\s*\/>/i,
    `<meta name="twitter:url" content="${canonicalUrl}" />`,
  );
  html = html.replace(
    /<meta\s+name="twitter:title"[\s\S]*?content="[^"]*"\s*\/>/i,
    `<meta name="twitter:title" content="${titleAttr}" />`,
  );
  html = html.replace(
    /<meta\s+name="twitter:description"[\s\S]*?content="[^"]*"\s*\/>/i,
    `<meta name="twitter:description" content="${descAttr}" />`,
  );
  html = html.replace(
    /<meta\s+name="twitter:image"[\s\S]*?content="[^"]*"\s*\/>/i,
    `<meta name="twitter:image" content="${ogImage}" />`,
  );
  html = html.replace(
    /<meta\s+name="twitter:image:alt"[\s\S]*?content="[^"]*"\s*\/>/i,
    `<meta name="twitter:image:alt" content="${ogImageAlt}" />`,
  );

  if (seo.jsonLd) {
    const serialized = JSON.stringify(seo.jsonLd, null, 2).split('\n').join('\n    ');
    const jsonLdTag = `<script type="application/ld+json" data-seo-managed="true">\n    ${serialized}\n    </script>`;
    html = html.replace(
      /<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/i,
      jsonLdTag,
    );
  }

  return html;
}

function buildLegacyRedirectHtml(company, targetPath) {
  const targetUrl = `${SITE_ORIGIN}${targetPath}`;
  const safeName = escapeHtml(company.name);
  const safeTargetUrl = escapeAttr(targetUrl);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeName} Careers — Moved Permanently | Opportunity Finder</title>
    <meta name="robots" content="noindex, follow" />
    <link rel="canonical" href="${safeTargetUrl}" />
    <meta http-equiv="refresh" content="0;url=${safeTargetUrl}" />
    <script>window.location.replace(${JSON.stringify(targetUrl)});</script>
  </head>
  <body style="font-family:system-ui,-apple-system,sans-serif;background:#E5E8CE;color:#292D29;padding:2rem;">
    <main style="max-width:600px;margin:2rem auto;background:#F7F7EF;border:1px solid #C9D0B6;padding:1.5rem;border-radius:6px;">
      <h1 style="color:#344B38;font-size:1.25rem;margin-top:0;">${safeName} Careers</h1>
      <p>This company profile has moved permanently to a cleaner URL:</p>
      <p><a href="${safeTargetUrl}" style="color:#344B38;font-weight:700;">${escapeHtml(targetUrl)}</a></p>
    </main>
  </body>
</html>
`;
}

// 1. Update dist/index.html with live company/category counts & WebSite+Organization graph
const homeSeo = buildHomeSeoData(companies.length, publishedCategoriesWithCounts.length);
fs.writeFileSync(templatePath, customizeHtml(templateHtml, homeSeo), 'utf-8');

// 2. Collect all routes to prerender
const routeSpecs = [
  buildCompaniesDirectorySeoData(companies, false),
  buildCategoriesIndexSeoData(publishedCategoriesWithCounts),
  buildStaticPageSeoData({
    path: '/about',
    name: 'About Opportunity Finder',
    title: seoRoutes.about.title,
    description: seoRoutes.about.description,
  }),
  buildStaticPageSeoData({
    path: '/contact',
    name: 'Contact & Submit Opportunity',
    title: seoRoutes.contact.title,
    description: seoRoutes.contact.description,
  }),
  buildStaticPageSeoData({
    path: '/career-guard',
    name: 'CareerGuard (Beta)',
    title: seoRoutes.careerGuard.title,
    description: seoRoutes.careerGuard.description,
  }),
  buildStaticPageSeoData({
    path: '/jobs',
    name: 'Explore Opportunities',
    title: seoRoutes.jobs.title,
    description: seoRoutes.jobs.description,
  }),
  ...publishedCategoriesWithCounts.map((entry) =>
    buildCategoryLandingSeoData(entry, entry.companies),
  ),
  ...companies.map((company) => buildCompanySeoData(company, categoryDefs)),
];

for (const spec of routeSpecs) {
  const customized = customizeHtml(templateHtml, spec);
  const segments = spec.canonicalPath.split('/').filter(Boolean);
  const dirPath = path.join(distDir, ...segments);
  fs.mkdirSync(dirPath, { recursive: true });
  fs.writeFileSync(path.join(dirPath, 'index.html'), customized, 'utf-8');

  const routeHtmlPath = path.join(distDir, `${spec.canonicalPath.replace(/^\//, '')}.html`);
  fs.mkdirSync(path.dirname(routeHtmlPath), { recursive: true });
  fs.writeFileSync(routeHtmlPath, customized, 'utf-8');
}

// 3. Emit 1-hop legacy redirect files for old `/companies/COMP-XXX` URLs
let legacyRedirectCount = 0;
for (const company of companies) {
  const targetPath = `/companies/${company.slug}`;
  if (targetPath === `/companies/${company.id}`) continue;

  const redirectHtml = buildLegacyRedirectHtml(company, targetPath);

  const legacyDir = path.join(distDir, 'companies', company.id);
  fs.mkdirSync(legacyDir, { recursive: true });
  fs.writeFileSync(path.join(legacyDir, 'index.html'), redirectHtml, 'utf-8');

  const legacyFile = path.join(distDir, 'companies', `${company.id}.html`);
  fs.writeFileSync(legacyFile, redirectHtml, 'utf-8');
  legacyRedirectCount += 1;
}

// 4. Ensure fallback dist/404.html carries noindex, follow so unmapped paths never index
const notFoundPath = path.join(distDir, '404.html');
if (fs.existsSync(notFoundPath)) {
  const notFoundHtml = fs.readFileSync(notFoundPath, 'utf-8');
  fs.writeFileSync(
    notFoundPath,
    notFoundHtml.replace(
      /<meta\s+name="robots"[\s\S]*?content="[^"]*"\s*\/>/i,
      '<meta name="robots" content="noindex, follow" />',
    ),
    'utf-8',
  );
}

console.log(
  `✓ Prerendered ${routeSpecs.length + 1} canonical routes + ${legacyRedirectCount} legacy one-hop redirects in ${distDir}`,
);
