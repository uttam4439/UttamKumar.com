import type { ElementType, ReactNode } from 'react';

interface EmptyStateProps {
  icon: ElementType;
  title: string;
  description: string;
  actions?: ReactNode;
  className?: string;
}

/**
 * Calm editorial empty & error state container with meaningful icon mark,
 * readable explanation, and clear recovery actions.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  actions,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`rounded-xl border border-dashed border-[#A9B99B] bg-[#F8F8F0] px-6 py-12 sm:py-16 text-center ${className}`}
    >
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#D4D9C4] bg-[#EEF0DF] text-[#354B3B]">
        <Icon className="h-5 w-5 text-[#567254]" strokeWidth={1.8} aria-hidden="true" />
      </div>
      <h2 className="mt-4 font-display text-lg sm:text-xl font-bold text-[#354B3B]">
        {title}
      </h2>
      <p className="mt-2 mx-auto max-w-md text-sm text-[#585E53] leading-relaxed">
        {description}
      </p>
      {actions && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {actions}
        </div>
      )}
    </div>
  );
}

interface CardGridSkeletonProps {
  count?: number;
  columnsClassName?: string;
  heightClassName?: string;
  label?: string;
}

export function CardGridSkeleton({
  count = 4,
  columnsClassName = 'grid-cols-1 md:grid-cols-2',
  heightClassName = 'h-[268px]',
  label = 'Loading content',
}: CardGridSkeletonProps) {
  return (
    <div
      className={`grid ${columnsClassName} gap-5`}
      aria-busy="true"
      aria-label={label}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className={`${heightClassName} rounded-xl border border-[#D4D9C4] bg-[#F8F8F0] p-6 animate-pulse motion-reduce:animate-none flex flex-col justify-between`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 flex-1">
              <div className="h-11 w-11 rounded-lg bg-[#EEF0DF] shrink-0" />
              <div className="space-y-2 flex-1">
                <div className="h-3.5 w-2/5 rounded bg-[#EEF0DF]" />
                <div className="h-3 w-1/4 rounded bg-[#EEF0DF]" />
              </div>
            </div>
            <div className="h-6 w-20 rounded-full bg-[#EEF0DF]" />
          </div>
          <div className="space-y-2 my-4">
            <div className="h-4 w-4/5 rounded bg-[#EEF0DF]" />
            <div className="h-3.5 w-full rounded bg-[#EEF0DF]" />
          </div>
          <div className="border-t border-[#DDE2CB] pt-3 flex items-center justify-between">
            <div className="h-3 w-1/3 rounded bg-[#EEF0DF]" />
            <div className="h-3 w-16 rounded bg-[#EEF0DF]" />
          </div>
        </div>
      ))}
    </div>
  );
}
