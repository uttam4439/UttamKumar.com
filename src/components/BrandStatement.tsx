import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export function BrandStatement() {
  return (
    <section className="relative overflow-hidden border-b border-[#C9D0B6] bg-[#E5E8CE] py-10 sm:py-20 lg:py-28 text-[#292D29]">
      <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">

        {/* Editorial Stamp */}
        <div className="inline-flex items-center gap-2 border border-[#A9B99B] bg-[#F7F7EF] px-3.5 py-1.5 rounded-sm">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#567254]" />
          <span className="editorial-tag text-[#344B38] normal-case tracking-normal">
            Core Philosophy &amp; Mission
          </span>
        </div>

        {/* Master Tagline */}
        <h2 className="mt-5 sm:mt-8 font-display text-[clamp(1.35rem,5.2vw,4rem)] font-bold uppercase tracking-tight text-[#344B38] leading-[1.12] text-balance">
          <span className="inline-block">I FIND OPPORTUNITIES.</span>{' '}
          <span className="inline-block text-[#567254]">YOU JUST APPLY.</span>
        </h2>

        {/* Supporting Message */}
        <p className="mx-auto mt-3 sm:mt-6 max-w-[54ch] text-[13px] sm:text-[clamp(0.95rem,2vw,1.125rem)] leading-[1.55] text-[#292D29] text-pretty">
          <span className="sm:hidden">Official company career portals. Zero fees or middlemen.</span>
          <span className="hidden sm:inline">
            Discover companies, explore career opportunities and apply directly through their official career pages.{' '}
            No middlemen. No application fees. Your career journey in your hands.
          </span>
        </p>

        {/* 3 Pillars Architectural Grid */}
        <div className="mt-10 sm:mt-12 grid grid-cols-1 gap-4 text-left sm:grid-cols-3">
          <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6 shadow-xs">
            <span className="font-mono text-xs font-bold text-[#567254]">01. Direct Applications</span>
            <h3 className="mt-2 font-display text-base font-bold text-[#344B38]">
              Authentic Portals
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#585E53]">
              Every listed company connects directly to its official verified career page or corporate ATS.
            </p>
          </div>

          <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6 shadow-xs">
            <span className="font-mono text-xs font-bold text-[#567254]">02. Privacy First</span>
            <h3 className="mt-2 font-display text-base font-bold text-[#344B38]">
              Zero Data Collection
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#585E53]">
              We never collect candidate resumes, phone numbers, or passwords. Your job search remains private.
            </p>
          </div>

          <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6 shadow-xs">
            <span className="font-mono text-xs font-bold text-[#567254]">03. Open Access</span>
            <h3 className="mt-2 font-display text-base font-bold text-[#344B38]">
              Free Access Forever
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#585E53]">
              ₹0 to browse, search, and discover. No commissions, paywalls, or hidden charges.
            </p>
          </div>
        </div>

        {/* CTA */}
        <div className="mt-10 sm:mt-12">
          <Link
            to="/companies"
            className="btn-sage-primary inline-flex items-center gap-2 rounded-sm px-7 py-3.5 font-mono text-xs font-bold shrink-0"
          >
            <span>Explore Opportunities</span>
            <ArrowUpRight className="h-4 w-4 shrink-0" />
          </Link>
        </div>

      </div>
    </section>
  );
}
