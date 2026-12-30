import { FEATURE_FLAGS } from '../config/features';
import { Link } from 'react-router-dom';
import { ExternalLink, Github, Youtube } from 'lucide-react';

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-[#D4D9C4] bg-[#F8F8F0] pt-14 pb-10 text-[#30372F]">
      <div className="of-container">

        {/* Top Masthead */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-8 sm:gap-10 border-b border-[#DDE2CB] pb-12">

          {/* Brand Info (5 cols) */}
          <div className="sm:col-span-2 md:col-span-5">
            <Link to="/" className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#354B3B] font-display text-xs font-bold text-[#F8F8F0]">
                OF
              </span>
              <span className="font-display text-base font-bold tracking-tight text-[#354B3B]">
                Opportunity Finder
              </span>
            </Link>

            <p className="mt-4 font-display text-xl sm:text-2xl font-bold text-[#354B3B] leading-tight">
              &ldquo;I find opportunities. You just apply.&rdquo;
            </p>

            <p className="mt-3 max-w-md text-xs sm:text-sm leading-relaxed text-[#585E53]">
              The curated directory of authentic company career-page links. Discover companies. Explore career paths. Apply directly on official employer portals.
            </p>

            <div className="mt-6 flex items-center gap-3">
              <a
                href="https://github.com/uttam4439/UttamKumar.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub Repository"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4D9C4] bg-[#E5E8CE]/60 text-[#354B3B] hover:border-[#789575] hover:bg-[#E5E8CE] transition-colors"
              >
                <Github className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
              <a
                href="https://youtube.com/@uttams_life?si=rZkKrNt461NUbZlg"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube Channel (@Uttams_life)"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4D9C4] bg-[#E5E8CE]/60 text-[#354B3B] hover:border-[#99342C] hover:text-[#99342C] transition-colors"
              >
                <Youtube className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Spacer on Desktop */}
          <div className="hidden md:block md:col-span-1" />

          {/* Directory Links (2 cols) */}
          <div className="md:col-span-2">
            <h2 className="text-xs font-semibold text-[#354B3B] mb-3">
              Discovery
            </h2>
            <ul className="space-y-1 sm:space-y-2 text-xs font-medium text-[#585E53]">
              <li>
                <Link to="/active-opportunities" className="inline-block py-1.5 sm:py-0.5 font-semibold text-[#354B3B] hover:underline transition-colors">
                  Active Opportunities
                </Link>
              </li>
              <li>
                <Link to="/companies" className="inline-block py-1.5 sm:py-0.5 font-semibold text-[#354B3B] hover:underline transition-colors">
                  Company Directory
                </Link>
              </li>
              {FEATURE_FLAGS.PUBLIC_JOBS_PAGE && (
                <li>
                  <Link to="/jobs" className="inline-block py-1.5 sm:py-0.5 font-semibold text-[#354B3B] hover:underline transition-colors">
                    Verified Active Jobs
                  </Link>
                </li>
              )}
              <li>
                <Link to="/categories" className="inline-block py-1.5 sm:py-0.5 hover:text-[#354B3B] transition-colors">
                  Career Categories
                </Link>
              </li>
              <li>
                <Link to="/categories/java-developer" className="inline-block py-1.5 sm:py-0.5 hover:text-[#354B3B] transition-colors">
                  Java Developer Jobs
                </Link>
              </li>
              <li>
                <Link to="/categories/internships" className="inline-block py-1.5 sm:py-0.5 hover:text-[#354B3B] transition-colors">
                  Internships
                </Link>
              </li>
              <li>
                <Link to="/categories/remote-opportunities" className="inline-block py-1.5 sm:py-0.5 hover:text-[#354B3B] transition-colors">
                  Remote Companies
                </Link>
              </li>
              <li>
                <Link to="/career-guard" className="inline-flex items-center gap-1.5 py-1.5 sm:py-0.5 font-semibold text-[#354B3B] hover:underline transition-colors">
                  <span>CareerGuard Scam Check</span>
                  <span className="rounded-full border border-[#A9B99B] bg-[#EEF0DF] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#354B3B] leading-none">
                    Beta
                  </span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Project & Trust (2 cols) */}
          <div className="md:col-span-2">
            <h2 className="text-xs font-semibold text-[#354B3B] mb-3">
              Project &amp; Community
            </h2>
            <ul className="space-y-1 sm:space-y-2 text-xs font-medium text-[#585E53]">
              <li>
                <Link to="/about" className="inline-block py-1.5 sm:py-0.5 hover:text-[#354B3B] transition-colors">
                  About Us &amp; Manifesto
                </Link>
              </li>
              <li>
                <Link to="/contact" state={{ type: 'active_opportunity' }} className="inline-block py-1.5 sm:py-0.5 hover:text-[#354B3B] transition-colors">
                  Submit Active Opportunity
                </Link>
              </li>
              <li>
                <Link to="/contact" state={{ type: 'submit' }} className="inline-block py-1.5 sm:py-0.5 hover:text-[#354B3B] transition-colors">
                  Submit Career Page
                </Link>
              </li>
              <li>
                <Link to="/contact" className="inline-block py-1.5 sm:py-0.5 hover:text-[#354B3B] transition-colors">
                  Contact &amp; Feedback
                </Link>
              </li>
              <li>
                <Link to="/contact" state={{ type: 'report' }} className="inline-block py-1.5 sm:py-0.5 hover:text-[#354B3B] transition-colors">
                  Report Broken Link
                </Link>
              </li>
              <li>
                <a
                  href="https://github.com/uttam4439/UttamKumar.com/issues"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 py-1.5 sm:py-0.5 hover:text-[#354B3B] transition-colors"
                >
                  <span>GitHub Issues</span>
                  <ExternalLink className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
                </a>
              </li>
            </ul>
          </div>

          {/* Creator & Links (2 cols) */}
          <div className="md:col-span-2">
            <h2 className="text-xs font-semibold text-[#354B3B] mb-3">
              Curator
            </h2>
            <ul className="space-y-1 sm:space-y-2 text-xs font-medium text-[#585E53]">
              <li>
                <a
                  href="https://youtube.com/@uttams_life?si=rZkKrNt461NUbZlg"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 py-1.5 sm:py-0.5 hover:text-[#354B3B] transition-colors"
                >
                  <span>YouTube: @Uttams_life</span>
                  <ExternalLink className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/uttam4439/UttamKumar.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 py-1.5 sm:py-0.5 hover:text-[#354B3B] transition-colors"
                >
                  <span>GitHub Repository</span>
                  <ExternalLink className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
                </a>
              </li>
              <li>
                <span className="inline-block py-1 text-[11px] text-[#585E53]">
                  Curated by Uttam Kumar
                </span>
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 text-xs text-[#585E53] text-center sm:text-left">
          <p suppressHydrationWarning>© {currentYear} Opportunity Finder. All rights reserved.</p>
          <p className="break-words text-balance">Official Career Directory · Zero Resumes Collected · Always Free</p>
        </div>

      </div>
    </footer>
  );
}
