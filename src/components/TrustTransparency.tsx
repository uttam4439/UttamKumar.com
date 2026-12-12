import { CheckCircle2, Info, Lock, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';

export function TrustTransparency() {
  const pillars = [
    {
      icon: Sparkles,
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
    <section className="border-b border-[#2B2E27] bg-[#111310] py-16 lg:py-24 text-[#F1F0E9]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="flex flex-col items-start lg:flex-row lg:items-end lg:justify-between gap-6 pb-12 border-b border-[#2B2E27]">
          <div>
            <div className="flex items-center gap-2">
              <span className="editorial-tag text-[#85877D] normal-case tracking-normal font-semibold">
                Trust and Transparency
              </span>
            </div>
            <h2 className="mt-3 font-display text-[clamp(1.65rem,4.8vw,3rem)] font-black uppercase tracking-tight leading-[1.08] text-[#F1F0E9] text-balance">
              The Zero Rupee Standard
            </h2>
            <p className="mt-2.5 text-[13.5px] sm:text-base text-[#B1B3A9] max-w-[52ch] leading-relaxed text-pretty">
              Our pledge to job seekers, students, and professionals navigating their career search.
            </p>
          </div>

          <div className="font-mono text-xs text-[#85877D] lg:text-right">
            <span>Privacy First Architecture</span>
            <span className="block text-[#C7FF43] font-bold">Free Career Discovery</span>
          </div>
        </div>

        {/* 5 Pillars Grid */}
        <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {pillars.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex flex-col justify-between rounded-sm border border-[#2B2E27] bg-[#181A16] p-5 lg:p-4 xl:p-5 transition-colors hover:border-[#C7FF43]/50"
              >
                <div>
                  <div className="flex items-center justify-between text-[#85877D]">
                    <span className="font-mono text-[10px] text-[#C7FF43] font-semibold">{item.tag}</span>
                    <Icon className="h-4 w-4 shrink-0 text-[#C7FF43]" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-bold tracking-tight text-[#F1F0E9]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-[13px] sm:text-xs leading-relaxed text-[#B1B3A9] text-pretty">
                    {item.description}
                  </p>
                </div>
                <div className="mt-6 pt-3 border-t border-[#2B2E27] font-mono text-[10px] text-[#85877D]">
                  Our Commitment
                </div>
              </div>
            );
          })}
        </div>

        {/* Explicit Disclosure & Disclaimer Box */}
        <div className="mt-10 rounded-sm border border-[#2B2E27] bg-[#151713] p-5 sm:p-7">
          <div className="flex items-start gap-3.5 sm:gap-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-[#C7FF43]/10 text-[#C7FF43]">
              <Info className="h-5 w-5 shrink-0" aria-hidden="true" />
            </div>
            <div>
              <span className="font-mono text-xs font-bold text-[#C7FF43] block">
                Important Transparency Notice: The Free Access Guarantee
              </span>
              <p className="mt-2 text-[13px] sm:text-sm leading-relaxed text-[#B1B3A9] text-pretty">
                The <strong className="text-[#F1F0E9]">&ldquo;0 ₹ TO GET A JOB&rdquo;</strong> message communicates <strong className="text-[#F1F0E9]">100% free and open access</strong> to this career discovery platform. Opportunity Finder does not charge application fees, subscriptions, or placement fees. We are an open discovery index, <strong className="text-[#F1F0E9]">not an employer or job agency</strong>. We do not promise, guarantee, or award job offers — hiring evaluations, selections, and outcomes remain solely in the control of the respective corporate employers.
              </p>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
