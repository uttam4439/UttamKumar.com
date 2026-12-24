import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowRight, ArrowUpRight, Search, X } from 'lucide-react';
import { ALL_COMPANIES } from '../data/companiesRepository';
import { getCompanyPath, resolveCompanyParam } from '../utils/companySlug';
import { extractLocationHierarchy, parseLocation } from '../utils/locationUtils';
import { FEATURE_FLAGS } from '../config/features';
import { CompanyBadge } from './CompanyBadge';
import { SelectDropdown } from './SelectDropdown';
import { SlidingCompanyShowcase } from './SlidingCompanyShowcase';

const SEARCH_SUGGESTIONS = [
  { label: 'iOS & Swift', q: 'iOS Development' },
  { label: 'AI & Machine Learning', q: 'Artificial Intelligence & Machine Learning' },
  { label: 'UI/UX Design', q: 'UI/UX Design' },
  { label: 'Cloud & DevOps', q: 'Cloud & DevOps' },
  { label: 'Internships', q: 'Internships' },
  { label: 'Freshers', q: 'Graduate & Fresher Opportunities' },
];

interface UnderratedGiant {
  id: string;
  name: string;
  metric: string;
  tagline: string;
  logoUrl: string;
}

const LEFT_FLANK_COMPANIES: UnderratedGiant[] = [
  {
    id: 'COMP-052',
    name: 'JioStar',
    metric: '500M+ Viewers',
    tagline: 'JioCinema + Disney Star Streaming',
    logoUrl: '/logos/jiostar.png',
  },
  {
    id: 'COMP-051',
    name: 'Green Gold TV',
    metric: '100M+ Kids & Fans',
    tagline: 'Chhota Bheem & Animation Studio',
    logoUrl: '/logos/greengold.png',
  },
  {
    id: 'COMP-053',
    name: 'MapmyIndia',
    metric: 'Powers ISRO & Apple Maps',
    tagline: 'DeepTech Geospatial & Telematics',
    logoUrl: '/logos/mapmyindia.png',
  },
];

const RIGHT_FLANK_COMPANIES: UnderratedGiant[] = [
  {
    id: 'COMP-054',
    name: 'Pocket FM',
    metric: '130M+ Listeners',
    tagline: 'Global Serialized Audio Drama',
    logoUrl: '/logos/pocketfm.png',
  },
  {
    id: 'COMP-019',
    name: 'PhonePe',
    metric: '500M+ UPI Users',
    tagline: 'Digital Payments & Fintech Giant',
    logoUrl: '/logos/phonepe.png',
  },
  {
    id: 'COMP-023',
    name: 'Swiggy',
    metric: '100M+ Customers',
    tagline: 'Food & Instamart Quick Commerce',
    logoUrl: '/logos/swiggy.png',
  },
];

const ALL_UNDERRATED_GIANTS: UnderratedGiant[] = [
  ...LEFT_FLANK_COMPANIES,
  ...RIGHT_FLANK_COMPANIES,
  {
    id: 'COMP-056',
    name: 'Kuku FM',
    metric: '50M+ Vernacular Listeners',
    tagline: 'Regional Audiobooks & Podcasts',
    logoUrl: '/logos/kukufm.png',
  },
  {
    id: 'COMP-058',
    name: 'Stage OTT',
    metric: 'Millions of Subscribers',
    tagline: 'Dialect-First Regional Streaming',
    logoUrl: '/logos/stage.png',
  },
];

