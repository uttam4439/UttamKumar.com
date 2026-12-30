import { Compass, ExternalLink, Search, ShieldCheck } from 'lucide-react';
import { PageContainer } from './ui/PageContainer';
import { SectionHeader } from './ui/SectionHeader';

export function HowItWorks() {
  const steps = [
    {
      num: '01',
      title: 'I Find',
      badge: 'Continuous Curation',
      icon: ShieldCheck,
      subtitle: 'We discover and organize official company career pages.',
      detail:
        'Systematic verification of direct employer career portals and applicant tracking systems across industry sectors.',
    },
    {
      num: '02',
      title: 'You Explore',
      badge: 'Open Discovery',
      icon: Search,
      subtitle: 'Filter by skills, category, country, or remote work mode.',
      detail:
        'Navigate 20 curated fields, filter by region or location, and compare verified hiring organizations without mandatory accounts.',
    },
    {
      num: '03',
      title: 'You Apply',
      badge: '100% Free Access',
      icon: ExternalLink,
      subtitle: "Visit the company's official website and apply directly.",
      detail:
        'Direct handoff to the authentic employer portal. No intermediary forms, no resume harvesting, and zero application fees.',
    },
  ];

  return (
    <section
      id="how-it-works"
      className="scroll-mt-16 border-b border-[#D4D9C4] bg-[#F8F8F0] py-12 sm:py-16 lg:py-20 text-[#30372F]"
    >
      <PageContainer>
        <SectionHeader
          eyebrow="Three Simple Steps"
          eyebrowIcon={Compass}
          title="How It Works"
          description="A transparent, zero-friction path from career discovery to direct official application."
        />

        {/* 3 Step Editorial Cards */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-5">
          {steps.map((step) => {
            const StepIcon = step.icon;
            return (
              <div
                key={step.num}
                className="flex flex-col justify-between rounded-xl border border-[#D4D9C4] bg-[#EEF0DF]/55 p-6 transition-colors hover:border-[#A9B99B]"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-display text-3xl sm:text-4xl font-bold text-[#789575] leading-none">
                      {step.num}
                    </span>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4D9C4] bg-[#F8F8F0] text-[#354B3B]">
                      <StepIcon className="h-4 w-4 text-[#567254]" strokeWidth={1.8} aria-hidden="true" />
                    </span>
                  </div>

                  <h3 className="mt-4 font-display text-lg sm:text-xl font-bold tracking-tight text-[#354B3B]">
                    {step.title}
                  </h3>

                  <p className="mt-1.5 text-sm font-semibold text-[#30372F] leading-snug text-pretty">
                    {step.subtitle}
                  </p>

                  <p className="mt-2.5 text-xs sm:text-[13.5px] leading-relaxed text-[#585E53] text-pretty">
                    {step.detail}
                  </p>
                </div>

                <div className="mt-5 pt-3 border-t border-[#D4D9C4] text-xs font-medium text-[#567254]">
                  {step.badge}
                </div>
              </div>
            );
          })}
        </div>

        {/* Autonomy & Direct Control */}
        <div className="mt-10 sm:mt-12 border-t border-[#E4E7D4] pt-8 text-center">
          <span className="text-xs font-semibold text-[#567254] block mb-1.5">
            Autonomy &amp; Direct Control
          </span>
          <p className="font-display text-lg sm:text-2xl font-bold tracking-tight leading-snug text-[#354B3B] text-balance">
            Your Career Journey. Your Application. Your Control.
          </p>
        </div>
      </PageContainer>
    </section>
  );
}
