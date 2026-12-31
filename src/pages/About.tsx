import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ExternalLink,
  Github,
  Globe,
  Layers,
  Lock,
  ShieldCheck,
  XCircle,
  Youtube,
} from 'lucide-react';
import { PageContainer } from '../components/ui/PageContainer';
import { SectionHeader } from '../components/ui/SectionHeader';
import { buildStaticPageSeoData } from '../utils/seoMetadata';
import { usePageSeo } from '../hooks/usePageSeo';
import seoRoutes from '../data/seoRoutes.json';

export function About() {
  usePageSeo(
    buildStaticPageSeoData({
      path: '/about',
      name: 'About Opportunity Finder',
      title: seoRoutes.about.title,
      description: seoRoutes.about.description,
    }),
  );

  const baseUrl = import.meta.env.BASE_URL ?? '/';
  const cleanBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  const avatarUrl = `${cleanBase}/images/uttam-kumar.png`;

  const pipelineSteps = [
    {
      step: '01. Source Verification',
      title: 'Authenticated Corporate Portals',
      description:
        'Our curation pipeline systematically verifies direct corporate hiring domains and enterprise Applicant Tracking Systems (ATS), filtering out unverified aggregators and third-party agencies.',
      meta: 'Persistent Directory Records',
    },
    {
      step: '02. Domain Taxonomy',
      title: 'Functional Categorization',
      description:
        'Employers are classified across technical disciplines, quantitative research, mobile engineering, design, and early-career internship tracks to facilitate structured candidate navigation.',
      meta: 'Multi-Parameter Filtering',
    },
    {
      step: '03. Direct Application',
      title: 'Zero-Intermediary Handoff',
      description:
        'Applicants transition directly to the employer official hiring portal, ensuring complete control over their application without third-party data collection or commission fees.',
      meta: '100% Direct Official Links',
    },
  ];

  const commitments = [
    'Curate verified corporate career links across diverse technical and engineering disciplines.',
    'Provide rapid keyword search, location parameters, and remote work discovery.',
    'Publish transparent verification timestamps documenting when records were last audited.',
    'Redirect candidates straight to official corporate ATS environments for submission.',
  ];

  const prohibitions = [
    'We do not act as an employment agency, placement consultancy, or recruitment intermediary.',
    'We never solicit, harvest, store, or monetize applicant resumes or sensitive personal data.',
    'We never levy candidate fees, subscription charges, or paywalled recruitment schemes.',
    'We never fabricate employer affiliations, promote unverified openings, or compromise data accuracy.',
  ];

  return (
    <PageContainer className="py-8 sm:py-10 text-[#30372F]">
      {/* Editorial Header */}
      <SectionHeader
        eyebrow="Institutional Mission · I Find Opportunities. You Just Apply."
        eyebrowIcon={ShieldCheck}
        title="About Opportunity Finder"
        headingLevel="h1"
        description="Opportunity Finder is an independent, non-commercial employment discovery index built to connect aspiring talent directly with verified corporate recruitment infrastructure. Operating under an unconditional Zero-Fee Charter, the platform eliminates recruitment intermediaries, protects candidate privacy, and provides authenticated direct routes to official career pages."
      />

      {/* Operational Architecture */}
      <section className="of-surface mt-8 sm:mt-10 p-5 sm:p-7">
        <div className="flex items-center gap-2 mb-1.5">
          <Layers className="h-4 w-4 text-[#567254]" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-[#354B3B]">
            Operational Architecture
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-[#585E53] mb-6">
          How our curation and discovery pipeline operates to preserve platform integrity.
        </p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {pipelineSteps.map((item) => (
            <div
              key={item.step}
              className="of-surface-soft p-5 flex flex-col justify-between"
            >
              <div>
                <span className="text-xs font-semibold text-[#567254]">{item.step}</span>
                <h3 className="mt-1.5 font-display text-base font-bold text-[#354B3B]">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs sm:text-[13px] text-[#585E53] leading-relaxed">
                  {item.description}
                </p>
              </div>
              <span className="mt-4 text-[11px] font-medium text-[#585E53] block border-t border-[#D4D9C4] pt-2.5">
                {item.meta}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Core Institutional Commitments vs Ethical Prohibitions */}
      <section className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="of-surface p-5 sm:p-7 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-[#265C35]">
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-[#354B3B]">
                Core Commitments
              </h2>
            </div>
            <ul className="mt-5 space-y-3 text-xs sm:text-sm text-[#30372F]">
              {commitments.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 text-[#265C35] shrink-0" aria-hidden="true" />
                  <span className="leading-relaxed">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="of-surface p-5 sm:p-7 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-[#99342C]">
              <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-[#354B3B]">
                Ethical Prohibitions
              </h2>
            </div>
            <ul className="mt-5 space-y-3 text-xs sm:text-sm text-[#30372F]">
              {prohibitions.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <XCircle className="mt-0.5 h-4 w-4 text-[#99342C] shrink-0" aria-hidden="true" />
                  <span className="leading-relaxed">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Data Governance & Verification Standards */}
      <section className="of-surface mt-8 p-5 sm:p-7">
        <div className="flex items-start gap-3.5">
          <ShieldCheck className="mt-0.5 h-5 w-5 text-[#567254] shrink-0" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg font-bold text-[#354B3B]">
              Data Governance &amp; Verification Standards
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#585E53]">
              To maintain the highest standard of reliability, our directory enforces strict data integrity protocols:
            </p>

            <dl className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
              <div className="of-surface-soft p-4">
                <dt className="font-bold text-[#354B3B] flex items-center gap-2">
                  <Globe className="h-3.5 w-3.5 text-[#567254]" aria-hidden="true" />
                  <span>Persistent &amp; Active Separation</span>
                </dt>
                <dd className="mt-1.5 text-[#585E53] leading-relaxed">
                  Corporate career portals serve as persistent discovery hubs, maintained independently of time-bound active opportunities.
                </dd>
              </div>

              <div className="of-surface-soft p-4">
                <dt className="font-bold text-[#354B3B] flex items-center gap-2">
                  <Lock className="h-3.5 w-3.5 text-[#567254]" aria-hidden="true" />
                  <span>Audit Verification Timestamps</span>
                </dt>
                <dd className="mt-1.5 text-[#585E53] leading-relaxed">
                  Every listed company career page includes documented last-verified records for transparent visibility into link integrity.
                </dd>
              </div>

              <div className="of-surface-soft p-4">
                <dt className="font-bold text-[#354B3B] flex items-center gap-2">
                  <Layers className="h-3.5 w-3.5 text-[#567254]" aria-hidden="true" />
                  <span>Honest Source Disclosures</span>
                </dt>
                <dd className="mt-1.5 text-[#585E53] leading-relaxed">
                  Undisclosed compensation or dates remain explicitly marked rather than estimated, and sample entries are clearly tagged.
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* Founder & Community Leadership */}
      <section id="curator" className="of-surface mt-8 p-5 sm:p-7 min-w-0">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 sm:gap-6">
          <div className="relative shrink-0">
            <img
              src={avatarUrl}
              alt="Uttam Kumar — Founder of Opportunity Finder"
              width={80}
              height={80}
              loading="lazy"
              decoding="async"
              className="h-16 w-16 sm:h-20 sm:w-20 rounded-full border-2 border-[#789575] bg-[#E5E8CE] object-cover shadow-sm"
              onError={(e) => {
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
              className="h-16 w-16 sm:h-20 sm:w-20 rounded-full border-2 border-[#789575] bg-[#E5E8CE] font-display text-sm font-bold text-[#354B3B] items-center justify-center select-none shadow-sm"
            >
              UK
            </div>
            <span
              className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#F8F8F0] border border-[#A9B99B]"
              title="Verified Creator"
            >
              <span className="h-2 w-2 rounded-full bg-[#567254]" />
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#354B3B]">
                Uttam Kumar
              </h2>
              <span className="rounded-full bg-[#354B3B] px-2.5 py-0.5 text-[11px] font-semibold text-[#F8F8F0]">
                Founder &amp; Lead Architect
              </span>
              <span className="text-xs font-medium text-[#585E53]">
                @Uttams_life
              </span>
            </div>

            <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-[#30372F] max-w-[70ch]">
              Opportunity Finder was established by Uttam Kumar as a public-service initiative
              aimed at democratizing career discovery for students, fresh graduates, and experienced
              professionals. By delivering direct, uncompromised access to corporate careers infrastructure,
              the initiative seeks to eradicate fraudulent placement schemes and restore dignity to the
              job application process.
            </p>
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-[#E4E7D4] flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 min-w-0">
          <a
            href="https://youtube.com/@uttams_life?si=rZkKrNt461NUbZlg"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] w-full sm:w-auto min-w-0 max-w-full overflow-hidden items-center justify-center gap-2 rounded-lg bg-[#99342C] px-4 py-2 text-xs sm:text-sm font-semibold text-[#F8F8F0] hover:bg-[#7D2821] transition-colors"
          >
            <Youtube className="h-4 w-4 shrink-0" />
            <span className="truncate min-w-0">Visit YouTube (@Uttams_life)</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-85" />
          </a>

          <a
            href="https://github.com/uttam4439/UttamKumar.com"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-sage-secondary inline-flex min-h-[44px] w-full sm:w-auto min-w-0 max-w-full overflow-hidden items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm"
          >
            <Github className="h-4 w-4 shrink-0" />
            <span className="truncate min-w-0">Contribute on GitHub</span>
          </a>

          <Link
            to="/companies"
            className="btn-sage-primary inline-flex min-h-[44px] w-full sm:w-auto min-w-0 max-w-full overflow-hidden items-center justify-center px-5 py-2 text-xs sm:text-sm"
          >
            <span className="truncate min-w-0">Browse Company Directory</span>
          </Link>
        </div>
      </section>

      {/* Contact & Corrections Process */}
      <section aria-labelledby="corrections-heading" className="of-surface-soft mt-8 p-5 sm:p-7">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <h2 id="corrections-heading" className="font-display text-lg font-bold text-[#354B3B]">
              Contact &amp; Corrections Process
            </h2>
            <p className="text-xs sm:text-sm leading-relaxed text-[#585E53] max-w-[68ch]">
              Notice a moved corporate career page, expired opportunity, or inaccurate company summary? Every report submitted through our review queue enters manual inspection before live directory records or Active Opportunities are updated.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-semibold text-[#354B3B]">
              <Link to="/active-opportunities" className="btn-tertiary">
                Browse Active Opportunities
              </Link>
              <Link to="/career-guard" className="btn-tertiary">
                Open CareerGuard (Beta)
              </Link>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <Link
              to="/contact"
              state={{ type: 'report' }}
              className="btn-sage-secondary inline-flex min-h-[42px] items-center justify-center px-4 py-2 text-xs sm:text-sm whitespace-nowrap"
            >
              Report a Correction
            </Link>
            <Link
              to="/contact"
              state={{ type: 'submit' }}
              className="btn-sage-primary inline-flex min-h-[42px] items-center justify-center px-4 py-2 text-xs sm:text-sm whitespace-nowrap"
            >
              Submit Career Portal
            </Link>
          </div>
        </div>
      </section>
    </PageContainer>
  );
}

export default About;
