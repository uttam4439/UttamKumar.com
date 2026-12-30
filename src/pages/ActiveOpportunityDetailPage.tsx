import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Clock3 } from 'lucide-react';
import { ActiveOpportunityDetail } from '../components/ActiveOpportunityDetail';
import { EmptyState } from '../components/ui/FeedbackStates';
import { PageContainer } from '../components/ui/PageContainer';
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
    <PageContainer className="pt-6 pb-16 text-[#30372F]">
      {/* Breadcrumb & Back Action */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) {
              navigate(-1);
            } else {
              navigate('/active-opportunities');
            }
          }}
          className="btn-sage-secondary inline-flex min-h-[40px] items-center gap-1.5 px-3.5 py-2 text-xs"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-[#567254]" aria-hidden="true" />
          <span>Back to Active Opportunities</span>
        </button>

        <nav aria-label="Breadcrumb" className="hidden sm:block min-w-0">
          <ol className="flex items-center gap-2 text-xs text-[#585E53]">
            <li>
              <Link to="/" className="hover:text-[#354B3B] transition-colors">
                Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link to="/active-opportunities" className="hover:text-[#354B3B] transition-colors">
                Active Opportunities
              </Link>
            </li>
            {opportunity && (
              <>
                <li aria-hidden="true">/</li>
                <li aria-current="page" className="font-semibold text-[#354B3B] truncate max-w-[260px]">
                  {opportunity.companyName}
                </li>
              </>
            )}
          </ol>
        </nav>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" aria-busy="true" aria-label="Loading opportunity details">
          <div className="lg:col-span-12 h-40 rounded-xl border border-[#D4D9C4] bg-[#F8F8F0] animate-pulse motion-reduce:animate-none" />
          <div className="lg:col-span-8 h-72 rounded-xl border border-[#D4D9C4] bg-[#F8F8F0] animate-pulse motion-reduce:animate-none" />
          <div className="lg:col-span-4 h-72 rounded-xl border border-[#D4D9C4] bg-[#F8F8F0] animate-pulse motion-reduce:animate-none" />
        </div>
      ) : error ? (
        <EmptyState
          icon={AlertCircle}
          title="Unable to load opportunity details"
          description={error}
          actions={
            <Link
              to="/active-opportunities"
              className="btn-sage-primary inline-flex min-h-[44px] items-center justify-center px-5 py-2.5 text-sm"
            >
              Browse Active Opportunities
            </Link>
          }
        />
      ) : opportunity ? (
        <ActiveOpportunityDetail opportunity={opportunity} headingLevel="h1" />
      ) : (
        <EmptyState
          icon={Clock3}
          title="Applications closed or unavailable"
          description="This opportunity is either past its closing date in Asia/Kolkata IST, pending manual verification, or unavailable."
          actions={
            <>
              <Link
                to="/active-opportunities"
                className="btn-sage-primary inline-flex min-h-[44px] items-center justify-center px-5 py-2.5 text-sm"
              >
                Browse Active Opportunities
              </Link>
              <Link
                to="/companies"
                className="btn-sage-secondary inline-flex min-h-[44px] items-center justify-center px-5 py-2.5 text-sm"
              >
                Company Directory
              </Link>
            </>
          }
        />
      )}
    </PageContainer>
  );
}

export default ActiveOpportunityDetailPage;
