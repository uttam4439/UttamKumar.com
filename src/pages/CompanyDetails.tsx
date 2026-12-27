import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Calendar,
  CheckCheck,
  ChevronRight,
  ExternalLink,
  Flag,
  Globe,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { CompanyBadge } from '../components/CompanyBadge';
import { ALL_COMPANIES } from '../data/companiesRepository';
import { ALL_CATEGORY_DEFINITIONS } from '../data/categoryPages';
import { ALL_JOBS } from '../data/jobsRepository';
import {
  fetchCompanyVerifiedOpportunities,
  type VerifiedOpportunityRecord,
} from '../services/opportunityDiscoveryService';
import { getCompanyPath, resolveCompanyParam } from '../utils/companySlug';
import {
  buildCompanySeoData,
  extractPortalHostInfo,
  findMatchingCategoryHubs,
  isDuplicateSummary,
} from '../utils/seoMetadata';
import { formatDisplayDate, isValidHttpUrl } from '../utils/jobValidation';
import { usePageSeo } from '../hooks/usePageSeo';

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

  // Permanent client-side canonicalization for legacy /companies/COMP-XXX or mixed-case slugs
  if (resolution.needsRedirect && company) {
    return <Navigate to={getCompanyPath(company)} replace />;
  }

  if (!company) {
    return (
      <div className="mx-auto max-w-4xl px-4 sm:px-6 py-20 text-center">
        <span className="editorial-tag text-[#567254] normal-case tracking-normal font-semibold">
          Directory Lookup
        </span>
        <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#344B38]">
          Company Not Found
        </h1>
        <p className="mt-3 text-sm text-[#585E53]">
          The requested company profile does not match an entry in our verified directory.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            to="/companies"
            className="btn-sage-primary inline-flex items-center gap-2 rounded-sm px-5 py-2.5 font-mono text-xs font-bold uppercase"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Company Directory</span>
          </Link>
          <Link
            to="/categories"
            className="inline-flex items-center gap-2 rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] px-5 py-2.5 font-mono text-xs font-bold text-[#344B38] hover:border-[#789575]"
          >
            <span>Browse Career Categories</span>
          </Link>
        </div>
      </div>
    );
  }

  const hasValidCareersUrl = isValidHttpUrl(company.careersUrl);
  const portalInfo = extractPortalHostInfo(company.careersUrl);
  const matchingCategoryHubs = findMatchingCategoryHubs(company, ALL_CATEGORY_DEFINITIONS);
  const primaryCategoryHub = matchingCategoryHubs[0];
  const hasDistinctFamousFor =
    Boolean(company.famousFor?.trim()) &&
    !isDuplicateSummary(company.description, company.famousFor);
  const verifiedDisplayDate = formatDisplayDate(company.lastVerified);
  const primaryRegionsText =
    company.locations.length > 0 ? company.locations.slice(0, 3).join(', ') : 'Global';
  const workModesText =
    company.workModes.length > 0 ? company.workModes.join(', ') : 'Specified on employer portal';
  const mentionsInternships = company.categories.some((cat) =>
    cat.toLowerCase().includes('intern'),
  );

  // Sample jobs matching this company if any exist in the illustrative dataset
  const companyJobs = ALL_JOBS.filter((job) => {
    const jobComp = job.company.toLowerCase();
    const curComp = company.name.toLowerCase();
    return jobComp.includes(curComp) || curComp.includes(jobComp);
  });

  // Related companies ranked by category overlap and same industry (prioritizing niche domain matches)
  const relatedCompanies = ALL_COMPANIES.filter((c) => c.id !== company.id && !c.isSample)
    .map((c) => {
      const sharedCategories = c.categories.filter((cat) => company.categories.includes(cat)).length;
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

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 text-[#292D29]">
      {/* Accessible Semantic Breadcrumb + Quick Back Link */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <nav aria-label="Breadcrumb" className="min-w-0">
          <ol className="flex flex-wrap items-center gap-1 font-mono text-xs text-[#585E53]">
            <li>
              <Link to="/" className="hover:text-[#344B38] transition-colors">
                Home
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronRight className="h-3.5 w-3.5 text-[#789575]" />
            </li>
            <li>
              <Link to="/companies" className="hover:text-[#344B38] transition-colors">
                Companies
              </Link>
            </li>
            {primaryCategoryHub && (
              <>
                <li aria-hidden="true">
                  <ChevronRight className="h-3.5 w-3.5 text-[#789575]" />
                </li>
                <li className="min-w-0">
                  <Link
                    to={`/categories/${primaryCategoryHub.slug}`}
                    className="hover:text-[#344B38] transition-colors truncate"
                  >
                    {primaryCategoryHub.name}
                  </Link>
                </li>
              </>
            )}
            <li aria-hidden="true">
              <ChevronRight className="h-3.5 w-3.5 text-[#789575]" />
            </li>
            <li aria-current="page" className="font-bold text-[#344B38] truncate">
              {company.name}
            </li>
          </ol>
        </nav>

        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#585E53] hover:text-[#344B38] transition-colors cursor-pointer self-start sm:self-auto shrink-0"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back</span>
        </button>
      </div>

      {/* Main Company Profile Card */}
      <article className="mt-5 rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-8 shadow-xs">
        <header className="flex flex-col md:flex-row md:items-start justify-between gap-6 border-b border-[#DDE2CB] pb-6">
          <div className="flex items-start gap-4 sm:gap-5 min-w-0">
            <CompanyBadge company={company.name} logoUrl={company.logoUrl} size="lg" priority />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="editorial-tag text-[#567254] normal-case tracking-normal font-semibold">
                  {company.industry}
                </span>
                {company.featured && (
                  <span className="inline-flex items-center gap-1 rounded-sm border border-[#A9B99B] bg-[#EEF1DF] px-2 py-0.5 font-mono text-[10px] font-bold text-[#344B38] uppercase">
                    Featured Employer
                  </span>
                )}
              </div>

              <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#344B38] leading-tight break-words">
                {company.name} Careers &amp; Official Career Page
              </h1>

              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-xs text-[#585E53]">
                {portalInfo.hostname && (
                  <span className="inline-flex items-center gap-1.5 text-[#344B38] font-medium">
                    <Globe className="h-3.5 w-3.5 shrink-0 text-[#567254]" aria-hidden="true" />
                    <span>{portalInfo.hostname}</span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#789575]" aria-hidden="true" />
                  <span>{primaryRegionsText}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-[#789575]" aria-hidden="true" />
                  <span>Link verified {verifiedDisplayDate}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col items-stretch sm:items-center md:items-end gap-2.5 shrink-0">
            {hasValidCareersUrl && (
              <a
                href={company.careersUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-sage-primary inline-flex min-h-[44px] items-center justify-center gap-2 rounded-sm px-5 py-3 font-mono text-xs font-bold uppercase shadow-xs"
              >
                <span>Open Official Career Page</span>
                <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
            )}
            <Link
              to="/contact"
              state={{
                type: 'report',
                companyName: company.name,
                officialUrl: company.careersUrl,
              }}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-3.5 py-2 font-mono text-[11px] font-semibold text-[#585E53] hover:border-[#789575] hover:text-[#344B38] transition-colors"
            >
              <Flag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Report Broken Link</span>
            </Link>
          </div>
        </header>

        {/* Known For Callout — shown only when distinct from main description */}
        {hasDistinctFamousFor && (
          <div className="mt-6 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] p-4 sm:p-5">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#567254] block">
              Core Focus
            </span>
            <p className="mt-1.5 font-display text-base sm:text-lg font-bold text-[#344B38]">
              {company.famousFor}
            </p>
          </div>
        )}

        {/* Two-Column Company Overview + Verified Directory Metadata */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 border-b border-[#DDE2CB] pb-7">
          <section aria-labelledby="overview-heading" className="lg:col-span-7 space-y-5">
            <div>
              <h2 id="overview-heading" className="font-display text-lg font-bold text-[#344B38]">
                About {company.name}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#292D29]">
                {company.description}
              </p>
              <p className="mt-2.5 text-sm leading-relaxed text-[#585E53]">
                Listed in Opportunity Finder under <strong className="text-[#344B38]">{company.industry}</strong>
                {portalInfo.hostname ? (
                  <>
                    {' '}with applications hosted on its official careers portal (<span className="font-mono text-xs text-[#344B38]">{portalInfo.displayPath}</span>)
                  </>
                ) : null}
                .
                {mentionsInternships
                  ? ` This profile is categorized under internship and early-career discovery alongside full-time disciplines—check ${company.name}'s official portal for currently open programs.`
                  : ` Visit the verified employer portal above to inspect live job descriptions, eligibility requirements, and team openings.`}
              </p>
            </div>

            {/* Verified Category Hubs & Internal Links */}
            <div>
              <h2 className="font-display text-base font-bold text-[#344B38]">
                Career Categories &amp; Disciplines
              </h2>
              <p className="mt-1 text-xs text-[#585E53]">
                Explore related career hubs to compare similar companies with verified official application portals:
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {matchingCategoryHubs.map((hub) => (
                  <Link
                    key={hub.slug}
                    to={`/categories/${hub.slug}`}
                    className="inline-flex items-center gap-1 rounded-sm border border-[#A9B99B] bg-[#E5E8CE] px-3 py-1.5 font-mono text-xs font-semibold text-[#344B38] hover:border-[#344B38] hover:bg-[#DDE2CB] transition-colors"
                  >
                    <span>{hub.name}</span>
                    <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </Link>
                ))}
                {company.categories.map((cat) => (
                  <span
                    key={cat}
                    className="inline-flex items-center rounded-sm border border-[#DDE2CB] bg-[#FAFBF5] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[#585E53]"
                  >
                    {cat}
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* Verified Metadata Summary Card */}
          <aside className="lg:col-span-5 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF]/75 p-4 sm:p-5 space-y-4">
            <h2 className="font-display text-base font-bold text-[#344B38] border-b border-[#C9D0B6] pb-2.5">
              Verified Directory Details
            </h2>

            <dl className="space-y-3 text-xs">
              <div>
                <dt className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#567254]">
                  Official Careers Website
                </dt>
                <dd className="mt-1 font-mono text-xs text-[#344B38] break-all">
                  {hasValidCareersUrl ? (
                    <a
                      href={company.careersUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline hover:text-[#2F6B3F]"
                    >
                      {company.careersUrl}
                    </a>
                  ) : (
                    <span>Pending official portal verification</span>
                  )}
                </dd>
              </div>

              <div>
                <dt className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#567254]">
                  Hiring Locations Listed
                </dt>
                <dd className="mt-1.5 flex flex-wrap gap-1.5">
                  {company.locations.map((loc) => (
                    <span
                      key={loc}
                      className="rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] px-2 py-0.5 font-mono text-[11px] font-medium text-[#344B38]"
                    >
                      {loc}
                    </span>
                  ))}
                </dd>
              </div>

              <div>
                <dt className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#567254]">
                  Work Modes Supported
                </dt>
                <dd className="mt-1.5 flex flex-wrap gap-1.5">
                  {company.workModes.map((mode) => (
                    <span
                      key={mode}
                      className="rounded-sm border border-[#A9B99B] bg-[#E5E8CE] px-2 py-0.5 font-mono text-[11px] font-bold text-[#344B38]"
                    >
                      {mode}
                    </span>
                  ))}
                </dd>
              </div>

              <div className="pt-2 border-t border-[#C9D0B6] flex items-center justify-between font-mono text-[11px]">
                <span className="text-[#585E53]">Last Portal Check</span>
                <span className="inline-flex items-center gap-1 font-bold text-[#344B38]">
                  <CheckCheck className="h-3.5 w-3.5 text-[#567254]" aria-hidden="true" />
                  <span>{verifiedDisplayDate}</span>
                </span>
              </div>
            </dl>
          </aside>
        </div>

        {/* How to Apply Directly */}
        <section aria-labelledby="how-to-apply-heading" className="mt-7 border-b border-[#DDE2CB] pb-7">
          <h2 id="how-to-apply-heading" className="font-display text-lg font-bold text-[#344B38]">
            How to Apply Directly at {company.name}
          </h2>
          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div className="rounded-sm border border-[#DDE2CB] bg-[#FAFBF5] p-4">
              <span className="font-mono text-[10px] font-bold uppercase text-[#567254]">Step 01</span>
              <h3 className="mt-1 font-display text-sm font-bold text-[#344B38]">
                Visit Official Careers URL
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#585E53]">
                Open <span className="font-mono text-[#344B38]">{portalInfo.hostname || company.name}</span> directly using the button above rather than third-party middleman forms.
              </p>
            </div>
            <div className="rounded-sm border border-[#DDE2CB] bg-[#FAFBF5] p-4">
              <span className="font-mono text-[10px] font-bold uppercase text-[#567254]">Step 02</span>
              <h3 className="mt-1 font-display text-sm font-bold text-[#344B38]">
                Filter Live Portal Roles
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#585E53]">
                Check active full-time or internship roles directly inside the employer portal ({workModesText}). Live vacancy counts remain authoritative only on {company.name}&apos;s site.
              </p>
            </div>
            <div className="rounded-sm border border-[#DDE2CB] bg-[#FAFBF5] p-4">
              <span className="font-mono text-[10px] font-bold uppercase text-[#567254]">Step 03</span>
              <h3 className="mt-1 font-display text-sm font-bold text-[#344B38]">
                Verify Suspicious Links
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#585E53]">
                Received a recruiter message claiming to represent {company.name}?{' '}
                <Link to="/career-guard" className="font-semibold text-[#344B38] underline hover:text-[#567254]">
                  Run CareerGuard (Beta)
                </Link>{' '}
                before sharing documents or responding.
              </p>
            </div>
          </div>
        </section>

        {/* Verified Active Opportunities (Live Database) */}
        <section
          aria-labelledby="verified-openings-heading"
          className="mt-7 border-b border-[#DDE2CB] pb-7"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 id="verified-openings-heading" className="font-display text-lg font-bold text-[#344B38]">
                Verified Active Opportunities at {company.name}
              </h2>
              <p className="mt-1 text-xs text-[#585E53]">
                {openingsLoading
                  ? 'Checking currently verified openings...'
                  : verifiedOpenings.length > 0
                    ? `${verifiedOpenings.length} active verified ${verifiedOpenings.length === 1 ? 'opening' : 'openings'} linked directly to official application portals.`
                    : 'Career page available — no active opening is currently indexed directly here; check the official careers link above for live roles.'}
              </p>
            </div>
          </div>

          {!openingsLoading && verifiedOpenings.length > 0 && (
            <div className="mt-4 space-y-3">
              {verifiedOpenings.map((opp) => {
                const applyUrl = isValidHttpUrl(opp.officialApplicationUrl)
                  ? opp.officialApplicationUrl
                  : hasValidCareersUrl
                    ? company.careersUrl
                    : '';
                const locationText =
                  opp.locationRaw ||
                  [opp.city, opp.country].filter(Boolean).join(', ') ||
                  'Listed on portal';

                return (
                  <div
                    key={opp.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-sm border border-[#C9D0B6] bg-[#FAFBF5] p-4 transition-colors hover:border-[#789575]"
                  >
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display font-bold text-sm sm:text-base text-[#344B38]">
                        {opp.title}
                      </h3>
                      <p className="mt-1 font-mono text-[11px] text-[#585E53]">
                        {[
                          locationText,
                          opp.workMode,
                          opp.opportunityType || opp.experienceLevel,
                          opp.compensationRaw,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      {opp.requiredSkills && opp.requiredSkills.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {opp.requiredSkills.slice(0, 6).map((skill) => (
                            <span
                              key={skill}
                              className="rounded-sm border border-[#DCE1C4] bg-[#EEF1DF] px-2 py-0.5 font-mono text-[10px] text-[#344B38]"
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {applyUrl && (
                      <a
                        href={applyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-sage-primary inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-sm px-4 py-2 font-mono text-xs font-bold"
                      >
                        <span>Apply Directly</span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Sample / Reference Opportunities (if matched in sample dataset) */}
        {companyJobs.length > 0 && (
          <section className="mt-7 border-b border-[#DDE2CB] pb-7">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-[#344B38]">
                  Reference Opportunity Examples
                </h2>
                <p className="mt-1 text-xs text-[#585E53]">
                  Illustrative directory entries—confirm live openings directly on {company.name}&apos;s official career website.
                </p>
              </div>
              {hasValidCareersUrl && (
                <a
                  href={company.careersUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#344B38] hover:underline shrink-0"
                >
                  <span>View Official Career Portal</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>

            <div className="mt-4 space-y-3">
              {companyJobs.map((job) => (
                <div
                  key={job.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF]/60 p-4 transition-colors hover:border-[#789575]"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display font-bold text-base text-[#344B38]">
                        <Link to={`/jobs/${job.id}`} className="hover:underline">
                          {job.role}
                        </Link>
                      </h3>
                      {job.isSample && (
                        <span className="rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#585E53]">
                          Sample Template
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-[#585E53]">
                      <span>{job.location}</span>
                      <span>{job.workMode}</span>
                      <span>{job.experience}</span>
                    </div>
                  </div>
                  <Link
                    to={`/jobs/${job.id}`}
                    className="inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-sm border border-[#A9B99B] bg-[#F7F7EF] px-3.5 py-1.5 font-mono text-xs font-bold text-[#344B38] hover:border-[#344B38]"
                  >
                    <span>View Details</span>
                  </Link>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Independent Directory Disclosure */}
        <section className="mt-7 rounded-sm border border-[#A9B99B] bg-[#E5E8CE]/80 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 text-[#344B38] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs leading-relaxed text-[#292D29]">
              <p className="font-bold text-[#344B38]">
                Independent Career Discovery Directory — Zero Application Fees
              </p>
              <p className="mt-1 text-[#585E53]">
                Opportunity Finder is an independent discovery directory and is not the employer, hiring representative, or recruitment agency for {company.name}. Trademarks and company names belong to their respective owners. Always apply at <strong className="text-[#344B38]">₹0</strong> directly on the official employer portal.
              </p>
            </div>
          </div>
        </section>
      </article>

      {/* Related Companies */}
      {relatedCompanies.length > 0 && (
        <section className="mt-10">
          <div className="flex items-center justify-between gap-4 border-b border-[#C9D0B6] pb-3">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[#567254]" aria-hidden="true" />
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#344B38]">
                Similar Verified Companies
              </h2>
            </div>
            <Link
              to="/companies"
              className="font-mono text-xs font-bold text-[#344B38] hover:underline shrink-0"
            >
              Browse All {ALL_COMPANIES.length} Companies
            </Link>
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {relatedCompanies.map((rel) => (
              <Link
                key={rel.id}
                to={getCompanyPath(rel)}
                className="group flex flex-col justify-between rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-4 transition-all hover:-translate-y-0.5 hover:border-[#789575] hover:shadow-xs"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <CompanyBadge company={rel.name} logoUrl={rel.logoUrl} size="sm" />
                    <div className="min-w-0">
                      <h3 className="font-display text-sm font-bold text-[#344B38] group-hover:underline truncate">
                        {rel.name}
                      </h3>
                      <p className="font-mono text-[10px] text-[#567254] truncate">
                        {rel.industry}
                      </p>
                    </div>
                  </div>
                  <p className="mt-2.5 text-xs text-[#585E53] line-clamp-2 leading-relaxed">
                    {rel.famousFor || rel.description}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[#DDE2CB] pt-2 font-mono text-[10px] font-bold text-[#567254]">
                  <span>View Careers Profile</span>
                  <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default CompanyDetails;
