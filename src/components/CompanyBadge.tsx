import { useState } from 'react';
import { isValidHttpUrl } from '../utils/jobValidation';

interface CompanyBadgeProps {
  company: string;
  logoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function CompanyBadge({ company, logoUrl, size = 'sm' }: CompanyBadgeProps) {
  const [imgError, setImgError] = useState(false);

  const initials = company
    .replace(/\(sample\)/i, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const sizeClass =
    size === 'lg'
      ? 'h-14 w-14 text-base rounded-sm'
      : size === 'md'
      ? 'h-11 w-11 text-xs rounded-sm'
      : 'h-9 w-9 text-[11px] rounded-sm';

  if (logoUrl && isValidHttpUrl(logoUrl) && !imgError) {
    return (
      <img
        src={logoUrl}
        alt={`${company} logo`}
        onError={() => setImgError(true)}
        className={`${sizeClass} shrink-0 border border-[#2B2E27] bg-[#181A16] object-contain p-1`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${sizeClass} flex shrink-0 items-center justify-center border border-[#2B2E27] bg-[#111310] font-mono font-bold tracking-tight text-[#C7FF43] select-none`}
    >
      {initials || 'OF'}
    </div>
  );
}
