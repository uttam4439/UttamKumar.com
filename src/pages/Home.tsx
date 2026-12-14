import { Hero } from '../components/Hero';
import { HowItWorks } from '../components/HowItWorks';
import { TrustTransparency } from '../components/TrustTransparency';
import { PopularCompanies } from '../components/PopularCompanies';
import { RecentlyAddedCompanies } from '../components/RecentlyAddedCompanies';
import { CareerGuardSection } from '../components/CareerGuardSection';
import { BrandStatement } from '../components/BrandStatement';
import { ALL_COMPANIES } from '../data/companiesRepository';
import seoRoutes from '../data/seoRoutes.json';
import { usePageSeo } from '../hooks/usePageSeo';

export function Home() {
  usePageSeo({
    title: seoRoutes.home.title,
    description: seoRoutes.home.description,
    canonicalPath: '/',
  });

  return (
    <div className="flex flex-col bg-[#111310] text-[#F1F0E9]">
      {/* 1. Main Hero: "0 ₹ TO GET A JOB" / "I FIND OPPORTUNITIES. YOU JUST APPLY." */}
      <Hero />

      {/* Directory Status / Verification Bar */}
      <div className="mx-auto mt-8 mb-10 sm:mt-12 sm:mb-12 max-w-7xl px-4 sm:px-6 lg:px-8 w-full">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3.5 rounded-sm border border-[#2B2E27] bg-[#181A16] px-5 py-4 sm:px-6 sm:py-4.5 text-xs text-[#B1B3A9] shadow-sm font-mono leading-relaxed">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 min-w-0">
            <span className="font-bold text-[#F1F0E9] whitespace-nowrap">
              Verified Career Directory:
            </span>
            <span className="text-[#85877D]/60 hidden sm:inline" aria-hidden="true">/</span>
            <span className="text-[#B1B3A9]">
              {ALL_COMPANIES.length} Verified Corporate Career Portals Indexed across Tech, Product, IT &amp; Finance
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

      {/* 6b. CareerGuard Scam Detection & URL Verification */}
      <CareerGuardSection />

      {/* 7. Brand Manifesto: "I FIND OPPORTUNITIES. YOU JUST APPLY." */}
      <BrandStatement />
    </div>
  );
}
