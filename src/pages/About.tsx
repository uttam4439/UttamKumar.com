import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  Github,
  MessageSquare,
  ShieldCheck,
  XCircle,
  Youtube,
} from 'lucide-react';

export function About() {
  useEffect(() => {
    document.title = 'About & Platform Philosophy — Opportunity Finder';
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-3 sm:px-6 lg:px-8 py-8 sm:py-12 text-[#F1F0E9]">
      {/* Editorial Header */}
      <header className="border-b border-[#2B2E27] pb-8">
        <span className="editorial-tag text-[#85877D]">
          MANIFESTO // PLATFORM PRINCIPLES
        </span>
        <h1 className="mt-3 font-display text-3xl sm:text-5xl lg:text-6xl font-black uppercase tracking-tight text-[#F1F0E9] leading-tight break-words">
          I FIND OPPORTUNITIES. <br />
          <span className="text-[#C7FF43]">YOU JUST APPLY.</span>
        </h1>
        <p className="mt-4 text-xs sm:text-base leading-relaxed text-[#B1B3A9] max-w-2xl">
          0 ₹ to explore. Opportunity Finder is not a recruitment portal, job application platform, or middleman service.
          Our sole purpose is to discover, organize, categorize, and display official company career-page links so you can discover where to apply.
        </p>
      </header>

      {/* How the Platform Operates */}
      <section className="mt-8 sm:mt-12 rounded-sm border border-[#2B2E27] bg-[#181A16] p-5 sm:p-7">
        <h2 className="editorial-tag text-[#F1F0E9] mb-4">
          // HOW THE PLATFORM OPERATES
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-sm border border-[#2B2E27] bg-[#111310] p-4">
            <span className="font-mono text-xs font-bold text-[#C7FF43]">01 // CURATE</span>
            <h3 className="mt-1 font-display text-sm font-bold text-[#F1F0E9] uppercase">
              Curate Official URLs
            </h3>
            <p className="mt-1 text-xs text-[#B1B3A9] leading-relaxed">
              The website owner finds and verifies authentic corporate career pages and ATS links.
            </p>
          </div>

          <div className="rounded-sm border border-[#2B2E27] bg-[#111310] p-4">
            <span className="font-mono text-xs font-bold text-[#70C8FF]">02 // ORGANIZE</span>
            <h3 className="mt-1 font-display text-sm font-bold text-[#F1F0E9] uppercase">
              19+ Career Categories
            </h3>
            <p className="mt-1 text-xs text-[#B1B3A9] leading-relaxed">
              Companies are mapped to multi-category segments (iOS, AI, Design, QA, Internships, etc.).
            </p>
          </div>

          <div className="rounded-sm border border-[#2B2E27] bg-[#111310] p-4">
            <span className="font-mono text-xs font-bold text-[#D4C7FF]">03 // APPLY DIRECTLY</span>
            <h3 className="mt-1 font-display text-sm font-bold text-[#F1F0E9] uppercase">
              Official Redirection
            </h3>
            <p className="mt-1 text-xs text-[#B1B3A9] leading-relaxed">
              You click through to the employer official site and apply directly on their portal.
            </p>
          </div>
        </div>
      </section>

      {/* What We Do vs What We Never Do */}
      <section className="mt-8 sm:mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-5 sm:p-7">
          <div className="flex items-center gap-2 text-[#C7FF43]">
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <h2 className="editorial-tag text-[#F1F0E9]">WHAT WE DO</h2>
          </div>
          <ul className="mt-5 space-y-3 font-mono text-xs text-[#B1B3A9]">
            <li className="flex items-start gap-2">
              <span className="text-[#C7FF43] font-bold shrink-0">✓</span>
              <span>Curate authentic corporate career-page links across 19+ distinct career categories.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-[#C7FF43] font-bold shrink-0">✓</span>
              <span>Provide instant multi-category search, location filters, and industry discovery.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-[#C7FF43] font-bold shrink-0">✓</span>
              <span>Display transparent last-verified dates on every company listing.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-[#C7FF43] font-bold shrink-0">✓</span>
              <span>Send you straight to the employer official ATS page to submit applications.</span>
            </li>
          </ul>
        </div>

        <div className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-5 sm:p-7">
          <div className="flex items-center gap-2 text-[#FF6B35]">
            <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <h2 className="editorial-tag text-[#F1F0E9]">WHAT WE NEVER DO</h2>
          </div>
          <ul className="mt-5 space-y-3 font-mono text-xs text-[#B1B3A9]">
            <li className="flex items-start gap-2">
              <span className="text-[#FF6B35] font-bold shrink-0">✗</span>
              <span>We are NOT a recruitment consultancy, placement agency, or intermediary.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-[#FF6B35] font-bold shrink-0">✗</span>
              <span>We never collect candidate resumes, phone numbers, or passwords.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-[#FF6B35] font-bold shrink-0">✗</span>
              <span>We never charge candidate fees or promote paid recruitment schemes.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-[#FF6B35] font-bold shrink-0">✗</span>
              <span>We never fabricate real company links or claim hiring without checking.</span>
            </li>
          </ul>
        </div>
      </section>

      {/* Trust Standards */}
      <section className="mt-8 sm:mt-10 rounded-sm border border-[#2B2E27] bg-[#181A16] p-5 sm:p-7">
        <div className="flex items-start gap-3.5">
          <ShieldCheck className="mt-0.5 h-5 w-5 text-[#C7FF43] shrink-0" />
          <div className="min-w-0">
            <h2 className="editorial-tag text-[#F1F0E9]">DATA &amp; TRUST STANDARDS</h2>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#B1B3A9]">
              Our directory maintains high standards of data integrity and respect for applicant privacy:
            </p>

            <dl className="mt-4 space-y-3 font-mono text-xs">
              <div className="rounded-sm border border-[#2B2E27] bg-[#111310] p-3">
                <dt className="font-bold text-[#C7FF43]">Separation of Company Career Portals &amp; Job Drops</dt>
                <dd className="mt-0.5 text-[#B1B3A9]">
                  Company career portals are maintained as persistent discovery links, distinct from individual role vacancy drops.
                </dd>
              </div>
              <div className="rounded-sm border border-[#2B2E27] bg-[#111310] p-3">
                <dt className="font-bold text-[#70C8FF]">Explicit Last-Verified Timestamps</dt>
                <dd className="mt-0.5 text-[#B1B3A9]">
                  Every company career page displays when it was last checked by the platform owner.
                </dd>
              </div>
              <div className="rounded-sm border border-[#2B2E27] bg-[#111310] p-3">
                <dt className="font-bold text-[#D4C7FF]">Sample Records During Development</dt>
                <dd className="mt-0.5 text-[#B1B3A9]">
                  Placeholder records are explicitly marked as <code>Sample</code> so visitors are never misled.
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* Curator & Feedback */}
      <section id="feedback" className="mt-8 sm:mt-10 rounded-sm border border-[#2B2E27] bg-[#181A16] p-5 sm:p-7">
        <div className="flex items-start gap-3.5">
          <MessageSquare className="mt-0.5 h-5 w-5 text-[#C7FF43] shrink-0" />
          <div className="min-w-0">
            <h2 className="editorial-tag text-[#F1F0E9]">CURATOR &amp; FEEDBACK</h2>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#B1B3A9]">
              Opportunity Finder is curated and maintained by{' '}
              <strong className="font-bold text-[#F1F0E9]">Uttam Kumar</strong>.
              Spotted a broken career link, know of a company that should be categorized, or have feedback?
              Submit an issue on GitHub.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href="https://github.com/uttam4439/UttamKumar.com/issues"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-sm bg-[#C7FF43] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-[#111310] hover:scale-[1.02] active:scale-95 transition-transform shrink-0"
              >
                <Github className="h-4 w-4 shrink-0" />
                <span>Submit Feedback on GitHub</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>

              <a
                href="https://www.youtube.com/@uttamkumar"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-sm border border-[#2B2E27] bg-[#111310] px-4 py-2.5 font-mono text-xs font-bold text-[#F1F0E9] hover:border-[#FF6B35] hover:text-[#FF6B35] transition-colors shrink-0"
              >
                <Youtube className="h-4 w-4 text-[#FF6B35] shrink-0" />
                <span>YouTube Channel</span>
              </a>

              <Link
                to="/companies"
                className="inline-flex items-center gap-1.5 rounded-sm border border-[#2B2E27] bg-[#111310] px-4 py-2.5 font-mono text-xs font-bold text-[#F1F0E9] hover:border-[#C7FF43] hover:text-[#C7FF43] transition-colors shrink-0"
              >
                <span>Browse Companies</span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
              </Link>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}
