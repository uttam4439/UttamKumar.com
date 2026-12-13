import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  Briefcase,
  Calendar,
  CheckCheck,
  ExternalLink,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { CompanyBadge } from '../components/CompanyBadge';
import { ALL_COMPANIES } from '../data/companiesRepository';
import { ALL_JOBS } from '../data/jobsRepository';
import { findCompanyById } from '../utils/companySearch';
import { formatDisplayDate, isValidHttpUrl } from '../utils/jobValidation';
import { usePageSeo } from '../hooks/usePageSeo';

export function CompanyDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const company = findCompanyById(ALL_COMPANIES, id);

  const handleBackToDirectory = () => {
    if (window.history.state && typeof window.history.state.idx === 'number' && window.history.state.idx > 0) {
      navigate(-1);
    } else {
      navigate('/companies');
    }
  };

  const locStr = company?.locations?.slice(0, 3).join(', ') || 'India & Global';
  const companyDesc = company
    ? `Direct official career portal and verification details for ${company.name} (${locStr}). ${company.famousFor || company.description || 'Apply directly on the official employer portal.'}`
    : 'The requested company ID could not be located in our verified directory.';

  usePageSeo({
    title: company
      ? `${company.name} Careers & Official Career Portal — Opportunity Finder`
      : 'Company Not Found — Opportunity Finder',
    description: companyDesc.slice(0, 160),
    canonicalPath: company ? `/companies/${company.id}` : '/companies',
    robots: company ? 'index, follow' : 'noindex, follow',
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [company]);

  if (!company) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6 text-[#F1F0E9]">
        <span className="editorial-tag text-[#85877D] normal-case tracking-normal font-semibold">
          Directory Status • Not Found
        </span>
        <h1 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold text-[#F1F0E9]">
          Company Not Found
        </h1>
        <p className="mt-2 text-xs text-[#B1B3A9] sm:text-sm">
          The requested company ID could not be located in our verified directory.
        </p>
        <Link
          to="/companies"
          className="mt-6 inline-flex items-center gap-2 rounded-sm bg-[#C7FF43] px-5 py-2.5 font-mono text-xs font-bold text-[#111310] hover:scale-[1.02] transition-transform"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Back to Company Directory</span>
        </Link>
      </div>
    );
  }

  const hasValidCareersUrl = isValidHttpUrl(company.careersUrl);

  // Find any collected opportunities for this company
  const companyJobs = ALL_JOBS.filter((job) => {
    const jobComp = job.company.toLowerCase();
    const curComp = company.name.toLowerCase();
    return jobComp.includes(curComp) || curComp.includes(jobComp);
  });

  // Related companies in the same industry
  const relatedCompanies = ALL_COMPANIES.filter(
    (c) => c.id !== company.id && c.industry === company.industry
  ).slice(0, 3);

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 text-[#F1F0E9]">
      {/* Breadcrumb / Back Link */}
      <button
        type="button"
        onClick={handleBackToDirectory}
        className="group inline-flex min-h-[36px] items-center gap-1.5 font-mono text-xs font-semibold text-[#85877D] transition-colors hover:text-[#C7FF43] cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:-translate-x-1" aria-hidden="true" />
        <span>Back to Companies</span>
      </button>

      {/* Main Company Card */}
      <article className="mt-6 rounded-sm border border-[#2B2E27] bg-[#181A16] p-5 sm:p-7 md:p-9 shadow-xl">
        {/* Header Section */}
        <div className="flex flex-col gap-6 border-b border-[#2B2E27] pb-8 md:flex-row md:items-start md:justify-between">
          <div className="flex items-start gap-4 sm:gap-5 min-w-0">
            <CompanyBadge company={company.name} logoUrl={company.logoUrl} size="lg" />
            <div className="min-w-0">
              <span className="editorial-tag text-[#C7FF43] block normal-case tracking-normal font-semibold">
                {company.industry}
              </span>
              <h1 className="mt-1 font-display text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-[#F1F0E9] break-words">
                {company.name}
              </h1>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#2B2E27] bg-[#111310] px-2.5 py-1 font-mono text-[11px] text-[#C7FF43]">
                  <CheckCheck className="h-3.5 w-3.5 shrink-0 text-[#C7FF43]" />
                  <span>Official Careers Portal Verified</span>
                </span>
                {company.featured && (
                  <span className="inline-flex items-center gap-1 rounded-sm border border-[#C7FF43]/30 bg-[#C7FF43]/10 px-2.5 py-1 font-mono text-[11px] font-bold text-[#C7FF43]">
                    <Sparkles className="h-3 w-3 shrink-0" />
                    <span>Featured Employer</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Primary Action Button */}
          <div className="flex w-full md:w-auto shrink-0 flex-col gap-2">
            {hasValidCareersUrl ? (
              <a
                href={company.careersUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] w-full md:w-auto items-center justify-center gap-2 rounded-sm bg-[#C7FF43] px-6 py-3 font-mono text-xs font-bold text-[#111310] transition-all hover:scale-[1.02] active:scale-95 shadow-md text-center"
              >
                <span>Explore Official Career Portal</span>
                <ArrowUpRight className="h-4 w-4 shrink-0" />
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="min-h-[44px] w-full md:w-auto rounded-sm border border-[#2B2E27] bg-[#111310] px-6 py-3 font-mono text-xs font-bold text-[#85877D]"
              >
                Career Link Pending
              </button>
            )}
            <span className="text-center font-mono text-[10px] text-[#85877D]">
              Direct to official corporate portal
            </span>
            <Link
              to="/contact"
              state={{
                type: 'report',
                companyName: company.name,
                officialUrl: company.careersUrl,
              }}
              className="text-center font-mono text-[10px] text-[#85877D] underline decoration-[#2B2E27] hover:text-[#C7FF43] transition-colors"
            >
              Report broken or outdated link
            </Link>
          </div>
        </div>

        {/* Famous For Spotlight */}
        <div className="mt-6 rounded-sm border border-[#2B2E27] bg-[#111310] p-4 sm:p-5">
          <span className="editorial-tag text-[#C7FF43] normal-case tracking-normal font-semibold">
            What This Company Is Famous For
          </span>
          <p className="mt-2 text-sm sm:text-base font-medium leading-relaxed text-[#F1F0E9]">
            {company.famousFor || company.description}
          </p>
        </div>

        {/* Company Overview & Description */}
        <div className="mt-8 border-b border-[#2B2E27] pb-8">
          <h2 className="editorial-tag text-[#85877D] normal-case tracking-normal font-semibold">
            About the Organization
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#B1B3A9]">
            {company.description}
          </p>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-sm border border-[#2B2E27] bg-[#111310] p-3.5">
              <span className="flex items-center gap-1.5 font-mono text-[10px] text-[#85877D]">
                <MapPin className="h-3.5 w-3.5 text-[#C7FF43]" />
                Office &amp; Portal Regions
              </span>
              <p className="mt-1 font-mono text-xs font-semibold text-[#F1F0E9]">
                {company.locations.join(' • ')}
              </p>
            </div>

            <div className="rounded-sm border border-[#2B2E27] bg-[#111310] p-3.5">
              <span className="flex items-center gap-1.5 font-mono text-[10px] text-[#85877D]">
                <Briefcase className="h-3.5 w-3.5 text-[#C7FF43]" />
                Work Modes
              </span>
              <p className="mt-1 font-mono text-xs font-semibold text-[#F1F0E9]">
                {company.workModes.join(' / ')}
              </p>
            </div>

            <div className="rounded-sm border border-[#2B2E27] bg-[#111310] p-3.5">
              <span className="flex items-center gap-1.5 font-mono text-[10px] text-[#85877D]">
                <Calendar className="h-3.5 w-3.5 text-[#C7FF43]" />
                Last Checked
              </span>
              <p className="mt-1 font-mono text-xs font-semibold text-[#F1F0E9]">
                {formatDisplayDate(company.lastVerified)}
              </p>
            </div>
          </div>
        </div>

        {/* Functional Domains / Categories */}
        <div className="mt-8 border-b border-[#2B2E27] pb-8">
          <h2 className="editorial-tag text-[#85877D] normal-case tracking-normal font-semibold">
            Career Disciplines &amp; Specialties
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {company.categories.map((cat) => (
              <Link
                key={cat}
                to={`/companies?category=${encodeURIComponent(cat)}`}
                className="rounded-sm border border-[#2B2E27] bg-[#20231D] px-3 py-1 font-mono text-xs text-[#B1B3A9] transition-colors hover:border-[#C7FF43] hover:text-[#C7FF43]"
              >
                {cat}
              </Link>
            ))}
          </div>
        </div>

        {/* Available Opportunities Section */}
        <div className="mt-8">
          <div className="flex items-center justify-between">
            <div>
              <span className="editorial-tag text-[#85877D] normal-case tracking-normal font-semibold">
                Available Opportunities
              </span>
              <h2 className="mt-1 font-display text-lg sm:text-xl font-bold text-[#F1F0E9]">
                Opportunities at {company.name}
              </h2>
            </div>
            {hasValidCareersUrl && (
              <a
                href={company.careersUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex items-center gap-1 font-mono text-xs text-[#C7FF43] hover:underline"
              >
                <span>All Live Portal Openings</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          {companyJobs.length > 0 ? (
            <div className="mt-4 space-y-3">
              {companyJobs.map((job) => (
                <div
                  key={job.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-sm border border-[#2B2E27] bg-[#111310] p-4 transition-all hover:border-[#85877D]"
                >
                  <div>
                    <h3 className="font-display font-bold text-base text-[#F1F0E9]">
                      <Link to={`/jobs/${job.id}`} className="hover:text-[#C7FF43] hover:underline">
                        {job.role}
                      </Link>
                    </h3>
                    <div className="mt-1 flex flex-wrap gap-2 font-mono text-[11px] text-[#85877D]">
                      <span>{job.jobType}</span>
                      <span>•</span>
                      <span>{job.experience}</span>
                      <span>•</span>
                      <span>{job.location}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      to={`/jobs/${job.id}`}
                      className="rounded-sm border border-[#2B2E27] bg-[#181A16] px-3 py-1.5 font-mono text-xs text-[#F1F0E9] hover:border-[#85877D]"
                    >
                      View Details
                    </Link>
                    <a
                      href={job.applicationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-sm bg-[#C7FF43] px-3.5 py-1.5 font-mono text-xs font-bold text-[#111310] hover:scale-[1.02] transition-transform"
                    >
                      <span>Apply</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-4 rounded-sm border border-[#2B2E27] bg-[#111310] p-6 text-center sm:text-left sm:flex sm:items-center sm:justify-between gap-6">
              <div>
                <h3 className="font-display font-bold text-base text-[#F1F0E9]">
                  Official Corporate Career Portal
                </h3>
                <p className="mt-1 text-xs text-[#B1B3A9] max-w-xl leading-relaxed">
                  Opportunity Finder links directly to {company.name}&rsquo;s official careers portal rather than scraping unverified listings. Visit their verified portal to check whether current roles, internships, or graduate openings are available.
                </p>
              </div>

              {hasValidCareersUrl && (
                <a
                  href={company.careersUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 sm:mt-0 shrink-0 inline-flex items-center justify-center gap-2 rounded-sm bg-[#C7FF43] px-5 py-2.5 font-mono text-xs font-bold text-[#111310] hover:scale-[1.02] transition-transform"
                >
                  <span>Explore on Official Portal</span>
                  <ArrowUpRight className="h-4 w-4 shrink-0" />
                </a>
              )}
            </div>
          )}
        </div>

        {/* Opportunity Finder Direct Apply Guarantee */}
        <div className="mt-8 rounded-sm border border-[#2B2E27] bg-[#111310] p-4 sm:p-5 flex items-start gap-3.5">
          <ShieldCheck className="h-5 w-5 shrink-0 text-[#C7FF43] mt-0.5" />
          <div className="min-w-0 text-xs text-[#B1B3A9] leading-relaxed">
            <span className="font-bold text-[#F1F0E9] block font-mono">
              Discovery Directory Charter &amp; Link Integrity
            </span>
            Opportunity Finder is an independent discovery directory, not a recruitment agency. We do not charge application fees, collect resumes, or guarantee hiring availability. Clicking &ldquo;Explore Official Career Portal&rdquo; takes you straight to {company.name}&rsquo;s official careers domain (last checked {formatDisplayDate(company.lastVerified)}). Notice an outdated link?{' '}
            <Link
              to="/contact"
              state={{
                type: 'report',
                companyName: company.name,
                officialUrl: company.careersUrl,
              }}
              className="text-[#C7FF43] underline hover:text-[#D4FF6B]"
            >
              Report it here
            </Link>
            .
          </div>
        </div>
      </article>

      {/* Related Companies in Same Industry */}
      {relatedCompanies.length > 0 && (
        <div className="mt-12">
          <span className="editorial-tag text-[#85877D] normal-case tracking-normal font-semibold">
            Explore Similar Organizations
          </span>
          <h2 className="mt-1 font-display text-xl font-bold text-[#F1F0E9]">
            More Companies in {company.industry}
          </h2>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {relatedCompanies.map((rel) => (
              <Link
                key={rel.id}
                to={`/companies/${rel.id}`}
                className="group flex flex-col justify-between rounded-sm border border-[#2B2E27] bg-[#181A16] p-4 transition-all hover:border-[#85877D] hover:-translate-y-0.5"
              >
                <div>
                  <div className="flex items-center gap-3">
                    <CompanyBadge company={rel.name} logoUrl={rel.logoUrl} size="sm" />
                    <div className="min-w-0">
                      <h3 className="font-display font-bold text-sm text-[#F1F0E9] group-hover:text-[#C7FF43] transition-colors truncate">
                        {rel.name}
                      </h3>
                      <span className="text-[10px] text-[#85877D] block truncate font-mono">
                        {rel.locations.slice(0, 2).join(' • ')}
                      </span>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-[#B1B3A9] line-clamp-2 leading-relaxed">
                    {rel.famousFor || rel.description}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[#2B2E27] pt-2 font-mono text-[10px] text-[#C7FF43]">
                  <span>View Company</span>
                  <ArrowUpRight className="h-3 w-3 shrink-0" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
export default CompanyDetails;
