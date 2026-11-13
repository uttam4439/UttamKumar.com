import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { JobFilterState } from '../types/job';

interface FilterOptions {
  jobTypes: string[];
  experiences: string[];
  locations: string[];
  workModes: string[];
  categories: string[];
}

interface FilterPanelProps {
  filters: JobFilterState;
  options: FilterOptions;
  onChange: (next: JobFilterState) => void;
  onClear: () => void;
  activeFilterCount: number;
}

interface SelectGroupProps {
  id: string;
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}

function SelectGroup({ id, label, value, options, onChange }: SelectGroupProps) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]"
      >
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] transition-colors focus:border-[var(--accent)] focus:outline-none"
      >
        <option value="All">All {label}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );
}

export function FilterPanel({
  filters,
  options,
  onChange,
  onClear,
  activeFilterCount,
}: FilterPanelProps) {
  return (
    <aside
      aria-label="Job Filters"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
    >
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3.5">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Filters</h2>
          {activeFilterCount > 0 && (
            <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-text)]">
              {activeFilterCount}
            </span>
          )}
        </div>

        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-text)] hover:underline"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Clear all
          </button>
        )}
      </div>

      <div className="mt-4 space-y-4">
        <SelectGroup
          id="filter-job-type"
          label="Job Type"
          value={filters.jobType}
          options={options.jobTypes}
          onChange={(jobType) => onChange({ ...filters, jobType })}
        />

        <SelectGroup
          id="filter-experience"
          label="Experience"
          value={filters.experience}
          options={options.experiences}
          onChange={(experience) => onChange({ ...filters, experience })}
        />

        <SelectGroup
          id="filter-location"
          label="Location"
          value={filters.location}
          options={options.locations}
          onChange={(location) => onChange({ ...filters, location })}
        />

        <SelectGroup
          id="filter-work-mode"
          label="Work Mode"
          value={filters.workMode}
          options={options.workModes}
          onChange={(workMode) => onChange({ ...filters, workMode })}
        />

        <SelectGroup
          id="filter-category"
          label="Category"
          value={filters.category}
          options={options.categories}
          onChange={(category) => onChange({ ...filters, category })}
        />

        <div className="border-t border-[var(--border-subtle)] pt-3.5">
          <label className="flex cursor-pointer items-center justify-between gap-2 text-sm text-[var(--text-secondary)]">
            <span>Include expired listings</span>
            <input
              type="checkbox"
              checked={filters.includeExpired}
              onChange={(e) => onChange({ ...filters, includeExpired: e.target.checked })}
              className="h-4 w-4 rounded border-[var(--border-subtle)] accent-[var(--accent)]"
            />
          </label>
        </div>
      </div>
    </aside>
  );
}
