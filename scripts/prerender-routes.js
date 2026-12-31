/**
 * Post-build Static Route Prerenderer & Legacy Redirect Generator for GitHub Pages
 *
 * Emits:
 * 1. Canonical HTML entrypoints for Home, Core Pages, Category Hubs, Company Pages,
 *    and Verified Individual Opportunity Pages with synchronized <title>, <meta>,
 *    <link rel="canonical">, OG/Twitter, JSON-LD, AND semantic fallback HTML inside
 *    <div id="root"> so search crawlers immediately see real structured content & internal links.
 * 2. One-hop permanent-intent HTML redirect files for legacy `/companies/COMP-XXX` URLs
 *    (`noindex, follow` + canonical -> `/companies/<slug>` + meta refresh + location.replace).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { FEATURE_FLAGS } from '../src/config/features.ts';
import { assignUniqueCompanySlugs } from '../src/utils/companySlug.ts';
import {
  buildOpportunityPageSeoData,
  findPrimaryCategoryHubForOpportunity,
  formatSourceTypeLabel,
  isOpportunityEligibleForPublicPage,
  matchesOpportunityCategory,
  resolveOpportunitySlugPath,
} from '../src/utils/jobPostingSeo.ts';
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
  buildVerifiedJobsIndexSeoData,
  extractConciseCompanyOverview,
  filterRelevantCategoryHubs,
  matchesCategoryRule,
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
const companyById = new Map(companies.map((c) => [c.id, c]));

const seoRoutes = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'src', 'data', 'seoRoutes.json'), 'utf-8'),
);
const categoryDefs = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'src', 'data', 'categoryDefinitions.json'), 'utf-8'),
);

const verifiedOppsPath = path.join(rootDir, 'src', 'data', 'verifiedOpportunities.json');
const rawVerifiedOpps = fs.existsSync(verifiedOppsPath)
  ? JSON.parse(fs.readFileSync(verifiedOppsPath, 'utf-8'))
  : [];
const activeOpportunities = rawVerifiedOpps.filter((opp) => isOpportunityEligibleForPublicPage(opp));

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

const PRERENDER_CRITICAL_CSS = `<style id="of-prerender-style">
.of-ssr,.of-ssr *{box-sizing:border-box}
.of-ssr{min-height:100vh;background:#E5E8CE;color:#30372F;font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;line-height:1.55}
.of-ssr-header{border-bottom:1px solid #D4D9C4;background:#F8F8F0;padding:.75rem 1rem}
.of-ssr-header-inner{max-width:1320px;margin:0 auto;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.75rem 1rem;padding:0 .5rem}
.of-ssr-brand{display:inline-flex;align-items:center;gap:.5rem;font-weight:700;font-size:.9375rem;color:#354B3B;text-decoration:none;white-space:nowrap}
.of-ssr-mark{display:inline-flex;align-items:center;justify-content:center;width:1.75rem;height:1.75rem;border-radius:6px;background:#354B3B;color:#F8F8F0;font-size:.6875rem;font-weight:700}
.of-ssr-nav{display:flex;flex-wrap:wrap;align-items:center;gap:.65rem 1.25rem;font-size:.8125rem;font-weight:600}
.of-ssr-nav a{color:#354B3B;text-decoration:none;white-space:nowrap}
.of-ssr-nav a:hover{text-decoration:underline}
.of-ssr-main{max-width:1320px;margin:0 auto;padding:1.75rem 1.25rem 2.5rem}
.of-ssr-hero{border-bottom:1px solid #D4D9C4;padding-bottom:1.75rem;margin-bottom:1.75rem;text-align:center}
.of-ssr-pill{display:inline-block;border:1px solid #D4D9C4;background:#F8F8F0;color:#354B3B;border-radius:9999px;padding:.3rem .85rem;font-size:.75rem;font-weight:600;margin-bottom:1rem}
.of-ssr-motto{font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-weight:700;font-size:clamp(1.75rem,5vw,3rem);line-height:1.05;color:#354B3B;margin:.25rem 0 .75rem}
.of-ssr h1{font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:clamp(1.375rem,3vw,2.125rem);font-weight:700;line-height:1.2;color:#354B3B;margin:0 0 .75rem}
.of-ssr h2{font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:1.125rem;font-weight:700;line-height:1.3;color:#354B3B;margin:1.75rem 0 .75rem;padding-bottom:.4rem;border-bottom:1px solid #D4D9C4}
.of-ssr p{margin:0 0 .9rem;color:#30372F;max-width:65ch}
.of-ssr-hero p{margin-left:auto;margin-right:auto}
.of-ssr-actions{display:flex;flex-wrap:wrap;justify-content:center;gap:.65rem;margin-top:1.1rem}
.of-ssr-btn-primary,.of-ssr-btn-secondary{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:.55rem 1.25rem;border-radius:8px;font-size:.8125rem;font-weight:600;text-decoration:none}
.of-ssr-btn-primary{background:#354B3B;color:#F8F8F0;border:1px solid #354B3B}
.of-ssr-btn-secondary{background:#F8F8F0;color:#354B3B;border:1px solid #A9B99B}
.of-ssr ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr));gap:.65rem}
.of-ssr li{background:#F8F8F0;border:1px solid #D4D9C4;border-radius:12px;padding:.85rem 1rem;font-size:.875rem}
.of-ssr li a{color:#354B3B;font-weight:600;text-decoration:none}
.of-ssr li a:hover{text-decoration:underline}
.of-ssr main a:not(.of-ssr-btn-primary):not(.of-ssr-btn-secondary){color:#354B3B}
.of-ssr nav[aria-label="Breadcrumb"]{font-size:.8125rem;color:#585E53;margin-bottom:1rem}
.of-ssr dl{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,220px),1fr));gap:.75rem;background:#F8F8F0;border:1px solid #D4D9C4;border-radius:12px;padding:1rem;margin:1rem 0 1.5rem}
.of-ssr dt{font-size:.75rem;font-weight:600;color:#567254}
.of-ssr dd{margin:.15rem 0 0;font-size:.875rem;word-break:break-word}
.of-ssr-footer{border-top:1px solid #D4D9C4;background:#F8F8F0;padding:1.5rem 1rem;margin-top:2rem}
.of-ssr-footer-inner{max-width:1320px;margin:0 auto;display:flex;flex-wrap:wrap;justify-content:space-between;gap:1rem;font-size:.8125rem;color:#585E53;padding:0 .5rem}
.of-ssr-footer nav{display:flex;flex-wrap:wrap;gap:.75rem 1rem}
.of-ssr-footer nav a{color:#354B3B;text-decoration:none;font-weight:600}
</style>`;

function renderShellHtml({ bodyContent }) {
  return `<div class="of-ssr min-h-screen bg-[#E5E8CE] text-[#292D29]">
  <header class="of-ssr-header">
    <div class="of-ssr-header-inner">
      <a href="/" class="of-ssr-brand"><span class="of-ssr-mark" aria-hidden="true">OF</span><span>Opportunity Finder</span></a>
      <nav aria-label="Primary Navigation" class="of-ssr-nav">
        <a href="/companies">Companies</a>
        <a href="/active-opportunities">Active Opportunities</a>
        ${FEATURE_FLAGS.PUBLIC_JOBS_PAGE ? '<a href="/jobs">Verified Jobs</a>' : ''}
        <a href="/categories">Categories</a>
        <a href="/career-guard">CareerGuard (Beta)</a>
        <a href="/about">About Us</a>
      </nav>
    </div>
  </header>
  <main class="of-ssr-main">
    ${bodyContent}
  </main>
  <footer class="of-ssr-footer">
    <div class="of-ssr-footer-inner">
      <p style="margin:0;">Opportunity Finder — Independent discovery index mapping companies and verified career opportunities directly to official employer portals.</p>
      <nav aria-label="Footer Links">
        <a href="/active-opportunities">Active Opportunities</a>
        <a href="/companies">Company Directory</a>
        ${FEATURE_FLAGS.PUBLIC_JOBS_PAGE ? '<a href="/jobs">Verified Active Jobs</a>' : ''}
        <a href="/categories">Categories</a>
        <a href="/career-guard">CareerGuard (Beta)</a>
        <a href="/contact">Contact &amp; Report Link</a>
      </nav>
    </div>
  </footer>
</div>`;
}

function buildCompaniesIndexBodyHtml(allCompanies, categories) {
  const items = allCompanies
    .slice(0, 40)
    .map(
      (c) =>
        `<li><a href="/companies/${escapeAttr(c.slug)}">${escapeHtml(c.name)}</a> — ${escapeHtml(c.industry)}</li>`,
    )
    .join('\n');
  const catItems = categories
    .slice(0, 10)
    .map((cat) => `<li><a href="/categories/${escapeAttr(cat.slug)}">${escapeHtml(cat.name)}</a></li>`)
    .join('\n');

  return renderShellHtml({
    bodyContent: `<h1>Verified Company Career Directory (${allCompanies.length} Official Portals)</h1>
    <p>Explore verified company career portals, hiring disciplines, work modes, and direct employer recruitment links with zero middleman fees.</p>
    <section aria-labelledby="dir-verification">
      <h2 id="dir-verification">How Company Portal Verification Works</h2>
      <p>Each entry links directly to the employer&rsquo;s official career website or authorized Applicant Tracking System (such as Workday, Greenhouse, Lever, or Ashby) and carries a last-verified date stamp.</p>
      <p>Permanent employer career pages stay listed year-round for ongoing discovery. For time-sensitive hiring announcements with explicit closing dates, browse <a href="/active-opportunities">Active Opportunities</a> or submit a correction via <a href="/contact">Contact &amp; Report Link</a>.</p>
    </section>
    <section aria-labelledby="dir-cats">
      <h2 id="dir-cats">Filter by Domain Hub</h2>
      <ul>${catItems}</ul>
    </section>
    <section aria-labelledby="dir-cos">
      <h2 id="dir-cos">Featured Company Career Portals</h2>
      <ul>${items}</ul>
    </section>`,
  });
}

function buildJobsIndexBodyHtml(opps, categories) {
  const jobList = opps
    .slice(0, 50)
    .map((opp) => {
      const loc = opp.locationRaw || [opp.city, opp.country].filter(Boolean).join(', ') || 'Official Portal';
      return `<li><a href="${escapeAttr(resolveOpportunitySlugPath(opp))}">${escapeHtml(opp.title)}</a> at <strong>${escapeHtml(opp.companyName)}</strong> — ${escapeHtml(loc)}${opp.workMode ? ` (${escapeHtml(opp.workMode)})` : ''}</li>`;
    })
    .join('\n');
  const hubList = categories
    .slice(0, 10)
    .map((cat) => `<li><a href="/categories/${escapeAttr(cat.slug)}">${escapeHtml(cat.name)}</a></li>`)
    .join('\n');

  return renderShellHtml({
    bodyContent: `<h1>Explore Verified Opportunities (${opps.length} Active Openings)</h1>
    <p>Verified active jobs and internships sourced directly from official company ATS feeds and corporate career portals with transparent source verification.</p>
    <section aria-labelledby="jobs-hubs">
      <h2 id="jobs-hubs">Explore Role Domains</h2>
      <ul>${hubList}</ul>
    </section>
    <section aria-labelledby="jobs-list">
      <h2 id="jobs-list">Verified Active Roles</h2>
      <ul>${jobList}</ul>
    </section>`,
  });
}

function buildCategoriesIndexBodyHtml(categories) {
  const items = categories
    .map(
      (cat) =>
        `<li><a href="/categories/${escapeAttr(cat.slug)}">${escapeHtml(cat.name)}</a> — ${escapeHtml(cat.tagline)} (${cat.companyCount} verified portals)</li>`,
    )
    .join('\n');
  return renderShellHtml({
    bodyContent: `<h1>Career Categories &amp; Domain Hubs</h1>
    <p>Browse official company career pages and verified active openings grouped by engineering, product, design, finance, startups, and internship tracks.</p>
    <ul>${items}</ul>`,
  });
}

function buildCategoryLandingBodyHtml(category, matchingCompanies, matchingOpps) {
  const oppHtml =
    matchingOpps.length > 0
      ? `<section aria-labelledby="cat-opps">
      <h2 id="cat-opps">Verified Active Openings in ${escapeHtml(category.name)} (${matchingOpps.length})</h2>
      <ul>
        ${matchingOpps
          .slice(0, 12)
          .map(
            (opp) =>
              `<li><a href="${escapeAttr(resolveOpportunitySlugPath(opp))}">${escapeHtml(opp.title)}</a> at ${escapeHtml(opp.companyName)}${opp.locationRaw ? ` (${escapeHtml(opp.locationRaw)})` : ''}</li>`,
          )
          .join('\n')}
      </ul>
    </section>`
      : '';

  const coHtml = matchingCompanies
    .slice(0, 30)
    .map(
      (c) =>
        `<li><a href="/companies/${escapeAttr(c.slug)}">${escapeHtml(c.name)}</a>${c.locations?.length ? ` — ${escapeHtml(c.locations.join(', '))}` : ''}</li>`,
    )
    .join('\n');

  return renderShellHtml({
    bodyContent: `<nav aria-label="Breadcrumb"><a href="/">Home</a> &gt; <a href="/categories">Categories</a> &gt; ${escapeHtml(category.name)}</nav>
    <h1>${escapeHtml(category.h1 || category.name)}</h1>
    <p>${escapeHtml(category.intro)}</p>
    ${oppHtml}
    <section aria-labelledby="cat-cos">
      <h2 id="cat-cos">Verified ${escapeHtml(category.name)} Company Portals (${matchingCompanies.length})</h2>
      <ul>${coHtml}</ul>
    </section>`,
  });
}

function buildCompanyBodyHtml(company, allCategoryDefs, matchingOpps) {
  const hubs = filterRelevantCategoryHubs(company, allCategoryDefs, 5);
  const overview = extractConciseCompanyOverview(company);
  const lastVerifiedLine = company.lastVerified ? ` · Last Checked: ${escapeHtml(company.lastVerified)}` : '';
  const openingsBlock =
    matchingOpps.length > 0
      ? `<section aria-labelledby="co-openings">
      <h2 id="co-openings">Verified Active Opportunities (${matchingOpps.length})</h2>
      <ul>
        ${matchingOpps
          .map(
            (opp) =>
              `<li><a href="${escapeAttr(resolveOpportunitySlugPath(opp))}">${escapeHtml(opp.title)}</a>${opp.locationRaw ? ` — ${escapeHtml(opp.locationRaw)}` : ''}</li>`,
          )
          .join('\n')}
      </ul>
    </section>`
      : `<section aria-labelledby="co-openings">
      <h2 id="co-openings">Official Application Access</h2>
      <p>No time-bound individual openings are indexed separately for ${escapeHtml(company.name)} right now. Check live openings directly on the verified corporate portal above, explore <a href="/active-opportunities">Active Opportunities</a>, or screen a recruitment URL in <a href="/career-guard">CareerGuard (Beta)</a>.</p>
    </section>`;

  return renderShellHtml({
    bodyContent: `<nav aria-label="Breadcrumb"><a href="/">Home</a> &gt; <a href="/companies">Companies</a> &gt; ${escapeHtml(company.name)}</nav>
    <h1>${escapeHtml(company.name)}</h1>
    ${overview ? `<p>${escapeHtml(overview)}</p>` : ''}
    <dl>
      ${company.industry ? `<dt>Industry</dt><dd>${escapeHtml(company.industry)}</dd>` : ''}
      ${company.locations?.length ? `<dt>Locations</dt><dd>${escapeHtml(company.locations.join(', '))}</dd>` : ''}
      ${company.workModes?.length ? `<dt>Work Modes</dt><dd>${escapeHtml(company.workModes.join(', '))}</dd>` : ''}
      <dt>Portal Status</dt><dd>Verified official destination${lastVerifiedLine}</dd>
      <dt>Official Careers Portal</dt><dd><a href="${escapeAttr(company.careersUrl)}" rel="noopener noreferrer">${escapeHtml(company.careersUrl)}</a></dd>
    </dl>
    ${openingsBlock}
    ${
      hubs.length > 0
        ? `<section aria-labelledby="co-cats"><h2 id="co-cats">Related Career Hubs</h2><ul>${hubs
            .map((h) => `<li><a href="/categories/${escapeAttr(h.slug)}">${escapeHtml(h.name)}</a></li>`)
            .join('\n')}</ul></section>`
        : ''
    }
    <p>Transparency note: Opportunity Finder is an independent directory linking candidates straight to ${escapeHtml(company.name)}&rsquo;s official career portal with zero placement fees. <a href="/contact">Report an outdated URL or correction</a>.</p>`,
  });
}

function buildOpportunityBodyHtml(opp, company, primaryHub) {
  const companySlug = company ? company.slug : opp.companySlug;
  const companyHref = companySlug ? `/companies/${companySlug}` : '/companies';
  const loc = opp.locationRaw || [opp.city, opp.state, opp.country].filter(Boolean).join(', ') || 'Official Portal';
  const sourceLabel = formatSourceTypeLabel(opp.sourceType);
  const evidence = opp.verificationEvidence || {};
  const isActive = isOpportunityEligibleForPublicPage(opp);

  return renderShellHtml({
    bodyContent: `<nav aria-label="Breadcrumb"><a href="/">Home</a> &gt; ${FEATURE_FLAGS.PUBLIC_JOBS_PAGE ? '<a href="/jobs">Verified Jobs</a>' : '<a href="/companies">Companies</a>'}${
      primaryHub ? ` &gt; <a href="/categories/${escapeAttr(primaryHub.slug)}">${escapeHtml(primaryHub.name)}</a>` : ''
    } &gt; ${escapeHtml(opp.title)}</nav>
    <article>
      <h1>${escapeHtml(opp.title)}</h1>
      <p><strong>Employer:</strong> <a href="${escapeAttr(companyHref)}">${escapeHtml(opp.companyName)}</a> · <strong>Status:</strong> ${
        isActive ? 'Verified Official Source' : 'Closed / Pending Re-Verification'
      }</p>
      <dl>
        <dt>Location</dt><dd>${escapeHtml(loc)}</dd>
        ${opp.workMode ? `<dt>Work Mode</dt><dd>${escapeHtml(opp.workMode)}</dd>` : ''}
        ${opp.opportunityType ? `<dt>Role Type</dt><dd>${escapeHtml(opp.opportunityType)}</dd>` : ''}
        ${opp.experienceRaw || opp.experienceLevel ? `<dt>Experience</dt><dd>${escapeHtml(opp.experienceRaw || opp.experienceLevel)}</dd>` : ''}
        ${opp.postingDate ? `<dt>First Posted</dt><dd>${escapeHtml(opp.postingDate.slice(0, 10))}</dd>` : ''}
        ${opp.lastVerifiedAt ? `<dt>Last Verified</dt><dd>${escapeHtml(opp.lastVerifiedAt.slice(0, 10))}</dd>` : ''}
        <dt>Verification Source</dt><dd>${escapeHtml(sourceLabel)}${typeof evidence.http_status === 'number' ? ` (HTTP ${evidence.http_status})` : ''}</dd>
      </dl>
      <section aria-labelledby="opp-desc">
        <h2 id="opp-desc">Opportunity Overview</h2>
        <p>${escapeHtml(opp.description)}</p>
      </section>
      ${
        isActive && opp.officialApplicationUrl
          ? `<p><a href="${escapeAttr(opp.officialApplicationUrl)}" rel="noopener noreferrer">Apply Directly on Official ${escapeHtml(opp.companyName)} Portal</a> · <a href="/career-guard?url=${encodeURIComponent(opp.officialApplicationUrl)}">Inspect Link in CareerGuard (Beta)</a></p>`
          : ''
      }
      <p>Transparency note: Opportunity Finder verifies official ATS and corporate career pages automatically; always review offer terms directly with ${escapeHtml(opp.companyName)}.</p>
    </article>`,
  });
}

function buildActiveOpportunitiesIndexBodyHtml() {
  return renderShellHtml({
    bodyContent: `<h1>Active Opportunities</h1>
    <p>Explore time-bound internships, fellowships, and verified hiring announcements with source links and direct employer application URLs.</p>
    <section aria-labelledby="ao-policy">
      <h2 id="ao-policy">Source Verification &amp; Expiry Standards</h2>
      <ul>
        <li><strong>Manual Source Verification:</strong> Every listing undergoes manual verification referencing the original public announcement alongside the official application destination.</li>
        <li><strong>Deadlines &amp; IST Expiry:</strong> Closing dates follow Asia/Kolkata (IST) calendar dates and expire automatically after their closing window without altering permanent directory records.</li>
        <li><strong>Portals vs Openings:</strong> Active Opportunities track specific dated drives, while permanent employer recruitment hubs live in the <a href="/companies">Company Directory</a>.</li>
      </ul>
    </section>
    <ul>
      <li><a href="/contact">Submit an Active Opportunity</a> or report an expired posting.</li>
      <li><a href="/companies">Browse Company Directory</a> for permanent employer career portals.</li>
      <li><a href="/career-guard">Verify Any Opportunity Link in CareerGuard (Beta)</a>.</li>
    </ul>`,
  });
}

function buildAboutBodyHtml(description) {
  return renderShellHtml({
    bodyContent: `<h1>About Opportunity Finder</h1>
    <p>${escapeHtml(description)}</p>
    <section aria-labelledby="about-founder">
      <h2 id="about-founder">Founder, Mission &amp; Independence</h2>
      <p>Opportunity Finder was built by Uttam Kumar as an independent, non-commercial career discovery platform operating under a Zero-Fee Charter. We never charge candidates, broker resumes, or fabricate hiring availability.</p>
    </section>
    <section aria-labelledby="about-ops">
      <h2 id="about-ops">How Verification Works</h2>
      <p>Our directory verifies direct corporate career portals and authorized Applicant Tracking Systems, records transparent last-checked dates, and separates ongoing company portals from time-bound Active Opportunities.</p>
    </section>
    <section aria-labelledby="about-corrections">
      <h2 id="about-corrections">Contact &amp; Corrections Process</h2>
      <p>Employers, contributors, and job seekers can submit new career portals, flag expired announcements, or request factual link updates directly through the review queue.</p>
      <ul>
        <li><a href="/contact">Submit Corrections or Report Broken Links</a></li>
        <li><a href="/companies">Browse Verified Company Directory</a></li>
        <li><a href="/active-opportunities">Explore Active Opportunities</a></li>
        <li><a href="/career-guard">Try CareerGuard (Beta)</a></li>
      </ul>
    </section>`,
  });
}

function buildCareerGuardBodyHtml(description) {
  return renderShellHtml({
    bodyContent: `<h1>CareerGuard (Beta) — Guided Job Scam &amp; Link Check</h1>
    <p>${escapeHtml(description)}</p>
    <section aria-labelledby="cg-methodology">
      <h2 id="cg-methodology">Assessment Methodology</h2>
      <p>CareerGuard combines structured recruitment context questions (payment demands, recruiter email domains, OTP or document requests, evaluation flow) with automated URL, DNS, TLS, redirect, and official company domain matching checks.</p>
    </section>
    <section aria-labelledby="cg-limits">
      <h2 id="cg-limits">Limitations, False Positives &amp; False Negatives</h2>
      <ul>
        <li><strong>Technical Limits:</strong> Firewalls, Cloudflare, CAPTCHA challenges, HTTP 403 bot protection, or client-rendered ATS portals can block automated page reads without implying fraud.</li>
        <li><strong>False Positives:</strong> Authentic employers using legitimate third-party ATS subdomains or strict WAF rules may register as restricted or inconclusive.</li>
        <li><strong>False Negatives:</strong> Fraudulent listings hosted on clean third-party forms or legitimate social networks may pass URL checks while still asking for prohibited fees or sensitive data.</li>
        <li><strong>Not Guaranteed Fraud Detection:</strong> CareerGuard (Beta) delivers structured risk signals to assist candidate judgment, never a guarantee of safety or legitimacy.</li>
      </ul>
    </section>
    <ul>
      <li><a href="/companies">Compare Against Verified Company Career Portals</a></li>
      <li><a href="/contact">Report a Suspicious or Broken Link</a></li>
    </ul>`,
  });
}

function buildStaticBodyHtml(title, description, links = []) {
  const linkList =
    links.length > 0
      ? `<ul>${links.map((l) => `<li><a href="${escapeAttr(l.href)}">${escapeHtml(l.label)}</a></li>`).join('\n')}</ul>`
      : '';
  return renderShellHtml({
    bodyContent: `<h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(description)}</p>
    ${linkList}`,
  });
}

function customizeHtml(template, seo, bodyContentHtml, { useCriticalShell = true, ssrPage = '' } = {}) {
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

  if (bodyContentHtml) {
    if (useCriticalShell && !html.includes('id="of-prerender-style"')) {
      html = html.replace(/<\/head>/i, `  ${PRERENDER_CRITICAL_CSS}\n  </head>`);
    }
    const rootAttr = ssrPage ? ` data-ssr-page="${escapeAttr(ssrPage)}"` : '';
    html = html.replace(/<div id="root"><\/div>/i, `<div id="root"${rootAttr}>${bodyContentHtml}</div>`);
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

// 1. Update dist/index.html using the exact canonical React Homepage SSR tree (1:1 with BrowserRouter Home)
const ssrDir = path.join(rootDir, 'dist-ssr');
const ssrEntryPath = path.join(ssrDir, 'entry-ssr.js');
if (!fs.existsSync(ssrEntryPath)) {
  throw new Error(`Missing SSR bundle at ${ssrEntryPath}. Run "vite build --ssr src/entry-ssr.tsx --outDir dist-ssr" first.`);
}
const { renderHomeHtml } = await import(pathToFileURL(ssrEntryPath).href);
const homeSeo = buildHomeSeoData(companies.length, publishedCategoriesWithCounts.length);
const homeBody = renderHomeHtml();
fs.writeFileSync(
  templatePath,
  customizeHtml(templateHtml, homeSeo, homeBody, { useCriticalShell: false, ssrPage: 'home' }),
  'utf-8',
);
fs.rmSync(ssrDir, { recursive: true, force: true });

// Group active opportunities by company for rich semantic HTML links
const oppsByCompanyId = new Map();
for (const opp of activeOpportunities) {
  const list = oppsByCompanyId.get(opp.companyId) || [];
  list.push(opp);
  oppsByCompanyId.set(opp.companyId, list);
}

// 2. Collect all routes to prerender
const routeEntries = [
  {
    seo: buildCompaniesDirectorySeoData(companies, false),
    bodyHtml: buildCompaniesIndexBodyHtml(companies, publishedCategoriesWithCounts),
  },
  {
    seo: buildStaticPageSeoData({
      path: '/active-opportunities',
      name: 'Active Opportunities',
      title: 'Active Opportunities — Verified Internships & Deadlines | Opportunity Finder',
      description: 'Browse manually verified internships and job openings with source announcement links, transparent IST deadlines, and direct official application links.',
    }),
    bodyHtml: buildActiveOpportunitiesIndexBodyHtml(),
  },
  {
    seo: buildCategoriesIndexSeoData(publishedCategoriesWithCounts),
    bodyHtml: buildCategoriesIndexBodyHtml(publishedCategoriesWithCounts),
  },
  {
    seo: buildStaticPageSeoData({
      path: '/about',
      name: 'About Opportunity Finder',
      title: seoRoutes.about.title,
      description: seoRoutes.about.description,
    }),
    bodyHtml: buildAboutBodyHtml(seoRoutes.about.description),
  },
  {
    seo: buildStaticPageSeoData({
      path: '/contact',
      name: 'Contact & Submit Opportunity',
      title: seoRoutes.contact.title,
      description: seoRoutes.contact.description,
    }),
    bodyHtml: buildStaticBodyHtml(
      'Contact Opportunity Finder & Report Career Links',
      seoRoutes.contact.description,
      [
        { href: '/companies', label: 'Browse Verified Companies' },
        { href: '/active-opportunities', label: 'Browse Active Opportunities' },
        { href: '/career-guard', label: 'Screen Suspicious Job Link in CareerGuard (Beta)' },
      ],
    ),
  },
  {
    seo: buildStaticPageSeoData({
      path: '/career-guard',
      name: 'CareerGuard (Beta)',
      title: seoRoutes.careerGuard.title,
      description: seoRoutes.careerGuard.description,
    }),
    bodyHtml: buildCareerGuardBodyHtml(seoRoutes.careerGuard.description),
  },
  ...(FEATURE_FLAGS.PUBLIC_JOBS_PAGE
    ? [
        {
          seo: buildVerifiedJobsIndexSeoData({
            opportunities: activeOpportunities,
            title: seoRoutes.jobs.title,
            description: seoRoutes.jobs.description,
          }),
          bodyHtml: buildJobsIndexBodyHtml(activeOpportunities, publishedCategoriesWithCounts),
        },
      ]
    : []),
  ...publishedCategoriesWithCounts.map((entry) => ({
    seo: buildCategoryLandingSeoData(entry, entry.companies),
    bodyHtml: buildCategoryLandingBodyHtml(
      entry,
      entry.companies,
      activeOpportunities.filter((opp) => matchesOpportunityCategory(opp, entry)),
    ),
  })),
  ...companies.map((company) => ({
    seo: buildCompanySeoData(company, categoryDefs),
    bodyHtml: buildCompanyBodyHtml(company, categoryDefs, oppsByCompanyId.get(company.id) || []),
  })),
  ...rawVerifiedOpps.map((opp) => {
    const company = companyById.get(opp.companyId);
    const primaryHub = findPrimaryCategoryHubForOpportunity(opp, categoryDefs);
    return {
      seo: buildOpportunityPageSeoData(opp, company, primaryHub),
      bodyHtml: buildOpportunityBodyHtml(opp, company, primaryHub),
    };
  }),
];

for (const { seo, bodyHtml } of routeEntries) {
  const customized = customizeHtml(templateHtml, seo, bodyHtml);
  const segments = seo.canonicalPath.split('/').filter(Boolean);
  const dirPath = path.join(distDir, ...segments);
  fs.mkdirSync(dirPath, { recursive: true });
  fs.writeFileSync(path.join(dirPath, 'index.html'), customized, 'utf-8');

  const routeHtmlPath = path.join(distDir, `${seo.canonicalPath.replace(/^\//, '')}.html`);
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
  `✓ Prerendered ${routeEntries.length + 1} semantic routes (${rawVerifiedOpps.length} opportunities) + ${legacyRedirectCount} legacy one-hop redirects in ${distDir}`,
);
