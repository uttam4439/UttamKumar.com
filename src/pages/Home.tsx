import { useMemo } from 'react';
import { Hero } from '../components/Hero';
import { HowItWorks } from '../components/HowItWorks';
import { TrustTransparency } from '../components/TrustTransparency';
import { PopularCompanies } from '../components/PopularCompanies';
import { ActiveOpportunitiesShowcase } from '../components/ActiveOpportunitiesShowcase';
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
    <div className="flex flex-col bg-[#E5E8CE] text-[#30372F]">
      {/* 1. Main Hero: "0 ₹ TO GET A JOB" / "I FIND OPPORTUNITIES. YOU JUST APPLY." */}
      <Hero />

      {/* Directory Status / Verification Strip */}
      <div className="border-b border-[#D4D9C4] bg-[#EEF0DF]/70">
        <div className="of-container flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 py-3 text-xs text-[#585E53]">
          <p className="min-w-0 leading-relaxed">
            <strong className="font-semibold text-[#354B3B]">Verified Career Directory:</strong>{' '}
            {ALL_COMPANIES.length} verified employer portals indexed across tech, product, IT &amp; finance
          </p>
          <span className="text-[#4B6649] font-semibold shrink-0">
            Direct official application links
          </span>
        </div>
      </div>

      {/* 2. Below the Hero: "01 I FIND // 02 YOU EXPLORE // 03 YOU APPLY" (Warm Broadsheet) */}
      <HowItWorks />

      {/* 3. Trust & Transparency: The Zero Rupee Standard + Ethical Charter */}
      <TrustTransparency />

      {/* 4. Featured Companies: "COMPANIES WORTH EXPLORING." (Charcoal Canvas) */}
      <PopularCompanies />

      {/* 5. Active Opportunities Preview */}
      <ActiveOpportunitiesShowcase />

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
