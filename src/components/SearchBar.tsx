import type { FormEvent } from 'react';
import { ArrowRight, MapPin, Search, X } from 'lucide-react';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
  submitLabel?: string;
  showSubmitButton?: boolean;
  inputId?: string;
  location?: string;
  onLocationChange?: (location: string) => void;
  locationOptions?: string[];
  showLocationSelect?: boolean;
}

export function SearchBar({
  value,
  onChange,
  onSubmit,
  placeholder = 'Role, skills (e.g., Swift, React), company...',
  submitLabel = 'Search Drops',
  showSubmitButton = true,
  inputId = 'job-search-input',
  location = 'All',
  onLocationChange,
  locationOptions = ['All', 'Remote', 'India', 'Bengaluru', 'Hyderabad', 'Pune', 'Mumbai', 'Delhi NCR', 'Chennai'],
  showLocationSelect = false,
}: SearchBarProps) {
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit?.();
  };

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      aria-label="Search job opportunities"
      className="w-full"
    >
      <div className="group relative flex flex-col gap-2 rounded-sm border border-[#2B2E27] bg-[#181A16] p-2 shadow-xl transition-all duration-200 focus-within:border-[#C7FF43] md:flex-row md:items-center">
        {/* Main Search Input */}
        <div className="relative flex flex-1 items-center min-w-0">
          <Search
            className="pointer-events-none absolute left-3.5 h-4 w-4 shrink-0 text-[#85877D]"
            aria-hidden="true"
          />
          <label htmlFor={inputId} className="sr-only">
            Search jobs by title, company, skills, or category
          </label>
          <input
            id={inputId}
            type="search"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="h-11 w-full bg-transparent pl-10 pr-9 text-xs sm:text-sm font-medium text-[#F1F0E9] placeholder:text-[#85877D] focus:outline-none"
          />
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              aria-label="Clear search query"
              className="absolute right-2.5 rounded-sm p-1 text-[#85877D] transition-colors hover:text-[#F1F0E9]"
            >
              <X className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Optional Location Select */}
        {showLocationSelect && onLocationChange && (
          <div className="relative flex items-center border-t border-[#2B2E27] pt-2 md:border-l md:border-t-0 md:pl-3 md:pt-0">
            <MapPin className="pointer-events-none absolute left-2 h-4 w-4 shrink-0 text-[#85877D]" aria-hidden="true" />
            <select
              value={location}
              onChange={(e) => onLocationChange(e.target.value)}
              aria-label="Filter by location"
              className="h-10 rounded-sm bg-[#111310] pl-8 pr-4 font-mono text-xs text-[#B1B3A9] border border-[#2B2E27] focus:border-[#C7FF43] focus:outline-none"
            >
              {locationOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Submit button */}
        {showSubmitButton && (
          <button
            type="submit"
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-sm bg-[#C7FF43] px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#111310] transition-transform hover:scale-[1.02] active:scale-95 shrink-0"
          >
            <span>{submitLabel}</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </button>
        )}
      </div>
    </form>
  );
}
