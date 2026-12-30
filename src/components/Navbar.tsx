import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Menu, Search, X } from 'lucide-react';

import { FEATURE_FLAGS } from '../config/features';

interface NavItemConfig {
  label: string;
  to: string;
  beta?: boolean;
}

const NAV_ITEMS: NavItemConfig[] = [
  { label: 'Home', to: '/' },
  { label: 'Active Opportunities', to: '/active-opportunities' },
  { label: 'Companies', to: '/companies' },
  ...(FEATURE_FLAGS.PUBLIC_JOBS_PAGE ? [{ label: 'Jobs', to: '/jobs' }] : []),
  { label: 'CareerGuard', to: '/career-guard', beta: FEATURE_FLAGS.CAREER_GUARD_BETA },
  { label: 'About Us', to: '/about' },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isSubmissionPage = pathname === '/contact';

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-[#D4D9C4] bg-[#F8F8F0]/95 backdrop-blur-sm">
        <div className="of-container flex h-14 items-center justify-between gap-2">
          {/* Left: Brand Wordmark & Product Mark */}
          <Link
            to="/"
            className="group flex shrink-0 items-center gap-2 sm:gap-2.5"
            onClick={() => setMobileOpen(false)}
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#354B3B] font-display text-[11px] font-bold text-[#F8F8F0] transition-colors group-hover:bg-[#567254]">
              OF
            </div>
            <span className="font-display text-sm lg:text-[15px] font-bold tracking-tight text-[#354B3B] group-hover:text-[#567254] transition-colors whitespace-nowrap">
              Opportunity Finder
            </span>
          </Link>

          {/* Center Navigation Links (lg+ where all 5 items fit cleanly without crowding brand) */}
          <nav className="hidden items-center gap-5 xl:gap-6 lg:flex shrink-0" aria-label="Primary Navigation">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.label}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 text-xs font-medium tracking-wide transition-colors whitespace-nowrap ${
                    isActive
                      ? 'text-[#354B3B] font-bold border-b-2 border-[#789575] pb-1'
                      : 'text-[#585E53] hover:text-[#354B3B] pb-1'
                  }`
                }
              >
                <span>{item.label}</span>
                {item.beta && (
                  <span className="rounded-full border border-[#A9B99B] bg-[#EEF0DF] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#354B3B] leading-none">
                    Beta
                  </span>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Right Side Actions */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                navigate('/companies');
              }}
              aria-label="Search companies and opportunities"
              title="Search companies and verified opportunities"
              className="flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-[#D4D9C4] bg-[#EEF0DF]/85 text-[#354B3B] transition-colors hover:border-[#789575] hover:bg-[#E5E8CE] cursor-pointer"
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>

            <Link
              to="/contact"
              state={{ type: 'active_opportunity' }}
              className="btn-sage-primary hidden h-9 items-center justify-center px-3.5 text-xs font-medium whitespace-nowrap sm:inline-flex"
            >
              <span>Submit Opportunity</span>
            </Link>

            {/* Mobile/Tablet Menu Button (Accessible, 40x40px touch target inside compact 56px navbar) */}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-navigation"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#D4D9C4] bg-[#EEF0DF]/85 text-[#354B3B] transition-colors hover:border-[#789575] lg:hidden cursor-pointer"
            >
              {mobileOpen ? (
                <X className="h-5 w-5 shrink-0" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5 shrink-0" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile/Tablet Accessible Navigation Drawer */}
        {mobileOpen && (
          <nav
            id="mobile-navigation"
            aria-label="Mobile Navigation"
            className="max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-[#D4D9C4] bg-[#F8F8F0] px-4 py-3.5 lg:hidden shadow-lg"
          >
            <div className="flex flex-col space-y-1">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.label}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex min-h-[44px] items-center justify-between rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[#E5E8CE] text-[#354B3B] font-semibold border-l-2 border-[#567254]'
                        : 'text-[#585E53] hover:bg-[#EEF0DF] hover:text-[#354B3B]'
                    }`
                  }
                >
                  <span className="inline-flex items-center gap-2">
                    <span>{item.label}</span>
                    {item.beta && (
                      <span className="rounded-full border border-[#A9B99B] bg-[#EEF0DF] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#354B3B] leading-none">
                        Beta
                      </span>
                    )}
                  </span>
                </NavLink>
              ))}

              <div className="pt-3 mt-2 border-t border-[#D4D9C4] sm:hidden">
                <Link
                  to="/contact"
                  state={{ type: 'active_opportunity' }}
                  onClick={() => setMobileOpen(false)}
                  className="btn-sage-primary flex min-h-[44px] w-full items-center justify-center px-4 py-2.5 text-sm font-medium whitespace-nowrap"
                >
                  <span>Submit Opportunity</span>
                </Link>
              </div>
            </div>
          </nav>
        )}
      </header>

      {/* Mobile Secondary Action Strip (< 640px): Understated link bar when drawer is closed */}
      {!isSubmissionPage && !mobileOpen && (
        <div className="sm:hidden border-b border-[#D4D9C4] bg-[#EEF0DF]/85">
          <div className="of-container flex items-center justify-center py-1.5">
            <Link
              to="/contact"
              state={{ type: 'active_opportunity' }}
              onClick={() => setMobileOpen(false)}
              className="inline-flex min-h-[32px] items-center justify-center text-xs font-medium text-[#354B3B] underline decoration-[#A9B99B] underline-offset-4 hover:decoration-[#354B3B] whitespace-nowrap"
            >
              <span>Submit an opportunity</span>
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
