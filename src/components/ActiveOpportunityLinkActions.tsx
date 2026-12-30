import {
  BookOpen,
  Building2,
  ExternalLink,
  FileText,
  Globe,
  GraduationCap,
} from 'lucide-react';
import type {
  ContextualOpportunityLink,
  OpportunityLinkCategory,
} from '../utils/activeOpportunityLinks';

function getCategoryIcon(category: OpportunityLinkCategory) {
  switch (category) {
    case 'source':
      return Globe;
    case 'details':
      return BookOpen;
    case 'eligibility':
      return GraduationCap;
    case 'documents':
      return FileText;
    case 'organization':
      return Building2;
    case 'application':
    default:
      return ExternalLink;
  }
}

interface PrimaryApplyButtonProps {
  link: ContextualOpportunityLink;
  fullWidth?: boolean;
}

/**
 * Primary filled action button strictly reserved for the official application URL.
 */
export function PrimaryApplyButton({ link, fullWidth = false }: PrimaryApplyButtonProps) {
  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      data-link-category="application"
      className={`btn-sage-primary inline-flex min-h-[44px] items-center justify-center gap-2 px-5 py-2.5 text-sm whitespace-nowrap ${
        fullWidth ? 'w-full' : ''
      }`}
    >
      <span>{link.label}</span>
      <ExternalLink className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
    </a>
  );
}

interface OfficialSourceActionProps {
  link: ContextualOpportunityLink;
  fullWidth?: boolean;
}

/**
 * Secondary outlined action button strictly reserved for the official source announcement.
 */
export function OfficialSourceAction({ link, fullWidth = false }: OfficialSourceActionProps) {
  const Icon = getCategoryIcon(link.category);

  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      data-link-category="source"
      className={`btn-sage-secondary inline-flex min-h-[42px] items-center justify-center gap-2 px-4 py-2 text-[13px] text-center ${
        fullWidth ? 'w-full' : ''
      }`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0 text-[#567254]" strokeWidth={1.8} aria-hidden="true" />
      <span className="leading-snug">{link.label}</span>
      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#567254]" strokeWidth={1.8} aria-hidden="true" />
    </a>
  );
}

interface SupportingLinkListProps {
  links: ContextualOpportunityLink[];
  variant?: 'pill' | 'subtle';
  ariaLabel?: string;
}

/**
 * Compact contextual supporting links for Programme Details, Eligibility Criteria,
 * Official PDF/Notification documents, and Organization portals. Renders nothing when empty.
 */
export function SupportingLinkList({
  links,
  variant = 'pill',
  ariaLabel,
}: SupportingLinkListProps) {
  if (!links || links.length === 0) {
    return null;
  }

  return (
    <div
      aria-label={ariaLabel}
      className={
        variant === 'subtle'
          ? 'flex flex-col items-start gap-2'
          : 'flex flex-wrap items-center gap-2.5'
      }
    >
      {links.map((link) => {
        const Icon = getCategoryIcon(link.category);
        if (variant === 'subtle') {
          return (
            <a
              key={`${link.category}-${link.url}`}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              data-link-category={link.category}
              className="group inline-flex min-h-[36px] max-w-full items-center gap-2 text-[13px] font-medium text-[#354B3B] underline decoration-[#A9B99B] underline-offset-4 hover:decoration-[#354B3B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#354B3B] rounded"
            >
              <Icon
                className="h-3.5 w-3.5 shrink-0 text-[#567254] group-hover:text-[#354B3B] transition-colors"
                strokeWidth={1.8}
                aria-hidden="true"
              />
              <span className="break-words">{link.label}</span>
              <ExternalLink
                className="h-3 w-3 shrink-0 text-[#789575] group-hover:text-[#354B3B] transition-colors"
                strokeWidth={1.8}
                aria-hidden="true"
              />
            </a>
          );
        }

        return (
          <a
            key={`${link.category}-${link.url}`}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            data-link-category={link.category}
            className="inline-flex min-h-[40px] max-w-full items-center gap-2 rounded-lg border border-[#D4D9C4] bg-[#EEF0DF]/65 px-3.5 py-2 text-[13px] font-semibold text-[#354B3B] hover:border-[#789575] hover:bg-[#E5E8CE]/90 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#354B3B]"
          >
            <Icon className="h-3.5 w-3.5 shrink-0 text-[#567254]" strokeWidth={1.8} aria-hidden="true" />
            <span className="leading-snug">{link.label}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#567254]" strokeWidth={1.8} aria-hidden="true" />
          </a>
        );
      })}
    </div>
  );
}
