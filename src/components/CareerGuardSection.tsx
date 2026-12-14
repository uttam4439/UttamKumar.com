import { ArrowRight, CheckCircle2, Link2, ShieldCheck, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';

export function CareerGuardSection() {
  return (
    <section className="border-b border-[#2B2E27] bg-[#111310] py-16 lg:py-24 text-[#F1F0E9]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between border-b border-[#2B2E27] pb-6 gap-4">
          <div>
            <span className="editorial-tag text-[#85877D] normal-case tracking-normal font-semibold">
              Candidate Safety Tool • CareerGuard
            </span>
            <h2 className="mt-3 font-display text-[clamp(1.65rem,4.8vw,3rem)] font-black uppercase tracking-tight leading-[1.08] text-[#F1F0E9] text-balance">
              Check Before You Trust.
            </h2>
            <p className="mt-2.5 text-[13.5px] sm:text-sm text-[#B1B3A9] max-w-[58ch] leading-relaxed text-pretty">
              Not every job offer is genuine. Evaluate recruitment messages, identify suspicious payment requests and verify application links before sharing your information.
            </p>
          </div>

          <div className="shrink-0">
            <Link
              to="/career-guard"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-sm bg-[#C7FF43] px-6 py-2.5 font-mono text-xs font-bold text-[#111310] transition-transform hover:scale-[1.02] active:scale-95 motion-reduce:transform-none"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Start Security Check</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-5">
            <div className="flex items-center justify-between text-[#C7FF43]">
              <span className="font-mono text-[10px] font-semibold">01. Recruitment Process</span>
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            </div>
            <h3 className="mt-3 font-display text-base font-bold text-[#F1F0E9]">
              Guided Warning Check
            </h3>
            <p className="mt-1.5 text-xs text-[#B1B3A9] leading-relaxed">
              Step-by-step evaluation for personal webmail recruiters, fake offer letters, and urgent acceptance pressure.
            </p>
          </div>

          <div className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-5">
            <div className="flex items-center justify-between text-[#C7FF43]">
              <span className="font-mono text-[10px] font-semibold">02. Payment &amp; Data Safety</span>
              <Wallet className="h-4 w-4 shrink-0" aria-hidden="true" />
            </div>
            <h3 className="mt-3 font-display text-base font-bold text-[#F1F0E9]">
              Fee &amp; Credential Screening
            </h3>
            <p className="mt-1.5 text-xs text-[#B1B3A9] leading-relaxed">
              Flags registration fees, personal UPI handles, and premature requests for OTPs or banking details.
            </p>
          </div>

          <div className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-5">
            <div className="flex items-center justify-between text-[#C7FF43]">
              <span className="font-mono text-[10px] font-semibold">03. Source Verification</span>
              <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            </div>
            <h3 className="mt-3 font-display text-base font-bold text-[#F1F0E9]">
              Official Domain Match
            </h3>
            <p className="mt-1.5 text-xs text-[#B1B3A9] leading-relaxed">
              Cross-checks application links against Opportunity Finder&rsquo;s 743 verified corporate domains cleanly.
            </p>
          </div>
        </div>

        <p className="mt-5 flex items-center gap-2 font-mono text-[11px] text-[#85877D]">
          <CheckCircle2 className="h-3.5 w-3.5 text-[#C7FF43] shrink-0" aria-hidden="true" />
          <span>Free to use. No account required. Risk assessments only—not guaranteed fraud detection.</span>
        </p>
      </div>
    </section>
  );
}
