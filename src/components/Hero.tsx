import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { SearchBar } from './SearchBar';

const QUICK_FILTERS = [
  { label: 'Internships', to: '/jobs?jobType=Internship' },
  { label: 'Fresher Roles', to: '/jobs?experience=Fresher' },
  { label: 'Remote Jobs', to: '/jobs?workMode=Remote' },
  { label: 'Software Development', to: '/jobs?category=Software+Development' },
  { label: 'QA & Testing', to: '/jobs?category=Testing' },
];

export function Hero() {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const handleSearch = () => {
    const trimmed = query.trim();
    if (trimmed) {
      navigate(`/jobs?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/jobs');
    }
  };

  return (
    <section className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />
            <span>Free &amp; open discovery • Direct official company links • No sign-up</span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-5xl">
            Find Your Next Opportunity.
          </h1>

          <p className="mt-4 text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
            Discover corporate jobs, internships, and fresher opportunities. Search, explore, and
            apply directly through official company websites.
          </p>

          <div className="mt-8">
            <SearchBar
              value={query}
              onChange={setQuery}
              onSubmit={handleSearch}
              showSubmitButton
              submitLabel="Explore Jobs"
              inputId="hero-job-search"
            />
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <span className="text-xs font-medium text-[var(--text-muted)]">Quick browse:</span>
            {QUICK_FILTERS.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-text)]"
              >
                {item.label}
                <ArrowRight className="h-3 w-3 opacity-60" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
