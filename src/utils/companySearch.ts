import type { Company } from '../types/company';

/**
 * Searches companies by matching all whitespace-separated query tokens against
 * company name, industry, categories, description, and locations.
 */
export function searchCompanies(companies: Company[], rawQuery: string): Company[] {
  const normalizedQuery = rawQuery.trim().toLowerCase();
  if (!normalizedQuery) return companies;

  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);

  return companies.filter((company) => {
    const searchableCorpus = [
      company.name,
      company.industry,
      company.description,
      company.famousFor || '',
      ...company.categories,
      ...company.locations,
      ...company.workModes,
    ]
      .join(' ')
      .toLowerCase();

    return tokens.every((token) => searchableCorpus.includes(token));
  });
}

/**
 * Finds a single company by its unique ID (case-insensitive).
 */
export function findCompanyById(companies: Company[], id?: string): Company | undefined {
  if (!id) return undefined;
  const target = id.trim().toLowerCase();
  return companies.find((c) => c.id.toLowerCase() === target);
}
