import { Link } from 'react-router-dom';
import { Compass, ExternalLink } from 'lucide-react';

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-16 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link to="/" className="inline-flex items-center gap-2 text-[var(--text-primary)]">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)] text-white">
                <Compass className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-base font-semibold tracking-tight">Opportunity Finder</span>
            </Link>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-[var(--text-secondary)]">
              A free, open job discovery platform helping students, freshers, and professionals
              find corporate roles and apply directly through official company career pages.
            </p>
            <p className="mt-3 text-xs font-medium text-[var(--text-muted)]">
              No middleman. No application fees. Just opportunities.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Explore
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li>
                <Link to="/jobs" className="hover:text-[var(--accent-text)] transition-colors">
                  All Opportunities
                </Link>
              </li>
              <li>
                <Link
                  to="/jobs?jobType=Internship"
                  className="hover:text-[var(--accent-text)] transition-colors"
                >
                  Internships
                </Link>
              </li>
              <li>
                <Link
                  to="/jobs?experience=Fresher"
                  className="hover:text-[var(--accent-text)] transition-colors"
                >
                  Fresher Jobs
                </Link>
              </li>
              <li>
                <Link
                  to="/jobs?workMode=Remote"
                  className="hover:text-[var(--accent-text)] transition-colors"
                >
                  Remote Jobs
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Project &amp; Trust
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
              <li>
                <Link to="/about" className="hover:text-[var(--accent-text)] transition-colors">
                  About Opportunity Finder
                </Link>
              </li>
              <li>
                <Link
                  to="/about#feedback"
                  className="hover:text-[var(--accent-text)] transition-colors"
                >
                  Contact &amp; Feedback
                </Link>
              </li>
              <li>
                <a
                  href="https://github.com/uttam4439/UttamKumar.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[var(--accent-text)] transition-colors"
                >
                  GitHub Repository
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-6 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center sm:justify-between">
          <p>
            Disclaimer: Opportunity Finder is not a recruitment agency or consultancy and claims no
            affiliation with listed companies. We never collect resumes, personal data, or fees.
          </p>
          <p className="shrink-0">
            © {year} Opportunity Finder • Built by Uttam Kumar
          </p>
        </div>
      </div>
    </footer>
  );
}
