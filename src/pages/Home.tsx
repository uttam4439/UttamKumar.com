import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  ExternalLink,
  Globe,
  GraduationCap,
  Info,
  Layers,
  Search,
} from 'lucide-react';
import { Hero } from '../components/Hero';
import { JobList } from '../components/JobList';
import { CompanyBadge } from '../components/CompanyBadge';
import { ALL_JOBS } from '../data/jobsRepository';
import {
  filterJobs,
  getPopularCategories,
  getPopularCompanies,
  sortJobs,
} from '../utils/jobFilters';
import { isJobActive } from '../utils/jobValidation';

export function Home() {
  useEffect(() => {
    document.title = 'Opportunity Finder — Find Your Next Opportunity';
  }, []);

  const activeJobs = sortJobs(
    ALL_JOBS.filter((job) => isJobActive(job)),
    'latest'
  );

  const latestJobs = activeJobs.slice(0, 4);
  const internshipJobs = filterJobs(activeJobs, {
    query: '',
    jobType: 'Internship',
    experience: 'All',
    location: 'All',
    workMode: 'All',
    category: 'All',
    includeExpired: false,
  }).slice(0, 2);

  const fresherJobs = filterJobs(activeJobs, {
    query: '',
    jobType: 'All',
    experience: 'Fresher',
    location: 'All',
    workMode: 'All',
    category: 'All',
    includeExpired: false,
  }).slice(0, 2);

  const remoteJobs = filterJobs(activeJobs, {
    query: '',
    jobType: 'All',
    experience: 'All',
    location: 'All',
    workMode: 'Remote',
    category: 'All',
    includeExpired: false,
  }).slice(0, 2);

  const popularCategories = getPopularCategories(ALL_JOBS);
  const popularCompanies = getPopularCompanies(ALL_JOBS).slice(0, 6);
  const hasSampleRecords = ALL_JOBS.some((job) => job.isSample);

  return (
    <div>
      <Hero />

      {hasSampleRecords && (
        <div className="mx-auto mt-6 max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--text-secondary)]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
            <p>
              <strong className="font-semibold text-[var(--text-primary)]">
                MVP Sample Data Notice:
              </strong>{' '}
              Current listings are clearly marked sample records for development and verification
              testing. Every production opportunity added to Opportunity Finder links strictly to a
              verified official company careers page.
            </p>
          </div>
        </div>
      )}

      {/* Popular Categories */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
              Popular Job Categories
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Explore opportunities across technical and non-technical corporate tracks.
            </p>
          </div>
          <Link
            to="/jobs"
            className="hidden items-center gap-1 text-sm font-semibold text-[var(--accent-text)] hover:underline sm:inline-flex"
          >
            Browse all
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {popularCategories.map((category) => (
            <Link
              key={category.name}
              to={`/jobs?category=${encodeURIComponent(category.name)}`}
              className="group flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition-all hover:border-[var(--accent)]/50 hover:shadow-xs"
            >
              <Layers
                className="h-5 w-5 text-[var(--accent-text)] transition-transform group-hover:scale-105"
                aria-hidden="true"
              />
              <div className="mt-4">
                <p className="text-sm font-semibold text-[var(--text-primary)]">{category.name}</p>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {category.count} {category.count === 1 ? 'listing' : 'listings'}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Latest Job Opportunities */}
      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
              Latest Opportunities
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Recently verified roles sorted by newest posting date.
            </p>
          </div>
          <Link
            to="/jobs"
            className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--accent-text)] hover:underline"
          >
            View all jobs
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-6">
          <JobList jobs={latestJobs} />
        </div>
      </section>

      {/* Internships & Fresher Sections */}
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
          <div>
            <div className="flex items-end justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                  <GraduationCap className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
                    Internship Opportunities
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    For students and pre-final/final year learners
                  </p>
                </div>
              </div>
              <Link
                to="/jobs?jobType=Internship"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-text)] hover:underline"
              >
                All internships
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
            <div className="mt-5 grid grid-cols-1 gap-4">
              <JobList jobs={internshipJobs} columns={2} />
            </div>
          </div>

          <div>
            <div className="flex items-end justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                  <Briefcase className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
                    Fresher Opportunities
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Entry-level roles welcoming recent graduates
                  </p>
                </div>
              </div>
              <Link
                to="/jobs?experience=Fresher"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-text)] hover:underline"
              >
                All fresher jobs
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
            <div className="mt-5 grid grid-cols-1 gap-4">
              <JobList jobs={fresherJobs} columns={2} />
            </div>
          </div>
        </div>
      </section>

      {/* Remote Opportunities */}
      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
              <Globe className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
                Remote Jobs
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Location-flexible roles across engineering, analytics, design, and writing.
              </p>
            </div>
          </div>
          <Link
            to="/jobs?workMode=Remote"
            className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--accent-text)] hover:underline"
          >
            All remote roles
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <div className="mt-6">
          <JobList jobs={remoteJobs} />
        </div>
      </section>

      {/* Popular Companies */}
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
              Featured Organizations
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Browse sample companies represented in our verified directory structure.
            </p>
          </div>
          <Building2 className="hidden h-5 w-5 text-[var(--text-muted)] sm:block" aria-hidden="true" />
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {popularCompanies.map((company) => (
            <Link
              key={company.name}
              to={`/jobs?q=${encodeURIComponent(company.name)}`}
              className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition-all hover:border-[var(--accent)]/50 hover:shadow-xs"
            >
              <div className="flex min-w-0 items-center gap-3">
                <CompanyBadge company={company.name} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {company.name}
                  </p>
                  <p className="truncate text-xs text-[var(--text-muted)]">
                    {company.locations[0]}
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
                {company.activeCount} {company.activeCount === 1 ? 'role' : 'roles'}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
              How Opportunity Finder Works
            </h2>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              Transparent job discovery with zero middlemen, zero fees, and zero mandatory accounts.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-6">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                <Search className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-base font-semibold text-[var(--text-primary)]">
                1. Search &amp; Filter Freely
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                Filter openings by job type, experience level, location, work mode, or skills — no
                sign-in wall required.
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-6">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-base font-semibold text-[var(--text-primary)]">
                2. Check Eligibility &amp; Dates
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                Review clear responsibilities, required skills, deadlines, and last-verified dates
                before you apply.
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-6">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                <ExternalLink className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-base font-semibold text-[var(--text-primary)]">
                3. Apply on Official Website
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                Click &ldquo;Apply on Official Website&rdquo; to submit your application directly on
                the company&apos;s official careers portal.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
