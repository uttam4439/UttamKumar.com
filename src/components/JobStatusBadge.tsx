import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import type { JobStatus } from '../types/job';
import { StatusBadge } from './ui/StatusBadge';

interface JobStatusBadgeProps {
  status: JobStatus;
  isSample?: boolean;
}

export function JobStatusBadge({ status, isSample }: JobStatusBadgeProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {status === 'active' && (
        <StatusBadge tone="open" icon={CheckCircle2}>
          Active
        </StatusBadge>
      )}

      {status === 'expired' && (
        <StatusBadge tone="risk" icon={Clock}>
          Expired
        </StatusBadge>
      )}

      {status === 'unverified' && (
        <StatusBadge tone="warning" icon={AlertCircle}>
          Under Review
        </StatusBadge>
      )}

      {isSample && (
        <StatusBadge tone="neutral">Sample Data</StatusBadge>
      )}
    </div>
  );
}
