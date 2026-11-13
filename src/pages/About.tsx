import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ExternalLink, MessageSquare, ShieldCheck, XCircle } from 'lucide-react';

export function About() {
  useEffect(() => {
    document.title = 'About & Trust Standards — Opportunity Finder';
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <header className="border-b border-[var(--border-subtle)] pb-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-text)]">
          About Opportunity Finder
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
          No middleman. No application fees. Just opportunities.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[var(--text-secondary)]">
          Opportunity Finder is a free, open job discovery platform built to help students, fresh
          graduates, interns, and experienced professionals find corporate openings and apply
          directly on official company career portals.
        </p>
      </header>

      <section className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">What We Do</h2>
          </div>
          <ul className="mt-4 space-y-2.5 text-sm text-[var(--text-secondary)]">
            <li>• Organize verified corporate jobs, internships, and fresher openings cleanly.</li>
            <li>• Provide instant keyword search and multi-dimensional filters with zero login.</li>
            <li>• Display clear eligibility, deadlines, and last-verified dates.</li>
            <li>• Redirect you directly to the employer&apos;s official HTTPS application URL.</li>
          </ul>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300">
            <XCircle className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              What We Never Do
            </h2>
          </div>
          <ul className="mt-4 space-y-2.5 text-sm text-[var(--text-secondary)]">
            <li>• We are NOT a recruitment agency, consultancy, or hiring intermediary.</li>
            <li>• We never collect resumes, personal details, or application forms.</li>
            <li>• We never charge job seekers or list paid placement schemes.</li>
            <li>• We never invent job openings or disguise unverified links as verified.</li>
          </ul>
        </div>
      </section>

      <section className="mt-10 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8">
        <div className="flex items-start gap-3">
          <ShieldCheck
            className="mt-0.5 h-6 w-6 shrink-0 text-[var(--accent-text)]"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Data Verification &amp; Status Standards
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Every listing tracks an explicit verification date, source careers page, and status:
            </p>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="font-semibold text-[var(--text-primary)]">Active</dt>
                <dd className="text-[var(--text-secondary)]">
                  Verified against an official HTTP/HTTPS career page with an open or rolling
                  deadline.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[var(--text-primary)]">Expired</dt>
                <dd className="text-[var(--text-secondary)]">
                  Explicitly closed or past its application deadline. Redirect buttons are disabled
                  to prevent wasted effort.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[var(--text-primary)]">Unverified</dt>
                <dd className="text-[var(--text-secondary)]">
                  Pending source confirmation and transparently labeled with a caution banner.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[var(--text-primary)]">Sample Data (MVP)</dt>
                <dd className="text-[var(--text-secondary)]">
                  During initial development, sample records are clearly badged as{' '}
                  <code>Sample Data</code> so real opportunities are never fabricated.
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      <section
        id="feedback"
        className="mt-10 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8"
      >
        <div className="flex items-start gap-3">
          <MessageSquare
            className="mt-0.5 h-6 w-6 shrink-0 text-[var(--accent-text)]"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Contact &amp; Feedback
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Found an expired link, duplicate role, or an official corporate career opening worth
              adding? Opportunity Finder is maintained by{' '}
              <strong className="text-[var(--text-primary)]">Uttam Kumar</strong>. To respect your
              privacy, we do not host personal-data collection forms—please share feedback or report
              broken links via GitHub Issues.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <a
                href="https://github.com/uttam4439/UttamKumar.com/issues"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)]"
              >
                Report an Issue / Suggest a Role
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
              <Link
                to="/jobs"
                className="inline-flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
              >
                Explore Opportunities
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
