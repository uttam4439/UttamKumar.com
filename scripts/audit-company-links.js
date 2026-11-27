import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

// Load companies dataset
const companiesPath = path.join(rootDir, 'src', 'data', 'companies.json');
const companies = JSON.parse(fs.readFileSync(companiesPath, 'utf-8'));

console.log(`[Audit] Loaded ${companies.length} companies from src/data/companies.json`);

const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

const HEADERS = {
  'User-Agent': USER_AGENT,
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
  'Sec-Ch-Ua': '"Chromium";v="124", "Google Chrome";v="124"',
  'Sec-Ch-Ua-Mobile': '?0',
  'Sec-Ch-Ua-Platform': '"macOS"',
  'Sec-Fetch-Dest': 'document',
  'Sec-Fetch-Mode': 'navigate',
  'Sec-Fetch-Site': 'none',
  'Sec-Fetch-User': '?1',
  'Upgrade-Insecure-Requests': '1',
};

async function checkCompanyUrl(company, timeoutMs = 15000) {
  const originalUrl = company.careersUrl ? company.careersUrl.trim() : '';

  if (!originalUrl || !/^https?:\/\//i.test(originalUrl)) {
    return {
      no: 0,
      name: company.name,
      id: company.id,
      originalUrl,
      finalUrl: originalUrl || 'N/A',
      httpStatus: 'Invalid',
      result: 'Invalid',
      remarks: 'Missing or malformed HTTP/HTTPS URL scheme',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(originalUrl, {
      method: 'GET',
      headers: HEADERS,
      signal: controller.signal,
      redirect: 'follow',
    });
    clearTimeout(timer);

    const finalUrl = res.url || originalUrl;
    const status = res.status;
    const isRedirected = res.redirected || (originalUrl !== finalUrl && !originalUrl.endsWith('/') && `${originalUrl}/` !== finalUrl);

    // Read initial response text for page title & WAF verification
    let bodyText = '';
    try {
      const text = await res.text();
      bodyText = text.slice(0, 10000).toLowerCase();
    } catch {
      // Body read failure not fatal
    }

    const titleMatch = bodyText.match(/<title[^>]*>(.*?)<\/title>/i);
    const rawTitle = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : '';
    const lowerTitle = rawTitle.toLowerCase();

    // Check for expired/parked domains
    if (finalUrl.includes('hugedomains.com') || finalUrl.includes('dan.com') || finalUrl.includes('sedoparking.com')) {
      return {
        no: 0,
        name: company.name,
        id: company.id,
        originalUrl,
        finalUrl,
        httpStatus: status.toString(),
        result: 'Broken',
        remarks: 'Domain expired and redirected to domain marketplace/parking page',
      };
    }

    // Check for bot challenges (Cloudflare, Akamai, Imperva, etc.)
    const isExplicitChallenge =
      lowerTitle.includes('just a moment') ||
      lowerTitle.includes('attention required') ||
      lowerTitle.includes('security check') ||
      lowerTitle.includes('access denied') ||
      lowerTitle.includes('robot or human') ||
      lowerTitle.includes('cloudflare');

    if (status === 403 || status === 401 || (status === 429 && isExplicitChallenge)) {
      return {
        no: 0,
        name: company.name,
        id: company.id,
        originalUrl,
        finalUrl,
        httpStatus: status.toString(),
        result: 'Needs Manual Verification',
        remarks: `Automated requests blocked (${status} / ${rawTitle ? rawTitle.slice(0, 40) : 'WAF challenge'}); portal requires browser session`,
      };
    }

    // Broken links (404, 410, 400)
    if (status === 404 || status === 410 || status === 400 || status === 405 || status === 422) {
      return {
        no: 0,
        name: company.name,
        id: company.id,
        originalUrl,
        finalUrl,
        httpStatus: status.toString(),
        result: 'Broken',
        remarks: `Permanent error (${status}) - career page not found or moved`,
      };
    }

    // Server errors (5xx)
    if (status >= 500 && status < 600) {
      return {
        no: 0,
        name: company.name,
        id: company.id,
        originalUrl,
        finalUrl,
        httpStatus: status.toString(),
        result: 'Server Error',
        remarks: `Target server error (${status}); origin hosting issue`,
      };
    }

    // Status 200 OK
    if (status >= 200 && status < 300) {
      const parsedOriginal = new URL(originalUrl);
      const parsedFinal = new URL(finalUrl);

      const isCareersSubdomain =
        parsedFinal.hostname.startsWith('careers.') ||
        parsedFinal.hostname.startsWith('jobs.') ||
        parsedFinal.hostname.startsWith('talent.') ||
        parsedFinal.hostname.includes('workdayjobs') ||
        parsedFinal.hostname.includes('greenhouse') ||
        parsedFinal.hostname.includes('lever.co') ||
        parsedFinal.hostname.includes('smartrecruiters');

      const hadSubpath = parsedOriginal.pathname.length > 1;
      const finalHasNoSubpath = parsedFinal.pathname === '/' || parsedFinal.pathname === '';

      // If redirected to a generic corporate homepage root WITHOUT careers subdomain
      if (isRedirected && hadSubpath && finalHasNoSubpath && !isCareersSubdomain) {
        return {
          no: 0,
          name: company.name,
          id: company.id,
          originalUrl,
          finalUrl,
          httpStatus: status.toString(),
          result: 'Needs Manual Verification',
          remarks: `Redirected to corporate homepage root instead of career portal (${finalUrl}); verify if career section moved`,
        };
      }

      if (isRedirected) {
        return {
          no: 0,
          name: company.name,
          id: company.id,
          originalUrl,
          finalUrl,
          httpStatus: status.toString(),
          result: 'Redirected',
          remarks: isCareersSubdomain
            ? `Redirected to dedicated career subdomain (${finalUrl})`
            : `Clean redirect to active career portal (${finalUrl})`,
        };
      }

      return {
        no: 0,
        name: company.name,
        id: company.id,
        originalUrl,
        finalUrl,
        httpStatus: status.toString(),
        result: 'Working',
        remarks: rawTitle ? `Verified (${rawTitle.slice(0, 50)})` : 'Official career portal loads successfully',
      };
    }

    return {
      no: 0,
      name: company.name,
      id: company.id,
      originalUrl,
      finalUrl,
      httpStatus: status.toString(),
      result: 'Needs Manual Verification',
      remarks: `Unexpected HTTP status ${status}`,
    };
  } catch (err) {
    clearTimeout(timer);
    const errMsg = err.message || '';
    const errCode = err.code || err.cause?.code || '';

    if (err.name === 'AbortError' || errMsg.includes('aborted') || errCode === 'ETIMEDOUT') {
      return {
        no: 0,
        name: company.name,
        id: company.id,
        originalUrl,
        finalUrl: originalUrl,
        httpStatus: 'Timeout',
        result: 'Timeout',
        remarks: `Request timed out after ${timeoutMs / 1000}s`,
      };
    }

    if (
      errCode === 'ENOTFOUND' ||
      errMsg.includes('ENOTFOUND') ||
      errCode === 'ECONNREFUSED' ||
      errMsg.includes('ECONNREFUSED') ||
      errMsg.includes('getaddrinfo')
    ) {
      return {
        no: 0,
        name: company.name,
        id: company.id,
        originalUrl,
        finalUrl: originalUrl,
        httpStatus: 'DNS / Connection Error',
        result: 'Broken',
        remarks: `DNS resolution failed or connection refused (${errCode || 'ENOTFOUND'})`,
      };
    }

    if (errMsg.includes('certificate') || errMsg.includes('SSL') || errMsg.includes('TLS')) {
      return {
        no: 0,
        name: company.name,
        id: company.id,
        originalUrl,
        finalUrl: originalUrl,
        httpStatus: 'SSL Error',
        result: 'Broken',
        remarks: `SSL/TLS handshake failed: ${errMsg.slice(0, 70)}`,
      };
    }

    return {
      no: 0,
      name: company.name,
      id: company.id,
      originalUrl,
      finalUrl: originalUrl,
      httpStatus: errCode || 'Error',
      result: 'Needs Manual Verification',
      remarks: `Network error (${errMsg.slice(0, 70)})`,
    };
  }
}

// Concurrency pool runner
async function runAudit(companies, concurrency = 6) {
  const results = [];
  let index = 0;
  const total = companies.length;

  console.log(`[Audit] Running verification across ${total} URLs with concurrency pool of ${concurrency}...`);

  async function worker() {
    while (index < total) {
      const currentIdx = index++;
      const company = companies[currentIdx];
      const res = await checkCompanyUrl(company);
      results[currentIdx] = res;
      process.stdout.write(`\r[Audit Progress] Verified ${results.filter(Boolean).length}/${total} (${Math.round((results.filter(Boolean).length / total) * 100)}%) | Current: ${company.name.slice(0, 30)}...          `);
    }
  }

  const workers = Array.from({ length: concurrency }, () => worker());
  await Promise.all(workers);
  console.log('\n[Audit] All company URLs processed!');
  return results;
}

// Sort order priority
const RESULT_PRIORITY = {
  Broken: 1,
  'Server Error': 2,
  Timeout: 3,
  Invalid: 4,
  'Needs Manual Verification': 5,
  Redirected: 6,
  Working: 7,
};

function escapeCsvField(val) {
  if (val === null || val === undefined) return '""';
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeMd(val) {
  if (!val) return '';
  return String(val).replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

async function main() {
  const rawResults = await runAudit(companies, 6);

  // Sort: Broken and problematic first
  rawResults.sort((a, b) => {
    const prioA = RESULT_PRIORITY[a.result] ?? 99;
    const prioB = RESULT_PRIORITY[b.result] ?? 99;
    if (prioA !== prioB) return prioA - prioB;
    return a.name.localeCompare(b.name);
  });

  // Assign sequential No.
  rawResults.forEach((r, idx) => {
    r.no = idx + 1;
  });

  // Compute metrics
  const totalChecked = rawResults.length;
  const workingCount = rawResults.filter((r) => r.result === 'Working').length;
  const redirectedCount = rawResults.filter((r) => r.result === 'Redirected').length;
  const brokenCount = rawResults.filter((r) => r.result === 'Broken').length;
  const serverErrorCount = rawResults.filter((r) => r.result === 'Server Error').length;
  const timeoutCount = rawResults.filter((r) => r.result === 'Timeout').length;
  const invalidCount = rawResults.filter((r) => r.result === 'Invalid').length;
  const manualCount = rawResults.filter((r) => r.result === 'Needs Manual Verification').length;

  const verifiedCareerPagesCount = workingCount + redirectedCount;
  const verifiedPercentage = ((verifiedCareerPagesCount / totalChecked) * 100).toFixed(1);

  // 1. Generate company-link-audit.csv
  const csvHeaders = ['No.', 'Company Name', 'Original Career URL', 'Final URL', 'HTTP Status', 'Result', 'Remarks'];
  const csvRows = rawResults.map((r) =>
    [r.no, r.name, r.originalUrl, r.finalUrl, r.httpStatus, r.result, r.remarks].map(escapeCsvField).join(',')
  );
  const fullCsvContent = [csvHeaders.join(','), ...csvRows].join('\n');
  const fullCsvPath = path.join(rootDir, 'company-link-audit.csv');
  fs.writeFileSync(fullCsvPath, fullCsvContent, 'utf-8');
  console.log(`[Deliverable 1] Saved: ${fullCsvPath}`);

  // 2. Generate broken-links.csv
  const problematicResults = rawResults.filter((r) => r.result !== 'Working' && r.result !== 'Redirected');
  const brokenCsvRows = problematicResults.map((r, i) =>
    [i + 1, r.name, r.originalUrl, r.finalUrl, r.httpStatus, r.result, r.remarks].map(escapeCsvField).join(',')
  );
  const brokenCsvContent = [csvHeaders.join(','), ...brokenCsvRows].join('\n');
  const brokenCsvPath = path.join(rootDir, 'broken-links.csv');
  fs.writeFileSync(brokenCsvPath, brokenCsvContent, 'utf-8');
  console.log(`[Deliverable 3] Saved: ${brokenCsvPath}`);

  // 3. Generate company-link-audit.md
  const mdSummary = `# Company Career Page URL Audit Report

**Date of Audit:** ${new Date().toISOString().split('T')[0]}  
**Target Project:** Opportunity Finder  
**Source Dataset:** \`src/data/companies.json\`  
**Total Companies Audited:** ${totalChecked}

---

## 1. Executive Summary

| Metric | Count | Percentage |
| :--- | :--- | :--- |
| **Total Companies Checked** | **${totalChecked}** | 100.0% |
| **Working (Verified 200 OK)** | **${workingCount}** | ${((workingCount / totalChecked) * 100).toFixed(1)}% |
| **Redirected (Valid Destination)** | **${redirectedCount}** | ${((redirectedCount / totalChecked) * 100).toFixed(1)}% |
| **Broken (404 / DNS / Expired)** | **${brokenCount}** | ${((brokenCount / totalChecked) * 100).toFixed(1)}% |
| **Server Error (5xx)** | **${serverErrorCount}** | ${((serverErrorCount / totalChecked) * 100).toFixed(1)}% |
| **Timeout (>15s)** | **${timeoutCount}** | ${((timeoutCount / totalChecked) * 100).toFixed(1)}% |
| **Invalid URLs** | **${invalidCount}** | ${((invalidCount / totalChecked) * 100).toFixed(1)}% |
| **Needs Manual Verification (WAF/403/Captcha)** | **${manualCount}** | ${((manualCount / totalChecked) * 100).toFixed(1)}% |
| **Successfully Verified Career Pages (Working + Redirected)** | **${verifiedCareerPagesCount}** | **${verifiedPercentage}%** |

> **Note on "Needs Manual Verification":** Modern corporate enterprise portals (e.g. Cognizant, Canva, Globant, Behance) reject non-browser automated HTTP clients with HTTP 403 or challenge pages. Following strict QA standards, these are categorized under *Needs Manual Verification* rather than assumed broken.

---

## 2. Problematic Links Requiring Attention (${problematicResults.length})

${
  problematicResults.length === 0
    ? '*No broken or problematic links detected!*'
    : `| No. | Company Name | Original Career URL | Final URL | HTTP Status | Result | Remarks |
|---|---|---|---|---|---|---|
${problematicResults
  .map(
    (r, idx) =>
      `| ${idx + 1} | ${escapeMd(r.name)} | [Link](${r.originalUrl}) | [Dest](${r.finalUrl}) | \`${r.httpStatus}\` | **${r.result}** | ${escapeMd(r.remarks)} |`
  )
  .join('\n')}`
}

---

## 3. Complete Audit Table (All 150 Companies)

| No. | Company Name | Original Career URL | Final URL | HTTP Status | Result | Remarks |
|---|---|---|---|---|---|---|
${rawResults
  .map(
    (r) =>
      `| ${r.no} | ${escapeMd(r.name)} | [Link](${r.originalUrl}) | [Dest](${r.finalUrl}) | \`${r.httpStatus}\` | ${r.result} | ${escapeMd(r.remarks)} |`
  )
  .join('\n')}

---
*Report generated programmatically by QA URL Validator on ${new Date().toUTCString()}*
`;

  const mdPath = path.join(rootDir, 'company-link-audit.md');
  fs.writeFileSync(mdPath, mdSummary, 'utf-8');
  console.log(`[Deliverable 2] Saved: ${mdPath}`);

  // Print Summary Table to stdout
  console.log('\n============================================================');
  console.log('                 AUDIT SUMMARY REPORT');
  console.log('============================================================');
  console.log(`Total Companies Checked:                   ${totalChecked}`);
  console.log(`Working Links:                             ${workingCount} (${((workingCount / totalChecked) * 100).toFixed(1)}%)`);
  console.log(`Redirected Links:                          ${redirectedCount} (${((redirectedCount / totalChecked) * 100).toFixed(1)}%)`);
  console.log(`Broken Links:                              ${brokenCount} (${((brokenCount / totalChecked) * 100).toFixed(1)}%)`);
  console.log(`Server Errors:                             ${serverErrorCount}`);
  console.log(`Timeouts:                                  ${timeoutCount}`);
  console.log(`Invalid URLs:                              ${invalidCount}`);
  console.log(`Needs Manual Verification (WAF/403):       ${manualCount} (${((manualCount / totalChecked) * 100).toFixed(1)}%)`);
  console.log('------------------------------------------------------------');
  console.log(`Successfully Verified Career Pages:        ${verifiedCareerPagesCount} (${verifiedPercentage}%)`);
  console.log('============================================================\n');

  if (problematicResults.length > 0) {
    console.log(`[Alert] Found ${problematicResults.length} problematic link(s) requiring attention:\n`);
    problematicResults.forEach((p, i) => {
      console.log(`${i + 1}. [${p.result}] ${p.name}`);
      console.log(`   Original: ${p.originalUrl}`);
      console.log(`   Final:    ${p.finalUrl}`);
      console.log(`   Status:   ${p.httpStatus} | ${p.remarks}\n`);
    });
  }
}

main().catch((err) => {
  console.error('[Audit Fatal Error]', err);
  process.exit(1);
});
