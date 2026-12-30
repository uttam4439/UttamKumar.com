import { useState } from 'react';
import { getCompanyPngLogo } from '../data/companyLogos';
import { isValidHttpUrl } from '../utils/jobValidation';

interface CompanyBadgeProps {
  company: string;
  logoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  priority?: boolean;
}

const MONOGRAM_PALETTES = [
  'bg-[#EEF0DF] text-[#354B3B] border-[#C9D2BA]',
  'bg-[#E3EFE4] text-[#265C35] border-[#B6D3BA]',
  'bg-[#EAEAD8] text-[#3D4B32] border-[#C8CCAE]',
  'bg-[#E5EBE7] text-[#2A4942] border-[#BDCBC4]',
  'bg-[#F1EFE3] text-[#454E39] border-[#D2CEB8]',
];

function resolveMonogramPalette(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return MONOGRAM_PALETTES[hash % MONOGRAM_PALETTES.length];
}

function resolveInitials(company: string): string {
  const words = company
    .replace(/[()]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return 'OF';

  const first = words[0];
  if (/^[A-Z0-9]{2,6}$/.test(first)) {
    return first.slice(0, 2);
  }

  if (words.length === 1) {
    return first.slice(0, 2).toUpperCase();
  }

  return `${first[0]}${words[1][0]}`.toUpperCase();
}

export function CompanyBadge({
  company,
  logoUrl,
  size = 'sm',
  priority = false,
}: CompanyBadgeProps) {
  const [imgError, setImgError] = useState(false);

  const boxSizeClasses = {
    sm: 'h-9 w-9 text-xs rounded-lg',
    md: 'h-11 w-11 text-sm rounded-lg',
    lg: 'h-14 w-14 text-base rounded-xl',
  }[size];

  const imgPadding = size === 'lg' ? 'p-1.5' : 'p-1';

  const pxSize = {
    sm: 36,
    md: 44,
    lg: 56,
  }[size];

  const rawTrimmed = logoUrl?.trim();
  const baseUrl = import.meta.env.BASE_URL ?? '/';
  const cleanBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;

  const embeddedDataUri =
    getCompanyPngLogo(rawTrimmed || '') || getCompanyPngLogo(company);

  const externalOrLocalSrc = rawTrimmed
    ? isValidHttpUrl(rawTrimmed)
      ? rawTrimmed
      : rawTrimmed.startsWith('/')
        ? `${cleanBase}${rawTrimmed}`
        : undefined
    : undefined;

  const imgSrc = embeddedDataUri || externalOrLocalSrc;

  if (imgSrc && !imgError) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center overflow-hidden border border-[#D4D9C4] bg-[#FCFBF7] shadow-[0_1px_2px_rgba(53,75,59,0.05)] ${imgPadding} ${boxSizeClasses}`}
      >
        <img
          src={imgSrc}
          alt={`${company} logo`}
          width={pxSize}
          height={pxSize}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : undefined}
          decoding="async"
          onError={() => setImgError(true)}
          className="h-full w-full object-contain"
        />
      </div>
    );
  }

  const palette = resolveMonogramPalette(company);

  return (
    <div
      className={`flex shrink-0 items-center justify-center border font-display font-bold tracking-tight shadow-[inset_0_1px_0_rgba(255,255,255,0.6)] select-none ${palette} ${boxSizeClasses}`}
      aria-hidden="true"
    >
      {resolveInitials(company)}
    </div>
  );
}
