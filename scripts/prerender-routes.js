/**
 * scripts/prerender-routes.js
 * Generates static HTML files for all indexable SPA routes in dist/
 * ensuring GitHub Pages returns HTTP 200 OK directly to search engine crawlers.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const BASE_URL = 'https://uttam4439.github.io/UttamKumar.com';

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

// Load verified companies data
const companiesPath = path.join(rootDir, 'src', 'data', 'companies.json');
const companies = JSON.parse(fs.readFileSync(companiesPath, 'utf-8'));

const routes = [
  {
    route: '/companies',
    title: 'Verified Companies Directory — Opportunity Finder',
    description:
      'Explore 150+ verified enterprise, product, IT and design companies with direct links to authentic career portals. Zero application fees.',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Verified Companies Directory',
      url: `${BASE_URL}/companies`,
      description: 'Explore 150+ verified companies with direct corporate application portals.',
    },
  },
  {
    route: '/categories',
    title: 'Career Categories & Roles — Opportunity Finder',
    description:
      'Browse curated career categories including Software Development, AI/ML, Cloud & DevOps, UI/UX Design, and fresher opportunities.',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Career Categories & Roles',
      url: `${BASE_URL}/categories`,
      description: 'Browse curated career categories and verified opportunities.',
    },
  },
  {
    route: '/jobs',
    title: 'Explore Opportunities — Opportunity Finder',
    description:
      'Search and filter active opportunities from verified companies with direct corporate application links.',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Explore Opportunities',
      url: `${BASE_URL}/jobs`,
      description: 'Search and filter active opportunities with direct corporate links.',
    },
  },
  {
    route: '/about',
    title: 'About Opportunity Finder — Transparent Career Discovery',
    description:
      'Learn how Opportunity Finder connects candidates directly to authentic employer job listings without middleman fees or resume harvesting.',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'AboutPage',
      name: 'About Opportunity Finder',
      url: `${BASE_URL}/about`,
      description: 'Transparent career discovery connecting candidates directly to authentic employer job listings.',
    },
  },
  {
    route: '/contact',
    title: 'Submit an Opportunity & Contact — Opportunity Finder',
    description:
      'Submit an official company career page for verification or contact the Opportunity Finder team.',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'ContactPage',
      name: 'Submit an Opportunity & Contact',
      url: `${BASE_URL}/contact`,
      description: 'Submit an official career page for verification or get in touch.',
    },
  },
];

// Add all 150 companies
for (const company of companies) {
  const locStr = Array.isArray(company.locations) ? company.locations.slice(0, 3).join(', ') : 'India';
  const desc = `Direct career portal and verified job opportunities for ${company.name} (${locStr}). ${company.famousFor || company.description || 'Apply directly on the authentic employer portal.'}`;
  routes.push({
    route: `/companies/${company.id}`,
    title: `${company.name} Careers & Official Opportunities — Opportunity Finder`,
    description: desc.slice(0, 160),
    schema: {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: company.name,
      url: `${BASE_URL}/companies/${company.id}`,
      description: company.description || company.famousFor,
      sameAs: [company.careersUrl],
    },
  });
}

function customizeHtml(template, meta) {
  const canonicalUrl = `${BASE_URL}${meta.route}`;
  let html = template;

  // Replace Title
  html = html.replace(/<title>.*?<\/title>/i, `<title>${meta.title}</title>`);

  // Replace Meta Description
  html = html.replace(
    /<meta\s+name="description"\s+content=".*?"\s*\/?>/i,
    `<meta name="description" content="${meta.description.replace(/"/g, '&quot;')}" />`
  );

  // Replace Canonical URL
  html = html.replace(
    /<link\s+rel="canonical"\s+href=".*?"\s*\/?>/i,
    `<link rel="canonical" href="${canonicalUrl}" />`
  );

  // Replace OpenGraph Title & URL & Description
  html = html.replace(
    /<meta\s+property="og:title"\s+content=".*?"\s*\/?>/i,
    `<meta property="og:title" content="${meta.title.replace(/"/g, '&quot;')}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content=".*?"\s*\/?>/i,
    `<meta property="og:url" content="${canonicalUrl}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content=".*?"\s*\/?>/i,
    `<meta property="og:description" content="${meta.description.replace(/"/g, '&quot;')}" />`
  );

  // Replace Twitter Title & URL & Description
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content=".*?"\s*\/?>/i,
    `<meta name="twitter:title" content="${meta.title.replace(/"/g, '&quot;')}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:url"\s+content=".*?"\s*\/?>/i,
    `<meta name="twitter:url" content="${canonicalUrl}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content=".*?"\s*\/?>/i,
    `<meta name="twitter:description" content="${meta.description.replace(/"/g, '&quot;')}" />`
  );

  // Inject route-specific Schema.org JSON-LD
  if (meta.schema) {
    const jsonLd = `\n    <script type="application/ld+json">\n      ${JSON.stringify(meta.schema, null, 2).split('\n').join('\n      ')}\n    </script>`;
    html = html.replace('</head>', `${jsonLd}\n  </head>`);
  }

  return html;
}

let generatedCount = 0;
for (const item of routes) {
  const customized = customizeHtml(templateHtml, item);
  
  // 1. Write dir/index.html (e.g. dist/companies/index.html or dist/companies/COMP-001/index.html)
  const dirPath = path.join(distDir, ...item.route.split('/').filter(Boolean));
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
  fs.writeFileSync(path.join(dirPath, 'index.html'), customized, 'utf-8');

  // 2. Also write route.html (e.g. dist/companies.html or dist/companies/COMP-001.html)
  // This allows GitHub Pages to serve clean non-trailing-slash requests directly without 301/404!
  const routeHtmlPath = path.join(distDir, `${item.route.replace(/^\//, '')}.html`);
  const routeHtmlDir = path.dirname(routeHtmlPath);
  if (!fs.existsSync(routeHtmlDir)) {
    fs.mkdirSync(routeHtmlDir, { recursive: true });
  }
  fs.writeFileSync(routeHtmlPath, customized, 'utf-8');

  generatedCount++;
}

console.log(`[SEO Prerender] Successfully generated static HTML files for ${generatedCount} routes in dist/`);
