import { useMemo } from 'react';
import { Hero } from '../components/Hero';
import { HowItWorks } from '../components/HowItWorks';
import { TrustTransparency } from '../components/TrustTransparency';
import { PopularCompanies } from '../components/PopularCompanies';
import { LiveOpportunitiesShowcase } from '../components/LiveOpportunitiesShowcase';
import { PopularCategoriesSection } from '../components/PopularCategoriesSection';
import { RecentlyAddedCompanies } from '../components/RecentlyAddedCompanies';
import { CareerGuardSection } from '../components/CareerGuardSection';
import { BrandStatement } from '../components/BrandStatement';
import { ALL_COMPANIES } from '../data/companiesRepository';
import { getPublishedCategoryPages } from '../data/categoryPages';
import { buildHomeSeoData } from '../utils/seoMetadata';
import { usePageSeo } from '../hooks/usePageSeo';

export function Home() {
  const homeSeo = useMemo(() => {
    const publishedCount = getPublishedCategoryPages(ALL_COMPANIES).length;
    return buildHomeSeoData(ALL_COMPANIES.length, publishedCount);
  }, []);

  usePageSeo(homeSeo);

  return (
    <div className="flex flex-col bg-[#E5E8CE] text-[#292D29]">
      {/* 1. Main Hero: "0 ₹ TO GET A JOB" / "I FIND OPPORTUNITIES. YOU JUST APPLY." */}
      <Hero />

      {/* Directory Status / Verification Bar */}
      <div className="mx-auto mt-8 mb-10 sm:mt-12 sm:mb-12 max-w-7xl px-4 sm:px-6 lg:px-8 w-full">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3.5 rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] px-5 py-4 sm:px-6 sm:py-4.5 text-xs text-[#585E53] shadow-xs font-mono leading-relaxed">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 min-w-0">
            <span className="font-bold text-[#344B38] whitespace-nowrap">
              Verified Career Directory:
            </span>
            <span className="text-[#A9B99B] hidden sm:inline" aria-hidden="true">/</span>
            <span className="text-[#292D29]">
              {ALL_COMPANIES.length} Verified Corporate Career Portals Indexed across Tech, Product, IT &amp; Finance
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0 pt-2 md:pt-0 border-t border-[#DDE2CB] md:border-t-0">
            <span className="text-[#4B6649] font-bold tracking-tight">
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

      {/* 5. Live Opportunities Feed Preview */}
      <LiveOpportunitiesShowcase />

      <PopularCategoriesSection />

      {/* 6. Recently Added: "FRESH ON THE RADAR." */}
      <RecentlyAddedCompanies />

      {/* 6b. CareerGuard Scam Detection & URL Verification */}
      <CareerGuardSection />

      {/* 7. Brand Manifesto: "I FIND OPPORTUNITIES. YOU JUST APPLY." */}
      <BrandStatement />
    </div>
  );
}
