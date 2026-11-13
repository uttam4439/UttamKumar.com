import type { FormEvent } from 'react';
import { Search, X } from 'lucide-react';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
  submitLabel?: string;
  showSubmitButton?: boolean;
  inputId?: string;
}

export function SearchBar({
  value,
  onChange,
  onSubmit,
  placeholder = 'Search by role, company, skill (e.g., Swift, React), or city...',
  submitLabel = 'Search Jobs',
  showSubmitButton = false,
  inputId = 'job-search-input',
}: SearchBarProps) {
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit?.();
  };

  return (
    <form onSubmit={handleSubmit} role="search" aria-label="Search job opportunities" className="w-full">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <label htmlFor={inputId} className="sr-only">
            Search jobs by title, company, skills, location, or category
          </label>
          <input
            id={inputId}
            type="search"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-10 pr-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] shadow-xs transition-colors focus:border-[var(--accent)] focus:outline-none"
          />
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              aria-label="Clear search query"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {showSubmitButton && (
          <button
            type="submit"
            className="inline-flex h-12 items-center justify-center rounded-xl bg-[var(--accent)] px-6 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[var(--accent-hover)]"
          >
            {submitLabel}
          </button>
        )}
      </div>
    </form>
  );
}
