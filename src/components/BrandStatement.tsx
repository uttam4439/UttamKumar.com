import { Link } from 'react-router-dom';

export function BrandStatement() {
  return (
    <section className="relative overflow-hidden border-b border-[#C9D0B6] bg-[#E5E8CE] py-12 sm:py-16 lg:py-24 text-[#292D29]">
      <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">

        {/* Editorial Tagline */}
        <span className="text-xs font-semibold text-[#567254]">
          Core Philosophy &amp; Mission
        </span>

        {/* Master Tagline */}
        <h2 className="mt-3 sm:mt-4 font-display text-[clamp(1.35rem,4.5vw,3.25rem)] font-bold tracking-tight text-[#344B38] leading-[1.12] text-balance">
          I find opportunities. You just apply.
        </h2>

        {/* Supporting Message */}
        <p className="mx-auto mt-3 sm:mt-4 max-w-[54ch] text-sm sm:text-base leading-relaxed text-[#292D29] text-pretty">
          <span className="sm:hidden">Official company career portals. Zero fees or middlemen.</span>
          <span className="hidden sm:inline">
            Discover companies, explore career opportunities and apply directly through their official career pages. No middlemen. No application fees.
          </span>
        </p>

        {/* 3 Pillars Architectural Grid */}
        <div className="mt-8 sm:mt-10 grid grid-cols-1 gap-4 text-left sm:grid-cols-3">
          <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5">
            <span className="text-xs font-semibold text-[#567254]">01 · Direct Applications</span>
            <h3 className="mt-2 font-display text-base font-bold text-[#344B38]">
              Authentic Portals
            </h3>
            <p className="mt-1.5 text-xs sm:text-[13px] leading-relaxed text-[#585E53]">
              Every listed company connects directly to its official verified career page or corporate ATS.
            </p>
          </div>

          <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5">
            <span className="text-xs font-semibold text-[#567254]">02 · Privacy First</span>
            <h3 className="mt-2 font-display text-base font-bold text-[#344B38]">
              Zero Data Collection
            </h3>
            <p className="mt-1.5 text-xs sm:text-[13px] leading-relaxed text-[#585E53]">
              We never collect candidate resumes, phone numbers, or passwords. Your job search remains private.
            </p>
          </div>

          <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5">
            <span className="text-xs font-semibold text-[#567254]">03 · Open Access</span>
            <h3 className="mt-2 font-display text-base font-bold text-[#344B38]">
              Free Access Forever
            </h3>
            <p className="mt-1.5 text-xs sm:text-[13px] leading-relaxed text-[#585E53]">
              ₹0 to browse, search, and discover. No commissions, paywalls, or hidden charges.
            </p>
          </div>
        </div>

        {/* Quiet Closing Navigation */}
        <div className="mt-8 sm:mt-10 flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/companies"
            className="btn-sage-secondary inline-flex min-h-[42px] items-center justify-center px-5 py-2 text-sm font-medium"
          >
            Browse Company Directory
          </Link>
        </div>

      </div>
    </section>
  );
}
