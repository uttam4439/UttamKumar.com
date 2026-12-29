import { ALL_COMPANIES } from '../data/companiesRepository';
import type { CareerCategory, Company, WorkMode } from '../types/company';
import { findCompanyById } from '../utils/companySearch';
import { getSupabaseStatus, postgrestFetch } from './supabaseClient';

interface SupabaseCompanyRow {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  description: string;
  famous_for: string | null;
  industry: string;
  categories: string[];
  careers_url: string;
  locations: string[];
  work_modes: string[];
  is_hiring_checked: boolean;
  featured: boolean;
  is_sample: boolean;
  last_verified_at: string;
}

const COMPANIES_UI_SELECT_COLS =
  'id,name,slug,logo_url,description,famous_for,industry,categories,careers_url,locations,work_modes,is_hiring_checked,featured,is_sample,last_verified_at';

function mapRowToCompany(row: SupabaseCompanyRow): Company {
  return {
    id: row.id,
    name: row.name,
    logoUrl: row.logo_url ?? undefined,
    description: row.description,
    famousFor: row.famous_for ?? undefined,
    industry: row.industry,
    categories: (row.categories || []) as CareerCategory[],
    careersUrl: row.careers_url,
    locations: row.locations || [],
    workModes: (row.work_modes || ['Hybrid']) as WorkMode[],
    lastVerified: row.last_verified_at,
    isHiringChecked: row.is_hiring_checked,
    featured: row.featured,
    isSample: row.is_sample,
  };
}

export interface FetchCompaniesResult {
  companies: Company[];
  source: 'supabase' | 'fallback';
  error?: Error;
}

/**
 * Fetches all verified companies from Supabase.
 * If Supabase is unconfigured, offline, or returns an error,
 * transparently falls back to the local verified repository (companies.json).
 */
export async function fetchCompanies(): Promise<FetchCompaniesResult> {
  const status = getSupabaseStatus();

  if (!status.isConfigured) {
    return {
      companies: ALL_COMPANIES,
      source: 'fallback',
    };
  }

  const { data, error } = await postgrestFetch<SupabaseCompanyRow[]>(
    `/companies?select=${COMPANIES_UI_SELECT_COLS}&order=featured.desc,last_verified_at.desc`
  );

  if (error || !data || data.length === 0) {
    return {
      companies: ALL_COMPANIES,
      source: 'fallback',
      error: error ?? undefined,
    };
  }

  return {
    companies: data.map(mapRowToCompany),
    source: 'supabase',
  };
}

/**
 * Fetches a single company by ID from Supabase with static fallback.
 */
export async function fetchCompanyById(id: string): Promise<{ company: Company | undefined; source: 'supabase' | 'fallback' }> {
  const status = getSupabaseStatus();

  if (!status.isConfigured) {
    return {
      company: findCompanyById(ALL_COMPANIES, id),
      source: 'fallback',
    };
  }

  const { data, error } = await postgrestFetch<SupabaseCompanyRow[]>(
    `/companies?select=${COMPANIES_UI_SELECT_COLS}&id=eq.${encodeURIComponent(id)}&limit=1`
  );

  if (error || !data || data.length === 0) {
    return {
      company: findCompanyById(ALL_COMPANIES, id),
      source: 'fallback',
    };
  }

  return {
    company: mapRowToCompany(data[0]),
    source: 'supabase',
  };
}
