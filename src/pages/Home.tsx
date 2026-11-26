import { useEffect } from 'react';
import { Hero } from '../components/Hero';
import { HowItWorks } from '../components/HowItWorks';
import { TrustTransparency } from '../components/TrustTransparency';
import { PopularCompanies } from '../components/PopularCompanies';
import { RecentlyAddedCompanies } from '../components/RecentlyAddedCompanies';
import { BrandStatement } from '../components/BrandStatement';
import { ALL_COMPANIES } from '../data/companiesRepository';

export function Home() {
  useEffect(() => {
    document.title =
      'Opportunity Finder — Pay ₹ 0 To Get A Job | I Find Opportunities. You Just Apply.';
  }, []);

  return (
    <div className="flex flex-col bg-[#111310] text-[#F1F0E9]">
      {/* 1. Main Hero: "0 ₹ TO GET A JOB" / "I FIND OPPORTUNITIES. YOU JUST APPLY." */}
      <Hero />

      {/* Directory Status / Verification Bar */}
      <div className="mx-auto -mt-4 mb-6 max-w-7xl px-4 sm:px-6 lg:px-8 w-full">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 rounded-sm border border-[#2B2E27] bg-[#181A16] px-4 py-3 sm:px-5 sm:py-3.5 text-xs text-[#B1B3A9] shadow-sm font-mono">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
            <div className="flex items-center gap-2.5 shrink-0">
              <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#C7FF43] opacity-60" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#C7FF43]" />
              </span>
              <span className="font-bold text-[#F1F0E9] whitespace-nowrap">
                Verified Career Directory:
              </span>
            </div>
            <span className="text-[#85877D] hidden sm:inline" aria-hidden="true">•</span>
            <span className="text-[#B1B3A9]">
              {ALL_COMPANIES.length} Verified Employers Indexed across Tech, Product, IT &amp; Finance
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0 pt-2 md:pt-0 border-t border-[#2B2E27]/60 md:border-t-0">
            <span className="text-[#C7FF43] font-bold tracking-tight">
              Direct Official Application Links
            </span>
          </div>
        </div>
      </div>

      {/* 2. Below the Hero: "01 I FIND // 02 YOU EXPLORE // 03 YOU APPLY" (Warm Broadsheet) */}
      <HowItWorks />

      {/* 3. Trust & Transparency: The Zero Rupee Standard + Ethical Charter */}
      <TrustTransparency />

      {/* 4. Featured Companies: "COMPANIES WORTH EXPLORING." (Charcoal Canvas) */}
      <PopularCompanies />

      {/* 6. Recently Added: "FRESH ON THE RADAR." */}
      <RecentlyAddedCompanies />

      {/* 7. Brand Manifesto: "I FIND OPPORTUNITIES. YOU JUST APPLY." */}
      <BrandStatement />
    </div>
  );
}
