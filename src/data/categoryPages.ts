import rawCategories from './categoryDefinitions.json';
import type { Company } from '../types/company';
import { matchesCategoryRule } from '../utils/seoMetadata';

export interface CategoryMatchRule {
  categories?: string[];
  industries?: string[];
  workModes?: string[];
  skills?: string[];
}

export interface CategoryPageDefinition {
  slug: string;
  name: string;
  tagline: string;
  h1: string;
  seoTitle: string;
  seoDescription: string;
  intro: string;
  applicationTip: string;
  highlights: string[];
  matchRule: CategoryMatchRule;
  directoryQuery: string;
  relatedSlugs: string[];
}

export const MIN_CATEGORY_COMPANY_COUNT = 10;

export const ALL_CATEGORY_DEFINITIONS = rawCategories as CategoryPageDefinition[];

export function matchesCategoryDefinition(
  company: Company,
  definition: CategoryPageDefinition
): boolean {
  return matchesCategoryRule(company, definition.matchRule);
}

export function getCompaniesForCategory(
  companies: Company[],
  definition: CategoryPageDefinition
): Company[] {
  return companies.filter((company) => matchesCategoryDefinition(company, definition));
}

export function getPublishedCategoryPages(
  companies: Company[]
): Array<CategoryPageDefinition & { companyCount: number }> {
  return ALL_CATEGORY_DEFINITIONS.map((def) => ({
    ...def,
    companyCount: getCompaniesForCategory(companies, def).length,
  })).filter((item) => item.companyCount >= MIN_CATEGORY_COMPANY_COUNT);
}

export function findPublishedCategoryBySlug(
  companies: Company[],
  slug: string | undefined
): (CategoryPageDefinition & { companies: Company[] }) | undefined {
  if (!slug) return undefined;
  const def = ALL_CATEGORY_DEFINITIONS.find((item) => item.slug === slug);
  if (!def) return undefined;
  const matched = getCompaniesForCategory(companies, def);
  if (matched.length < MIN_CATEGORY_COMPANY_COUNT) return undefined;
  return { ...def, companies: matched };
}
