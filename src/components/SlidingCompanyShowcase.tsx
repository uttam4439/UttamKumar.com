import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4 mb-4">
        <div className="min-w-0">
          <h2 className="text-xs sm:text-sm font-semibold text-[#344B38] leading-snug text-balance">
            <span>Underrated Market Giants</span>{' '}
            <span className="font-normal text-[#585E53]">· Millions of daily users</span>
          </h2>
        </div>

        <Link
          to="/companies"
          className="inline-flex min-h-[32px] items-center text-xs sm:text-sm font-medium text-[#344B38] underline decoration-[#A9B99B] underline-offset-4 hover:decoration-[#344B38] whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          View all employers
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
                  className="group w-[232px] min-[375px]:w-[250px] sm:w-[272px] shrink-0 flex flex-col justify-between rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-3.5 transition-colors hover:border-[#789575]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CompanyBadge company={company.name} logoUrl={company.logoUrl} size="sm" priority />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-xs font-bold text-[#344B38] group-hover:text-[#27392A] transition-colors truncate">
                        {company.name}
                      </h3>
                      <span className="text-[11px] font-medium text-[#567254] block truncate mt-0.5">
                        {company.metric}
                      </span>
                    </div>
                  </div>
                  <span className="mt-2.5 text-[11px] text-[#585E53] block truncate border-t border-[#DDE2CB] pt-2">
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
