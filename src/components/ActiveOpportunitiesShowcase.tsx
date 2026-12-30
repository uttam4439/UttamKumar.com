import { Link } from 'react-router-dom';
import { useActiveOpportunities } from '../hooks/useActiveOpportunities';
import { ActiveOpportunityCard } from './ActiveOpportunityCard';

/**
 * Focused homepage section displaying approved, currently active opportunities
 * without crowding the Hero or mixing into the permanent Company Directory.
 */
export function ActiveOpportunitiesShowcase() {
  const { filteredOpportunities, loading } = useActiveOpportunities();
  const previewItems = filteredOpportunities.slice(0, 3);

  return (
    <section
      aria-labelledby="active-opportunities-showcase-heading"
      className="border-b border-[#C9D0B6] bg-[#EEF1DF]/65 py-12 lg:py-16 text-[#292D29]"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b border-[#C9D0B6] pb-5">
          <div>
            <span className="text-xs font-semibold text-[#567254]">
              Manually Reviewed · Direct Links
            </span>
            <h2
              id="active-opportunities-showcase-heading"
              className="mt-2 font-display text-[clamp(1.5rem,4vw,2.35rem)] font-bold tracking-tight text-[#344B38] leading-tight"
            >
              Active Opportunities
            </h2>
            <p className="mt-1.5 text-sm text-[#585E53] max-w-[62ch] leading-relaxed">
              Curated internships and job announcements with verified source links and automatic closing-date expiration.
            </p>
          </div>

          <Link
            to="/active-opportunities"
            className="btn-sage-secondary inline-flex min-h-[40px] shrink-0 items-center justify-center px-4 py-2 text-xs sm:text-sm font-medium self-start md:self-auto"
          >
            View All Active Opportunities
            {filteredOpportunities.length > 0 ? ` (${filteredOpportunities.length})` : ''}
          </Link>
        </div>

        {loading ? (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4" aria-busy="true">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-56 rounded-md border border-[#C9D0B6] bg-[#F7F7EF]/70 animate-pulse"
              />
            ))}
          </div>
        ) : previewItems.length > 0 ? (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            {previewItems.map((opp) => (
              <ActiveOpportunityCard key={opp.id} opportunity={opp} />
            ))}
          </div>
        ) : (
          <div className="mt-6 rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="font-display text-base font-bold text-[#344B38]">
                No currently active announcements published
              </p>
              <p className="mt-1 text-xs sm:text-sm text-[#585E53]">
                New opportunities appear here after source review and before their closing date passes.
              </p>
            </div>
            <Link
              to="/contact"
              state={{ type: 'submit' }}
              className="btn-sage-primary inline-flex min-h-[40px] shrink-0 items-center justify-center px-4 py-2 text-xs sm:text-sm font-medium"
            >
              Submit an Opportunity
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
