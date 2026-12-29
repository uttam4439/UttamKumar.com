import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Building2 } from 'lucide-react';
import { getCompanyPath } from '../utils/companySlug';
import { CompanyBadge } from './CompanyBadge';

export interface ShowcaseCompany {
  id: string;
  slug?: string;
  name: string;
  metric: string;
  tagline: string;
  logoUrl: string;
}

interface SlidingCompanyShowcaseProps {
  companies: ShowcaseCompany[];
}

/**
 * Smooth, responsive horizontal sliding showcase for verified employers.
 * Supports continuous auto-glide across all viewports (320px to 1440px+),
 * pauses on hover/focus/touch, and supports native horizontal swipe/scroll.
 */
export function SlidingCompanyShowcase({ companies }: SlidingCompanyShowcaseProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const virtualScrollRef = useRef(0);
  const resumeTimerRef = useRef<number | null>(null);
  const [isPaused, setIsPaused] = useState(false);

  const pauseTemporarily = useCallback((durationMs = 2400) => {
    setIsPaused(true);
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
    }
    resumeTimerRef.current = window.setTimeout(() => {
      const el = trackRef.current;
      if (el) {
        virtualScrollRef.current = el.scrollLeft;
      }
      setIsPaused(false);
    }, durationMs);
  }, []);

  useEffect(() => {
    return () => {
      if (resumeTimerRef.current !== null) {
        window.clearTimeout(resumeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el || companies.length === 0) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || isPaused) return;

    virtualScrollRef.current = el.scrollLeft;
    let frameId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(now - lastTime, 64);
      lastTime = now;

      const node = trackRef.current;
      if (!node) return;

      const halfWidth = node.scrollWidth / 2;
      if (halfWidth > 0) {
        virtualScrollRef.current += (dt * 28) / 1000;
        if (virtualScrollRef.current >= halfWidth) {
          virtualScrollRef.current -= halfWidth;
        }
        node.scrollLeft = virtualScrollRef.current;
      }

      frameId = window.requestAnimationFrame(step);
    };

    frameId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frameId);
  }, [companies.length, isPaused]);

  const handleNativeScroll = () => {
    const el = trackRef.current;
    if (!el) return;
    virtualScrollRef.current = el.scrollLeft;
  };

  return (
    <div
      className="mt-12 sm:mt-14 w-full max-w-5xl min-w-0 border-t border-[#C9D0B6] pt-8 hero-cta-reveal text-left"
      role="region"
      aria-label="Underrated Market Giants sliding showcase"
    >
      {/* Showcase Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4 mb-4">
        <div className="flex items-start sm:items-center gap-2 min-w-0">
          <Building2 className="h-4 w-4 text-[#567254] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
          <h2 className="font-mono text-[11px] sm:text-xs font-semibold uppercase tracking-[0.06em] sm:tracking-[0.1em] text-[#344B38] leading-snug text-balance">
            <span className="inline-block">Underrated Market Giants</span>{' '}
            <span className="text-[#585E53]" aria-hidden="true">•</span>{' '}
            <span className="inline-block text-[#585E53]">Millions of Daily Users</span>
          </h2>
        </div>

        <Link
          to="/companies"
          className="inline-flex min-h-[36px] items-center gap-1 font-mono text-xs font-semibold text-[#344B38] hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <span>Explore All Verified Employers</span>
          <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
        </Link>
      </div>

      {/* Sliding Track Viewport with Edge Vignettes */}
      <div
        className="relative w-full overflow-hidden"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => {
          const el = trackRef.current;
          if (el) virtualScrollRef.current = el.scrollLeft;
          setIsPaused(false);
        }}
        onFocusCapture={() => setIsPaused(true)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            const el = trackRef.current;
            if (el) virtualScrollRef.current = el.scrollLeft;
            setIsPaused(false);
          }
        }}
        onTouchStart={() => pauseTemporarily(3200)}
        onWheel={() => pauseTemporarily(2500)}
      >
        {/* Left & Right Smooth Fade Overlays */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-5 sm:w-10 bg-gradient-to-r from-[#E5E8CE] to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-5 sm:w-10 bg-gradient-to-l from-[#E5E8CE] to-transparent"
        />

        <div
          ref={trackRef}
          onScroll={handleNativeScroll}
          className="flex gap-3 sm:gap-3.5 overflow-x-auto scrollbar-none py-1 px-1"
        >
          {[0, 1].map((dupIndex) =>
            companies.map((company) => {
              const isClone = dupIndex === 1;
              return (
                <Link
                  key={`${dupIndex}-${company.id}`}
                  to={getCompanyPath(company)}
                  aria-hidden={isClone ? 'true' : undefined}
                  tabIndex={isClone ? -1 : undefined}
                  className="group w-[232px] min-[375px]:w-[250px] sm:w-[272px] shrink-0 flex flex-col justify-between rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#789575] hover:shadow-md"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CompanyBadge company={company.name} logoUrl={company.logoUrl} size="sm" priority />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <h3 className="font-display text-xs font-bold text-[#344B38] group-hover:text-[#27392A] transition-colors truncate">
                          {company.name}
                        </h3>
                        <ArrowUpRight
                          className="h-3.5 w-3.5 shrink-0 text-[#777D72] opacity-80 transition-all group-hover:opacity-100 group-hover:text-[#344B38] group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                          aria-hidden="true"
                        />
                      </div>
                      <span className="font-mono text-[10px] font-bold text-[#567254] block truncate mt-0.5">
                        {company.metric}
                      </span>
                    </div>
                  </div>
                  <span className="mt-2.5 font-mono text-[9.5px] text-[#585E53] block truncate border-t border-[#DDE2CB] pt-2">
                    {company.tagline}
                  </span>
                </Link>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
