import { useEffect } from 'react';
import { Hero } from '../components/Hero';
import { HowItWorks } from '../components/HowItWorks';
import { TrustTransparency } from '../components/TrustTransparency';
import { ExploreCareerCategories } from '../components/ExploreCareerCategories';
import { PopularCompanies } from '../components/PopularCompanies';
import { RecentlyAddedCompanies } from '../components/RecentlyAddedCompanies';
import { BrandStatement } from '../components/BrandStatement';
import { ALL_COMPANIES } from '../data/companiesRepository';

export function Home() {
  useEffect(() => {
    document.title =
      'Opportunity Finder — 0 ₹ To Get A Job | I Find Opportunities. You Just Apply.';
  }, []);

  return (
    <div className="flex flex-col bg-[#111310] text-[#F1F0E9]">
      {/* 1. Main Hero: "0 ₹ TO GET A JOB" / "I FIND OPPORTUNITIES. YOU JUST APPLY." */}
      <Hero />

      {/* Directory Status Bar */}
      <div className="mx-auto -mt-4 mb-4 max-w-7xl px-4 sm:px-6 lg:px-8 w-full">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-sm border border-[#2B2E27] bg-[#181A16] px-4 py-3 text-xs text-[#B1B3A9] shadow-sm font-mono">
          <div className="flex items-center gap-2.5">
            <span className="flex h-2 w-2 rounded-full bg-[#C7FF43]" />
            <span className="font-bold text-[#F1F0E9]">OFFICIAL CAREER DIRECTORY:</span>
            <span>{ALL_COMPANIES.length} Verified Employers Indexed across Tech, Product, IT &amp; Finance</span>
          </div>
          <span className="text-[#C7FF43] font-bold">100% DIRECT ATS CAREER LINKS</span>
        </div>
      </div>

      {/* 2. Below the Hero: "01 I FIND // 02 YOU EXPLORE // 03 YOU APPLY" (Warm Broadsheet) */}
      <HowItWorks />

      {/* 3. Trust & Transparency: The Zero Rupee Standard + Ethical Charter */}
      <TrustTransparency />

      {/* 4. Category Discovery: "FIND YOUR LANE." (Warm Canvas) */}
      <ExploreCareerCategories />

      {/* 5. Featured Companies: "COMPANIES WORTH EXPLORING." (Charcoal Canvas) */}
      <PopularCompanies />

      {/* 6. Recently Added: "FRESH ON THE RADAR." */}
      <RecentlyAddedCompanies />

      {/* 7. Brand Manifesto: "I FIND OPPORTUNITIES. YOU JUST APPLY." */}
      <BrandStatement />
    </div>
  );
}
