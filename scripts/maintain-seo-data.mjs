#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assignUniqueCompanySlugs, isValidCompanySlug } from '../src/utils/companySlug.ts';
import {
  buildCompanySeoData,
  extractPortalHostInfo,
  findMatchingCategoryHubs,
  shouldIndexCompany,
} from '../src/utils/seoMetadata.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const COMPANIES_PATH = path.join(ROOT, 'src', 'data', 'companies.json');
const CATEGORIES_PATH = path.join(ROOT, 'src', 'data', 'categoryDefinitions.json');

const shouldWrite = process.argv.includes('--write');
const strictMode = process.argv.includes('--strict');

function main() {
  const rawCompanies = JSON.parse(fs.readFileSync(COMPANIES_PATH, 'utf8'));
  const categories = JSON.parse(fs.readFileSync(CATEGORIES_PATH, 'utf8'));

  const resolvedCompanies = assignUniqueCompanySlugs(rawCompanies);
  let slugChanges = 0;

  for (let i = 0; i < resolvedCompanies.length; i += 1) {
    const prevSlug = rawCompanies[i]?.slug;
    const nextSlug = resolvedCompanies[i].slug;
    if (prevSlug !== nextSlug) {
      slugChanges += 1;
    }
  }

  // Persist normalized company objects preserving field order nicely (slug right after id)
  const orderedCompanies = resolvedCompanies.map((company) => {
    const { id, slug, ...rest } = company;
    return { id, slug, ...rest };
  });

  if (shouldWrite && slugChanges > 0) {
    fs.writeFileSync(COMPANIES_PATH, `${JSON.stringify(orderedCompanies, null, 2)}\n`, 'utf8');
  }

  // SEO & Integrity Audit
  const seenIds = new Set();
  const seenSlugs = new Set();
  const seenTitles = new Map();
  const seenDescriptions = new Map();
  const duplicateTitles = [];
  const duplicateDescriptions = [];
  const invalidUrls = [];
  const noindexCompanies = [];
  const uncategorizedCompanies = [];

  for (const company of orderedCompanies) {
    if (seenIds.has(company.id)) {
      throw new Error(`Duplicate company id detected: ${company.id}`);
    }
    seenIds.add(company.id);

    if (!isValidCompanySlug(company.slug) || seenSlugs.has(company.slug)) {
      throw new Error(`Invalid or duplicate company slug for ${company.id}: ${company.slug}`);
    }
    seenSlugs.add(company.slug);

    const portal = extractPortalHostInfo(company.careersUrl);
    if (!portal.valid) {
      invalidUrls.push(`${company.id} (${company.name}): ${company.careersUrl}`);
    }

    if (!shouldIndexCompany(company)) {
      noindexCompanies.push(`${company.id} (${company.name})`);
    }

    const hubs = findMatchingCategoryHubs(company, categories);
    if (hubs.length === 0) {
      uncategorizedCompanies.push(`${company.id} (${company.name})`);
    }

    const seo = buildCompanySeoData(company, categories);
    if (seenTitles.has(seo.title)) {
      duplicateTitles.push(`${company.slug} <-> ${seenTitles.get(seo.title)}: ${seo.title}`);
    } else {
      seenTitles.set(seo.title, company.slug);
    }

    if (seenDescriptions.has(seo.description)) {
      duplicateDescriptions.push(
        `${company.slug} <-> ${seenDescriptions.get(seo.description)}: ${seo.description}`,
      );
    } else {
      seenDescriptions.set(seo.description, company.slug);
    }
  }

  const report = {
    totalCompanies: orderedCompanies.length,
    slugChangesDetected: slugChanges,
    wroteChanges: Boolean(shouldWrite && slugChanges > 0),
    indexableCompanies: orderedCompanies.length - noindexCompanies.length,
    noindexCompaniesCount: noindexCompanies.length,
    invalidUrlCount: invalidUrls.length,
    uncategorizedCompaniesCount: uncategorizedCompanies.length,
    duplicateTitleCount: duplicateTitles.length,
    duplicateDescriptionCount: duplicateDescriptions.length,
  };

  console.log('SEO Data Maintenance Report:', JSON.stringify(report, null, 2));

  if (invalidUrls.length > 0) console.warn('Invalid URLs:', invalidUrls);
  if (duplicateTitles.length > 0) console.warn('Duplicate Titles:', duplicateTitles.slice(0, 10));
  if (duplicateDescriptions.length > 0) {
    console.warn('Duplicate Descriptions:', duplicateDescriptions.slice(0, 10));
  }

  if (
    strictMode &&
    (invalidUrls.length > 0 || duplicateTitles.length > 0 || duplicateDescriptions.length > 0)
  ) {
    process.exit(1);
  }
}

main();
