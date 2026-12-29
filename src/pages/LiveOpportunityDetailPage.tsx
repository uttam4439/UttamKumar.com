import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight, Compass } from 'lucide-react';
import { LiveOpportunityDetail } from '../components/LiveOpportunityDetail';
import { usePageSeo } from '../hooks/usePageSeo';
import { fetchLiveOpportunityBySlugOrId } from '../services/liveOpportunitiesService';
import type { LiveOpportunity } from '../types/liveOpportunity';
import { buildStaticPageSeoData } from '../utils/seoMetadata';

export function LiveOpportunityDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();

  const [opportunity, setOpportunity] = useState<LiveOpportunity | null>(null);
  const [loading, setLoading] = useState(true);

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    document.documentElement.scrollTop = 0;
  }, [slug, loading]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    void fetchLiveOpportunityBySlugOrId(slug || '').then((res) => {
      if (cancelled) return;
      setOpportunity(res.opportunity);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const seoSpec = useMemo(() => {
    if (!opportunity) {
      return buildStaticPageSeoData({
        path: '/live-opportunities',
        name: 'Live Opportunities',
        title: 'Live Opportunity Not Found | Opportunity Finder',
        description:
          'The requested live career opportunity could not be found. Browse verified opportunities on Opportunity Finder.',
        robots: 'noindex, follow',
      });
    }

    return buildStaticPageSeoData({
      path: `/live-opportunities/${opportunity.slug}`,
      name: opportunity.opportunityTitle,
      title: `${opportunity.opportunityTitle} at ${opportunity.companyName} | Opportunity Finder`,
      description: `${opportunity.opportunityType} opening at ${opportunity.companyName} (${opportunity.location}). Source-checked link and official application details.`,
      robots: opportunity.opportunityStatus === 'Closed' ? 'noindex, follow' : 'index, follow',
    });
  }, [opportunity]);

  usePageSeo(seoSpec);

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-6 sm:py-9 text-[#292D29]">
      {/* Mobile-first intuitive back navigation + breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) {
              navigate(-1);
            } else {
              navigate('/live-opportunities');
            }
          }}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] px-3 py-1.5 font-mono text-xs font-semibold text-[#344B38] hover:border-[#789575] transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Back to Live Opportunities</span>
        </button>

        <nav aria-label="Breadcrumb" className="hidden sm:block min-w-0">
          <ol className="flex items-center gap-1 font-mono text-xs text-[#585E53]">
            <li>
              <Link to="/" className="hover:text-[#344B38] transition-colors">
                Home
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronRight className="h-3.5 w-3.5 text-[#789575]" />
            </li>
            <li>
              <Link to="/live-opportunities" className="hover:text-[#344B38] transition-colors">
                Live Opportunities
              </Link>
            </li>
            {opportunity && (
              <>
                <li aria-hidden="true">
                  <ChevronRight className="h-3.5 w-3.5 text-[#789575]" />
                </li>
                <li aria-current="page" className="font-semibold text-[#344B38] truncate max-w-[220px]">
                  {opportunity.companyName}
                </li>
              </>
            )}
          </ol>
        </nav>
      </div>

      {loading ? (
        <div className="space-y-4" aria-busy="true">
          <div className="h-36 rounded-md border border-[#C9D0B6] bg-[#F7F7EF] animate-pulse" />
          <div className="h-44 rounded-md border border-[#C9D0B6] bg-[#F7F7EF] animate-pulse" />
        </div>
      ) : opportunity ? (
        <LiveOpportunityDetail opportunity={opportunity} headingLevel="h1" />
      ) : (
        <div className="rounded-md border border-dashed border-[#A9B99B] bg-[#F7F7EF] px-6 py-16 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-sm border border-[#A9B99B] bg-[#E5E8CE] text-[#344B38]">
            <Compass className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-xl sm:text-2xl font-bold text-[#344B38]">
            Live Opportunity Not Found
          </h1>
          <p className="mt-2 text-sm text-[#585E53]">
            This listing may have expired, been unpublished, or does not match an active verified record.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/live-opportunities"
              className="btn-sage-primary inline-flex min-h-[42px] items-center gap-2 rounded-sm px-4 py-2 font-mono text-xs font-semibold"
            >
              <span>Browse Live Opportunities</span>
            </Link>
            <Link
              to="/companies"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] px-4 py-2 font-mono text-xs font-medium text-[#344B38]"
            >
              <span>Company Directory</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default LiveOpportunityDetailPage;
