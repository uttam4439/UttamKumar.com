export type LiveOpportunityType =
  | 'Internship'
  | 'Full-time'
  | 'Part-time'
  | 'Contract'
  | 'Walk-in Drive'
  | 'Campus Drive'
  | 'Off-campus Drive'
  | 'Apprenticeship';

export type LiveWorkMode = 'Remote' | 'Hybrid' | 'On-site' | 'Not specified';

export type DynamicOpportunityStatus =
  | 'Upcoming'
  | 'Open'
  | 'Closing Soon'
  | 'Closed'
  | 'Needs Review';

export type DbOpportunityLifecycleStatus =
  | 'upcoming'
  | 'open'
  | 'expiring_soon'
  | 'expired'
  | 'closed'
  | 'archived';

export type CompensationType =
  | 'confirmed_in_hand'
  | 'estimated_in_hand'
  | 'stipend_confirmed'
  | 'stipend_estimated'
  | 'unpaid'
  | 'unknown';

export type CompensationPeriod = 'monthly' | 'yearly' | 'hourly' | 'one_time' | 'unknown';

export type DiscoverySourcePlatform =
  | 'Instagram'
  | 'LinkedIn'
  | 'Company Website'
  | 'Telegram'
  | 'Other';

export type CheckStageStatus = 'verified' | 'checked' | 'pending' | 'flagged' | 'unverified';

export interface LiveOpportunity {
  opportunityId: string;
  slug: string;
  companyId: string | null;
  companySlug?: string;
  companyName: string;
  companyLogo?: string;
  opportunityTitle: string;
  opportunityType: LiveOpportunityType;
  applicationStartDate: string | null;
  applicationEndDate: string | null;
  isDeadlineUnknown: boolean;
  deadlineTimezone: string;
  deadlineReviewStatus?: string;
  location: string;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  workMode: LiveWorkMode;
  compensationMin: number | null;
  compensationMax: number | null;
  compensationCurrency: string | null;
  compensationPeriod: CompensationPeriod | null;
  compensationType: CompensationType;
  originalSourcePlatform: DiscoverySourcePlatform;
  originalSourceLabel?: string;
  originalSourceUrl: string;
  officialCompanyUrl: string | null;
  applicationUrl: string;
  sourceVerificationStatus: CheckStageStatus;
  companyVerificationStatus: CheckStageStatus;
  destinationVerificationStatus: CheckStageStatus;
  verificationSummary?: string | null;
  lastVerifiedAt: string | null;
  description: string;
  eligibility: string;
  eligibleDegrees: string[];
  graduationBatches: string[];
  experienceRequirements: string | null;
  requiredSkills: string[];
  requiredDocuments: string[];
  ageRequirements: string | null;
  internshipDuration: string | null;
  responsibilities: string[];
  requirements: string[];
  interviewDate?: string | null;
  reportingTime?: string | null;
  walkInVenue?: string | null;
  discoveryDate: string | null;
  dbOpportunityStatus: DbOpportunityLifecycleStatus;
  opportunityStatus: DynamicOpportunityStatus;
  originTable: 'live_opportunities' | 'opportunities';
  detailsLoaded?: boolean;
}

export type LiveTypeFilter =
  | 'All'
  | 'Internship'
  | 'Full-time'
  | 'Part-time'
  | 'Walk-in Drive'
  | 'Campus Drive'
  | 'Off-campus Drive';

export type LiveCompensationFilter = 'All' | 'Disclosed Only' | 'Confirmed In-Hand';

export type LiveStatusFilter = 'All' | 'Open' | 'Closing Soon' | 'Upcoming' | 'Closed';

export type LiveSortOption = 'active_priority' | 'closing_soonest' | 'newest_discovered' | 'company_az';

export interface LiveOpportunityFilters {
  query: string;
  type: LiveTypeFilter;
  location: string;
  workMode: 'All' | 'Remote' | 'Hybrid' | 'On-site';
  compensation: LiveCompensationFilter;
  status: LiveStatusFilter;
}
