import rawCompanies from './companies.json';
import type { Company } from '../types/company';
import { assignUniqueCompanySlugs, type CompanyWithSlug } from '../utils/companySlug';

export const ALL_COMPANIES: CompanyWithSlug<Company>[] = assignUniqueCompanySlugs(
  rawCompanies as Company[],
);
