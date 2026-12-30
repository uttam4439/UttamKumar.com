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
    <section className="border-b border-[#C9D0B6] bg-[#E5E8CE] py-12 sm:py-16 lg:py-20 text-[#292D29]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

        {/* Header */}
        <div className="flex flex-col items-start lg:flex-row lg:items-end lg:justify-between gap-4 pb-6 sm:pb-8 border-b border-[#C9D0B6]">
          <div>
            <span className="text-xs font-semibold text-[#435B41]">
              Trust &amp; Transparency
            </span>
            <h2 className="mt-2 font-display text-[clamp(1.65rem,4.5vw,2.75rem)] font-bold tracking-tight leading-[1.1] text-[#344B38] text-balance">
              The Zero Rupee Standard
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[#585E53] max-w-[54ch] leading-relaxed text-pretty">
              Our pledge to job seekers, students, and professionals navigating their career search.
            </p>
          </div>

          <p className="text-xs text-[#585E53] lg:text-right">
            <span className="block font-semibold text-[#344B38]">Free Career Discovery</span>
            <span>Privacy-First Architecture</span>
          </p>
        </div>

        {/* 5 Pillars Grid */}
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5 sm:gap-4">
          {pillars.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex flex-col justify-between rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-4 sm:p-5"
              >
                <div>
                  <div className="flex items-center justify-between text-[#567254]">
                    <span className="text-[11px] font-semibold text-[#567254]">{item.tag}</span>
                    <Icon className="h-4 w-4 shrink-0 text-[#789575]" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3 font-display text-base font-bold tracking-tight text-[#344B38]">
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
        <div className="mt-8 rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6">
          <div className="flex items-start gap-3.5">
            <Info className="h-5 w-5 shrink-0 text-[#567254] mt-0.5" aria-hidden="true" />
            <div>
              <span className="text-xs sm:text-sm font-semibold text-[#344B38] block">
                Important Transparency Notice: The Free Access Guarantee
              </span>
              <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#292D29] text-pretty">
                The <strong className="text-[#344B38]">&ldquo;0 ₹ TO GET A JOB&rdquo;</strong> message communicates <strong className="text-[#344B38]">100% free and open access</strong> to this career discovery platform. Opportunity Finder does not charge application fees, subscriptions, or placement fees. We are an open discovery index, <strong className="text-[#344B38]">not an employer or job agency</strong>. We do not promise, guarantee, or award job offers — hiring evaluations, selections, and outcomes remain solely in the control of the respective corporate employers.
              </p>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
