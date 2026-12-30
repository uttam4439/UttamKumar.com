import { Link } from 'react-router-dom';
import { BriefcaseBusiness, Sparkles } from 'lucide-react';
import { useActiveOpportunities } from '../hooks/useActiveOpportunities';
import { ActiveOpportunityCard } from './ActiveOpportunityCard';
import { CardGridSkeleton, EmptyState } from './ui/FeedbackStates';
import { PageContainer } from './ui/PageContainer';
import { SectionHeader } from './ui/SectionHeader';
import { StatusBadge } from './ui/StatusBadge';

/**
 * Focused homepage section displaying approved, currently active opportunities
 * using the shared reusable card and unified responsive container.
 */
export function ActiveOpportunitiesShowcase() {
  const { filteredOpportunities, loading } = useActiveOpportunities();
  const previewItems = filteredOpportunities.slice(0, 4);

  return (
    <section
      aria-labelledby="active-opportunities-showcase-heading"
      className="border-b border-[#D4D9C4] bg-[#EEF0DF]/65 py-12 sm:py-16 text-[#30372F]"
    >
      <PageContainer>
        <SectionHeader
          id="active-opportunities-showcase-heading"
          eyebrow="Manually Verified Deadlines & Official Sources"
          eyebrowIcon={BriefcaseBusiness}
          title="Active Opportunities"
          badge={
            !loading && filteredOpportunities.length > 0 ? (
              <StatusBadge tone="open">{filteredOpportunities.length} open</StatusBadge>
            ) : undefined
          }
          description="Explore internships, fellowships, and hiring drives with verified source announcements and direct employer application links."
          borderBottom
          action={
            <Link
              to="/active-opportunities"
              className="btn-sage-secondary inline-flex min-h-[40px] items-center justify-center px-4 py-2 text-xs sm:text-[13px] whitespace-nowrap"
            >
              View All Active Opportunities
            </Link>
          }
        />

        <div className="mt-8">
          {loading ? (
            <CardGridSkeleton
              count={2}
              columnsClassName="grid-cols-1 md:grid-cols-2"
              heightClassName="h-[276px]"
              label="Loading active opportunities"
            />
          ) : previewItems.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
              {previewItems.map((opp) => (
                <ActiveOpportunityCard key={opp.id} opportunity={opp} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Sparkles}
              title="No active opportunities right now"
              description="Verified opportunities appear here after manual review and stay open until their closing date in Asia/Kolkata IST."
              className="py-10 sm:py-12"
              actions={
                <Link
                  to="/contact"
                  state={{ type: 'active_opportunity' }}
                  className="btn-sage-primary inline-flex min-h-[40px] items-center justify-center px-4 py-2 text-xs sm:text-[13px]"
                >
                  Submit an Opportunity
                </Link>
              }
            />
          )}
        </div>
      </PageContainer>
    </section>
  );
}
