import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export function BrandStatement() {
  return (
    <section className="relative overflow-hidden border-b border-[#2B2E27] bg-[#111310] py-16 sm:py-20 lg:py-28 text-[#F1F0E9]">
      <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
        
        {/* Editorial Stamp */}
        <div className="inline-flex items-center gap-2 border border-[#2B2E27] bg-[#181A16] px-3.5 py-1.5 rounded-sm">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#C7FF43]" />
          <span className="editorial-tag text-[#C7FF43]">
            CORE PHILOSOPHY // MANIFESTO
          </span>
        </div>

        {/* Master Tagline */}
        <h2 className="mt-6 sm:mt-8 font-display text-3xl sm:text-5xl lg:text-6xl xl:text-7xl font-black uppercase tracking-tight text-[#F1F0E9] leading-tight">
          I FIND OPPORTUNITIES. <br />
          <span className="text-[#C7FF43]">YOU JUST APPLY.</span>
        </h2>

        {/* Supporting Message */}
        <p className="mx-auto mt-4 sm:mt-6 max-w-2xl text-xs sm:text-base md:text-lg leading-relaxed text-[#B1B3A9]">
          Discover companies, explore career opportunities and apply directly through their official career pages. <br className="hidden sm:inline" />
          No middlemen. No application fees. Your career journey in your hands.
        </p>

        {/* 3 Pillars Architectural Grid */}
        <div className="mt-10 sm:mt-12 grid grid-cols-1 gap-4 text-left sm:grid-cols-3">
          <div className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-5 sm:p-6">
            <span className="font-mono text-xs font-bold text-[#C7FF43]">01 // DIRECT</span>
            <h3 className="mt-2 font-display text-base font-bold uppercase text-[#F1F0E9]">
              Authentic Portals
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#B1B3A9]">
              Every listed company connects directly to its official verified career page or corporate ATS.
            </p>
          </div>

          <div className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-5 sm:p-6">
            <span className="font-mono text-xs font-bold text-[#70C8FF]">02 // PRIVATE</span>
            <h3 className="mt-2 font-display text-base font-bold uppercase text-[#F1F0E9]">
              Zero Data Collection
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#B1B3A9]">
              We never collect candidate resumes, phone numbers, or passwords. Your job search remains private.
            </p>
          </div>

          <div className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-5 sm:p-6">
            <span className="font-mono text-xs font-bold text-[#D4C7FF]">03 // OPEN</span>
            <h3 className="mt-2 font-display text-base font-bold uppercase text-[#F1F0E9]">
              100% Free Forever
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
            className="inline-flex items-center gap-2 rounded-sm bg-[#C7FF43] px-7 py-3.5 font-mono text-xs font-bold uppercase tracking-wider text-[#111310] transition-transform hover:scale-[1.02] active:scale-95 shadow-xl shrink-0"
          >
            <span>EXPLORE OPPORTUNITIES ↗</span>
            <ArrowUpRight className="h-4 w-4 shrink-0" />
          </Link>
        </div>

      </div>
    </section>
  );
}