export function Hero() {
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState('All');
  const [aiSearchMode, setAiSearchMode] = useState<boolean>(FEATURE_FLAGS.AI_SEARCH);
  const [mouseOffset, setMouseOffset] = useState({ x: 0, y: 0 });
  const navigate = useNavigate();

  const locationHierarchy = useMemo(() => extractLocationHierarchy(ALL_COMPANIES), []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (FEATURE_FLAGS.AI_SEARCH && aiSearchMode && query.trim()) params.set('mode', 'ai');

    if (location === 'Remote') {
      params.set('workMode', 'Remote');
    } else if (location.startsWith('country:')) {
      params.set('country', location.slice('country:'.length));
    } else if (location.startsWith('state:')) {
      const stateVal = location.slice('state:'.length);
      const parsed = parseLocation(stateVal);
      if (parsed.country) params.set('country', parsed.country);
      params.set('state', stateVal);
    } else if (location !== 'All') {
      params.set('location', location);
    }

    navigate(`/companies${params.toString() ? `?${params.toString()}` : ''}`);
  };

  const handleSuggestionClick = (keyword: string) => {
    navigate(`/companies?category=${encodeURIComponent(keyword)}`);
  };

  const handleScrollToHowItWorks = () => {
    const el = document.getElementById('how-it-works');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width - 0.5;
    const normY = (e.clientY - rect.top) / rect.height - 0.5;
    setMouseOffset({ x: normX, y: normY });
  };

  const handleMouseLeave = () => {
    setMouseOffset({ x: 0, y: 0 });
  };

  const renderFlankCard = (
    company: UnderratedGiant,
    tiltDeg: number,
    index: number,
  ) => (
    <div className="relative flex flex-col items-center">
      {/* Subtle 3D Hanging Pin & Thread Anchor */}
      <div className="flex flex-col items-center pointer-events-none select-none -mb-px z-10" aria-hidden="true">
        <span className="h-2 w-2 rounded-full border border-[#567254] bg-[#F7F7EF] shadow-xs" />
        <span className="h-2.5 w-px bg-[#8CA17E]" />
      </div>

      <Link
        to={(() => {
          const matched = resolveCompanyParam(ALL_COMPANIES, company.id).company;
          return matched ? getCompanyPath(matched) : getCompanyPath(company);
        })()}
        style={
          {
            '--hang-tilt': `${tiltDeg}deg`,
            '--hang-tilt-alt': `${tiltDeg > 0 ? tiltDeg - 1.1 : tiltDeg + 1.1}deg`,
            '--hang-delay': `${index * 0.45}s`,
            '--hang-duration': `${5.8 + (index % 3) * 0.7}s`,
            '--sheen-delay': `${index * 1.15}s`,
            '--sparkle-delay': `${index * 0.4}s`,
          } as React.CSSProperties
        }
        className="hero-hanging-card group flex items-start gap-3 rounded-md p-3.5 w-56 2xl:w-64"
      >
        <CompanyBadge company={company.name} logoUrl={company.logoUrl} size="sm" priority />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1">
            <span className="font-display text-xs font-bold text-[#344B38] group-hover:text-[#27392A] transition-colors truncate">
              {company.name}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <ArrowUpRight className="h-3.5 w-3.5 text-[#777D72] transition-transform duration-200 group-hover:text-[#344B38] group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
          </div>
          <span className="font-mono text-[10.5px] font-bold text-[#567254] block mt-0.5 truncate tracking-tight">
            {company.metric}
          </span>
          <p className="font-mono text-[9.5px] text-[#585E53] truncate mt-0.5 leading-relaxed">
            {company.tagline}
          </p>
        </div>
      </Link>
    </div>
  );

  return (
    <section
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative border-b border-[#C9D0B6] bg-[#E5E8CE] pt-5 pb-9 sm:pt-12 sm:pb-16 lg:pt-16 lg:pb-20 overflow-hidden"
    >
      {/* Subtle editorial grid backdrop */}
      <div className="editorial-grid pointer-events-none absolute inset-0 opacity-60" />

      {/* Subtle Desktop Flank 3D Hanging Cards (xl+) */}
      <div
        className="pointer-events-auto absolute left-3 xl:left-6 2xl:left-12 top-10 2xl:top-14 z-20 hidden xl:block"
        style={{
          transform: `translate3d(${mouseOffset.x * -10}px, ${mouseOffset.y * -8}px, 0)`,
          transition: 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div className="flex items-center justify-center gap-1.5 px-1 mb-1">
          <span className="font-mono text-[9px] font-bold text-[#585E53] uppercase tracking-wider">
            High Impact • 100M+ Scale
          </span>
        </div>
        {renderFlankCard(LEFT_FLANK_COMPANIES[0], -1.2, 0)}
      </div>

      <div
        className="pointer-events-auto absolute left-10 xl:left-14 2xl:left-24 top-[14.5rem] 2xl:top-[16.5rem] z-20 hidden xl:block"
        style={{
          transform: `translate3d(${mouseOffset.x * -14}px, ${mouseOffset.y * -10}px, 0)`,
          transition: 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {renderFlankCard(LEFT_FLANK_COMPANIES[1], 0.9, 1)}
      </div>

      <div
        className="pointer-events-auto absolute left-4 xl:left-8 2xl:left-16 top-[25.5rem] 2xl:top-[27.5rem] z-20 hidden xl:block"
        style={{
          transform: `translate3d(${mouseOffset.x * -8}px, ${mouseOffset.y * -6}px, 0)`,
          transition: 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {renderFlankCard(LEFT_FLANK_COMPANIES[2], -0.8, 2)}
      </div>

      <div
        className="pointer-events-auto absolute right-3 xl:right-6 2xl:right-12 top-10 2xl:top-14 z-20 hidden xl:block"
        style={{
          transform: `translate3d(${mouseOffset.x * 10}px, ${mouseOffset.y * -8}px, 0)`,
          transition: 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div className="flex items-center justify-center gap-1.5 px-1 mb-1">
          <span className="font-mono text-[9px] font-bold text-[#585E53] uppercase tracking-wider">
            Underrated Market Giants
          </span>
        </div>
        {renderFlankCard(RIGHT_FLANK_COMPANIES[0], 1.2, 3)}
      </div>

      <div
        className="pointer-events-auto absolute right-10 xl:right-14 2xl:right-24 top-[15rem] 2xl:top-[17rem] z-20 hidden xl:block"
        style={{
          transform: `translate3d(${mouseOffset.x * 14}px, ${mouseOffset.y * -10}px, 0)`,
          transition: 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {renderFlankCard(RIGHT_FLANK_COMPANIES[1], -0.9, 4)}
      </div>

      <div
        className="pointer-events-auto absolute right-4 xl:right-8 2xl:right-16 top-[26rem] 2xl:top-[28rem] z-20 hidden xl:block"
        style={{
          transform: `translate3d(${mouseOffset.x * 8}px, ${mouseOffset.y * -6}px, 0)`,
          transition: 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {renderFlankCard(RIGHT_FLANK_COMPANIES[2], 0.8, 5)}
      </div>

      <div className="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 flex flex-col items-center text-center">

        {/* Campaign Identification Pill */}
        <div className="inline-flex max-w-full items-center justify-center gap-2 rounded-sm border border-[#A9B99B] bg-[#F7F7EF] px-3 sm:px-4 py-1 sm:py-1.5 shadow-xs text-center">
          <span className="font-mono text-[10.5px] sm:text-[11px] font-semibold tracking-[0.04em] sm:tracking-[0.08em] text-[#344B38] leading-snug whitespace-nowrap">
            <span className="sm:hidden">100% Free • Direct Career Portals</span>
            <span className="hidden sm:inline">Verified Open Career Initiative • 100% Free Access</span>
          </span>
        </div>

        {/* 1. MAIN HERO: PAY ₹ 0 TO GET A JOB (Display Motif) */}
        <div
          aria-label="Pay 0 rupees to get a job"
          className="mt-4 sm:mt-10 flex flex-col items-center select-none w-full"
        >
          <span className="font-display font-bold uppercase tracking-tight sm:tracking-[-0.03em] text-[#344B38] text-[clamp(2rem,8.5vw,4.25rem)] leading-none mb-1 sm:mb-4 md:mb-5 hero-subhead-reveal">
            PAY
          </span>

          <span className="flex items-baseline justify-center tracking-tight">
            <span className="font-display font-bold text-[#789575] text-[clamp(4.4rem,16vw,10.5rem)] leading-[0.85] tracking-[-0.02em] mr-1.5 sm:mr-3 md:mr-4 hero-rupee-reveal">
              ₹
            </span>
            <span className="font-display font-bold text-[#344B38] text-[clamp(8rem,31vw,17rem)] leading-[0.84] tracking-[-0.05em] hero-monument-reveal">
              0
            </span>
          </span>

          <span className="font-display font-bold uppercase tracking-tight sm:tracking-[-0.03em] text-[#344B38] text-[clamp(1.9rem,7.5vw,4.25rem)] leading-none mt-1.5 sm:mt-5 md:mt-6 hero-subhead-reveal">
            TO GET A JOB
          </span>
        </div>

        {/* 2. BRAND MESSAGE & PRIMARY H1 */}
        <div className="mt-4 sm:mt-10 max-w-2xl text-center hero-message-reveal px-1 sm:px-0">
          <h1 className="font-display text-[clamp(1.125rem,4.6vw,1.875rem)] font-bold uppercase tracking-[-0.015em] leading-[1.2] text-[#567254] text-balance">
            <span className="inline-block">I FIND OPPORTUNITIES.</span>{' '}
            <span className="inline-block text-[#344B38]">YOU JUST APPLY.</span>
          </h1>
          <p className="mt-2 sm:mt-4 text-[13px] sm:text-[clamp(0.95rem,2vw,1.125rem)] leading-[1.5] text-[#292D29] max-w-[54ch] mx-auto text-pretty">
            <span className="sm:hidden">
              {ALL_COMPANIES.length} verified company career pages. Direct links. Zero fees.
            </span>
            <span className="hidden sm:inline">
              Opportunity Finder helps job seekers discover {ALL_COMPANIES.length}+ verified company career pages and apply directly through official company websites. No middlemen. No application fees.
            </span>
          </p>
        </div>

        {/* 3. CALL TO ACTION BUTTONS */}
        <div className="mt-5 sm:mt-10 grid grid-cols-[1.35fr_1fr] sm:flex sm:flex-row items-stretch sm:items-center justify-center gap-2.5 sm:gap-4 w-full max-w-md hero-cta-reveal">
          <Link
            to="/companies"
            className="btn-sage-primary group inline-flex min-h-[44px] sm:min-h-[48px] items-center justify-center gap-1.5 sm:gap-2 rounded-sm px-3.5 sm:px-7 font-mono text-[11.5px] sm:text-sm font-bold whitespace-nowrap shrink-0"
          >
            <span className="sm:hidden">Explore All</span>
            <span className="hidden sm:inline">Explore Opportunities</span>
            <ArrowUpRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>

          <button
            type="button"
            onClick={handleScrollToHowItWorks}
            className="inline-flex min-h-[44px] sm:min-h-[48px] items-center justify-center gap-1.5 sm:gap-2 rounded-sm border border-[#A9B99B] bg-[#F7F7EF] px-3 sm:px-7 font-mono text-[11.5px] sm:text-sm font-bold text-[#344B38] hover:border-[#344B38] hover:bg-[#EEF1DF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>How It Works</span>
            <ArrowDown className="h-3.5 w-3.5 shrink-0 text-[#567254]" />
          </button>
        </div>

        {/* 4. Tactile Search Console */}
        <form onSubmit={handleSearch} className="mt-5 sm:mt-10 w-full max-w-3xl hero-cta-reveal">
          <div className="flex flex-col sm:flex-row items-stretch gap-2 rounded-sm border border-[#A9B99B] bg-[#F7F7EF] p-2 shadow-md focus-within:border-[#344B38] transition-colors">
            <div className="relative flex-1 flex items-center min-w-0">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 shrink-0 text-[#777D72]" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label={FEATURE_FLAGS.AI_SEARCH ? 'Search companies, roles, or natural language queries' : 'Search companies, roles, or skills'}
                placeholder={FEATURE_FLAGS.AI_SEARCH && aiSearchMode ? "Ask AI, e.g. 'iOS companies in India' or 'Remote internships'..." : 'Search companies, roles, skills...'}
                className={`h-11 sm:h-10 w-full bg-transparent pl-10 ${query ? 'pr-9' : 'pr-3'} text-[13px] sm:text-sm text-[#292D29] placeholder:text-[#777D72] focus:outline-none font-medium text-ellipsis`}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search query"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-1.5 text-[#777D72] hover:text-[#344B38] transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 border-t border-[#DDE2CB] pt-2 sm:border-t-0 sm:border-l sm:pl-2.5 sm:pt-0 shrink-0">
              <div className={FEATURE_FLAGS.AI_SEARCH ? 'grid grid-cols-[auto_1fr] sm:flex items-center gap-2 min-w-0' : 'flex items-center gap-2 min-w-0'}>
                {FEATURE_FLAGS.AI_SEARCH && (
                  <button
                    type="button"
                    onClick={() => setAiSearchMode((prev) => !prev)}
                    aria-pressed={aiSearchMode}
                    title="Toggle AI Hybrid Search vs Keyword Filter"
                    className={`inline-flex h-11 sm:h-10 items-center justify-center gap-1.5 rounded-sm border px-3 sm:px-2.5 font-mono text-[11px] font-bold transition-colors shrink-0 cursor-pointer ${
                      aiSearchMode
                        ? 'border-[#789575] bg-[#E5E8CE] text-[#344B38]'
                        : 'border-[#C9D0B6] bg-[#EEF1DF] text-[#585E53] hover:text-[#344B38]'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                        aiSearchMode ? 'bg-[#344B38]' : 'bg-[#777D72]'
                      }`}
                      aria-hidden="true"
                    />
                    <span>AI</span>
                  </button>
                )}

                <SelectDropdown
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  aria-label="Select country or state"
                  wrapperClassName="w-full sm:w-44 md:w-48"
                  selectClassName="bg-[#EEF1DF]/60 text-[#292D29]"
                >
                  <option value="All">All Locations</option>
                  <option value="Remote">Remote Only</option>
                  {locationHierarchy.countries.length > 0 && (
                    <optgroup label="Countries" className="bg-[#F7F7EF] text-[#585E53]">
                      {locationHierarchy.countries.map((country) => (
                        <option key={country} value={`country:${country}`} className="bg-[#F7F7EF] text-[#292D29]">
                          {country}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {locationHierarchy.allStates.length > 0 && (
                    <optgroup label="States / Regions" className="bg-[#F7F7EF] text-[#585E53]">
                      {locationHierarchy.allStates.map((st) => (
                        <option key={st} value={`state:${st}`} className="bg-[#F7F7EF] text-[#292D29]">
                          {st}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </SelectDropdown>
              </div>

              <button
                type="submit"
                className="btn-sage-primary inline-flex min-h-[44px] sm:min-h-[40px] h-11 sm:h-10 items-center justify-center gap-1.5 rounded-sm px-5 font-mono text-xs font-bold shrink-0 whitespace-nowrap"
              >
                <span>Search</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </button>
            </div>
          </div>
        </form>

        {/* Suggestion Pills */}
        <div className="mt-4 sm:mt-5 w-full max-w-2xl mx-auto flex flex-wrap items-center justify-center gap-2 hero-cta-reveal">
          <span className="font-mono text-[11px] font-medium text-[#585E53] w-full sm:w-auto text-center sm:mr-0.5">
            Popular searches:
          </span>
          {SEARCH_SUGGESTIONS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleSuggestionClick(item.q)}
              className="inline-flex min-h-[36px] items-center justify-center whitespace-nowrap rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] px-3 py-1.5 text-xs font-medium text-[#344B38] transition-colors hover:border-[#789575] hover:bg-[#EEF1DF] active:scale-95 cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Underrated Giants Logo & Scale Sliding Showcase */}
        <SlidingCompanyShowcase
          companies={ALL_UNDERRATED_GIANTS.map((item) => {
            const matched = resolveCompanyParam(ALL_COMPANIES, item.id).company;
            return matched ? { ...item, slug: matched.slug } : item;
          })}
        />

      </div>
    </section>
  );
}
