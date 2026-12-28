#!/usr/bin/env node
/**
 * Syncs VERIFIED, active, non-expired official opportunities from Supabase PostgREST
 * into `src/data/verifiedOpportunities.json` for static sitemap, SEO prerendering,
 * JobPosting structured data, and fast initial rendering.
 *
 * Strictly read-only (uses public publishable/anon key via RLS) and never invents data.
 * If offline or unconfigured, preserves the existing snapshot safely.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assignUniqueCompanySlugs, slugifyCompanyName } from '../src/utils/companySlug.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const OUT_PATH = path.join(ROOT, 'src', 'data', 'verifiedOpportunities.json');
const COMPANIES_PATH = path.join(ROOT, 'src', 'data', 'companies.json');

function loadEnvVars() {
  const envPath = path.join(ROOT, '.env');
  const vars = { ...process.env };
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf-8').split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#') || !line.includes('=')) continue;
      const eqIdx = line.indexOf('=');
      const k = line.slice(0, eqIdx).trim();
      const v = line.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
      if (!vars[k]) vars[k] = v;
    }
  }
  return vars;
}

function isValidHttpUrl(raw) {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const u = new URL(raw.trim());
    return (u.protocol === 'https:' || u.protocol === 'http:') && Boolean(u.hostname);
  } catch {
    return false;
  }
}

function makeOpportunitySlug(companySlug, title, id) {
  const titlePart = slugifyCompanyName(title || 'role')
    .replace(/-company$/i, '')
    .slice(0, 48)
    .replace(/-+$/g, '');
  const companyPart = (companySlug || 'employer').slice(0, 24).replace(/-+$/g, '');
  const idSuffix = String(id || '').replace(/[^a-z0-9]/gi, '').slice(0, 8).toLowerCase() || 'role';
  return `${companyPart}-${titlePart}-${idSuffix}`.replace(/-{2,}/g, '-');
}

async function main() {
  const env = loadEnvVars();
  const supabaseUrl = (env.VITE_SUPABASE_URL || env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const anonKey = (env.VITE_SUPABASE_ANON_KEY || env.SUPABASE_ANON_KEY || '').trim();

  if (!supabaseUrl || !anonKey) {
    console.log('ℹ Supabase credentials unavailable — retaining existing verifiedOpportunities.json');
    if (!fs.existsSync(OUT_PATH)) {
      fs.writeFileSync(OUT_PATH, '[]\n', 'utf-8');
    }
    return;
  }

  const rawCompanies = JSON.parse(fs.readFileSync(COMPANIES_PATH, 'utf-8'));
  const companies = assignUniqueCompanySlugs(rawCompanies);
  const companyById = new Map(companies.map((c) => [c.id, c]));

  const selectCols = [
    'id',
    'company_id',
    'career_source_id',
    'company_name',
    'ats_job_id',
    'title',
    'description',
    'job_category',
    'domain',
    'specialization',
    'required_skills',
    'preferred_skills',
    'experience_level',
    'min_experience_years',
    'max_experience_years',
    'experience_raw',
    'opportunity_type',
    'employment_type',
    'location_raw',
    'country',
    'state',
    'city',
    'work_mode',
    'salary_min',
    'salary_max',
    'stipend_amount',
    'currency',
    'compensation_raw',
    'application_deadline',
    'posting_date',
    'original_source_url',
    'official_application_url',
    'source_type',
    'verification_status',
    'verification_summary',
    'verification_evidence',
    'is_active',
    'last_discovered_at',
    'last_verified_at',
  ].join(',');

  const endpoint = `${supabaseUrl}/rest/v1/opportunities?select=${selectCols}&verification_status=eq.VERIFIED&is_active=eq.true&order=last_verified_at.desc,id.asc&limit=500`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const resp = await fetch(endpoint, {
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }

    const rows = await resp.json();
    if (!Array.isArray(rows)) {
      throw new Error('Unexpected response payload');
    }

    const nowMs = Date.now();
    const usedSlugs = new Set();
    const normalized = [];

    for (const row of rows) {
      if (row.verification_status !== 'VERIFIED' || row.is_active !== true) continue;
      if (!isValidHttpUrl(row.official_application_url)) continue;
      if (row.application_deadline) {
        const dl = Date.parse(row.application_deadline);
        if (Number.isFinite(dl) && dl <= nowMs) continue;
      }

      const comp = companyById.get(row.company_id);
      const companyName = comp?.name || row.company_name;
      const companySlug = comp?.slug || slugifyCompanyName(companyName);

      let slug = makeOpportunitySlug(companySlug, row.title, row.id);
      if (usedSlugs.has(slug)) {
        slug = `${slug}-${normalized.length + 1}`;
      }
      usedSlugs.add(slug);

      normalized.push({
        id: row.id,
        slug,
        companyId: row.company_id,
        companyName,
        companySlug,
        companyLogoUrl: comp?.logoUrl,
        companyIndustry: comp?.industry,
        companyCareersUrl: comp?.careersUrl,
        careerSourceId: row.career_source_id ?? null,
        atsJobId: row.ats_job_id ?? null,
        title: String(row.title || '').trim(),
        description: String(row.description || '').trim(),
        jobCategory: row.job_category ?? null,
        domain: row.domain ?? null,
        specialization: row.specialization ?? null,
        requiredSkills: Array.isArray(row.required_skills) ? row.required_skills : [],
        preferredSkills: Array.isArray(row.preferred_skills) ? row.preferred_skills : [],
        experienceLevel: row.experience_level ?? null,
        minExperienceYears: row.min_experience_years != null ? Number(row.min_experience_years) : null,
        maxExperienceYears: row.max_experience_years != null ? Number(row.max_experience_years) : null,
        experienceRaw: row.experience_raw ?? null,
        opportunityType: row.opportunity_type ?? null,
        employmentType: row.employment_type ?? null,
        locationRaw: row.location_raw ?? null,
        country: row.country ?? null,
        state: row.state ?? null,
        city: row.city ?? null,
        workMode: row.work_mode ?? null,
        salaryMin: row.salary_min != null ? Number(row.salary_min) : null,
        salaryMax: row.salary_max != null ? Number(row.salary_max) : null,
        stipendAmount: row.stipend_amount != null ? Number(row.stipend_amount) : null,
        currency: row.currency ?? null,
        compensationRaw: row.compensation_raw ?? null,
        applicationDeadline: row.application_deadline ?? null,
        postingDate: row.posting_date ?? null,
        originalSourceUrl: row.original_source_url || row.official_application_url,
        officialApplicationUrl: row.official_application_url,
        sourceType: row.source_type || 'official_career_page',
        verificationStatus: 'VERIFIED',
        verificationSummary: row.verification_summary ?? null,
        verificationEvidence:
          row.verification_evidence && typeof row.verification_evidence === 'object'
            ? row.verification_evidence
            : null,
        isActive: true,
        lastDiscoveredAt: row.last_discovered_at ?? null,
        lastVerifiedAt: row.last_verified_at ?? null,
      });
    }

    fs.writeFileSync(OUT_PATH, `${JSON.stringify(normalized, null, 2)}\n`, 'utf-8');
    console.log(`✓ Synced ${normalized.length} verified active opportunities -> src/data/verifiedOpportunities.json`);
  } catch (err) {
    console.warn(
      `ℹ Live opportunity sync skipped (${err instanceof Error ? err.message : String(err)}); keeping existing snapshot.`,
    );
    if (!fs.existsSync(OUT_PATH)) {
      fs.writeFileSync(OUT_PATH, '[]\n', 'utf-8');
    }
  }
}

void main();
