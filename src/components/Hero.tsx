import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowRight, ArrowUpRight, Search } from 'lucide-react';

const SEARCH_SUGGESTIONS = [
  { label: 'iOS & Swift', q: 'iOS Development' },
  { label: 'AI & Machine Learning', q: 'Artificial Intelligence & Machine Learning' },
  { label: 'UI/UX Design', q: 'UI/UX Design' },
  { label: 'Cloud & DevOps', q: 'Cloud & DevOps' },
  { label: 'Internships', q: 'Internships' },
  { label: 'Freshers', q: 'Graduate & Fresher Opportunities' },
];

export function Hero() {
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState('All');
  const navigate = useNavigate();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (location !== 'All') params.set('location', location);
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

  return (
    <section className="relative border-b border-[#2B2E27] bg-[#111310] pt-12 pb-16 lg:pt-20 lg:pb-24 overflow-hidden">
      {/* Subtle editorial grid background */}
      <div className="editorial-grid pointer-events-none absolute inset-0 opacity-30" />

      {/* Subtle ambient radial depth behind the 0 ₹ centerpiece */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 h-[320px] w-[320px] sm:h-[460px] sm:w-[460px] rounded-full bg-[#C7FF43]/[0.035] blur-3xl"
      />

      <div className="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 flex flex-col items-center text-center">
        
        {/* Campaign Identification Pill */}
        <div className="inline-flex items-center gap-2.5 rounded-full border border-[#2B2E27] bg-[#181A16] px-4 py-1.5 shadow-sm">
          <span className="h-2 w-2 rounded-full bg-[#C7FF43] shrink-0 animate-pulse" />
          <span className="editorial-tag text-[#B1B3A9]">
            INDEX REF: OF-2026 // OPEN CAREER INITIATIVE
          </span>
        </div>

        {/* 1. MAIN HERO — THE MOST IMPORTANT ELEMENT: 0 ₹ TO GET A JOB */}
        <div className="mt-6 sm:mt-10 flex flex-col items-center select-none w-full">
          {/* Centered Large 0 + Distinctive ₹ Symbol */}
          <div className="flex items-baseline justify-center tracking-tight">
            <span className="font-display font-black text-[#F1F0E9] text-[clamp(5.5rem,17vw,17.5rem)] leading-[0.88] tracking-[-0.05em] hero-monument-reveal">
              0
            </span>
            <span className="font-display font-black text-[#C7FF43] text-[clamp(3.2rem,10vw,11rem)] leading-[0.88] tracking-[-0.02em] ml-1.5 sm:ml-3 md:ml-4 hero-rupee-reveal">
              ₹
            </span>
          </div>

          {/* Bold "TO GET A JOB" - Fluid responsive typography with zero overlap risk */}
          <h1 className="font-display font-black uppercase tracking-tight sm:tracking-[-0.03em] text-[#F1F0E9] text-[clamp(1.5rem,4.5vw,4.5rem)] leading-none mt-3 sm:mt-5 md:mt-6 hero-subhead-reveal">
            TO GET A JOB
          </h1>
        </div>

        {/* 2. BRAND MESSAGE */}
        <div className="mt-6 sm:mt-10 max-w-2xl text-center hero-message-reveal">
          <h2 className="font-display text-xl sm:text-2xl md:text-3xl font-extrabold uppercase tracking-tight text-[#C7FF43]">
            I FIND OPPORTUNITIES.{' '}
            <span className="text-[#F1F0E9]">YOU JUST APPLY.</span>
          </h2>
          <p className="mt-3 sm:mt-4 text-xs sm:text-base md:text-lg leading-relaxed text-[#B1B3A9] max-w-xl mx-auto">
            Discover companies, explore career opportunities and apply directly through their official career pages. No middlemen. No application fees.
          </p>
        </div>

        {/* 5. CALL TO ACTION BUTTONS */}
        <div className="mt-8 sm:mt-10 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 sm:gap-4 w-full max-w-md hero-cta-reveal">
          {/* PRIMARY: EXPLORE OPPORTUNITIES ↗ */}
          <Link
            to="/companies"
            className="group inline-flex h-12 items-center justify-center gap-2 rounded-sm bg-[#C7FF43] px-7 font-mono text-xs sm:text-sm font-bold uppercase tracking-wider text-[#111310] transition-all duration-200 hover:scale-[1.02] hover:shadow-[0_0_24px_rgba(199,255,67,0.25)] active:scale-95 shrink-0"
          >
            <span>EXPLORE OPPORTUNITIES</span>
            <ArrowUpRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>

          {/* SECONDARY: HOW IT WORKS */}
          <button
            type="button"
            onClick={handleScrollToHowItWorks}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-sm border border-[#2B2E27] bg-[#181A16] px-7 font-mono text-xs sm:text-sm font-bold uppercase tracking-wider text-[#F1F0E9] hover:border-[#85877D] hover:bg-[#20231D] transition-colors shrink-0"
          >
            <span>HOW IT WORKS</span>
            <ArrowDown className="h-3.5 w-3.5 shrink-0 text-[#85877D]" />
          </button>
        </div>

        {/* Tactile Search Console */}
        <form onSubmit={handleSearch} className="mt-8 sm:mt-10 w-full max-w-2xl hero-cta-reveal">
          <div className="flex flex-col sm:flex-row items-stretch gap-2 rounded-sm border border-[#2B2E27] bg-[#181A16] p-2 shadow-2xl focus-within:border-[#C7FF43] transition-colors">
            <div className="relative flex-1 flex items-center min-w-0">
              <Search className="pointer-events-none absolute left-3.5 h-4 w-4 shrink-0 text-[#85877D]" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search companies, roles, technologies, or categories..."
                className="h-11 w-full bg-transparent pl-10 pr-3 text-xs sm:text-sm text-[#F1F0E9] placeholder:text-[#85877D] focus:outline-none font-medium"
              />
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 border-t border-[#2B2E27] pt-2 sm:border-t-0 sm:border-l sm:pl-2 sm:pt-0">
              <select
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                aria-label="Select hiring region"
                className="h-10 rounded-sm bg-[#111310] px-3 font-mono text-xs text-[#B1B3A9] border border-[#2B2E27] focus:border-[#C7FF43] focus:outline-none"
              >
                <option value="All">All Regions</option>
                <option value="Remote">Remote</option>
                <option value="India">India</option>
                <option value="Bengaluru">Bengaluru</option>
                <option value="Hyderabad">Hyderabad</option>
                <option value="Mumbai">Mumbai</option>
                <option value="Pune">Pune</option>
              </select>

              <button
                type="submit"
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-sm bg-[#C7FF43] px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#111310] transition-transform hover:scale-[1.02] active:scale-95 shrink-0"
              >
                <span>SEARCH</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </button>
            </div>
          </div>
        </form>

        {/* Suggestion Pills */}
        <div className="mt-4 sm:mt-5 flex flex-wrap items-center justify-center gap-2 hero-cta-reveal">
          <span className="editorial-tag text-[10px] text-[#85877D]">
            SUGGESTIONS:
          </span>
          {SEARCH_SUGGESTIONS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleSuggestionClick(item.q)}
              className="rounded-sm border border-[#2B2E27] bg-[#181A16] px-2.5 py-1 text-xs text-[#B1B3A9] transition-all hover:border-[#C7FF43] hover:text-[#F1F0E9]"
            >
              {item.label}
            </button>
          ))}
        </div>

      </div>
    </section>
  );
}
