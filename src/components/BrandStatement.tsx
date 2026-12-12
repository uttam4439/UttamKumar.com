import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export function BrandStatement() {
  return (
    <section className="relative overflow-hidden border-b border-[#2B2E27] bg-[#111310] py-16 sm:py-20 lg:py-28 text-[#F1F0E9]">
      <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
        
        {/* Editorial Stamp */}
        <div className="inline-flex items-center gap-2 border border-[#2B2E27] bg-[#181A16] px-3.5 py-1.5 rounded-sm">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#C7FF43]" />
          <span className="editorial-tag text-[#C7FF43] normal-case tracking-normal">
            Core Philosophy &amp; Mission
          </span>
        </div>

        {/* Master Tagline */}
        <h2 className="mt-6 sm:mt-8 font-display text-[clamp(1.25rem,5.2vw,4.25rem)] font-black uppercase tracking-tight text-[#F1F0E9] leading-[1.12] text-balance">
          <span className="inline-block">I FIND OPPORTUNITIES.</span>{' '}
          <span className="inline-block text-[#C7FF43]">YOU JUST APPLY.</span>
        </h2>

        {/* Supporting Message */}
        <p className="mx-auto mt-4 sm:mt-6 max-w-[54ch] text-[clamp(0.875rem,2vw,1.125rem)] leading-[1.6] text-[#B1B3A9] text-pretty">
          Discover companies, explore career opportunities and apply directly through their official career pages.{' '}
          No middlemen. No application fees. Your career journey in your hands.
        </p>

        {/* 3 Pillars Architectural Grid */}
        <div className="mt-10 sm:mt-12 grid grid-cols-1 gap-4 text-left sm:grid-cols-3">
          <div className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-5 sm:p-6">
            <span className="font-mono text-xs font-bold text-[#C7FF43]">01. Direct Applications</span>
            <h3 className="mt-2 font-display text-base font-bold text-[#F1F0E9]">
              Authentic Portals
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#B1B3A9]">
              Every listed company connects directly to its official verified career page or corporate ATS.
            </p>
          </div>

          <div className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-5 sm:p-6">
            <span className="font-mono text-xs font-bold text-[#70C8FF]">02. Privacy First</span>
            <h3 className="mt-2 font-display text-base font-bold text-[#F1F0E9]">
              Zero Data Collection
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#B1B3A9]">
              We never collect candidate resumes, phone numbers, or passwords. Your job search remains private.
            </p>
          </div>

          <div className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-5 sm:p-6">
            <span className="font-mono text-xs font-bold text-[#D4C7FF]">03. Open Access</span>
            <h3 className="mt-2 font-display text-base font-bold text-[#F1F0E9]">
              Free Access Forever
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#B1B3A9]">
              ₹0 to browse, search, and discover. No commissions, paywalls, or hidden charges.
            </p>
          </div>
        </div>

        {/* CTA */}
        <div className="mt-10 sm:mt-12">
          <Link
            to="/companies"
            className="inline-flex items-center gap-2 rounded-sm bg-[#C7FF43] px-7 py-3.5 font-mono text-xs font-bold text-[#111310] transition-transform hover:scale-[1.02] active:scale-95 shadow-xl shrink-0"
          >
            <span>Explore Opportunities</span>
            <ArrowUpRight className="h-4 w-4 shrink-0" />
          </Link>
        </div>

      </div>
    </section>
  );
}
