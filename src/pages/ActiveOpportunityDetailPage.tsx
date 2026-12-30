import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ActiveOpportunityDetail } from '../components/ActiveOpportunityDetail';
import { usePageSeo } from '../hooks/usePageSeo';
import { fetchActiveOpportunityBySlug } from '../services/activeOpportunitiesService';
import type { ActiveOpportunity } from '../types/activeOpportunity';
import { buildStaticPageSeoData } from '../utils/seoMetadata';

export function ActiveOpportunityDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();

  const [opportunity, setOpportunity] = useState<ActiveOpportunity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    document.documentElement.scrollTop = 0;
  }, [slug, loading]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    void fetchActiveOpportunityBySlug(slug || '').then((res) => {
      if (cancelled) return;
      setOpportunity(res.opportunity);
      setError(res.error);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const seoSpec = useMemo(() => {
    if (!opportunity) {
      return buildStaticPageSeoData({
        path: '/active-opportunities',
        name: 'Active Opportunities',
        title: 'Opportunity Closed or Not Found | Opportunity Finder',
        description:
          'This opportunity has expired, is awaiting review, or could not be found. Browse active curated opportunities.',
        robots: 'noindex, follow',
      });
    }

    return buildStaticPageSeoData({
      path: `/active-opportunities/${opportunity.slug}`,
      name: opportunity.title,
      title: `${opportunity.title} — ${opportunity.companyName} | Opportunity Finder`,
      description: `${opportunity.opportunityType} at ${opportunity.companyName} (${opportunity.location}). Closes ${opportunity.applicationEnd} IST. Verified source and direct official link.`,
      robots: 'index, follow',
    });
  }, [opportunity]);

  usePageSeo(seoSpec);

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-6 sm:py-9 text-[#292D29]">
      {/* Compact Breadcrumb & Back Action */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) {
              navigate(-1);
            } else {
              navigate('/active-opportunities');
            }
          }}
          className="inline-flex min-h-[38px] items-center rounded-md border border-[#C9D0B6] bg-[#F7F7EF] px-3.5 py-1.5 text-xs font-medium text-[#344B38] hover:border-[#789575] transition-colors cursor-pointer"
        >
          Back to Active Opportunities
        </button>

        <nav aria-label="Breadcrumb" className="hidden sm:block min-w-0">
          <ol className="flex items-center gap-2 text-xs text-[#585E53]">
            <li>
              <Link to="/" className="hover:text-[#344B38]">
                Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link to="/active-opportunities" className="hover:text-[#344B38]">
                Active Opportunities
              </Link>
            </li>
            {opportunity && (
              <>
                <li aria-hidden="true">/</li>
                <li aria-current="page" className="font-medium text-[#344B38] truncate max-w-[220px]">
                  {opportunity.companyName}
                </li>
              </>
            )}
          </ol>
        </nav>
      </div>

      {loading ? (
        <div className="space-y-4" aria-busy="true">
          <div className="h-52 rounded-md border border-[#C9D0B6] bg-[#F7F7EF] animate-pulse" />
          <div className="h-44 rounded-md border border-[#C9D0B6] bg-[#F7F7EF] animate-pulse" />
        </div>
      ) : error ? (
        <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] px-6 py-12 text-center space-y-3">
          <h1 className="font-display text-xl font-bold text-[#344B38]">
            Unable to load opportunity details
          </h1>
          <p className="text-xs sm:text-sm text-[#585E53]">{error}</p>
          <Link
            to="/active-opportunities"
            className="btn-sage-primary inline-flex min-h-[40px] items-center justify-center px-5 py-2 text-xs font-medium"
          >
            Browse Active Opportunities
          </Link>
        </div>
      ) : opportunity ? (
        <ActiveOpportunityDetail opportunity={opportunity} headingLevel="h1" />
      ) : (
        <div className="rounded-md border border-dashed border-[#A9B99B] bg-[#F7F7EF] px-6 py-14 text-center">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#344B38]">
            Opportunity Expired or Unavailable
          </h1>
          <p className="mt-2 mx-auto max-w-md text-xs sm:text-sm text-[#585E53] leading-relaxed">
            This announcement is either past its closing date (Asia/Kolkata IST), pending manual approval, or removed.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/active-opportunities"
              className="btn-sage-primary inline-flex min-h-[40px] items-center justify-center px-5 py-2 text-xs font-medium"
            >
              Browse Active Opportunities
            </Link>
            <Link
              to="/companies"
              className="btn-sage-secondary inline-flex min-h-[40px] items-center justify-center px-5 py-2 text-xs font-medium"
            >
              Company Directory
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default ActiveOpportunityDetailPage;
