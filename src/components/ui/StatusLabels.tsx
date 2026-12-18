import { AlertTriangle, CheckCircle2, Clock, XCircle } from 'lucide-react';
import {
  REVIEW_STATUS_LABELS,
  VERDICT_LABELS,
  type AdminReviewStatus,
  type InspectionVerdict,
} from '../../types/portal.ts';

export function ReviewStatusText({ status }: { status: AdminReviewStatus }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#08734A] dark:text-[#34D399] whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5" />
        {REVIEW_STATUS_LABELS.approved}
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B71919] dark:text-[#F87171] whitespace-nowrap shrink-0">
        <XCircle className="w-3.5 h-3.5" />
        {REVIEW_STATUS_LABELS.rejected}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A6B12] dark:text-[#D9A441] whitespace-nowrap shrink-0">
      <Clock className="w-3.5 h-3.5" />
      {REVIEW_STATUS_LABELS.pending}
    </span>
  );
}

export function VerdictText({ verdict }: { verdict: InspectionVerdict }) {
  if (verdict === 'fit') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#08734A] dark:text-[#34D399] whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5" />
        {VERDICT_LABELS.fit}
      </span>
    );
  }
  if (verdict === 'conditional') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#9A6B12] dark:text-[#D9A441] whitespace-nowrap shrink-0">
        <AlertTriangle className="w-3.5 h-3.5" />
        {VERDICT_LABELS.conditional}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#B71919] dark:text-[#F87171] whitespace-nowrap shrink-0">
      <XCircle className="w-3.5 h-3.5" />
      {VERDICT_LABELS.unfit}
    </span>
  );
}
