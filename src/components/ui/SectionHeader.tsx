import type { ElementType, ReactNode } from 'react';

interface SectionHeaderProps {
  id?: string;
  eyebrow?: string;
  eyebrowIcon?: ElementType;
  title: string;
  headingLevel?: 'h1' | 'h2';
  description?: string;
  badge?: ReactNode;
  action?: ReactNode;
  borderBottom?: boolean;
  className?: string;
}

/**
 * Editorial section and page header establishing uniform typography hierarchy,
 * concise line widths, eyebrow alignment, and right-hand action rhythm.
 */
export function SectionHeader({
  id,
  eyebrow,
  eyebrowIcon: EyebrowIcon,
  title,
  headingLevel = 'h2',
  description,
  badge,
  action,
  borderBottom = true,
  className = '',
}: SectionHeaderProps) {
  const HeadingTag = headingLevel;
  const headingSizeClass =
    headingLevel === 'h1'
      ? 'text-[clamp(1.625rem,4vw,2.625rem)] leading-[1.12]'
      : 'text-[clamp(1.5rem,3.6vw,2.25rem)] leading-[1.15]';

  return (
    <div
      className={`flex flex-col md:flex-row md:items-end md:justify-between gap-4 ${
        borderBottom ? 'border-b border-[#D4D9C4] pb-6' : ''
      } ${className}`}
    >
      <div className="min-w-0">
        {eyebrow && (
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#567254] mb-1.5">
            {EyebrowIcon && (
              <EyebrowIcon className="h-3.5 w-3.5 shrink-0 text-[#789575]" strokeWidth={1.8} aria-hidden="true" />
            )}
            <span>{eyebrow}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <HeadingTag
            id={id}
            className={`font-display font-bold tracking-tight text-[#354B3B] text-balance ${headingSizeClass}`}
          >
            {title}
          </HeadingTag>
          {badge}
        </div>

        {description && (
          <p className="mt-2 text-sm sm:text-[15px] text-[#585E53] max-w-[58ch] leading-relaxed text-pretty">
            {description}
          </p>
        )}
      </div>

      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
