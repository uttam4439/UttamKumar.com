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
      className="scroll-mt-16 border-b border-[#C9D0B6] bg-[#F7F7EF] py-12 sm:py-16 lg:py-20 text-[#292D29]"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="border-b border-[#DDE2CB] pb-6 sm:pb-8">
          <span className="text-xs font-semibold text-[#567254]">
            Three Simple Steps
          </span>

          <div className="mt-2.5 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
            <div>
              <h2 className="font-display text-[clamp(1.65rem,4.5vw,2.75rem)] font-bold tracking-tight leading-[1.1] text-[#344B38] text-balance">
                How It Works
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[#585E53] max-w-[54ch] leading-relaxed text-pretty">
                A transparent, zero-friction path from career discovery to direct official application.
              </p>
            </div>
          </div>
        </div>

        {/* 3 Step Editorial Columns */}
        <div className="mt-6 sm:mt-10 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#DDE2CB]">
          {steps.map((step, idx) => (
            <div
              key={step.num}
              className={`flex flex-col justify-between py-5 sm:py-7 md:py-0 ${
                idx === 0 ? 'md:pr-8' : idx === 1 ? 'md:px-8' : 'md:pl-8'
              }`}
            >
              <div>
                <span className="font-display text-3xl sm:text-5xl font-bold text-[#6B8769] leading-none block">
                  {step.num}
                </span>

                <h3 className="mt-2.5 sm:mt-4 font-display text-lg sm:text-xl font-bold tracking-tight text-[#344B38]">
                  {step.title}
                </h3>

                <p className="mt-1.5 text-sm font-medium text-[#344B38] leading-snug text-pretty">
                  {step.subtitle}
                </p>

                <p className="hidden sm:block mt-2.5 text-xs sm:text-sm leading-relaxed text-[#585E53] text-pretty">
                  {step.detail}
                </p>
              </div>

              <div className="mt-4 sm:mt-6 pt-3 border-t border-[#DDE2CB] text-xs font-medium text-[#585E53]">
                <span>{step.badge}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Autonomy & Direct Control */}
        <div className="mt-10 sm:mt-14 border-t border-[#DDE2CB] pt-8 text-center">
          <span className="text-xs font-semibold text-[#567254] block mb-1.5">
            Autonomy &amp; Direct Control
          </span>
          <p className="font-display text-lg sm:text-2xl font-bold tracking-tight leading-snug text-[#344B38] text-balance">
            Your Career Journey. Your Application. Your Control.
          </p>
        </div>

      </div>
    </section>
  );
}
