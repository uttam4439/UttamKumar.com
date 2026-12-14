import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Menu, PlusCircle, Search, X } from 'lucide-react';

const NAV_ITEMS = [
  { label: 'Home', to: '/' },
  { label: 'Companies', to: '/companies' },
  { label: 'CareerGuard', to: '/career-guard' },
  { label: 'About Us', to: '/about' },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isSubmissionPage = pathname === '/contact';

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-[#2B2E27] bg-[#111310]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          {/* Left: Brand Wordmark & Product Mark */}
          <Link
            to="/"
            className="group flex items-center gap-2 sm:gap-3 min-w-0"
            onClick={() => setMobileOpen(false)}
          >
            <div className="flex h-8 w-8 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-sm bg-[#C7FF43] font-mono text-xs font-black text-[#111310] transition-transform group-hover:rotate-4">
              OF
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-display text-sm lg:text-base font-bold tracking-tight text-[#F1F0E9] group-hover:text-[#C7FF43] transition-colors whitespace-nowrap">
                Opportunity Finder
              </span>
              <span className="editorial-tag text-[9px] text-[#85877D] hidden xl:block normal-case tracking-normal">
                I find opportunities. You just apply.
              </span>
            </div>
          </Link>

          {/* Center Navigation Links */}
          <nav className="hidden items-center gap-4 lg:gap-7 md:flex shrink-0" aria-label="Primary Navigation">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.label}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `text-xs font-medium tracking-wide transition-colors whitespace-nowrap ${
                    isActive
                      ? 'text-[#C7FF43] font-bold border-b-2 border-[#C7FF43] pb-1'
                      : 'text-[#B1B3A9] hover:text-[#F1F0E9] pb-1'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Right Side Actions */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                navigate('/companies');
              }}
              aria-label="Search directory"
              title="Search companies and opportunities"
              className="flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-sm border border-[#2B2E27] bg-[#181A16] text-[#B1B3A9] transition-all hover:border-[#85877D] hover:text-[#F1F0E9]"
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>

            <Link
              to="/contact"
              state={{ type: 'submit' }}
              className="hidden items-center gap-1.5 rounded-sm bg-[#C7FF43] px-2.5 lg:px-3.5 py-2 font-mono text-[11px] lg:text-xs font-bold text-[#111310] transition-transform hover:scale-[1.02] active:scale-95 whitespace-nowrap sm:inline-flex"
            >
              <PlusCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Submit an Opportunity</span>
            </Link>

            {/* Mobile Menu Button (Accessible, 44x44px touch target) */}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-navigation"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#2B2E27] bg-[#181A16] text-[#B1B3A9] transition-colors hover:text-[#F1F0E9] md:hidden"
            >
              {mobileOpen ? (
                <X className="h-5 w-5 shrink-0" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5 shrink-0" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Accessible Navigation Drawer */}
        {mobileOpen && (
          <nav
            id="mobile-navigation"
            aria-label="Mobile Navigation"
            className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-[#2B2E27] bg-[#111310] px-4 py-4 md:hidden shadow-2xl"
          >
            <div className="flex flex-col space-y-1">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.label}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex min-h-[48px] items-center justify-between rounded-sm px-3 py-3 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[#181A16] text-[#C7FF43] font-bold border-l-2 border-[#C7FF43]'
                        : 'text-[#B1B3A9] hover:bg-[#181A16]/60 hover:text-[#F1F0E9]'
                    }`
                  }
                >
                  <span>{item.label}</span>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-[#85877D]" />
                </NavLink>
              ))}

              <div className="pt-3 mt-2 border-t border-[#2B2E27] sm:hidden">
                <Link
                  to="/contact"
                  state={{ type: 'submit' }}
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-sm bg-[#C7FF43] px-4 py-3 font-mono text-xs font-bold text-[#111310] whitespace-nowrap active:scale-95"
                >
                  <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Submit an Opportunity</span>
                </Link>
              </div>
            </div>
          </nav>
        )}
      </header>

      {/* Mobile Primary Action Strip (< 640px): Always visible above the fold when drawer is closed */}
      {!isSubmissionPage && !mobileOpen && (
        <div className="sm:hidden border-b border-[#2B2E27] bg-[#151713]">
          <div className="mx-auto max-w-7xl px-4 py-2.5">
            <Link
              to="/contact"
              state={{ type: 'submit' }}
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-sm bg-[#C7FF43] px-4 py-2.5 font-mono text-xs font-bold text-[#111310] shadow-sm whitespace-nowrap active:scale-[0.99] transition-transform"
            >
              <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Submit an Opportunity</span>
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
