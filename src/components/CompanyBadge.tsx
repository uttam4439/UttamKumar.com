import { useState } from 'react';
import { isValidHttpUrl } from '../utils/jobValidation';

interface CompanyBadgeProps {
  company: string;
  logoUrl?: string;
  size?: 'sm' | 'md';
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

  const sizeClass = size === 'md' ? 'h-12 w-12 text-base rounded-xl' : 'h-10 w-10 text-sm rounded-xl';

  if (logoUrl && isValidHttpUrl(logoUrl) && !imgError) {
    return (
      <img
        src={logoUrl}
        alt={`${company} logo`}
        onError={() => setImgError(true)}
        className={`${sizeClass} shrink-0 border border-[var(--border-subtle)] bg-white object-contain p-1`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${sizeClass} flex shrink-0 items-center justify-center border border-[var(--border-subtle)] bg-[var(--bg-subtle)] font-semibold tracking-tight text-[var(--accent-text)]`}
    >
      {initials || 'OF'}
    </div>
  );
}
