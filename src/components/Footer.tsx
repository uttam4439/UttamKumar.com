import { Link } from 'react-router-dom';
import { ExternalLink, Github, Youtube } from 'lucide-react';

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-[#2B2E27] bg-[#111310] pt-16 pb-12 text-[#F1F0E9]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        
        {/* Top Masthead */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-8 sm:gap-10 border-b border-[#2B2E27] pb-12">
          
          {/* Brand Info (5 cols) */}
          <div className="sm:col-span-2 md:col-span-5">
            <Link to="/" className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm bg-[#C7FF43] font-mono text-xs font-black text-[#111310]">
                OF
              </span>
              <span className="font-display text-base font-bold tracking-tight text-[#F1F0E9]">
                Opportunity Finder
              </span>
            </Link>

            <p className="mt-4 font-display text-xl sm:text-2xl font-bold text-[#F1F0E9] leading-tight">
              &ldquo;I find opportunities. You just apply.&rdquo;
            </p>

            <p className="mt-3 max-w-md text-xs sm:text-sm leading-relaxed text-[#B1B3A9]">
              The curated directory of authentic company career-page links. Discover companies. Explore career paths. Apply directly on official employer portals.
            </p>

            <div className="mt-6 flex items-center gap-3">
              <a
                href="https://github.com/uttam4439/UttamKumar.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub Repository"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-[#2B2E27] bg-[#181A16] text-[#B1B3A9] hover:border-[#C7FF43] hover:text-[#C7FF43] transition-colors"
              >
                <Github className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
              <a
                href="https://youtube.com/@uttams_life?si=rZkKrNt461NUbZlg"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube Channel (@Uttams_life)"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-[#2B2E27] bg-[#181A16] text-[#B1B3A9] hover:border-[#FF0000] hover:text-[#FF0000] transition-colors"
              >
                <Youtube className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Spacer on Desktop */}
          <div className="hidden md:block md:col-span-1" />

          {/* Directory Links (2 cols) */}
          <div className="md:col-span-2">
            <h2 className="editorial-tag text-[#85877D] mb-3 normal-case tracking-normal font-semibold">
              Discovery
            </h2>
            <ul className="space-y-1 sm:space-y-2 text-xs font-medium text-[#B1B3A9]">
              <li>
                <Link to="/companies" className="inline-block py-1.5 sm:py-0.5 hover:text-[#C7FF43] transition-colors">
                  Company Directory
                </Link>
              </li>
              <li>
                <Link to="/categories" className="inline-block py-1.5 sm:py-0.5 hover:text-[#C7FF43] transition-colors">
                  Career Categories
                </Link>
              </li>
              <li>
                <Link to="/categories/internships" className="inline-block py-1.5 sm:py-0.5 hover:text-[#C7FF43] transition-colors">
                  Internships
                </Link>
              </li>
              <li>
                <Link to="/categories/remote-opportunities" className="inline-block py-1.5 sm:py-0.5 hover:text-[#C7FF43] transition-colors">
                  Remote Companies
                </Link>
              </li>
              <li>
                <Link to="/career-guard" className="inline-block py-1.5 sm:py-0.5 text-[#C7FF43] hover:underline transition-colors">
                  CareerGuard Scam Check
                </Link>
              </li>
            </ul>
          </div>

          {/* Project & Trust (2 cols) */}
          <div className="md:col-span-2">
            <h2 className="editorial-tag text-[#85877D] mb-3 normal-case tracking-normal font-semibold">
              Project &amp; Community
            </h2>
            <ul className="space-y-1 sm:space-y-2 text-xs font-medium text-[#B1B3A9]">
              <li>
                <Link to="/about" className="inline-block py-1.5 sm:py-0.5 hover:text-[#C7FF43] transition-colors">
                  About Us &amp; Manifesto
                </Link>
              </li>
              <li>
                <Link to="/contact" state={{ type: 'submit' }} className="inline-block py-1.5 sm:py-0.5 hover:text-[#C7FF43] transition-colors">
                  Submit an Opportunity
                </Link>
              </li>
              <li>
                <Link to="/contact" className="inline-block py-1.5 sm:py-0.5 hover:text-[#C7FF43] transition-colors">
                  Contact &amp; Feedback
                </Link>
              </li>
              <li>
                <Link to="/contact" state={{ type: 'report' }} className="inline-block py-1.5 sm:py-0.5 hover:text-[#C7FF43] transition-colors">
                  Report Broken Link
                </Link>
              </li>
              <li>
                <a
                  href="https://github.com/uttam4439/UttamKumar.com/issues"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 py-1.5 sm:py-0.5 hover:text-[#C7FF43] transition-colors"
                >
                  <span>GitHub Issues</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              </li>
            </ul>
          </div>

          {/* Creator & Links (2 cols) */}
          <div className="md:col-span-2">
            <h2 className="editorial-tag text-[#85877D] mb-3 normal-case tracking-normal font-semibold">
              Curator
            </h2>
            <ul className="space-y-1 sm:space-y-2 text-xs font-medium text-[#B1B3A9]">
              <li>
                <a
                  href="https://youtube.com/@uttams_life?si=rZkKrNt461NUbZlg"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 py-1.5 sm:py-0.5 hover:text-[#FF0000] transition-colors"
                >
                  <span>YouTube: @Uttams_life</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/uttam4439/UttamKumar.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 py-1.5 sm:py-0.5 hover:text-[#C7FF43] transition-colors"
                >
                  <span>GitHub Repository</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              </li>
              <li>
                <span className="inline-block py-1 font-mono text-[10px] text-[#85877D]">
                  Curated by Uttam Kumar
                </span>
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 text-xs font-mono text-[#85877D] text-center sm:text-left">
          <p>© {currentYear} Opportunity Finder. All rights reserved.</p>
          <p className="break-words text-balance">Official Career Directory • Zero Resumes Collected • Always Free</p>
        </div>

      </div>
    </footer>
  );
}
