export function HowItWorks() {
  const steps = [
    {
      num: '01',
      title: 'I Find',
      badge: 'Continuous Curation',
      subtitle: 'We discover and organize official company career pages.',
      detail:
        'Continuous research and verification of direct employer career portals and applicant tracking systems across industry sectors.',
    },
    {
      num: '02',
      title: 'You Explore',
      badge: 'Open Discovery',
      subtitle:
        'Search career categories such as Development, Mobile, Design, AI and more.',
      detail:
        'Navigate 20 curated fields, filter by region and work mode (Remote/Hybrid), and discover verified hiring companies without mandatory accounts.',
    },
    {
      num: '03',
      title: 'You Apply',
      badge: '100% Free Access',
      subtitle: "Visit the company's official website and apply directly.",
      detail:
        'One-click redirect to the authentic employer ATS. No intermediary forms, no resume harvesting, and zero application fees.',
    },
  ];

  return (
    <section
      id="how-it-works"
      className="scroll-mt-16 border-b border-[#C9D0B6] bg-[#F7F7EF] py-10 sm:py-16 lg:py-24 text-[#292D29]"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="border-b border-[#DDE2CB] pb-6 sm:pb-8">
          <div className="flex items-center gap-2">
            <span className="editorial-tag text-[#567254] normal-case tracking-normal font-semibold">
              Three Simple Steps
            </span>
          </div>

          <div className="mt-4 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
            <div>
              <h2 className="font-display text-[clamp(1.75rem,5vw,3.25rem)] font-bold uppercase tracking-tight leading-[1.08] text-[#344B38] text-balance">
                How It Works
              </h2>
              <p className="mt-2.5 text-[13.5px] sm:text-base text-[#585E53] max-w-[52ch] leading-relaxed text-pretty">
                A transparent, zero-friction path from career discovery to direct official application.
              </p>
            </div>

            <div className="rounded-sm border border-[#A9B99B] bg-[#344B38] px-4 py-3 text-[#F7F7EF] shrink-0">
              <span className="font-mono text-xs font-bold tracking-normal text-[#E5E8CE] block">
                Core Philosophy:
              </span>
              <span className="font-display text-sm font-bold tracking-normal mt-0.5 block">
                I find opportunities. You just apply.
              </span>
            </div>
          </div>
        </div>

        {/* 3 Step Broadsheet Columns */}
        <div className="mt-6 sm:mt-12 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#DDE2CB]">
          {steps.map((step, idx) => (
            <div
              key={step.num}
              className={`flex flex-col justify-between py-5 sm:py-8 md:py-0 ${
                idx === 0 ? 'md:pr-8' : idx === 1 ? 'md:px-8' : 'md:pl-8'
              }`}
            >
              <div>
                <span className="font-display text-4xl sm:text-7xl font-bold text-[#789575]/45 leading-none block">
                  {step.num}
                </span>

                <h3 className="mt-2.5 sm:mt-4 font-display text-lg sm:text-2xl font-bold tracking-tight text-[#344B38]">
                  {step.title}
                </h3>

                <p className="mt-1.5 sm:mt-2 font-mono text-[12px] sm:text-xs font-bold text-[#344B38] leading-snug text-pretty">
                  {step.subtitle}
                </p>

                <p className="hidden sm:block mt-3 text-[13.5px] sm:text-sm leading-relaxed text-[#585E53] text-pretty">
                  {step.detail}
                </p>
              </div>

              <div className="mt-4 sm:mt-8 pt-3 sm:pt-4 border-t border-[#DDE2CB] font-mono text-[11px] text-[#585E53] flex items-center justify-between">
                <span>{step.badge}</span>
                <span className="text-[#344B38] font-bold">Direct Link</span>
              </div>
            </div>
          ))}
        </div>

        {/* Autonomy & Direct Control */}
        <div className="mt-12 sm:mt-16 rounded-md border border-[#A9B99B] bg-[#E5E8CE] p-5 sm:p-8 text-center">
          <span className="editorial-tag text-[#567254] block mb-2 normal-case tracking-normal">
            Autonomy &amp; Direct Control
          </span>
          <p className="font-display text-[clamp(1.0625rem,3.6vw,2.15rem)] font-bold uppercase tracking-tight leading-snug text-[#344B38] text-balance">
            &ldquo;Your Career Journey. Your Application. Your Control.&rdquo;
          </p>
        </div>

      </div>
    </section>
  );
}
