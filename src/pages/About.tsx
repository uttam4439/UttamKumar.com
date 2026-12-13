import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  Github,
  Globe,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  XCircle,
  Youtube,
} from 'lucide-react';

import { usePageSeo } from '../hooks/usePageSeo';
import seoRoutes from '../data/seoRoutes.json';

export function About() {
  usePageSeo({
    title: seoRoutes.about.title,
    description: seoRoutes.about.description,
    canonicalPath: '/about',
  });

  const baseUrl = import.meta.env.BASE_URL ?? '/';
  const cleanBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  const avatarUrl = `${cleanBase}/images/uttam-kumar.png`;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 text-[#F1F0E9]">
      {/* Editorial Header */}
      <header className="border-b border-[#2B2E27] pb-8 sm:pb-10">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#2B2E27] bg-[#181A16] px-3.5 py-1 mb-4 shadow-sm">
          <span className="font-mono text-[10px] font-bold text-[#A2A599] uppercase tracking-wider">
            Institutional Mission &amp; Governance
          </span>
        </div>

        <h1 className="font-display text-[clamp(1.25rem,5.4vw,3.75rem)] font-black uppercase tracking-tight text-[#F1F0E9] leading-[1.12] text-balance">
          <span className="inline-block">I FIND OPPORTUNITIES.</span>{' '}
          <span className="inline-block text-[#C7FF43]">YOU JUST APPLY.</span>
        </h1>

        <p className="mt-4 text-[clamp(0.875rem,1.8vw,1rem)] leading-[1.65] text-[#B1B3A9] max-w-[65ch] text-pretty">
          Opportunity Finder is an independent, non-commercial employment discovery index designed
          to connect aspiring talent directly with verified corporate recruitment infrastructure. Operating
          under an unconditional Zero-Fee Charter, the platform eliminates recruitment intermediaries,
          protects candidate privacy, and provides authenticated direct routes to official career pages.
        </p>
      </header>

      {/* Operational Architecture */}
      <section className="mt-8 sm:mt-12 rounded-sm border border-[#2B2E27] bg-[#181A16] p-5 sm:p-7">
        <div className="flex items-center gap-2 mb-2">
          <Layers className="h-4 w-4 text-[#C7FF43]" />
          <h2 className="editorial-tag text-[#F1F0E9] normal-case tracking-normal font-semibold">
            Operational Architecture
          </h2>
        </div>
        <p className="text-xs text-[#85877D] mb-5 font-mono">
          How our curation and discovery pipeline operates to preserve platform integrity.
        </p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-sm border border-[#2B2E27] bg-[#111310] p-4 flex flex-col justify-between">
            <div>
              <span className="font-mono text-xs font-bold text-[#C7FF43]">01. Source Verification</span>
              <h3 className="mt-1 font-display text-sm font-bold text-[#F1F0E9]">
                Authenticated Corporate Portals
              </h3>
              <p className="mt-2 text-xs text-[#B1B3A9] leading-relaxed">
                Our curation pipeline systematically verifies direct corporate hiring domains and enterprise
                Applicant Tracking Systems (ATS), filtering out unverified aggregators and third-party agencies.
              </p>
            </div>
            <span className="mt-3 font-mono text-[10px] text-[#85877D] block border-t border-[#2B2E27]/60 pt-2">
              Persistent Directory Records
            </span>
          </div>

          <div className="rounded-sm border border-[#2B2E27] bg-[#111310] p-4 flex flex-col justify-between">
            <div>
              <span className="font-mono text-xs font-bold text-[#70C8FF]">02. Domain Taxonomy</span>
              <h3 className="mt-1 font-display text-sm font-bold text-[#F1F0E9]">
                Functional Categorization
              </h3>
              <p className="mt-2 text-xs text-[#B1B3A9] leading-relaxed">
                Employers are classified across technical disciplines, quantitative research, mobile engineering,
                design, and early-career internship tracks to facilitate structured candidate navigation.
              </p>
            </div>
            <span className="mt-3 font-mono text-[10px] text-[#85877D] block border-t border-[#2B2E27]/60 pt-2">
              Multi-Parameter Filtering
            </span>
          </div>

          <div className="rounded-sm border border-[#2B2E27] bg-[#111310] p-4 flex flex-col justify-between">
            <div>
              <span className="font-mono text-xs font-bold text-[#D4C7FF]">03. Direct Application</span>
              <h3 className="mt-1 font-display text-sm font-bold text-[#F1F0E9]">
                Zero-Intermediary Handoff
              </h3>
              <p className="mt-2 text-xs text-[#B1B3A9] leading-relaxed">
                Applicants transition directly to the employer official hiring portal, ensuring complete
                control over their application without third-party data collection or commission fees.
              </p>
            </div>
            <span className="mt-3 font-mono text-[10px] text-[#85877D] block border-t border-[#2B2E27]/60 pt-2">
              100% Direct Official Links
            </span>
          </div>
        </div>
      </section>

      {/* Core Institutional Commitments: What We Do vs What We Never Do */}
      <section className="mt-8 sm:mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Affirmative Commitments */}
        <div className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-5 sm:p-7 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-[#C7FF43]">
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h2 className="editorial-tag text-[#F1F0E9] normal-case tracking-normal font-semibold">
                Core Commitments
              </h2>
            </div>
            <ul className="mt-5 space-y-3 font-mono text-xs text-[#B1B3A9]">
              <li className="flex items-start gap-2">
                <span className="text-[#C7FF43] font-bold shrink-0">✓</span>
                <span>Curate verified corporate career links across diverse technical and engineering disciplines.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#C7FF43] font-bold shrink-0">✓</span>
                <span>Provide rapid keyword search, location parameters, and remote work discovery.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#C7FF43] font-bold shrink-0">✓</span>
                <span>Publish transparent verification timestamps documenting when records were last audited.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#C7FF43] font-bold shrink-0">✓</span>
                <span>Redirect candidates straight to official corporate ATS environments for submission.</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Strict Ethical Prohibitions */}
        <div className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-5 sm:p-7 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-[#FF6B35]">
              <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h2 className="editorial-tag text-[#F1F0E9] normal-case tracking-normal font-semibold">
                Ethical Prohibitions
              </h2>
            </div>
            <ul className="mt-5 space-y-3 font-mono text-xs text-[#B1B3A9]">
              <li className="flex items-start gap-2">
                <span className="text-[#FF6B35] font-bold shrink-0">✗</span>
                <span>We do not act as an employment agency, placement consultancy, or recruitment intermediary.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#FF6B35] font-bold shrink-0">✗</span>
                <span>We never solicit, harvest, store, or monetize applicant resumes or sensitive personal data.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#FF6B35] font-bold shrink-0">✗</span>
                <span>We never levy candidate fees, subscription charges, or paywalled recruitment schemes.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#FF6B35] font-bold shrink-0">✗</span>
                <span>We never fabricate employer affiliations, promote unverified openings, or compromise data accuracy.</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Data Governance & Verification Standards */}
      <section className="mt-8 sm:mt-10 rounded-sm border border-[#2B2E27] bg-[#181A16] p-5 sm:p-7">
        <div className="flex items-start gap-3.5">
          <ShieldCheck className="mt-0.5 h-5 w-5 text-[#C7FF43] shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="editorial-tag text-[#F1F0E9] normal-case tracking-normal font-semibold">
              Data Governance &amp; Verification Standards
            </h2>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#B1B3A9]">
              To maintain the highest standard of reliability, our directory enforces strict data integrity protocols:
            </p>

            <dl className="mt-4 space-y-3 font-mono text-xs">
              <div className="rounded-sm border border-[#2B2E27] bg-[#111310] p-3.5">
                <dt className="font-bold text-[#C7FF43] flex items-center gap-2">
                  <Globe className="h-3.5 w-3.5 text-[#C7FF43]" />
                  <span>Separation of Persistent Infrastructure &amp; Dynamic Vacancies</span>
                </dt>
                <dd className="mt-1 text-[#B1B3A9] leading-relaxed">
                  Corporate career portals serve as persistent discovery hubs, maintained independently of transient individual job requisitions to ensure enduring value.
                </dd>
              </div>

              <div className="rounded-sm border border-[#2B2E27] bg-[#111310] p-3.5">
                <dt className="font-bold text-[#70C8FF] flex items-center gap-2">
                  <Lock className="h-3.5 w-3.5 text-[#70C8FF]" />
                  <span>Audit Verification Timestamps</span>
                </dt>
                <dd className="mt-1 text-[#B1B3A9] leading-relaxed">
                  Every listed company career page includes documented last-verified records, providing job seekers with transparent visibility into link integrity.
                </dd>
              </div>

              <div className="rounded-sm border border-[#2B2E27] bg-[#111310] p-3.5">
                <dt className="font-bold text-[#D4C7FF] flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-[#D4C7FF]" />
                  <span>Explicit Disclosure of Experimental Records</span>
                </dt>
                <dd className="mt-1 text-[#B1B3A9] leading-relaxed">
                  Any developmental or demonstrative entries are explicitly tagged as <code>Sample</code> to prevent confusion and maintain platform trust.
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* Founder & Community Leadership */}
      <section id="curator" className="mt-8 sm:mt-10 rounded-sm border border-[#2B2E27] bg-[#181A16] p-4 sm:p-7 min-w-0">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 sm:gap-6">
          {/* Founder Channel Profile Image (Compact, Circular, Crisp) */}
          <div className="relative shrink-0">
            <img
              src={avatarUrl}
              alt="Uttam Kumar — Founder of Opportunity Finder"
              width={80}
              height={80}
              loading="lazy"
              decoding="async"
              className="h-16 w-16 sm:h-20 sm:w-20 rounded-full border-2 border-[#C7FF43] bg-[#111310] object-cover shadow-lg"
              onError={(e) => {
                // Graceful fallback if asset loading is interrupted
                const target = e.currentTarget;
                target.style.display = 'none';
                if (target.nextElementSibling) {
                  (target.nextElementSibling as HTMLElement).style.display = 'flex';
                }
              }}
            />
            <div
              aria-hidden="true"
              style={{ display: 'none' }}
              className="h-16 w-16 sm:h-20 sm:w-20 rounded-full border-2 border-[#C7FF43] bg-[#111310] font-mono text-sm font-bold text-[#C7FF43] items-center justify-center select-none shadow-lg"
            >
              UK
            </div>
            <span
              className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#111310] border border-[#2B2E27]"
              title="Verified Creator"
            >
              <span className="h-2 w-2 rounded-full bg-[#C7FF43]" />
            </span>
          </div>

          {/* Profile Details & Formal Biography */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#F1F0E9]">
                Uttam Kumar
              </h2>
              <span className="font-mono text-[10px] font-bold text-[#111310] bg-[#C7FF43] px-2 py-0.5 rounded-sm">
                Founder &amp; Lead Architect
              </span>
              <span className="font-mono text-xs text-[#85877D]">
                @Uttams_life
              </span>
            </div>

            <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-[#B1B3A9]">
              Opportunity Finder was established by Uttam Kumar as a public-service initiative
              aimed at democratizing career discovery for students, fresh graduates, and experienced
              professionals. By delivering direct, uncompromised access to corporate careers infrastructure,
              the initiative seeks to eradicate fraudulent placement schemes and restore dignity to the
              job application process.
            </p>
          </div>
        </div>

        {/* Action Links & Channel Integration */}
        <div className="mt-6 pt-5 border-t border-[#2B2E27] flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 min-w-0">
          <a
            href="https://youtube.com/@uttams_life?si=rZkKrNt461NUbZlg"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] w-full sm:w-auto min-w-0 max-w-full overflow-hidden items-center justify-center gap-2 rounded-sm bg-[#FF0000] px-4 py-2.5 font-mono text-xs font-bold text-white hover:bg-[#E60000] active:scale-95 transition-all shadow-md"
          >
            <Youtube className="h-4 w-4 shrink-0" />
            <span className="truncate min-w-0">Visit YouTube (@Uttams_life)</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-80" />
          </a>

          <a
            href="https://github.com/uttam4439/UttamKumar.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] w-full sm:w-auto min-w-0 max-w-full overflow-hidden items-center justify-center gap-2 rounded-sm border border-[#2B2E27] bg-[#111310] px-4 py-2.5 font-mono text-xs font-bold text-[#F1F0E9] hover:border-[#C7FF43] hover:text-[#C7FF43] transition-colors"
          >
            <Github className="h-4 w-4 shrink-0" />
            <span className="truncate min-w-0">Contribute on GitHub</span>
          </a>

          <Link
            to="/companies"
            className="inline-flex min-h-[44px] w-full sm:w-auto min-w-0 max-w-full overflow-hidden items-center justify-center gap-1.5 rounded-sm border border-[#2B2E27] bg-[#111310] px-4 py-2.5 font-mono text-xs font-bold text-[#F1F0E9] hover:border-[#C7FF43] hover:text-[#C7FF43] transition-colors"
          >
            <span className="truncate min-w-0">Browse Company Directory</span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
          </Link>
        </div>
      </section>
    </div>
  );
}
