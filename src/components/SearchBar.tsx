import type { FormEvent } from 'react';
import { MapPin, Search, X } from 'lucide-react';
import { SelectDropdown } from './SelectDropdown';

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
  placeholder = 'Role, skills, or company...',
  submitLabel = 'Search Opportunities',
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
      <div className="of-surface rounded-xl p-2 flex flex-col gap-2 md:flex-row md:items-center focus-within:border-[#354B3B] focus-within:ring-2 focus-within:ring-[#789575]/20 transition-all">
        {/* Main Search Input */}
        <div className="relative flex flex-1 items-center min-w-0">
          <Search
            className="pointer-events-none absolute left-3.5 h-4 w-4 shrink-0 text-[#777D72]"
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
            className={`h-11 sm:h-10 w-full bg-transparent pl-9.5 ${value ? 'pr-9' : 'pr-3'} text-[13px] sm:text-sm font-medium text-[#30372F] placeholder:text-[#74796F] focus:outline-none text-ellipsis`}
          />
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              aria-label="Clear search query"
              className="absolute right-2 rounded p-1.5 text-[#74796F] transition-colors hover:text-[#354B3B] cursor-pointer"
            >
              <X className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Optional Location Select */}
        {showLocationSelect && onLocationChange && (
          <div className="border-t border-[#E4E7D4] pt-2 md:border-l md:border-t-0 md:pl-2.5 md:pt-0">
            <SelectDropdown
              leftIcon={MapPin}
              value={location}
              onChange={(e) => onLocationChange(e.target.value)}
              aria-label="Filter by location"
              wrapperClassName="w-full md:w-44"
              selectClassName="bg-[#EEF0DF]/65 text-[#30372F]"
            >
              {locationOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </SelectDropdown>
          </div>
        )}

        {/* Submit button */}
        {showSubmitButton && (
          <button
            type="submit"
            className="btn-sage-primary inline-flex min-h-[44px] sm:min-h-[40px] h-11 sm:h-10 items-center justify-center px-5 text-xs sm:text-sm font-medium shrink-0 whitespace-nowrap"
          >
            <span>{submitLabel}</span>
          </button>
        )}
      </div>
    </form>
  );
}
