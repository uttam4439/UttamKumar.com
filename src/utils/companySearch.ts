import type { Company } from '../types/company';
import { resolveCompanyParam } from './companySlug';

/**
 * Performs case-insensitive search filtering across all curated company metadata fields.
 */
export function searchCompanies(companies: Company[], rawQuery: string): Company[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return companies;

  const terms = query.split(/\s+/).filter(Boolean);

  return companies.filter((company) => {
    const searchableContent = [
      company.name,
      company.slug ?? '',
      company.description,
      company.famousFor ?? '',
      company.industry,
      ...company.categories,
      ...company.locations,
      ...company.workModes,
    ]
      .join(' ')
      .toLowerCase();

    return terms.every((term) => searchableContent.includes(term));
  });
}

/**
 * Finds a single company by either its canonical slug or legacy ID (case-insensitive).
 */
export function findCompanyById(companies: Company[], idOrSlug?: string): Company | undefined {
  return resolveCompanyParam(companies, idOrSlug).company;
}
