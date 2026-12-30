import { Globe, Lock, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageContainer } from './ui/PageContainer';

export function BrandStatement() {
  const highlights = [
    {
      step: '01 · Direct Applications',
      title: 'Authentic Portals',
      icon: ShieldCheck,
      description:
        'Every listed company connects directly to its official verified career page or corporate ATS.',
    },
    {
      step: '02 · Privacy First',
      title: 'Zero Data Collection',
      icon: Lock,
      description:
        'We never collect candidate resumes, phone numbers, or passwords. Your job search remains private.',
    },
    {
      step: '03 · Open Access',
      title: 'Free Access Forever',
      icon: Globe,
      description:
        '₹0 to browse, search, and discover. No commissions, paywalls, or hidden charges.',
    },
  ];

  return (
    <section className="relative overflow-hidden border-b border-[#D4D9C4] bg-[#E5E8CE] py-12 sm:py-16 lg:py-24 text-[#30372F]">
      <PageContainer className="text-center">
        {/* Editorial Tagline */}
        <span className="text-xs font-semibold text-[#567254]">
          Core Philosophy &amp; Mission
        </span>

        {/* Master Tagline */}
        <h2 className="mt-3 sm:mt-4 font-display text-[clamp(1.35rem,4.5vw,3.15rem)] font-bold tracking-tight text-[#354B3B] leading-[1.12] text-balance">
          I find opportunities. You just apply.
        </h2>

        {/* Supporting Message */}
        <p className="mx-auto mt-3 sm:mt-4 max-w-[54ch] text-sm sm:text-base leading-relaxed text-[#30372F] text-pretty">
          <span className="sm:hidden">Official company career portals. Zero fees or middlemen.</span>
          <span className="hidden sm:inline">
            Discover companies, explore career opportunities and apply directly through their official career pages. No middlemen. No application fees.
          </span>
        </p>

        {/* 3 Pillars Architectural Grid */}
        <div className="mx-auto mt-8 sm:mt-10 max-w-5xl grid grid-cols-1 gap-4 text-left sm:grid-cols-3">
          {highlights.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="of-surface p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#567254]">{item.step}</span>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D4D9C4] bg-[#EEF0DF]">
                    <Icon className="h-4 w-4 text-[#567254]" strokeWidth={1.8} aria-hidden="true" />
                  </span>
                </div>
                <h3 className="mt-3 font-display text-base font-bold text-[#354B3B]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs sm:text-[13px] leading-relaxed text-[#585E53]">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>

        {/* Quiet Closing Navigation */}
        <div className="mt-8 sm:mt-10 flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/companies"
            className="btn-sage-secondary inline-flex min-h-[44px] items-center justify-center px-6 py-2 text-sm"
          >
            Browse Company Directory
          </Link>
        </div>
      </PageContainer>
    </section>
  );
}
