import { Link } from 'react-router-dom';
import { Link2, Mail, ShieldCheck, Wallet } from 'lucide-react';
import { PageContainer } from './ui/PageContainer';
import { SectionHeader } from './ui/SectionHeader';
import { StatusBadge } from './ui/StatusBadge';

export function CareerGuardSection() {
  const pillars = [
    {
      step: '01 · Recruitment Process',
      title: 'Guided Warning Check',
      icon: Mail,
      description:
        'Step-by-step evaluation for personal webmail recruiters, fake offer letters, and urgent acceptance pressure.',
    },
    {
      step: '02 · Payment & Data Safety',
      title: 'Fee & Credential Screening',
      icon: Wallet,
      description:
        'Flags registration fees, personal UPI handles, and premature requests for OTPs or banking details.',
    },
    {
      step: '03 · Source Verification',
      title: 'Official Domain Match',
      icon: Link2,
      description:
        "Cross-checks application links against Opportunity Finder's verified corporate domains cleanly.",
    },
  ];

  return (
    <section className="border-b border-[#D4D9C4] bg-[#F8F8F0] py-12 sm:py-16 lg:py-20 text-[#30372F]">
      <PageContainer>
        <SectionHeader
          eyebrow="Candidate Safety Tool · CareerGuard"
          eyebrowIcon={ShieldCheck}
          title="Check Before You Trust."
          badge={<StatusBadge tone="beta">Beta</StatusBadge>}
          description="Not every job offer is genuine. Evaluate recruitment messages, identify suspicious payment requests, and verify application links before sharing your information."
          action={
            <Link
              to="/career-guard"
              className="btn-sage-primary inline-flex min-h-[44px] items-center justify-center px-5 py-2 text-sm whitespace-nowrap"
            >
              Start Security Check
            </Link>
          }
        />

        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          {pillars.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="rounded-xl border border-[#D4D9C4] bg-[#EEF0DF]/65 p-5 sm:p-6"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#567254]">{pillar.step}</span>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D4D9C4] bg-[#F8F8F0]">
                    <Icon className="h-4 w-4 text-[#567254]" strokeWidth={1.8} aria-hidden="true" />
                  </span>
                </div>
                <h3 className="mt-3 font-display text-base font-bold text-[#354B3B]">
                  {pillar.title}
                </h3>
                <p className="mt-1.5 text-xs sm:text-[13.5px] text-[#585E53] leading-relaxed">
                  {pillar.description}
                </p>
              </div>
            );
          })}
        </div>

        <p className="mt-5 text-xs text-[#585E53]">
          Free to use. No account required. Beta release — risk assessments only, not guaranteed fraud detection.
        </p>
      </PageContainer>
    </section>
  );
}
