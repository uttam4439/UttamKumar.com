import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCheck,
  Compass,
  MapPin,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type { AiSearchResponse } from '../services/aiSearchService';
import { getCompanyPath } from '../utils/companySlug';
import { formatDisplayDate, isValidHttpUrl } from '../utils/jobValidation';
import { CompanyBadge } from './CompanyBadge';

export interface AiSearchResultsPanelProps {
  loading: boolean;
  error: string | null;
  response: AiSearchResponse | null;
  onRetry: () => void;
  onSwitchToKeyword: () => void;
  onClearAiSearch: () => void;
}

export function AiSearchResultsPanel({
  loading,
  error,
  response,
  onRetry,
  onSwitchToKeyword,
  onClearAiSearch,
}: AiSearchResultsPanelProps) {
  if (loading) {
    return (
      <div className="space-y-4" aria-live="polite" aria-busy="true">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] px-4 py-3">
          <div className="flex items-center gap-2 font-mono text-xs text-[#344B38] font-semibold">
            <Search className="h-4 w-4 shrink-0 text-[#789575] animate-pulse" aria-hidden="true" />
            <span>Running hybrid vector + full-text search across verified companies...</span>
          </div>
          <span className="font-mono text-[11px] text-[#585E53]">pgvector + FTS + RRF</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-4 animate-pulse space-y-3"
            >
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-sm bg-[#E5E8CE]" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 w-2/3 rounded bg-[#E5E8CE]" />
                  <div className="h-3 w-1/3 rounded bg-[#EEF1DF]" />
                </div>
              </div>
              <div className="h-8 rounded bg-[#EEF1DF]" />
              <div className="h-3 w-4/5 rounded bg-[#E5E8CE]" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-md border border-[#D6B265] bg-[#FBF5E6] p-5 sm:p-6"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 shrink-0 text-[#8A5A14] mt-0.5" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-base font-bold text-[#344B38]">
              AI Hybrid Search Unavailable
            </h3>
            <p className="mt-1 text-xs sm:text-sm text-[#585E53] leading-relaxed">
              {error}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onRetry}
                className="btn-sage-primary inline-flex min-h-[38px] items-center gap-1.5 rounded-sm px-4 py-2 font-mono text-xs font-bold cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                <span>Retry AI Search</span>
              </button>
              <button
                type="button"
                onClick={onSwitchToKeyword}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] px-4 py-2 font-mono text-xs font-bold text-[#344B38] hover:border-[#789575] transition-colors cursor-pointer"
              >
                <span>Use Offline Keyword Filter</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!response) {
    return null;
  }

  const { intent, meta, results } = response;

  const inferredChips: Array<{ label: string; value: string }> = [];
  if (intent.inferredIntent.country) inferredChips.push({ label: 'Country', value: intent.inferredIntent.country });
  if (intent.inferredIntent.jobRole) inferredChips.push({ label: 'Role', value: intent.inferredIntent.jobRole });
  else if (intent.inferredIntent.category) inferredChips.push({ label: 'Category', value: intent.inferredIntent.category });
  if (intent.inferredIntent.companyType) inferredChips.push({ label: 'Type', value: intent.inferredIntent.companyType });
  if (intent.inferredIntent.industry) inferredChips.push({ label: 'Sector', value: intent.inferredIntent.industry });
  if (intent.inferredIntent.workMode) inferredChips.push({ label: 'Mode', value: intent.inferredIntent.workMode });
  if (intent.inferredIntent.opportunityType) inferredChips.push({ label: 'Opportunity', value: intent.inferredIntent.opportunityType });
  if (intent.inferredIntent.experienceLevel && intent.inferredIntent.opportunityType !== 'Internship') {
    inferredChips.push({ label: 'Level', value: intent.inferredIntent.experienceLevel });
  }

  const explicitChips: Array<{ label: string; value: string }> = [];
  if (intent.explicitFilters.country) explicitChips.push({ label: 'Country', value: intent.explicitFilters.country });
  if (intent.explicitFilters.state) explicitChips.push({ label: 'State', value: intent.explicitFilters.state });
  if (intent.explicitFilters.category) explicitChips.push({ label: 'Category', value: intent.explicitFilters.category });
  if (intent.explicitFilters.industry) explicitChips.push({ label: 'Sector', value: intent.explicitFilters.industry });
  if (intent.explicitFilters.workMode) explicitChips.push({ label: 'Mode', value: intent.explicitFilters.workMode });

  return (
    <div className="space-y-4">
      {/* AI Intent Understanding & Grounding Summary */}
      <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-4 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center rounded-sm bg-[#E5E8CE] border border-[#A9B99B] px-2 py-0.5 font-mono text-[10px] font-bold text-[#344B38] uppercase">
              AI Hybrid Results
            </span>
            <p className="font-mono text-xs text-[#585E53]">
              <strong className="text-[#344B38]">{results.length}</strong>{' '}
              verified {results.length === 1 ? 'company' : 'companies'}
              {response.query ? (
                <>
                  {' '}for <span className="text-[#292D29] font-semibold">&ldquo;{response.query}&rdquo;</span>
                </>
              ) : null}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 font-mono text-[10px] text-[#585E53]">
            <span>
              {meta.searchMode === 'hybrid_rrf_vector_fts' ? 'pgvector + FTS + RRF' : 'FTS + Trigram'} · {meta.totalLatencyMs}ms
              {response.fromCache ? ' (cached)' : ''}
            </span>
            <button
              type="button"
              onClick={onClearAiSearch}
              className="font-bold text-[#344B38] hover:underline cursor-pointer"
            >
              Clear AI search
            </button>
          </div>
        </div>

        {(explicitChips.length > 0 || inferredChips.length > 0) && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#DDE2CB]">
            {explicitChips.map((chip) => (
              <span
                key={`exp-${chip.label}`}
                className="inline-flex items-center gap-1 rounded-sm border border-[#789575] bg-[#E5E8CE] px-2 py-0.5 font-mono text-[10px] text-[#344B38]"
              >
                <span className="opacity-80">Filter · {chip.label}:</span>
                <strong>{chip.value}</strong>
              </span>
            ))}
            {inferredChips.map((chip) => (
              <span
                key={`inf-${chip.label}`}
                className="inline-flex items-center gap-1 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-2 py-0.5 font-mono text-[10px] text-[#585E53]"
              >
                <span>AI · {chip.label}:</span>
                <strong className="text-[#344B38]">{chip.value}</strong>
              </span>
            ))}
          </div>
        )}

        {intent.unverifiedRequests.length > 0 && (
          <div className="rounded-sm border border-[#D6B265] bg-[#FBF5E6] px-3 py-2.5 space-y-1">
            <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#8A5A14]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Information Not Verified in Directory</span>
            </div>
            <ul className="list-disc pl-5 text-xs text-[#5B441C] space-y-0.5 leading-relaxed">
              {intent.unverifiedRequests.map((msg) => (
                <li key={msg}>{msg}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Empty Results State */}
      {results.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-[#A9B99B] bg-[#F7F7EF] px-6 py-14 text-center">
          <Compass className="h-7 w-7 text-[#567254]" aria-hidden="true" />
          <h3 className="mt-3 font-display text-lg font-bold text-[#344B38]">
            No Verified Companies Matched All Constraints
          </h3>
          <p className="mt-2 max-w-md text-xs sm:text-sm text-[#585E53] leading-relaxed">
            Try simplifying your natural-language prompt, removing restrictive dropdown filters, or switching to keyword browse.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={onClearAiSearch}
              className="btn-sage-primary inline-flex min-h-[40px] items-center gap-1.5 rounded-sm px-4 py-2 font-mono text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Search</span>
            </button>
            <button
              type="button"
              onClick={onSwitchToKeyword}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-4 py-2 font-mono text-xs font-bold text-[#344B38] hover:border-[#789575] cursor-pointer"
            >
              <span>Browse Full Directory</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {results.map(({ company, match }) => {
              const hasValidUrl = isValidHttpUrl(company.careersUrl);
              const verifiedDate = formatDisplayDate(company.lastVerified);
              return (
                <article
                  key={company.id}
                  className="company-3d-card group flex h-full flex-col justify-between p-4 sm:p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-3 min-w-0">
                        <Link to={getCompanyPath(company)} className="shrink-0">
                          <CompanyBadge company={company.name} logoUrl={company.logoUrl} size="sm" />
                        </Link>
                        <div className="min-w-0">
                          <h3 className="font-display text-base font-bold leading-snug text-[#344B38] group-hover:text-[#27392A] transition-colors break-words">
                            <Link to={getCompanyPath(company)} className="hover:underline">
                              {company.name}
                            </Link>
                          </h3>
                          <p className="mt-0.5 font-mono text-[10px] font-semibold text-[#567254] truncate">
                            {company.industry}
                          </p>
                        </div>
                      </div>
                      {company.featured && (
                        <span className="shrink-0 rounded-sm border border-[#A9B99B] bg-[#E5E8CE] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#344B38] uppercase">
                          Featured
                        </span>
                      )}
                    </div>

                    {/* Verified Why It Matched Box */}
                    <div className="mt-3 rounded-sm border border-[#DDE2CB] bg-[#EEF1DF]/85 px-3 py-2">
                      <span className="block font-mono text-[9px] font-bold uppercase tracking-wider text-[#567254]">
                        Why it matched
                      </span>
                      <p className="mt-0.5 text-xs text-[#292D29] leading-relaxed">
                        {match.primaryReason}
                      </p>
                    </div>

                    {/* Focus / Description */}
                    <p className="mt-2.5 text-xs text-[#585E53] leading-relaxed line-clamp-2">
                      {company.famousFor || company.description}
                    </p>

                    {/* Verified Categories & Technologies */}
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {(company.technologies && company.technologies.length > 0
                        ? company.technologies.slice(0, 3)
                        : company.categories.slice(0, 2)
                      ).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-xs border border-[#C9D0B6] bg-[#EEF1DF] px-2 py-0.5 font-mono text-[10px] font-medium text-[#344B38]"
                        >
                          {tag}
                        </span>
                      ))}
                      {company.workModes.slice(0, 3).map((wm) => (
                        <span
                          key={wm}
                          className="rounded-xs border border-[#DDE2CB] bg-[#F7F7EF] px-2 py-0.5 font-mono text-[10px] text-[#585E53]"
                        >
                          {wm}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Card Footer: Location, Last Verified Date, Official Career Portal */}
                  <div className="mt-4 pt-3 border-t border-[#DDE2CB] flex items-center justify-between gap-2">
                    <div className="min-w-0 font-mono text-[10px] text-[#585E53] space-y-0.5">
                      <span className="flex items-center gap-1 truncate">
                        <MapPin className="h-3 w-3 shrink-0 text-[#789575]" aria-hidden="true" />
                        <span className="truncate">{company.locations.slice(0, 2).join(' · ') || 'Global'}</span>
                      </span>
                      <span className="flex items-center gap-1 text-[#344B38] font-medium">
                        <CheckCheck className="h-3 w-3 shrink-0 text-[#567254]" aria-hidden="true" />
                        <span>Verified {verifiedDate}</span>
                      </span>
                    </div>

                    {hasValidUrl ? (
                      <a
                        href={company.careersUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-sage-primary inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-sm px-3 py-1.5 font-mono text-[11px] font-bold"
                      >
                        <span>Official Careers</span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </a>
                    ) : (
                      <Link
                        to={getCompanyPath(company)}
                        className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-3 py-1.5 font-mono text-[11px] font-bold text-[#344B38]"
                      >
                        <span>Details</span>
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          <p className="flex items-center gap-1.5 font-mono text-[11px] text-[#585E53] pt-1">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#567254]" aria-hidden="true" />
            <span>
              Opportunity Finder is a verified discovery directory, not a recruiter. Always verify active roles and eligibility on each official career portal.
            </span>
          </p>
        </>
      )}
    </div>
  );
}
