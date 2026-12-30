import type { ElementType, ReactNode } from 'react';

export type StatusBadgeTone =
  | 'open'
  | 'closing_soon'
  | 'closed'
  | 'verified'
  | 'beta'
  | 'warning'
  | 'risk'
  | 'info'
  | 'neutral';

interface StatusBadgeProps {
  children: ReactNode;
  tone?: StatusBadgeTone;
  icon?: ElementType;
  className?: string;
}

const TONE_CLASSES: Record<StatusBadgeTone, string> = {
  open: 'border-[#9EC4A2] bg-[#E3EFE4] text-[#265C35]',
  closing_soon: 'border-[#D8BE84] bg-[#FBF4E1] text-[#725210]',
  closed: 'border-[#D4D9C4] bg-[#EFEFE7] text-[#585E53]',
  verified: 'border-[#A9B99B] bg-[#EEF0DF] text-[#354B3B]',
  beta: 'border-[#A9B99B] bg-[#EEF0DF] text-[#354B3B]',
  warning: 'border-[#D8BE84] bg-[#FBF4E1] text-[#725210]',
  risk: 'border-[#E2A29C] bg-[#FCEAE8] text-[#99342C]',
  info: 'border-[#9EC3CE] bg-[#E6F1F4] text-[#2F5F6D]',
  neutral: 'border-[#D4D9C4] bg-[#F8F8F0] text-[#585E53]',
};

const ICON_CLASSES: Record<StatusBadgeTone, string> = {
  open: 'text-[#265C35]',
  closing_soon: 'text-[#946818]',
  closed: 'text-[#74796F]',
  verified: 'text-[#567254]',
  beta: 'text-[#567254]',
  warning: 'text-[#8A5A14]',
  risk: 'text-[#99342C]',
  info: 'text-[#2F5F6D]',
  neutral: 'text-[#789575]',
};

/**
 * Consistent pill status badge with subtle border, accessible ink contrast,
 * and optional crisp Lucide semantic icon.
 */
export function StatusBadge({
  children,
  tone = 'neutral',
  icon: Icon,
  className = '',
}: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-snug ${TONE_CLASSES[tone]} ${className}`}
    >
      {Icon && (
        <Icon
          className={`h-3.5 w-3.5 shrink-0 ${ICON_CLASSES[tone]}`}
          strokeWidth={1.85}
          aria-hidden="true"
        />
      )}
      <span>{children}</span>
    </span>
  );
}
