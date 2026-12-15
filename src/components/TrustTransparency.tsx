import { CheckCircle2, Globe, Info, Lock, ShieldCheck, UserCheck } from 'lucide-react';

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
    <section className="border-b border-[#C9D0B6] bg-[#E5E8CE] py-10 sm:py-16 lg:py-24 text-[#292D29]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

        {/* Header */}
        <div className="flex flex-col items-start lg:flex-row lg:items-end lg:justify-between gap-4 sm:gap-6 pb-8 sm:pb-12 border-b border-[#C9D0B6]">
          <div>
            <div className="flex items-center gap-2">
              <span className="editorial-tag text-[#567254] normal-case tracking-normal font-semibold">
                Trust and Transparency
              </span>
            </div>
            <h2 className="mt-3 font-display text-[clamp(1.65rem,4.8vw,3rem)] font-bold uppercase tracking-tight leading-[1.08] text-[#344B38] text-balance">
              The Zero Rupee Standard
            </h2>
            <p className="mt-2.5 text-[13.5px] sm:text-base text-[#585E53] max-w-[52ch] leading-relaxed text-pretty">
              Our pledge to job seekers, students, and professionals navigating their career search.
            </p>
          </div>

          <div className="font-mono text-xs text-[#585E53] lg:text-right">
            <span>Privacy First Architecture</span>
            <span className="block text-[#344B38] font-bold">Free Career Discovery</span>
          </div>
        </div>

        {/* 5 Pillars Grid */}
        <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {pillars.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex flex-col justify-between rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 lg:p-4 xl:p-5 transition-all hover:border-[#789575] shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between text-[#567254]">
                    <span className="font-mono text-[10px] text-[#567254] font-semibold">{item.tag}</span>
                    <Icon className="h-4 w-4 shrink-0 text-[#789575]" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-bold tracking-tight text-[#344B38]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-[13px] sm:text-xs leading-relaxed text-[#585E53] text-pretty">
                    {item.description}
                  </p>
                </div>
                <div className="mt-6 pt-3 border-t border-[#DDE2CB] font-mono text-[10px] text-[#777D72]">
                  Our Commitment
                </div>
              </div>
            );
          })}
        </div>

        {/* Explicit Disclosure & Disclaimer Box */}
        <div className="mt-10 rounded-md border border-[#A9B99B] bg-[#F7F7EF] p-5 sm:p-7 shadow-xs">
          <div className="flex items-start gap-3.5 sm:gap-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-[#E5E8CE] border border-[#C9D0B6] text-[#344B38]">
              <Info className="h-5 w-5 shrink-0 text-[#567254]" aria-hidden="true" />
            </div>
            <div>
              <span className="font-mono text-xs font-bold text-[#344B38] block">
                Important Transparency Notice: The Free Access Guarantee
              </span>
              <p className="mt-2 text-[13px] sm:text-sm leading-relaxed text-[#292D29] text-pretty">
                The <strong className="text-[#344B38]">&ldquo;0 ₹ TO GET A JOB&rdquo;</strong> message communicates <strong className="text-[#344B38]">100% free and open access</strong> to this career discovery platform. Opportunity Finder does not charge application fees, subscriptions, or placement fees. We are an open discovery index, <strong className="text-[#344B38]">not an employer or job agency</strong>. We do not promise, guarantee, or award job offers — hiring evaluations, selections, and outcomes remain solely in the control of the respective corporate employers.
              </p>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
