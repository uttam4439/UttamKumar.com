/**
 * scripts/prerender-routes.js
 * Generates static HTML files for all indexable SPA routes in dist/
 * ensuring GitHub Pages returns HTTP 200 OK directly to search engine crawlers
 * with synchronized route metadata, canonical URLs, Open Graph tags, and Schema.org JSON-LD.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const BASE_URL = 'https://uttam4439.github.io/UttamKumar.com';
const MIN_CATEGORY_COMPANIES = 10;

if (!fs.existsSync(distDir)) {
  console.error('[SEO Prerender] dist/ directory not found! Run vite build first.');
  process.exit(1);
}

const templatePath = path.join(distDir, 'index.html');
if (!fs.existsSync(templatePath)) {
  console.error('[SEO Prerender] dist/index.html not found!');
  process.exit(1);
}
const templateHtml = fs.readFileSync(templatePath, 'utf-8');

const companies = JSON.parse(fs.readFileSync(path.join(rootDir, 'src', 'data', 'companies.json'), 'utf-8'));
const seoRoutes = JSON.parse(fs.readFileSync(path.join(rootDir, 'src', 'data', 'seoRoutes.json'), 'utf-8'));
const categoryDefs = JSON.parse(fs.readFileSync(path.join(rootDir, 'src', 'data', 'categoryDefinitions.json'), 'utf-8'));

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

const routes = [
  {
    route: '/companies',
    title: seoRoutes.companies.title,
    description: seoRoutes.companies.description,
    schema: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Verified Company Career Directory',
      url: `${BASE_URL}/companies`,
      description: seoRoutes.companies.description,
    },
  },
  {
    route: '/categories',
    title: seoRoutes.categories.title,
    description: seoRoutes.categories.description,
    schema: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Career Categories & Verified Employer Hubs',
      url: `${BASE_URL}/categories`,
      description: seoRoutes.categories.description,
    },
  },
  {
    route: '/jobs',
    title: seoRoutes.jobs.title,
    description: seoRoutes.jobs.description,
    schema: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Sample Opportunities & Direct Portal Guide',
      url: `${BASE_URL}/jobs`,
      description: seoRoutes.jobs.description,
    },
  },
  {
    route: '/about',
    title: seoRoutes.about.title,
    description: seoRoutes.about.description,
    schema: {
      '@context': 'https://schema.org',
      '@type': 'AboutPage',
      name: 'About Opportunity Finder',
      url: `${BASE_URL}/about`,
      description: seoRoutes.about.description,
    },
  },
  {
    route: '/contact',
    title: seoRoutes.contact.title,
    description: seoRoutes.contact.description,
    schema: {
      '@context': 'https://schema.org',
      '@type': 'ContactPage',
      name: 'Submit an Official Career Page & Contact',
      url: `${BASE_URL}/contact`,
      description: seoRoutes.contact.description,
    },
  },
  {
    route: '/career-guard',
    title: seoRoutes.careerGuard.title,
    description: seoRoutes.careerGuard.description,
    schema: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'CareerGuard by Opportunity Finder',
      applicationCategory: 'SecurityApplication',
      operatingSystem: 'All',
      url: `${BASE_URL}/career-guard`,
      description: seoRoutes.careerGuard.description,
    },
  },
];

// Add published non-thin Category SEO hub pages
for (const def of categoryDefs) {
  const matchedCompanies = companies.filter((c) => matchesCategoryRule(c, def.matchRule));
  if (matchedCompanies.length < MIN_CATEGORY_COMPANIES) continue;

  routes.push({
    route: `/categories/${def.slug}`,
    title: def.seoTitle,
    description: def.seoDescription,
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          name: def.h1,
          url: `${BASE_URL}/categories/${def.slug}`,
          description: def.seoDescription,
          numberOfItems: matchedCompanies.length,
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${BASE_URL}/` },
            { '@type': 'ListItem', position: 2, name: 'Categories', item: `${BASE_URL}/categories` },
            { '@type': 'ListItem', position: 3, name: def.name, item: `${BASE_URL}/categories/${def.slug}` },
          ],
        },
      ],
    },
  });
}

// Add all verified companies
for (const company of companies) {
  const locStr = Array.isArray(company.locations) ? company.locations.slice(0, 3).join(', ') : 'India & Global';
  const desc = `Direct official career portal and verification details for ${company.name} (${locStr}). ${company.famousFor || company.description || 'Apply directly on the official employer portal.'}`;
  routes.push({
    route: `/companies/${company.id}`,
    title: `${company.name} Careers & Official Career Portal — Opportunity Finder`,
    description: desc.slice(0, 160),
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Organization',
          name: company.name,
          url: `${BASE_URL}/companies/${company.id}`,
          description: company.description || company.famousFor,
          sameAs: [company.careersUrl],
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${BASE_URL}/` },
            { '@type': 'ListItem', position: 2, name: 'Companies', item: `${BASE_URL}/companies` },
            { '@type': 'ListItem', position: 3, name: company.name, item: `${BASE_URL}/companies/${company.id}` },
          ],
        },
      ],
    },
  });
}

function escapeAttr(value) {
  return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

function customizeHtml(template, meta) {
  const canonicalUrl = `${BASE_URL}${meta.route}`;
  let html = template;

  html = html.replace(/<title>.*?<\/title>/i, () => `<title>${meta.title}</title>`);

  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta name="description" content="${escapeAttr(meta.description)}" />`
  );

  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    () => `<link rel="canonical" href="${canonicalUrl}" />`
  );

  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta property="og:title" content="${escapeAttr(meta.title)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta property="og:url" content="${canonicalUrl}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta property="og:description" content="${escapeAttr(meta.description)}" />`
  );

  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta name="twitter:title" content="${escapeAttr(meta.title)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta name="twitter:url" content="${canonicalUrl}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta name="twitter:description" content="${escapeAttr(meta.description)}" />`
  );

  if (meta.schema) {
    const jsonLd = `<script type="application/ld+json">\n      ${JSON.stringify(meta.schema, null, 2).split('\n').join('\n      ')}\n    </script>`;
    html = html.replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/i, () => jsonLd);
  }

  return html;
}

let generatedCount = 0;
for (const item of routes) {
  const customized = customizeHtml(templateHtml, item);

  const dirPath = path.join(distDir, ...item.route.split('/').filter(Boolean));
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
  fs.writeFileSync(path.join(dirPath, 'index.html'), customized, 'utf-8');

  const routeHtmlPath = path.join(distDir, `${item.route.replace(/^\//, '')}.html`);
  const routeHtmlDir = path.dirname(routeHtmlPath);
  if (!fs.existsSync(routeHtmlDir)) {
    fs.mkdirSync(routeHtmlDir, { recursive: true });
  }
  fs.writeFileSync(routeHtmlPath, customized, 'utf-8');

  generatedCount++;
}

console.log(`[SEO Prerender] Successfully generated static HTML files for ${generatedCount} routes in dist/`);
