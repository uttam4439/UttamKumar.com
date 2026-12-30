import React from 'react';
import { ChevronDown, type LucideIcon } from 'lucide-react';

export interface SelectDropdownProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  leftIcon?: LucideIcon;
  wrapperClassName?: string;
  selectClassName?: string;
  chevronClassName?: string;
}

/**
 * Standardized, accessible dropdown component with:
 * - Removed native browser arrow (cross-platform appearance-none)
 * - Fixed, professional right inset for the ChevronDown icon (14-16px)
 * - Safe internal horizontal padding (pr-10) to prevent text/icon overlap
 * - Optional left icon with automatic padding adjustment (pl-10 vs pl-3.5)
 * - Consistent border, background, focus ring, and typography
 */
export const SelectDropdown = React.forwardRef<HTMLSelectElement, SelectDropdownProps>(
  (
    {
      leftIcon: LeftIcon,
      wrapperClassName = '',
      selectClassName = '',
      chevronClassName = '',
      className = '',
      style,
      children,
      ...props
    },
    ref
  ) => {
    return (
      <div className={`relative flex items-center min-w-0 ${wrapperClassName}`}>
        {LeftIcon && (
          <LeftIcon
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 shrink-0 text-[#585E53]"
            aria-hidden="true"
          />
        )}
        <select
          ref={ref}
          style={{
            WebkitAppearance: 'none',
            MozAppearance: 'none',
            appearance: 'none',
            backgroundImage: 'none',
            ...style,
          }}
          className={`min-h-[44px] sm:min-h-[40px] h-11 sm:h-10 w-full min-w-0 truncate appearance-none rounded-lg border border-[#D4D9C4] bg-[#FCFBF7] ${
            LeftIcon ? 'pl-9' : 'pl-3.5'
          } pr-10 text-xs font-medium leading-normal py-2 text-[#30372F] transition-colors hover:border-[#A9B99B] focus:border-[#354B3B] focus:ring-2 focus:ring-[#789575]/20 focus:outline-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${selectClassName} ${className}`}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 shrink-0 text-[#585E53] transition-colors ${chevronClassName}`}
          aria-hidden="true"
        />
      </div>
    );
  }
);

SelectDropdown.displayName = 'SelectDropdown';
