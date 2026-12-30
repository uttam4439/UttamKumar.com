import { Link } from 'react-router-dom';

export function CareerGuardSection() {
  return (
    <section className="border-b border-[#C9D0B6] bg-[#F7F7EF] py-12 sm:py-16 lg:py-20 text-[#292D29]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between border-b border-[#DDE2CB] pb-5 sm:pb-6 gap-4">
          <div>
            <div className="inline-flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#567254]">
                Candidate Safety Tool · CareerGuard
              </span>
              <span className="rounded-xs border border-[#A9B99B] bg-[#EEF1DF] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#344B38] leading-none">
                Beta
              </span>
            </div>
            <h2 className="mt-2 font-display text-[clamp(1.65rem,4.5vw,2.75rem)] font-bold tracking-tight leading-[1.1] text-[#344B38] text-balance">
              Check Before You Trust.
            </h2>
            <p className="mt-2 text-sm text-[#585E53] max-w-[58ch] leading-relaxed text-pretty">
              <span className="sm:hidden">Verify suspicious offers, payment requests, and job links in seconds.</span>
              <span className="hidden sm:inline">
                Not every job offer is genuine. Evaluate recruitment messages, identify suspicious payment requests and verify application links before sharing your information.
              </span>
            </p>
          </div>

          <div className="shrink-0">
            <Link
              to="/career-guard"
              className="btn-sage-primary inline-flex min-h-[42px] items-center justify-center px-5 py-2 text-sm font-medium"
            >
              Start Security Check
            </Link>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-md border border-[#C9D0B6] bg-[#EEF1DF]/65 p-5">
            <span className="text-xs font-semibold text-[#567254]">01 · Recruitment Process</span>
            <h3 className="mt-2 font-display text-base font-bold text-[#344B38]">
              Guided Warning Check
            </h3>
            <p className="mt-1.5 text-xs sm:text-[13px] text-[#585E53] leading-relaxed">
              Step-by-step evaluation for personal webmail recruiters, fake offer letters, and urgent acceptance pressure.
            </p>
          </div>

          <div className="rounded-md border border-[#C9D0B6] bg-[#EEF1DF]/65 p-5">
            <span className="text-xs font-semibold text-[#567254]">02 · Payment &amp; Data Safety</span>
            <h3 className="mt-2 font-display text-base font-bold text-[#344B38]">
              Fee &amp; Credential Screening
            </h3>
            <p className="mt-1.5 text-xs sm:text-[13px] text-[#585E53] leading-relaxed">
              Flags registration fees, personal UPI handles, and premature requests for OTPs or banking details.
            </p>
          </div>

          <div className="rounded-md border border-[#C9D0B6] bg-[#EEF1DF]/65 p-5">
            <span className="text-xs font-semibold text-[#567254]">03 · Source Verification</span>
            <h3 className="mt-2 font-display text-base font-bold text-[#344B38]">
              Official Domain Match
            </h3>
            <p className="mt-1.5 text-xs sm:text-[13px] text-[#585E53] leading-relaxed">
              Cross-checks application links against Opportunity Finder&rsquo;s verified corporate domains cleanly.
            </p>
          </div>
        </div>

        <p className="mt-5 text-xs text-[#585E53]">
          Free to use. No account required. Beta release — risk assessments only, not guaranteed fraud detection.
        </p>
      </div>
    </section>
  );
}
