export const ACTIVE_OPPORTUNITY_TYPES = [
  'Internship',
  'Full-time',
  'Part-time',
  'Contract',
  'Apprenticeship',
  'Fellowship',
  'Walk-in Drive',
  'Campus Drive',
  'Off-campus Drive',
] as const;

export type ActiveOpportunityType = (typeof ACTIVE_OPPORTUNITY_TYPES)[number];

export type CompensationStatus = 'Disclosed' | 'Not disclosed';

export type CompensationPeriod = 'monthly' | 'yearly' | 'hourly' | 'one_time';

export type ActiveOpportunityStatus = 'Pending' | 'Active' | 'Expired' | 'Rejected';

export interface ActiveOpportunity {
  id: string;
  slug: string;
  companyId: string | null;
  companySlug?: string;
  companyLogo?: string;
  title: string;
  companyName: string;
  opportunityType: ActiveOpportunityType;
  location: string;
  salaryMin: number | null;
  salaryMax: number | null;
  compensationCurrency: string;
  compensationPeriod: CompensationPeriod | null;
  compensationStatus: CompensationStatus;
  applicationStart: string | null;
  applicationEnd: string;
  sourceName: string;
  sourceUrl: string;
  applicationUrl: string;
  detailsUrl?: string | null;
  eligibilityUrl?: string | null;
  organizationUrl?: string | null;
  documentUrls?: string[] | null;
  description: string;
  eligibility: string;
  status: ActiveOpportunityStatus;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ActiveOpportunityTypeFilter = 'All' | ActiveOpportunityType;

export type ActiveCompensationFilter = 'All' | 'Disclosed' | 'Not disclosed';

export type ActiveOpportunitySortOption =
  | 'closing_soonest'
  | 'recently_approved'
  | 'organization_az';

export type ActiveDeadlineFilter = 'All' | 'Within 7 days' | 'Within 30 days';

export interface ActiveOpportunityFilters {
  query: string;
  opportunityType: ActiveOpportunityTypeFilter;
  location: string;
  compensationStatus: ActiveCompensationFilter;
  deadline?: ActiveDeadlineFilter;
}

export interface ActiveOpportunitySubmissionInput {
  companyId?: string | null;
  companyName: string;
  title: string;
  opportunityType: ActiveOpportunityType;
  location: string;
  compensationStatus: CompensationStatus;
  salaryMin?: number | null;
  salaryMax?: number | null;
  compensationCurrency?: string;
  compensationPeriod?: CompensationPeriod | null;
  applicationStart?: string | null;
  applicationEnd: string;
  sourceName: string;
  sourceUrl: string;
  applicationUrl: string;
  eligibility: string;
  description: string;
  fullName?: string;
  email: string;
}
