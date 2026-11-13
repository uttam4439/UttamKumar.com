import { SearchX } from 'lucide-react';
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
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-14 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)]">
          <SearchX className="h-6 w-6" aria-hidden="true" />
        </span>
        <h3 className="mt-4 text-base font-semibold text-[var(--text-primary)]">
          No matching opportunities found
        </h3>
        <p className="mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
          Try adjusting your search keywords or clearing one or more filters to view more available
          roles.
        </p>
        {onResetFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-5 inline-flex items-center rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-hover)]"
          >
            Clear All Filters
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
