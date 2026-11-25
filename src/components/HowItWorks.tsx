export function HowItWorks() {
  const steps = [
    {
      num: '01',
      title: 'I FIND',
      subtitle: 'We discover and organize official company career pages.',
      detail:
        'Continuous research and verification of direct employer career portals and applicant tracking systems across industry sectors.',
    },
    {
      num: '02',
      title: 'YOU EXPLORE',
      subtitle:
        'Search career categories such as Development, Animation, Mobile App Development, Design, AI and more.',
      detail:
        'Navigate 19+ curated fields, filter by region and work mode (Remote/Hybrid), and discover verified hiring companies without mandatory accounts.',
    },
    {
      num: '03',
      title: 'YOU APPLY',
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
            <span className="h-2 w-2 rounded-full bg-[#111310] shrink-0" />
            <span className="editorial-tag text-[#585A52]">
              PLATFORM ARCHITECTURE // 3-STEP SYSTEM
            </span>
          </div>

          <div className="mt-4 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
            <div>
              <h2 className="font-display text-3xl sm:text-5xl lg:text-6xl font-black uppercase tracking-tight text-[#111310]">
                HOW IT WORKS.
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[#585A52] max-w-xl">
                A transparent, zero-friction path from career discovery to direct official application.
              </p>
            </div>

            <div className="rounded-sm border border-[#111310] bg-[#111310] px-4 py-3 text-[#F1F0E9] shrink-0">
              <span className="font-mono text-xs font-bold tracking-widest text-[#C7FF43] uppercase block">
                CORE PHILOSOPHY:
              </span>
              <span className="font-display text-sm font-bold tracking-wide uppercase mt-0.5 block">
                I FIND OPPORTUNITIES. YOU JUST APPLY.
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

                <h3 className="mt-4 font-display text-xl sm:text-2xl font-bold uppercase tracking-tight text-[#111310]">
                  {step.num} — {step.title}
                </h3>

                <p className="mt-2 font-mono text-xs font-bold text-[#111310] uppercase">
                  {step.subtitle}
                </p>

                <p className="mt-3 text-xs sm:text-sm leading-relaxed text-[#585A52]">
                  {step.detail}
                </p>
              </div>

              <div className="mt-8 pt-4 border-t border-[#DCD9CE] font-mono text-[11px] text-[#585A52] flex items-center justify-between">
                <span>PHASE // {step.num}</span>
                <span className="text-[#111310] font-bold">VERIFIED</span>
              </div>
            </div>
          ))}
        </div>

        {/* Master Statement from Section 6 */}
        <div className="mt-12 sm:mt-16 rounded-sm border-2 border-[#111310] bg-[#E8E7DF] p-5 sm:p-8 text-center">
          <span className="editorial-tag text-[#585A52] block mb-2">
            AUTONOMY &amp; EMPOWERMENT
          </span>
          <p className="font-display text-base sm:text-2xl md:text-3xl lg:text-4xl font-black uppercase tracking-tight text-[#111310]">
            &ldquo;YOUR CAREER JOURNEY. YOUR APPLICATION. YOUR CONTROL.&rdquo;
          </p>
        </div>

      </div>
    </section>
  );
}
