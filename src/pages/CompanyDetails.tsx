import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronRight,
  ExternalLink,
  Flag,
  ShieldCheck,
} from 'lucide-react';
import { CompanyBadge } from '../components/CompanyBadge';
import { PageContainer } from '../components/ui/PageContainer';
import { StatusBadge } from '../components/ui/StatusBadge';
import { ALL_COMPANIES } from '../data/companiesRepository';
import { ALL_CATEGORY_DEFINITIONS } from '../data/categoryPages';
import {
  ALL_VERIFIED_OPPORTUNITIES,
  getVerifiedOpportunityPath,
  resolveOpportunityParam,
} from '../data/verifiedOpportunitiesRepository';
import { getCompanyPath, resolveCompanyParam } from '../utils/companySlug';
import {
  buildCompanySeoData,
  extractConciseCompanyOverview,
  extractPortalHostInfo,
  filterRelevantCategoryHubs,
} from '../utils/seoMetadata';
import { formatDisplayDate, isValidHttpUrl } from '../utils/jobValidation';
import { usePageSeo } from '../hooks/usePageSeo';
import {
  fetchCompanyVerifiedOpportunities,
  type VerifiedOpportunityRecord,
} from '../services/opportunityDiscoveryService';

export function CompanyDetails() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();

  const resolution = useMemo(() => resolveCompanyParam(ALL_COMPANIES, slug), [slug]);
  const company = resolution.company;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [slug]);

  const seoSpec = useMemo(() => {
    if (!company) {
      return {
        title: 'Company Not Found | Opportunity Finder',
        description:
          'The requested company career profile could not be found. Browse verified company career portals on Opportunity Finder.',
        canonicalPath: '/companies',
        robots: 'noindex, follow',
      };
    }
    return buildCompanySeoData(company, ALL_CATEGORY_DEFINITIONS);
  }, [company]);

  usePageSeo(seoSpec);

  const [verifiedOpenings, setVerifiedOpenings] = useState<VerifiedOpportunityRecord[]>([]);
  const [openingsLoading, setOpeningsLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!company?.id || resolution.needsRedirect) {
      setVerifiedOpenings([]);
      return;
    }
    setOpeningsLoading(true);
    void fetchCompanyVerifiedOpportunities(company.id).then(({ opportunities }) => {
      if (!cancelled) {
        setVerifiedOpenings(opportunities);
        setOpeningsLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [company?.id, resolution.needsRedirect]);

  // Permanent client-side canonicalization for legacy /companies/COMP-XXX or suffixed slugs
  if (resolution.needsRedirect && company) {
    return <Navigate to={getCompanyPath(company)} replace />;
  }

  if (!company) {
    return (
      <div className="of-container py-16 text-center text-[#30372F]">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#354B3B]">
          Company Not Found
        </h1>
        <p className="mt-2.5 text-sm text-[#585E53]">
          The requested company profile does not match an entry in our directory.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to="/companies"
            className="btn-sage-primary inline-flex min-h-[42px] items-center gap-2 px-4 py-2 text-xs sm:text-sm"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Companies</span>
          </Link>
          <Link
            to="/categories"
            className="btn-sage-secondary inline-flex min-h-[42px] items-center gap-2 px-4 py-2 text-xs sm:text-sm"
          >
            <span>Browse Categories</span>
          </Link>
        </div>
      </div>
    );
  }

  const hasValidCareersUrl = isValidHttpUrl(company.careersUrl);
  const portalInfo = extractPortalHostInfo(company.careersUrl);
  const relevantCategoryHubs = filterRelevantCategoryHubs(company, ALL_CATEGORY_DEFINITIONS, 5);
  const primaryDiscipline =
    relevantCategoryHubs[0]?.name || company.categories[0] || company.industry;
  const conciseOverview = extractConciseCompanyOverview(company);
  const verifiedDisplayDate = company.lastVerified
    ? formatDisplayDate(company.lastVerified)
    : '';

  // Related companies ranked by category overlap and same industry
  const relatedCompanies = ALL_COMPANIES.filter((c) => c.id !== company.id && !c.isSample)
    .map((c) => {
      const sharedCategories = c.categories.filter((cat) =>
        company.categories.includes(cat),
      ).length;
      const sameIndustryBonus = c.industry === company.industry ? 2 : 0;
      const specialtyBonus = c.categories.some(
        (cat) => cat !== 'Software Development' && company.categories.includes(cat),
      )
        ? 2
        : 0;
      const score = sharedCategories * 3 + sameIndustryBonus + specialtyBonus;
      return { company: c, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((entry) => entry.company);

  const infoItems = [
    company.industry ? { label: 'Industry', value: company.industry } : null,
    company.locations.length > 0
      ? { label: 'Hiring Locations', value: company.locations.join(' · ') }
      : null,
    company.workModes.length > 0
      ? { label: 'Work Modes', value: company.workModes.join(' · ') }
      : null,
    hasValidCareersUrl
      ? {
          label: 'Official Website',
          value: portalInfo.displayPath || portalInfo.hostname,
          href: company.careersUrl,
        }
      : null,
  ].filter(Boolean) as Array<{ label: string; value: string; href?: string }>;

  return (
    <PageContainer className="py-8 sm:py-10 text-[#30372F]">
      {/* Breadcrumb & Back Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Breadcrumb" className="min-w-0">
          <ol className="flex flex-wrap items-center gap-1 text-xs text-[#585E53]">
            <li>
              <Link to="/" className="hover:text-[#354B3B] transition-colors">
                Home
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronRight className="h-3.5 w-3.5 text-[#789575]" />
            </li>
            <li>
              <Link to="/companies" className="hover:text-[#354B3B] transition-colors">
                Companies
              </Link>
            </li>
            {relevantCategoryHubs[0] && (
              <>
                <li aria-hidden="true">
                  <ChevronRight className="h-3.5 w-3.5 text-[#789575]" />
                </li>
                <li className="min-w-0">
                  <Link
                    to={`/categories/${relevantCategoryHubs[0].slug}`}
                    className="hover:text-[#354B3B] transition-colors truncate"
                  >
                    {relevantCategoryHubs[0].name}
                  </Link>
                </li>
              </>
            )}
            <li aria-hidden="true">
              <ChevronRight className="h-3.5 w-3.5 text-[#789575]" />
            </li>
            <li aria-current="page" className="font-semibold text-[#354B3B] truncate">
              {company.name}
            </li>
          </ol>
        </nav>

        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#585E53] hover:text-[#354B3B] transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back</span>
        </button>
      </div>

      {/* Main Consolidated Company Profile Surface */}
      <article className="of-surface mt-4 p-5 sm:p-8 space-y-6">
        {/* A. Compact Company Header */}
        <header className="flex flex-col md:flex-row md:items-start justify-between gap-5 border-b border-[#E4E7D4] pb-6">
          <div className="flex items-start gap-4 min-w-0 flex-1">
            <CompanyBadge company={company.name} logoUrl={company.logoUrl} size="lg" priority />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#567254]">
                {primaryDiscipline}
              </p>

              <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#354B3B] leading-tight break-words">
                {company.name}
              </h1>

              {verifiedDisplayDate && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <StatusBadge tone="verified" icon={ShieldCheck}>
                    Verified {verifiedDisplayDate}
                  </StatusBadge>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col items-stretch sm:items-center md:items-end gap-2.5 shrink-0">
            {hasValidCareersUrl && (
              <a
                href={company.careersUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-sage-primary inline-flex min-h-[44px] items-center justify-center gap-2 px-5 py-2 text-xs sm:text-sm"
              >
                <span>Visit Official Careers Page</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-85" aria-hidden="true" />
              </a>
            )}
            <Link
              to="/contact"
              state={{
                type: 'report',
                companyName: company.name,
                officialUrl: company.careersUrl,
              }}
              className="btn-sage-secondary inline-flex min-h-[38px] items-center justify-center gap-1.5 px-3.5 py-2 text-xs text-[#585E53]"
            >
              <Flag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Report an Issue</span>
            </Link>
          </div>
        </header>

        {/* B. Company Overview */}
        {conciseOverview && (
          <section aria-labelledby="overview-heading">
            <h2 id="overview-heading" className="text-xs font-semibold text-[#567254]">
              Company Overview
            </h2>
            <p className="mt-1.5 max-w-[70ch] text-sm sm:text-[15px] leading-relaxed text-[#30372F]">
              {conciseOverview}
            </p>
          </section>
        )}

        {/* C. Company Information Grid */}
        {infoItems.length > 0 && (
          <section aria-labelledby="company-info-heading" className="border-y border-[#E4E7D4] py-5">
            <h2 id="company-info-heading" className="sr-only">
              Company Information
            </h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {infoItems.map((item) => (
                <div key={item.label} className="rounded-lg border border-[#E2E6CF] bg-[#EEF0DF]/55 p-3.5 min-w-0">
                  <dt className="text-[11.5px] font-semibold text-[#567254]">
                    {item.label}
                  </dt>
                  <dd className="mt-1 text-xs sm:text-[13px] font-medium text-[#30372F] break-words leading-snug">
                    {item.href ? (
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#354B3B] underline underline-offset-2 hover:text-[#27392A] break-all"
                      >
                        <span>{item.value}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                    ) : (
                      item.value
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {/* D. Career Opportunities */}
        <section aria-labelledby="opportunities-heading">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="opportunities-heading" className="font-display text-lg font-bold text-[#354B3B]">
              Career Opportunities
            </h2>
            {!openingsLoading && verifiedOpenings.length > 0 && (
              <span className="text-xs font-medium text-[#567254]">
                {verifiedOpenings.length} verified active{' '}
                {verifiedOpenings.length === 1 ? 'opening' : 'openings'}
              </span>
            )}
          </div>

          {openingsLoading ? (
            <p className="mt-3 text-xs text-[#585E53]">
              Checking verified active opportunities...
            </p>
          ) : verifiedOpenings.length > 0 ? (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {verifiedOpenings.map((opp) => {
                const applyUrl = isValidHttpUrl(opp.officialApplicationUrl)
                  ? opp.officialApplicationUrl
                  : hasValidCareersUrl
                    ? company.careersUrl
                    : '';
                const locationText =
                  opp.locationRaw ||
                  [opp.city, opp.country].filter(Boolean).join(', ') ||
                  'Location specified on portal';
                const experienceText = opp.experienceRaw || opp.experienceLevel;
                const canonicalOpp = resolveOpportunityParam(
                  opp.id,
                  ALL_VERIFIED_OPPORTUNITIES,
                ).opportunity;
                const detailPath = canonicalOpp ? getVerifiedOpportunityPath(canonicalOpp) : null;

                return (
                  <div
                    key={opp.id}
                    className="of-card-interactive flex flex-col justify-between gap-3 p-4 bg-[#FCFBF7]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display text-sm sm:text-[15px] font-semibold text-[#354B3B] leading-snug break-words">
                          {detailPath ? (
                            <Link to={detailPath} className="hover:underline underline-offset-4">
                              {opp.title}
                            </Link>
                          ) : (
                            opp.title
                          )}
                        </h3>
                        <StatusBadge tone="verified">Verified</StatusBadge>
                      </div>

                      <p className="mt-1.5 text-xs text-[#585E53] leading-relaxed">
                        {[locationText, opp.workMode, opp.opportunityType, experienceText]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>

                    {(detailPath || applyUrl) && (
                      <div className="flex items-center justify-end gap-2 pt-1">
                        {detailPath && (
                          <Link
                            to={detailPath}
                            className="btn-sage-secondary inline-flex min-h-[36px] items-center justify-center px-3 py-1.5 text-xs"
                          >
                            View Details
                          </Link>
                        )}
                        {applyUrl && (
                          <a
                            href={applyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-sage-primary inline-flex min-h-[36px] items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs"
                          >
                            <span>Apply</span>
                            <ExternalLink className="h-3 w-3 shrink-0 opacity-85" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#D4D9C4] bg-[#EEF0DF]/65 px-4 py-4">
              <p className="text-sm text-[#585E53]">
                No verified active opportunities currently available.
              </p>
              {hasValidCareersUrl && (
                <a
                  href={company.careersUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-sage-secondary inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs"
                >
                  <span>Visit Official Careers Page</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
                </a>
              )}
            </div>
          )}
        </section>

        {/* E. Related Categories */}
        {relevantCategoryHubs.length > 0 && (
          <section aria-labelledby="related-categories-heading" className="border-t border-[#E4E7D4] pt-5">
            <h2 id="related-categories-heading" className="text-xs font-semibold text-[#567254]">
              Related Categories
            </h2>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {relevantCategoryHubs.map((hub) => (
                <Link
                  key={hub.slug}
                  to={`/categories/${hub.slug}`}
                  className="of-chip px-3 py-1.5 text-xs"
                >
                  <span>{hub.name}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Independent Directory Notice */}
        <p className="border-t border-[#E4E7D4] pt-4 text-xs text-[#585E53]">
          Opportunity Finder is an independent discovery directory, not the employer or recruitment agency for {company.name}. Apply directly on the employer portal with zero application fees.
        </p>
      </article>

      {/* Compact Similar Companies Discovery Strip */}
      {relatedCompanies.length > 0 && (
        <section aria-labelledby="similar-companies-heading" className="mt-8">
          <div className="flex items-center justify-between gap-4 border-b border-[#D4D9C4] pb-2.5">
            <h2 id="similar-companies-heading" className="font-display text-base sm:text-lg font-bold text-[#354B3B]">
              Similar Companies
            </h2>
            <Link
              to="/companies"
              className="btn-tertiary text-xs shrink-0"
            >
              View all companies
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {relatedCompanies.map((rel) => {
              const relSummary = extractConciseCompanyOverview(rel);
              return (
                <Link
                  key={rel.id}
                  to={getCompanyPath(rel)}
                  className="of-card-interactive group flex flex-col justify-between p-4"
                >
                  <div>
                    <div className="flex items-center gap-2.5">
                      <CompanyBadge company={rel.name} logoUrl={rel.logoUrl} size="sm" />
                      <div className="min-w-0">
                        <h3 className="font-display text-sm font-bold text-[#354B3B] group-hover:underline underline-offset-4 truncate">
                          {rel.name}
                        </h3>
                        <p className="text-xs text-[#567254] truncate">
                          {rel.industry}
                        </p>
                      </div>
                    </div>
                    {relSummary && (
                      <p className="mt-2.5 text-xs text-[#585E53] line-clamp-2 leading-relaxed">
                        {relSummary}
                      </p>
                    )}
                  </div>

                  <div className="mt-3 border-t border-[#E4E7D4] pt-2 text-xs font-semibold text-[#567254] group-hover:text-[#354B3B]">
                    View profile
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </PageContainer>
  );
}

export default CompanyDetails;
