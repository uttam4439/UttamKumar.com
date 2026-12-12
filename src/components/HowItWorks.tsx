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
      className="scroll-mt-16 border-b border-[#DCD9CE] bg-[#F1F0E9] py-16 lg:py-24 text-[#111310]"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="border-b border-[#DCD9CE] pb-8">
          <div className="flex items-center gap-2">
            <span className="editorial-tag text-[#585A52] normal-case tracking-normal font-semibold">
              Three Simple Steps
            </span>
          </div>

          <div className="mt-4 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
            <div>
              <h2 className="font-display text-[clamp(1.75rem,5vw,3.5rem)] font-black uppercase tracking-tight leading-[1.08] text-[#111310] text-balance">
                How It Works
              </h2>
              <p className="mt-2.5 text-[13.5px] sm:text-base text-[#585A52] max-w-[52ch] leading-relaxed text-pretty">
                A transparent, zero-friction path from career discovery to direct official application.
              </p>
            </div>

            <div className="rounded-sm border border-[#111310] bg-[#111310] px-4 py-3 text-[#F1F0E9] shrink-0">
              <span className="font-mono text-xs font-bold tracking-normal text-[#C7FF43] block">
                Core Philosophy:
              </span>
              <span className="font-display text-sm font-bold tracking-normal mt-0.5 block">
                I find opportunities. You just apply.
              </span>
            </div>
          </div>
        </div>

        {/* 3 Step Broadsheet Columns */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#DCD9CE]">
          {steps.map((step, idx) => (
            <div
              key={step.num}
              className={`flex flex-col justify-between py-8 md:py-0 ${
                idx === 0 ? 'md:pr-8' : idx === 1 ? 'md:px-8' : 'md:pl-8'
              }`}
            >
              <div>
                <span className="font-display text-5xl sm:text-7xl font-black text-[#111310] opacity-25 leading-none block">
                  {step.num}
                </span>

                <h3 className="mt-4 font-display text-xl sm:text-2xl font-bold tracking-tight text-[#111310]">
                  {step.title}
                </h3>

                <p className="mt-2 font-mono text-[12.5px] sm:text-xs font-bold text-[#111310] leading-snug text-pretty">
                  {step.subtitle}
                </p>

                <p className="mt-3 text-[13.5px] sm:text-sm leading-relaxed text-[#585A52] text-pretty">
                  {step.detail}
                </p>
              </div>

              <div className="mt-8 pt-4 border-t border-[#DCD9CE] font-mono text-[11px] text-[#585A52] flex items-center justify-between">
                <span>{step.badge}</span>
                <span className="text-[#111310] font-bold">Direct Link</span>
              </div>
            </div>
          ))}
        </div>

        {/* Master Statement from Section 6 */}
        <div className="mt-12 sm:mt-16 rounded-sm border-2 border-[#111310] bg-[#E8E7DF] p-5 sm:p-8 text-center">
          <span className="editorial-tag text-[#585A52] block mb-2 normal-case tracking-normal">
            Autonomy &amp; Direct Control
          </span>
          <p className="font-display text-[clamp(1.0625rem,3.6vw,2.15rem)] font-black uppercase tracking-tight leading-snug text-[#111310] text-balance">
            &ldquo;Your Career Journey. Your Application. Your Control.&rdquo;
          </p>
        </div>

      </div>
    </section>
  );
}
