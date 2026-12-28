import rawCategories from './categoryDefinitions.json';
import type { Company } from '../types/company';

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
  const { categories, industries, workModes } = definition.matchRule;

  if (
    categories &&
    categories.some((cat) => company.categories.includes(cat as Company['categories'][number]))
  ) {
    return true;
  }

  if (industries && industries.includes(company.industry)) {
    return true;
  }

  if (
    workModes &&
    workModes.some((mode) => company.workModes.includes(mode as Company['workModes'][number]))
  ) {
    return true;
  }

  return false;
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
