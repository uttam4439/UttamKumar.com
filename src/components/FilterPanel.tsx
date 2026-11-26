import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { JobFilterState } from '../types/job';
import { SelectDropdown } from './SelectDropdown';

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
        className="mb-2 block font-mono text-[11px] font-semibold text-[#85877D]"
      >
        {label}
      </label>
      <SelectDropdown
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="All">All {label === 'Category' ? 'Categories' : `${label}s`}</option>
        {options.map((option) => (
          <option key={option} value={option} className="bg-[#181A16] text-[#F1F0E9]">
            {option}
          </option>
        ))}
      </SelectDropdown>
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
      className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-5 shadow-sm"
    >
      <div className="flex items-center justify-between border-b border-[#2B2E27] pb-4">
        <div className="flex items-center gap-2.5">
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#C7FF43]" aria-hidden="true" />
          <h2 className="editorial-tag text-[#F1F0E9] normal-case tracking-normal font-semibold">
            Filter Jobs
          </h2>
          {activeFilterCount > 0 && (
            <span className="rounded-sm bg-[#C7FF43] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#111310]">
              {activeFilterCount}
            </span>
          )}
        </div>

        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#C7FF43] hover:underline cursor-pointer shrink-0"
          >
            <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>Reset</span>
          </button>
        )}
      </div>

      <div className="mt-5 space-y-4">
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

        {/* Expired Jobs Toggle */}
        <div className="pt-2 border-t border-[#2B2E27]">
          <label className="flex items-center gap-2 text-xs font-mono text-[#B1B3A9] cursor-pointer">
            <input
              type="checkbox"
              checked={filters.includeExpired}
              onChange={(e) => onChange({ ...filters, includeExpired: e.target.checked })}
              className="h-4 w-4 rounded-sm border-[#2B2E27] bg-[#111310] text-[#C7FF43] focus:ring-[#C7FF43]"
            />
            <span>Include expired opportunities</span>
          </label>
        </div>
      </div>
    </aside>
  );
}
