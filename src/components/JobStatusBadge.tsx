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
        <span className="inline-flex items-center gap-1 rounded-sm border border-[#9EC4A2] bg-[#E3EFE4] px-2.5 py-0.5 text-xs font-semibold text-[#2F6B3F]">
          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          Active
        </span>
      )}

      {status === 'expired' && (
        <span className="inline-flex items-center gap-1 rounded-sm border border-[#E2A29C] bg-[#FCEAE8] px-2.5 py-0.5 text-xs font-semibold text-[#99342C]">
          <Clock className="h-3 w-3" aria-hidden="true" />
          Expired
        </span>
      )}

      {status === 'unverified' && (
        <span className="inline-flex items-center gap-1 rounded-sm border border-[#D6B265] bg-[#FBF5E6] px-2.5 py-0.5 text-xs font-semibold text-[#8A5A14]">
          <AlertCircle className="h-3 w-3" aria-hidden="true" />
          Under Review
        </span>
      )}

      {isSample && (
        <span className="inline-flex items-center rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-2 py-0.5 text-[11px] font-medium text-[#585E53]">
          Sample Data
        </span>
      )}
    </div>
  );
}
