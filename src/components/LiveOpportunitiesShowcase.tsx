import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveOpportunities } from '../hooks/useLiveOpportunities';
import { LiveOpportunityCard } from './LiveOpportunityCard';

/**
 * Compact editorial preview strip for Homepage displaying live verified database opportunities
 * without crowding the Hero or Company Directory experience.
 */
export function LiveOpportunitiesShowcase() {
  const navigate = useNavigate();
  const { filteredOpportunities, loading, allOpportunities } = useLiveOpportunities();
  const previewItems = filteredOpportunities.slice(0, 3);

  return (
    <section
      aria-labelledby="live-opportunities-showcase-heading"
      className="border-b border-[#C9D0B6] bg-[#EEF1DF]/65 py-12 lg:py-16 text-[#292D29]"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b border-[#C9D0B6] pb-5">
          <div>
            <div className="flex items-center gap-2 font-mono text-xs font-semibold text-[#567254]">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Source-Checked Live Feed</span>
            </div>
            <h2
              id="live-opportunities-showcase-heading"
              className="mt-2 font-display text-[clamp(1.5rem,4vw,2.35rem)] font-bold tracking-tight text-[#344B38] leading-tight"
            >
              Live Verified Opportunities
            </h2>
            <p className="mt-1.5 text-sm text-[#585E53] max-w-[64ch] leading-relaxed">
              We discover openings, verify each source trail and official destination, and send you straight to the company portal.
            </p>
          </div>

          <Link
            to="/live-opportunities"
            className="btn-sage-primary inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-sm px-4 py-2 font-mono text-xs font-semibold self-start md:self-auto"
          >
            <span>Explore Live Opportunities ({allOpportunities.length || '...'})</span>
            <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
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
              <LiveOpportunityCard
                key={opp.opportunityId}
                opportunity={opp}
                onSelect={(selected) => {
                  const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 768;
                  navigate(
                    isDesktop
                      ? `/live-opportunities?opportunity=${encodeURIComponent(selected.slug)}`
                      : `/live-opportunities/${selected.slug}`,
                  );
                }}
              />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
