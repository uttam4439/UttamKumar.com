import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import type { JobStatus } from '../types/job';

interface JobStatusBadgeProps {
  status: JobStatus;
  isSample?: boolean;
}

export function JobStatusBadge({ status, isSample }: JobStatusBadgeProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {status === 'active' && (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          Active
        </span>
      )}

      {status === 'expired' && (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/12 px-2.5 py-0.5 text-xs font-medium text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
          <Clock className="h-3 w-3" aria-hidden="true" />
          Expired
        </span>
      )}

      {status === 'unverified' && (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
          <AlertCircle className="h-3 w-3" aria-hidden="true" />
          Under Review
        </span>
      )}

      {isSample && (
        <span className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
          Sample Data
        </span>
      )}
    </div>
  );
}
