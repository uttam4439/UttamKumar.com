import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Menu, PlusCircle, Search, X } from 'lucide-react';

const NAV_ITEMS = [
  { label: 'Home', to: '/' },
  { label: 'Explore Jobs', to: '/jobs' },
  { label: 'Companies', to: '/companies' },
  { label: 'Categories', to: '/categories' },
  { label: 'About Us', to: '/about' },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-50 border-b border-[#2B2E27] bg-[#111310]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-3 sm:px-6 lg:px-8">
        {/* Left: Brand Wordmark & Product Mark */}
        <Link
          to="/"
          className="group flex items-center gap-2.5 sm:gap-3 min-w-0"
          onClick={() => setMobileOpen(false)}
        >
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm bg-[#C7FF43] font-mono text-xs font-black text-[#111310] transition-transform group-hover:rotate-4">
            OF
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-display text-xs sm:text-base font-bold tracking-tight text-[#F1F0E9] group-hover:text-[#C7FF43] transition-colors truncate">
              OPPORTUNITY FINDER
            </span>
            <span className="editorial-tag text-[9px] text-[#85877D] hidden lg:block">
              I FIND OPPORTUNITIES. YOU JUST APPLY.
            </span>
          </div>
        </Link>

        {/* Center Navigation Links */}
        <nav className="hidden items-center gap-5 lg:gap-7 md:flex" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.label}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `text-xs font-medium tracking-wide transition-colors ${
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
            onClick={() => navigate('/companies')}
            aria-label="Search directory"
            title="Search companies and opportunities"
            className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#2B2E27] bg-[#181A16] text-[#B1B3A9] transition-all hover:border-[#85877D] hover:text-[#F1F0E9]"
          >
            <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>

          <Link
            to="/contact?type=submit"
            className="hidden items-center gap-1.5 rounded-sm bg-[#C7FF43] px-3.5 py-2 font-mono text-xs font-bold tracking-wider text-[#111310] transition-transform hover:scale-[1.02] active:scale-95 sm:inline-flex"
          >
            <PlusCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>SUBMIT AN OPPORTUNITY</span>
          </Link>

          {/* Mobile Menu Button (Accessible, minimum touch area) */}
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
          className="border-t border-[#2B2E27] bg-[#111310] px-4 py-4 md:hidden shadow-2xl"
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

            <div className="pt-3 mt-2 border-t border-[#2B2E27]">
              <Link
                to="/contact?type=submit"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-sm bg-[#C7FF43] py-3 font-mono text-xs font-bold tracking-wider text-[#111310] active:scale-95"
              >
                <PlusCircle className="h-4 w-4 shrink-0" />
                <span>SUBMIT AN OPPORTUNITY</span>
              </Link>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
