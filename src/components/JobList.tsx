import { Compass, RotateCcw } from 'lucide-react';
import type { Job } from '../types/job';
import { JobCard } from './JobCard';

interface JobListProps {
  jobs: Job[];
  onResetFilters?: () => void;
  columns?: 2 | 3;
}

export function JobList({ jobs, onResetFilters, columns = 2 }: JobListProps) {
  if (jobs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-16 text-center">
        <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
          <Compass className="h-7 w-7" aria-hidden="true" />
          <span className="absolute -top-1 -right-1 flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--accent)] opacity-75" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-[var(--accent)]" />
          </span>
        </div>

        <h3 className="mt-5 font-display text-lg font-bold text-[var(--text-primary)]">
          NO OPPORTUNITY DROPS FOUND
        </h3>
        <p className="mt-2 max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
          No current listings match your search keywords or filter combinations. Try clearing some
          filters or search by a broader skill (e.g. Swift, React, Python).
        </p>

        {onResetFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--accent-contrast)] shadow-md transition-all hover:scale-[1.02] active:scale-95"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset All Filters</span>
          </button>
        )}
      </div>
    );
  }

  const gridClass =
    columns === 3
      ? 'grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3'
      : 'grid grid-cols-1 gap-4 md:grid-cols-2';

  return (
    <div className={gridClass}>
      {jobs.map((job) => (
        <JobCard key={job.id} job={job} />
      ))}
    </div>
  );
}
