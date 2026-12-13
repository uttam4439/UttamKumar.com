import { useState } from 'react';
import { isValidHttpUrl } from '../utils/jobValidation';
import { getCompanyPngLogo } from '../data/companyLogos';

interface CompanyBadgeProps {
  company: string;
  logoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  priority?: boolean;
}

export function CompanyBadge({ company, logoUrl, size = 'sm', priority = false }: CompanyBadgeProps) {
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

  const pixelSize = size === 'lg' ? 56 : size === 'md' ? 44 : 36;
  const loadingMode = priority ? 'eager' : 'lazy';

  // 1. First priority: Check embedded verified authentic PNG logo (data-URI)
  // This guarantees 100% reliable, zero-latency rendering across all base paths and environments.
  const embeddedPng = getCompanyPngLogo(logoUrl || '') || getCompanyPngLogo(company);

  if (embeddedPng) {
    return (
      <img
        src={embeddedPng}
        alt={`${company} logo`}
        width={pixelSize}
        height={pixelSize}
        loading={loadingMode}
        decoding="async"
        className={`${sizeClass} shrink-0 border border-[#2B2E27] bg-[#181A16] object-contain p-0.5`}
      />
    );
  }

  // 2. Second priority: If an external or custom logoUrl is provided
  const isLocalOrValid =
    Boolean(logoUrl) &&
    (logoUrl?.startsWith('/') ||
      logoUrl?.startsWith('./') ||
      logoUrl?.startsWith('data:') ||
      isValidHttpUrl(logoUrl));

  if (logoUrl && isLocalOrValid && !imgError) {
    const baseUrl = import.meta.env.BASE_URL ?? '/';
    const cleanBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
    const resolvedSrc =
      logoUrl.startsWith('/') && cleanBase && !logoUrl.startsWith(cleanBase)
        ? `${cleanBase}${logoUrl}`
        : logoUrl;

    return (
      <img
        src={resolvedSrc}
        alt={`${company} logo`}
        width={pixelSize}
        height={pixelSize}
        loading={loadingMode}
        decoding="async"
        onError={() => setImgError(true)}
        className={`${sizeClass} shrink-0 border border-[#2B2E27] bg-[#181A16] object-contain p-0.5`}
      />
    );
  }

  // 3. Fallback: Styled initials monogram
  return (
    <div
      aria-hidden="true"
      className={`${sizeClass} flex shrink-0 items-center justify-center border border-[#2B2E27] bg-[#111310] font-mono font-bold tracking-tight text-[#C7FF43] select-none`}
    >
      {initials || 'OF'}
    </div>
  );
}
