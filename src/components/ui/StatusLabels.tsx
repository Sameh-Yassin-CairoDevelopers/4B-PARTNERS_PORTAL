import { AlertTriangle, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { getReviewStatusLabel, getVerdictLabel, useI18n } from '../../lib/i18n.ts';
import type { AdminReviewStatus, InspectionVerdict } from '../../types/portal.ts';

export function ReviewStatusText({ status }: { status: AdminReviewStatus }) {
  const { lang } = useI18n();
  const label = getReviewStatusLabel(status, lang);

  if (status === 'approved') {
    return (
      <span
        className="inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
        style={{ color: 'var(--app-success-text)' }}
      >
        <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--app-success)' }} />
        {label}
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span
        className="inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
        style={{ color: 'var(--app-danger-text)' }}
      >
        <XCircle className="w-3.5 h-3.5" style={{ color: 'var(--app-danger)' }} />
        {label}
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
      style={{ color: 'var(--app-warning-text)' }}
    >
      <Clock className="w-3.5 h-3.5" style={{ color: 'var(--app-warning)' }} />
      {label}
    </span>
  );
}

export function VerdictText({ verdict }: { verdict: InspectionVerdict }) {
  const { lang } = useI18n();
  const label = getVerdictLabel(verdict, lang);

  if (verdict === 'fit') {
    return (
      <span
        className="inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0"
        style={{ color: 'var(--app-success-text)' }}
      >
        <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--app-success)' }} />
        {label}
      </span>
    );
  }
  if (verdict === 'conditional') {
    return (
      <span
        className="inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0"
        style={{ color: 'var(--app-warning-text)' }}
      >
        <AlertTriangle className="w-3.5 h-3.5" style={{ color: 'var(--app-warning)' }} />
        {label}
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0"
      style={{ color: 'var(--app-danger-text)' }}
    >
      <XCircle className="w-3.5 h-3.5" style={{ color: 'var(--app-danger)' }} />
      {label}
    </span>
  );
}
