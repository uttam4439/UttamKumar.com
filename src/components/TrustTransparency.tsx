import { CheckCircle2, Globe, Info, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { PageContainer } from './ui/PageContainer';
import { SectionHeader } from './ui/SectionHeader';

export function TrustTransparency() {
  const pillars = [
    {
      icon: Globe,
      tag: '01. Open Access',
      title: 'Free To Explore',
      description:
        'Open directory. No paywalls, no premium subscriptions, and no trial period traps.',
    },
    {
      icon: UserCheck,
      tag: '02. Privacy First',
      title: 'No Registration Required',
      description:
        'Explore all companies, career categories, and official links without creating an account or submitting contact data.',
    },
    {
      icon: Lock,
      tag: '03. Honest Listings',
      title: 'No Application Fees',
      description:
        'Opportunity Finder charges ₹0. We never ask for payments, processing deposits, or consultancy fees.',
    },
    {
      icon: ShieldCheck,
      tag: '04. Direct Applications',
      title: 'Zero Middlemen',
      description:
        'We do not act as agents or recruiters. We do not hold resumes or intermediate conversations.',
    },
    {
      icon: CheckCircle2,
      tag: '05. Genuine Opportunities',
      title: 'Official Company Portals',
      description:
        'Every single listing points directly to the verified corporate career portal or ATS of the hiring organization.',
    },
  ];

  return (
    <section className="border-b border-[#D4D9C4] bg-[#E5E8CE] py-12 sm:py-16 lg:py-20 text-[#30372F]">
      <PageContainer>
        <SectionHeader
          eyebrow="Trust & Transparency"
          eyebrowIcon={ShieldCheck}
          title="The Zero Rupee Standard"
          description="Our pledge to job seekers, students, and professionals navigating their career search."
          action={
            <p className="text-xs text-[#585E53] md:text-right">
              <span className="block font-semibold text-[#354B3B]">Free Career Discovery</span>
              <span>Privacy-First Architecture</span>
            </p>
          }
        />

        {/* 5 Pillars Grid */}
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {pillars.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="of-surface flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#567254]">{item.tag}</span>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D4D9C4] bg-[#EEF0DF] text-[#354B3B]">
                      <Icon className="h-4 w-4 text-[#567254]" strokeWidth={1.8} aria-hidden="true" />
                    </span>
                  </div>
                  <h3 className="mt-3.5 font-display text-base font-bold tracking-tight text-[#354B3B]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-[13px] leading-relaxed text-[#585E53] text-pretty">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Explicit Disclosure & Disclaimer Box */}
        <div className="of-surface mt-6 p-5 sm:p-6">
          <div className="flex items-start gap-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4D9C4] bg-[#EEF0DF]">
              <Info className="h-4 w-4 text-[#567254]" aria-hidden="true" />
            </span>
            <div>
              <span className="text-xs sm:text-sm font-semibold text-[#354B3B] block">
                Important Transparency Notice: The Free Access Guarantee
              </span>
              <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#30372F] text-pretty">
                Opportunity Finder serves exclusively as a career navigation directory. We direct users straight to authentic corporate careers websites — never request payments, deposits, OTPs, or personal fees from candidates.
              </p>
            </div>
          </div>
        </div>
      </PageContainer>
    </section>
  );
}
