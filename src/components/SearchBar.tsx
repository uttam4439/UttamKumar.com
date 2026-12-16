import type { FormEvent } from 'react';
import { ArrowRight, MapPin, Search, X } from 'lucide-react';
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
      <div className="group relative flex flex-col gap-2 rounded-sm border border-[#A9B99B] bg-[#F7F7EF] p-2 shadow-sm transition-colors focus-within:border-[#344B38] md:flex-row md:items-center">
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
            className={`h-11 sm:h-10 w-full bg-transparent pl-9.5 ${value ? 'pr-9' : 'pr-3'} text-[13px] sm:text-sm font-medium text-[#292D29] placeholder:text-[#777D72] focus:outline-none text-ellipsis`}
          />
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              aria-label="Clear search query"
              className="absolute right-2 rounded-sm p-1.5 text-[#777D72] transition-colors hover:text-[#344B38] cursor-pointer"
            >
              <X className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Optional Location Select */}
        {showLocationSelect && onLocationChange && (
          <div className="border-t border-[#DDE2CB] pt-2 md:border-l md:border-t-0 md:pl-2.5 md:pt-0">
            <SelectDropdown
              leftIcon={MapPin}
              value={location}
              onChange={(e) => onLocationChange(e.target.value)}
              aria-label="Filter by location"
              wrapperClassName="w-full md:w-44"
              selectClassName="bg-[#EEF1DF]/60 text-[#292D29]"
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
            className="btn-sage-primary inline-flex min-h-[44px] sm:min-h-[40px] h-11 sm:h-10 items-center justify-center gap-1.5 rounded-sm px-5 font-mono text-xs font-bold shrink-0 whitespace-nowrap"
          >
            <span>{submitLabel}</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </button>
        )}
      </div>
    </form>
  );
}
