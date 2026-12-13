import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowRight, ArrowUpRight, Search, X } from 'lucide-react';
import { ALL_COMPANIES } from '../data/companiesRepository';
import { extractLocationHierarchy, parseLocation } from '../utils/locationUtils';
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
  const [mouseOffset, setMouseOffset] = useState({ x: 0, y: 0 });
  const navigate = useNavigate();

  const locationHierarchy = useMemo(() => extractLocationHierarchy(ALL_COMPANIES), []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());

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
    const normX = (e.clientX - rect.left) / rect.width - 0.5; // -0.5 to +0.5
    const normY = (e.clientY - rect.top) / rect.height - 0.5; // -0.5 to +0.5
    setMouseOffset({ x: normX, y: normY });
  };

  const handleMouseLeave = () => {
    setMouseOffset({ x: 0, y: 0 });
  };

  return (
    <section
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative border-b border-[#2B2E27] bg-[#111310] pt-12 pb-16 lg:pt-16 lg:pb-20 overflow-hidden"
    >
      {/* Subtle editorial grid background */}
      <div className="editorial-grid pointer-events-none absolute inset-0 opacity-30" />

      {/* Subtle ambient radial depth behind the 0 ₹ centerpiece */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 h-[320px] w-[320px] sm:h-[460px] sm:w-[460px] rounded-full bg-[#C7FF43]/[0.035] blur-3xl"
      />

      {/* Ambient Floating 3D Underrated Giants - Scattered across organic canvas coordinates */}
      {/* 1. JioStar - Top Left */}
      <div
        className="pointer-events-auto absolute left-3 xl:left-6 2xl:left-12 top-12 2xl:top-16 z-20 hidden xl:block preserve-3d"
        style={{
          transform: `translate3d(${mouseOffset.x * -18}px, ${mouseOffset.y * -14}px, 0)`,
          transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div className="flex items-center gap-1.5 px-1 mb-3.5">
          <span className="font-mono text-[9px] font-bold text-[#A2A599] uppercase tracking-wider">
            High Impact • 100M+ Scale
          </span>
        </div>
        <Link
          to={`/companies/${LEFT_FLANK_COMPANIES[0].id}`}
          className="group relative flex items-start gap-3 rounded-md border border-[#2B2E27] bg-[#181A16]/90 p-3.5 backdrop-blur-md overflow-hidden floating-3d-card float-scatter-1 w-56 2xl:w-64"
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />
          <div className="pointer-events-none absolute -right-6 -bottom-6 h-20 w-20 rounded-full bg-[#C7FF43]/0 blur-xl transition-all duration-300 group-hover:bg-[#C7FF43]/15" />
          <CompanyBadge company={LEFT_FLANK_COMPANIES[0].name} logoUrl={LEFT_FLANK_COMPANIES[0].logoUrl} size="sm" priority />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="font-display text-xs font-bold text-[#F1F0E9] group-hover:text-[#C7FF43] transition-colors truncate">
                {LEFT_FLANK_COMPANIES[0].name}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#85877D] transition-transform duration-200 group-hover:text-[#C7FF43] group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
            <span className="font-mono text-[10.5px] font-bold text-[#C7FF43] block mt-0.5 truncate tracking-tight">
              {LEFT_FLANK_COMPANIES[0].metric}
            </span>
            <p className="font-mono text-[9.5px] text-[#85877D] truncate mt-0.5 leading-relaxed">
              {LEFT_FLANK_COMPANIES[0].tagline}
            </p>
          </div>
        </Link>
      </div>

      {/* 2. Green Gold TV - Mid Left Staggered Inward */}
      <div
        className="pointer-events-auto absolute left-14 xl:left-20 2xl:left-32 top-[15rem] 2xl:top-[17rem] z-20 hidden xl:block preserve-3d"
        style={{
          transform: `translate3d(${mouseOffset.x * -26}px, ${mouseOffset.y * -20}px, 0)`,
          transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <Link
          to={`/companies/${LEFT_FLANK_COMPANIES[1].id}`}
          className="group relative flex items-start gap-3 rounded-md border border-[#2B2E27] bg-[#181A16]/90 p-3.5 backdrop-blur-md overflow-hidden floating-3d-card float-scatter-2 w-56 2xl:w-64"
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />
          <div className="pointer-events-none absolute -right-6 -bottom-6 h-20 w-20 rounded-full bg-[#C7FF43]/0 blur-xl transition-all duration-300 group-hover:bg-[#C7FF43]/15" />
          <CompanyBadge company={LEFT_FLANK_COMPANIES[1].name} logoUrl={LEFT_FLANK_COMPANIES[1].logoUrl} size="sm" priority />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="font-display text-xs font-bold text-[#F1F0E9] group-hover:text-[#C7FF43] transition-colors truncate">
                {LEFT_FLANK_COMPANIES[1].name}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#85877D] transition-transform duration-200 group-hover:text-[#C7FF43] group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
            <span className="font-mono text-[10.5px] font-bold text-[#C7FF43] block mt-0.5 truncate tracking-tight">
              {LEFT_FLANK_COMPANIES[1].metric}
            </span>
            <p className="font-mono text-[9.5px] text-[#85877D] truncate mt-0.5 leading-relaxed">
              {LEFT_FLANK_COMPANIES[1].tagline}
            </p>
          </div>
        </Link>
      </div>

      {/* 3. MapmyIndia - Lower Left */}
      <div
        className="pointer-events-auto absolute left-4 xl:left-8 2xl:left-16 top-[27rem] 2xl:top-[29rem] z-20 hidden xl:block preserve-3d"
        style={{
          transform: `translate3d(${mouseOffset.x * -16}px, ${mouseOffset.y * -12}px, 0)`,
          transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <Link
          to={`/companies/${LEFT_FLANK_COMPANIES[2].id}`}
          className="group relative flex items-start gap-3 rounded-md border border-[#2B2E27] bg-[#181A16]/90 p-3.5 backdrop-blur-md overflow-hidden floating-3d-card float-scatter-3 w-56 2xl:w-64"
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />
          <div className="pointer-events-none absolute -right-6 -bottom-6 h-20 w-20 rounded-full bg-[#C7FF43]/0 blur-xl transition-all duration-300 group-hover:bg-[#C7FF43]/15" />
          <CompanyBadge company={LEFT_FLANK_COMPANIES[2].name} logoUrl={LEFT_FLANK_COMPANIES[2].logoUrl} size="sm" priority />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="font-display text-xs font-bold text-[#F1F0E9] group-hover:text-[#C7FF43] transition-colors truncate">
                {LEFT_FLANK_COMPANIES[2].name}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#85877D] transition-transform duration-200 group-hover:text-[#C7FF43] group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
            <span className="font-mono text-[10.5px] font-bold text-[#C7FF43] block mt-0.5 truncate tracking-tight">
              {LEFT_FLANK_COMPANIES[2].metric}
            </span>
            <p className="font-mono text-[9.5px] text-[#85877D] truncate mt-0.5 leading-relaxed">
              {LEFT_FLANK_COMPANIES[2].tagline}
            </p>
          </div>
        </Link>
      </div>

      {/* 4. Pocket FM - Top Right */}
      <div
        className="pointer-events-auto absolute right-3 xl:right-6 2xl:right-12 top-12 2xl:top-16 z-20 hidden xl:block preserve-3d"
        style={{
          transform: `translate3d(${mouseOffset.x * 18}px, ${mouseOffset.y * -14}px, 0)`,
          transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div className="flex items-center justify-end gap-1.5 px-1 mb-3.5">
          <span className="font-mono text-[9px] font-bold text-[#A2A599] uppercase tracking-wider">
            Underrated Market Giants
          </span>
        </div>
        <Link
          to={`/companies/${RIGHT_FLANK_COMPANIES[0].id}`}
          className="group relative flex items-start gap-3 rounded-md border border-[#2B2E27] bg-[#181A16]/90 p-3.5 backdrop-blur-md overflow-hidden floating-3d-card float-scatter-4 w-56 2xl:w-64"
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />
          <div className="pointer-events-none absolute -left-6 -bottom-6 h-20 w-20 rounded-full bg-[#C7FF43]/0 blur-xl transition-all duration-300 group-hover:bg-[#C7FF43]/15" />
          <CompanyBadge company={RIGHT_FLANK_COMPANIES[0].name} logoUrl={RIGHT_FLANK_COMPANIES[0].logoUrl} size="sm" priority />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="font-display text-xs font-bold text-[#F1F0E9] group-hover:text-[#C7FF43] transition-colors truncate">
                {RIGHT_FLANK_COMPANIES[0].name}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#85877D] transition-transform duration-200 group-hover:text-[#C7FF43] group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
            <span className="font-mono text-[10.5px] font-bold text-[#C7FF43] block mt-0.5 truncate tracking-tight">
              {RIGHT_FLANK_COMPANIES[0].metric}
            </span>
            <p className="font-mono text-[9.5px] text-[#85877D] truncate mt-0.5 leading-relaxed">
              {RIGHT_FLANK_COMPANIES[0].tagline}
            </p>
          </div>
        </Link>
      </div>

      {/* 5. PhonePe - Mid Right Staggered Inward */}
      <div
        className="pointer-events-auto absolute right-14 xl:right-20 2xl:right-32 top-[15.5rem] 2xl:top-[17.5rem] z-20 hidden xl:block preserve-3d"
        style={{
          transform: `translate3d(${mouseOffset.x * 26}px, ${mouseOffset.y * -20}px, 0)`,
          transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <Link
          to={`/companies/${RIGHT_FLANK_COMPANIES[1].id}`}
          className="group relative flex items-start gap-3 rounded-md border border-[#2B2E27] bg-[#181A16]/90 p-3.5 backdrop-blur-md overflow-hidden floating-3d-card float-scatter-5 w-56 2xl:w-64"
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />
          <div className="pointer-events-none absolute -left-6 -bottom-6 h-20 w-20 rounded-full bg-[#C7FF43]/0 blur-xl transition-all duration-300 group-hover:bg-[#C7FF43]/15" />
          <CompanyBadge company={RIGHT_FLANK_COMPANIES[1].name} logoUrl={RIGHT_FLANK_COMPANIES[1].logoUrl} size="sm" priority />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="font-display text-xs font-bold text-[#F1F0E9] group-hover:text-[#C7FF43] transition-colors truncate">
                {RIGHT_FLANK_COMPANIES[1].name}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#85877D] transition-transform duration-200 group-hover:text-[#C7FF43] group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
            <span className="font-mono text-[10.5px] font-bold text-[#C7FF43] block mt-0.5 truncate tracking-tight">
              {RIGHT_FLANK_COMPANIES[1].metric}
            </span>
            <p className="font-mono text-[9.5px] text-[#85877D] truncate mt-0.5 leading-relaxed">
              {RIGHT_FLANK_COMPANIES[1].tagline}
            </p>
          </div>
        </Link>
      </div>

      {/* 6. Swiggy - Lower Right */}
      <div
        className="pointer-events-auto absolute right-4 xl:right-8 2xl:right-16 top-[27.5rem] 2xl:top-[29.5rem] z-20 hidden xl:block preserve-3d"
        style={{
          transform: `translate3d(${mouseOffset.x * 16}px, ${mouseOffset.y * -12}px, 0)`,
          transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <Link
          to={`/companies/${RIGHT_FLANK_COMPANIES[2].id}`}
          className="group relative flex items-start gap-3 rounded-md border border-[#2B2E27] bg-[#181A16]/90 p-3.5 backdrop-blur-md overflow-hidden floating-3d-card float-scatter-6 w-56 2xl:w-64"
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />
          <div className="pointer-events-none absolute -left-6 -bottom-6 h-20 w-20 rounded-full bg-[#C7FF43]/0 blur-xl transition-all duration-300 group-hover:bg-[#C7FF43]/15" />
          <CompanyBadge company={RIGHT_FLANK_COMPANIES[2].name} logoUrl={RIGHT_FLANK_COMPANIES[2].logoUrl} size="sm" priority />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="font-display text-xs font-bold text-[#F1F0E9] group-hover:text-[#C7FF43] transition-colors truncate">
                {RIGHT_FLANK_COMPANIES[2].name}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#85877D] transition-transform duration-200 group-hover:text-[#C7FF43] group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
            <span className="font-mono text-[10.5px] font-bold text-[#C7FF43] block mt-0.5 truncate tracking-tight">
              {RIGHT_FLANK_COMPANIES[2].metric}
            </span>
            <p className="font-mono text-[9.5px] text-[#85877D] truncate mt-0.5 leading-relaxed">
              {RIGHT_FLANK_COMPANIES[2].tagline}
            </p>
          </div>
        </Link>
      </div>

      <div className="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 flex flex-col items-center text-center">
        
        {/* Campaign Identification Pill */}
        <div className="inline-flex max-w-full items-center justify-center gap-2 rounded-sm sm:rounded-full border border-[#2B2E27] bg-[#181A16] px-3 sm:px-4 py-1.5 shadow-sm text-center">
          <span className="font-mono text-[10px] sm:text-[11px] font-semibold tracking-[0.04em] sm:tracking-[0.08em] text-[#B1B3A9] leading-snug text-balance">
            Verified Open Career Initiative • 100% Free Access
          </span>
        </div>

        {/* 1. MAIN HERO — THE MOST IMPORTANT ELEMENT: PAY ₹ 0 TO GET A JOB */}
        <h1 className="mt-6 sm:mt-10 flex flex-col items-center select-none w-full">
          {/* Bold "PAY" directly above ₹ 0 */}
          <span className="font-display font-black uppercase tracking-tight sm:tracking-[-0.03em] text-[#F1F0E9] text-[clamp(1.5rem,4.5vw,4.5rem)] leading-none mb-2 sm:mb-4 md:mb-5 hero-subhead-reveal">
            PAY
          </span>

          {/* Centered Distinctive ₹ Symbol + Large 0 */}
          <span className="flex items-baseline justify-center tracking-tight">
            <span className="font-display font-black text-[#C7FF43] text-[clamp(3.2rem,10vw,11rem)] leading-[0.88] tracking-[-0.02em] mr-1.5 sm:mr-3 md:mr-4 hero-rupee-reveal">
              ₹
            </span>
            <span className="font-display font-black text-[#F1F0E9] text-[clamp(5.5rem,17vw,17.5rem)] leading-[0.88] tracking-[-0.05em] hero-monument-reveal">
              0
            </span>
          </span>

          {/* Bold "TO GET A JOB" - Fluid responsive typography with zero overlap risk */}
          <span className="font-display font-black uppercase tracking-tight sm:tracking-[-0.03em] text-[#F1F0E9] text-[clamp(1.5rem,4.5vw,4.5rem)] leading-none mt-3 sm:mt-5 md:mt-6 hero-subhead-reveal">
            TO GET A JOB
          </span>
        </h1>

        {/* 2. BRAND MESSAGE */}
        <div className="mt-6 sm:mt-10 max-w-2xl text-center hero-message-reveal px-1 sm:px-0">
          <h2 className="font-display text-[clamp(1.0625rem,4.2vw,1.875rem)] font-extrabold uppercase tracking-[-0.015em] leading-[1.25] text-[#C7FF43] text-balance">
            <span className="inline-block">I FIND OPPORTUNITIES.</span>{' '}
            <span className="inline-block text-[#F1F0E9]">YOU JUST APPLY.</span>
          </h2>
          <p className="mt-3 sm:mt-4 text-[clamp(0.875rem,2vw,1.125rem)] leading-[1.6] text-[#B1B3A9] max-w-[54ch] mx-auto text-pretty">
            Discover companies, explore career opportunities and apply directly through their official career pages. No middlemen. No application fees.
          </p>
        </div>

        {/* 5. CALL TO ACTION BUTTONS */}
        <div className="mt-7 sm:mt-10 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 sm:gap-4 w-full max-w-md hero-cta-reveal">
          {/* PRIMARY: EXPLORE OPPORTUNITIES */}
          <Link
            to="/companies"
            className="group inline-flex min-h-[48px] items-center justify-center gap-2 rounded-sm bg-[#C7FF43] px-7 font-mono text-xs sm:text-sm font-bold text-[#111310] transition-all duration-200 hover:scale-[1.02] hover:shadow-[0_0_24px_rgba(199,255,67,0.25)] active:scale-95 shrink-0"
          >
            <span>Explore Opportunities</span>
            <ArrowUpRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>

          {/* SECONDARY: HOW IT WORKS */}
          <button
            type="button"
            onClick={handleScrollToHowItWorks}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-sm border border-[#2B2E27] bg-[#181A16] px-7 font-mono text-xs sm:text-sm font-bold text-[#F1F0E9] hover:border-[#85877D] hover:bg-[#20231D] transition-colors shrink-0"
          >
            <span>How It Works</span>
            <ArrowDown className="h-3.5 w-3.5 shrink-0 text-[#85877D]" />
          </button>
        </div>

        {/* Tactile Search Console */}
        <form onSubmit={handleSearch} className="mt-8 sm:mt-10 w-full max-w-3xl hero-cta-reveal">
          <div className="flex flex-col sm:flex-row items-stretch gap-2 rounded-sm border border-[#2B2E27] bg-[#181A16] p-2 shadow-2xl focus-within:border-[#C7FF43] transition-colors">
            <div className="relative flex-1 flex items-center min-w-0">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 shrink-0 text-[#85877D]" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search companies, roles, or skills"
                placeholder="Search companies, roles, skills..."
                className={`h-11 w-full bg-transparent pl-10 ${query ? 'pr-9' : 'pr-3'} text-[13px] sm:text-sm text-[#F1F0E9] placeholder:text-[#85877D] focus:outline-none font-medium text-ellipsis`}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search query"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-1.5 text-[#85877D] hover:text-[#F1F0E9] transition-colors"
                >
                  <X className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 border-t border-[#2B2E27] pt-2 sm:border-t-0 sm:border-l sm:pl-2.5 sm:pt-0 shrink-0">
              <SelectDropdown
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                aria-label="Select country or state"
                wrapperClassName="w-full sm:w-44 md:w-48"
                selectClassName="text-[#B1B3A9]"
              >
                <option value="All">All Locations</option>
                <option value="Remote">Remote Only</option>
                {locationHierarchy.countries.length > 0 && (
                  <optgroup label="Countries" className="bg-[#181A16] text-[#85877D]">
                    {locationHierarchy.countries.map((country) => (
                      <option key={country} value={`country:${country}`} className="bg-[#181A16] text-[#F1F0E9]">
                        {country}
                      </option>
                    ))}
                  </optgroup>
                )}
                {locationHierarchy.allStates.length > 0 && (
                  <optgroup label="States / Regions" className="bg-[#181A16] text-[#85877D]">
                    {locationHierarchy.allStates.map((st) => (
                      <option key={st} value={`state:${st}`} className="bg-[#181A16] text-[#F1F0E9]">
                        {st}
                      </option>
                    ))}
                  </optgroup>
                )}
              </SelectDropdown>

              <button
                type="submit"
                className="inline-flex min-h-[44px] sm:min-h-[40px] h-11 sm:h-10 items-center justify-center gap-1.5 rounded-sm bg-[#C7FF43] px-5 font-mono text-xs font-bold text-[#111310] transition-transform hover:scale-[1.02] active:scale-95 shrink-0 whitespace-nowrap"
              >
                <span>Search</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </button>
            </div>
          </div>
        </form>

        {/* Suggestion Pills */}
        <div className="mt-4 sm:mt-5 w-full max-w-2xl mx-auto flex flex-wrap items-center justify-center gap-2 hero-cta-reveal">
          <span className="font-mono text-[11px] font-medium text-[#85877D] w-full sm:w-auto text-center sm:mr-0.5">
            Popular searches:
          </span>
          {SEARCH_SUGGESTIONS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleSuggestionClick(item.q)}
              className="inline-flex min-h-[36px] items-center justify-center whitespace-nowrap rounded-sm border border-[#2B2E27] bg-[#181A16] px-3 py-1.5 text-xs font-medium text-[#B1B3A9] transition-all hover:border-[#C7FF43] hover:text-[#F1F0E9] active:scale-95"
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Underrated Giants Logo & Scale Sliding Showcase */}
        <SlidingCompanyShowcase companies={ALL_UNDERRATED_GIANTS} />

      </div>
    </section>
  );
}
