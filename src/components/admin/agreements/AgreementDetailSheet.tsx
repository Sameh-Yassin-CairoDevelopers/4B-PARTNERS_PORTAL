import {
  CalendarClock,
  Edit3,
  Loader2,
  Lock,
  Plus,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { BottomSheet } from '../../ui/BottomSheet.tsx';
import { useI18n } from '../../../lib/i18n.ts';
import { portalService } from '../../../lib/portalService.ts';
import { logActivity } from '../../../lib/activityLog.ts';
import {
  AD_PARTNER_TYPE_LABELS,
  AGREEMENT_KIND_LABELS,
  AGREEMENT_STATUS_LABELS,
  type AdvertisingPartner,
  type AgreementFollowup,
  type AgreementUsageReport,
  type PartnerAgreement,
  type UserRole,
} from '../../../types/portal.ts';

interface AgreementDetailSheetProps {
  open: boolean;
  agreement: PartnerAgreement | null;
  partner: AdvertisingPartner | null;
  reports: AgreementUsageReport[];
  followup: AgreementFollowup | null;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  canEditAgreement: boolean;
  canChangeStatus: boolean;
  canDeleteDraft: boolean;
  canViewReports: boolean;
  canAddReports: boolean;
  canDeleteLastReport: boolean;
  canViewFollowups: boolean;
  canEditFollowups: boolean;
  onClose: () => void;
  onOpenEdit: (agreement: PartnerAgreement) => void;
  onChanged: () => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

function getCairoTodayIso(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function addDaysIso(days: number): string {
  const base = new Date(`${getCairoTodayIso()}T12:00:00Z`);
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

export function AgreementDetailSheet({
  open,
  agreement,
  partner,
  reports,
  followup,
  actorId,
  actorName,
  actorRole,
  canEditAgreement,
  canChangeStatus,
  canDeleteDraft,
  canViewReports,
  canAddReports,
  canDeleteLastReport,
  canViewFollowups,
  canEditFollowups,
  onClose,
  onOpenEdit,
  onChanged,
  onNotify,
}: AgreementDetailSheetProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';

  const [followupDate, setFollowupDate] = useState('');
  const [privateNote, setPrivateNote] = useState('');
  const [savingFollowup, setSavingFollowup] = useState(false);

  const [reportSheetOpen, setReportSheetOpen] = useState(false);
  const [reportDate, setReportDate] = useState('');
  const [reportCount, setReportCount] = useState('');
  const [reportNote, setReportNote] = useState('');
  const [savingReport, setSavingReport] = useState(false);
  const [deletingReportId, setDeletingReportId] = useState<string | null>(null);
  const [deletingAgreement, setDeletingAgreement] = useState(false);

  useEffect(() => {
    if (!open || !agreement) return;
    setFollowupDate(followup?.next_followup_on ?? '');
    setPrivateNote(followup?.private_note ?? '');
    setReportSheetOpen(false);
  }, [open, agreement, followup]);

  const sortedReports = useMemo(
    () => [...reports].sort((a, b) => b.reported_on.localeCompare(a.reported_on)),
    [reports]
  );

  const latestReport = sortedReports[0] ?? null;
  const usedSoFar = latestReport?.used_count ?? 0;
  const isCoupons = agreement?.kind === 'coupons';
  const totalCoupons = agreement?.coupons_total ?? 0;
  const remainingCoupons = isCoupons ? Math.max(0, totalCoupons - usedSoFar) : null;
  const progressPct =
    isCoupons && totalCoupons > 0 ? Math.min(100, Math.round((usedSoFar / totalCoupons) * 100)) : 0;

  const enteredCountNum = reportCount === '' ? null : Number(reportCount);
  const previewRemaining =
    isCoupons && enteredCountNum != null && Number.isFinite(enteredCountNum)
      ? totalCoupons - enteredCountNum
      : null;

  if (!agreement) return null;

  const canRecordReportNow =
    canAddReports && agreement.kind !== 'general' && agreement.status === 'active';
  const canDeleteAgreementNow =
    canDeleteDraft && agreement.status === 'draft' && sortedReports.length === 0;

  const openReportSheet = () => {
    setReportDate(getCairoTodayIso());
    setReportCount(latestReport ? String(latestReport.used_count) : '');
    setReportNote('');
    setReportSheetOpen(true);
  };

  const handleSaveFollowup = async (nextDateOverride?: string) => {
    if (!canEditFollowups) return;
    const targetDate = nextDateOverride !== undefined ? nextDateOverride : followupDate;
    setSavingFollowup(true);
    try {
      await portalService.saveFollowup({
        agreement_id: agreement.id,
        next_followup_on: targetDate || null,
        private_note: privateNote.trim() || null,
      });
      if (nextDateOverride !== undefined) setFollowupDate(nextDateOverride);
      if (!portalService.isRemote) {
        logActivity({
          category: 'partners',
          action: 'agreement_followup_saved',
          actor_name: actorName,
          actor_role: actorRole,
          summary: `تحديث موعد متابعة الاتفاق ${agreement.agreement_code}`,
          details: targetDate ? `الموعد القادم: ${targetDate}` : 'تمت إزالة الموعد',
        });
      }
      onNotify('success', isEn ? 'Follow-up saved' : 'تم حفظ المتابعة الخاصة');
      await onChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : isEn ? 'Save failed' : 'تعذر حفظ المتابعة');
    } finally {
      setSavingFollowup(false);
    }
  };

  const handleSubmitReport = async (e: FormEvent) => {
    e.preventDefault();
    const countNum = Number(reportCount);
    if (!reportDate || !Number.isInteger(countNum) || countNum < 0) {
      onNotify('error', isEn ? 'Enter a valid date and integer count' : 'أدخل تاريخاً صحيحاً وعدداً صحيحاً موجباً');
      return;
    }
    setSavingReport(true);
    try {
      await portalService.addUsageReport(
        {
          agreement_id: agreement.id,
          reported_on: reportDate,
          used_count: countNum,
          note: reportNote.trim() || null,
        },
        { id: actorId, name: actorName }
      );
      if (!portalService.isRemote) {
        logActivity({
          category: 'partners',
          action: 'agreement_report_added',
          actor_name: actorName,
          actor_role: actorRole,
          summary: `تسجيل تقرير استهلاك للاتفاق ${agreement.agreement_code}`,
          details: `التاريخ: ${reportDate} · العدد التراكمي: ${countNum}`,
        });
      }
      onNotify('success', isEn ? 'Usage report recorded' : 'تم تسجيل تقرير الاستهلاك');
      setReportSheetOpen(false);
      await onChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : isEn ? 'Failed to add report' : 'تعذر تسجيل التقرير');
    } finally {
      setSavingReport(false);
    }
  };

  const handleDeleteLastReport = async (report: AgreementUsageReport) => {
    setDeletingReportId(report.id);
    try {
      await portalService.deleteLastUsageReport(report.id, agreement.id);
      if (!portalService.isRemote) {
        logActivity({
          category: 'partners',
          action: 'agreement_report_deleted',
          actor_name: actorName,
          actor_role: actorRole,
          summary: `حذف آخر تقرير استهلاك للاتفاق ${agreement.agreement_code}`,
          details: `التاريخ: ${report.reported_on} · العدد: ${report.used_count}`,
        });
      }
      onNotify('success', isEn ? 'Latest report deleted' : 'تم حذف آخر تقرير للتصحيح');
      await onChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : isEn ? 'Delete failed' : 'تعذر حذف التقرير');
    } finally {
      setDeletingReportId(null);
    }
  };

  const handleDeleteDraft = async () => {
    setDeletingAgreement(true);
    try {
      await portalService.deleteAgreement(agreement.id);
      if (!portalService.isRemote) {
        logActivity({
          category: 'partners',
          action: 'agreement_deleted',
          actor_name: actorName,
          actor_role: actorRole,
          summary: `حذف مسودة اتفاق: ${agreement.agreement_code} — ${agreement.title}`,
        });
      }
      onNotify('success', isEn ? 'Draft deleted' : 'تم حذف مسودة الاتفاق');
      await onChanged();
      onClose();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : isEn ? 'Delete failed' : 'تعذر حذف الاتفاق');
    } finally {
      setDeletingAgreement(false);
    }
  };

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progressPct / 100);

  return (
    <>
      <BottomSheet
        open={open}
        onClose={onClose}
        title={agreement.title}
        subtitle={`${agreement.agreement_code} · ${partner?.name_ar ?? ''} · ${AGREEMENT_KIND_LABELS[agreement.kind][lang]}`}
        maxWidthClass="sm:max-w-3xl"
        footer={
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              {(canEditAgreement || canChangeStatus) && (
                <button
                  type="button"
                  onClick={() => onOpenEdit(agreement)}
                  className="min-h-[42px] px-4 rounded-xl text-sm font-semibold border inline-flex items-center gap-1.5"
                  style={{
                    backgroundColor: 'var(--app-surface)',
                    borderColor: 'var(--app-border)',
                    color: 'var(--app-heading)',
                  }}
                >
                  <Edit3 className="w-4 h-4" />
                  {isEn ? 'Edit' : 'تعديل'}
                </button>
              )}
              {canDeleteAgreementNow && (
                <button
                  type="button"
                  disabled={deletingAgreement}
                  onClick={() => void handleDeleteDraft()}
                  className="min-h-[42px] px-3.5 rounded-xl text-sm font-semibold border inline-flex items-center gap-1.5 disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--app-danger-soft)',
                    borderColor: 'var(--app-danger-border)',
                    color: 'var(--app-danger-text)',
                  }}
                >
                  {deletingAgreement ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  {isEn ? 'Delete Draft' : 'حذف المسودة'}
                </button>
              )}
            </div>

            {canRecordReportNow && (
              <button
                type="button"
                onClick={openReportSheet}
                className="min-h-[44px] px-5 rounded-xl text-sm font-bold inline-flex items-center gap-2 btn-glow"
                style={{
                  backgroundColor: 'var(--app-primary)',
                  color: 'var(--app-text-on-accent)',
                }}
              >
                <Plus className="w-4 h-4" />
                {isEn ? 'Record Usage Report' : 'تسجيل تقرير'}
              </button>
            )}
          </div>
        }
      >
        <div className="space-y-4">
          {/* Summary header badges */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span
              className="px-2.5 py-1 rounded-lg border"
              style={{
                backgroundColor:
                  agreement.status === 'active'
                    ? 'var(--app-success-soft)'
                    : agreement.status === 'closed'
                      ? 'var(--app-danger-soft)'
                      : 'var(--app-surface-2)',
                borderColor:
                  agreement.status === 'active'
                    ? 'var(--app-success-border)'
                    : agreement.status === 'closed'
                      ? 'var(--app-danger-border)'
                      : 'var(--app-border)',
                color:
                  agreement.status === 'active'
                    ? 'var(--app-success-text)'
                    : agreement.status === 'closed'
                      ? 'var(--app-danger-text)'
                      : 'var(--app-muted)',
              }}
            >
              {AGREEMENT_STATUS_LABELS[agreement.status][lang]}
            </span>
            {partner && (
              <span
                className="px-2.5 py-1 rounded-lg border"
                style={{
                  backgroundColor: 'var(--app-primary-soft)',
                  borderColor: 'var(--app-primary-border)',
                  color: 'var(--app-primary)',
                }}
              >
                {AD_PARTNER_TYPE_LABELS[partner.partner_type][lang]}
              </span>
            )}
            {agreement.signed_on && (
              <span className="px-2.5 py-1 rounded-lg border tabular-nums" style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}>
                {isEn ? 'Signed:' : 'التوقيع:'} {agreement.signed_on}
              </span>
            )}
            <span className="px-2.5 py-1 rounded-lg border" style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}>
              {isEn ? 'By:' : 'بواسطة:'} {agreement.created_by_name}
            </span>
          </div>

          {/* Coupon progress ring & summary (calculated in UI only) */}
          {isCoupons && (
            <div className="app-card rounded-2xl p-4 flex flex-col sm:flex-row items-center gap-4">
              <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                <svg className="w-24 h-24 -rotate-90" viewBox="0 0 88 88">
                  <circle
                    cx="44"
                    cy="44"
                    r={radius}
                    fill="none"
                    stroke="var(--app-border)"
                    strokeWidth="8"
                  />
                  <circle
                    cx="44"
                    cy="44"
                    r={radius}
                    fill="none"
                    stroke="var(--app-primary)"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                  />
                </svg>
                <span className="absolute text-base font-extrabold tabular-nums" style={{ color: 'var(--app-heading)' }}>
                  {progressPct}%
                </span>
              </div>

              <div className="flex-1 w-full grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-center sm:text-start">
                <div className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--app-surface-2)' }}>
                  <div className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                    {isEn ? 'Paid' : 'المدفوع'}
                  </div>
                  <div className="text-sm font-extrabold tabular-nums" style={{ color: 'var(--app-heading)' }}>
                    {agreement.paid_amount?.toLocaleString('en-US')}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--app-surface-2)' }}>
                  <div className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                    {isEn ? 'Operating Fee' : 'رسم التشغيل'}
                  </div>
                  <div className="text-sm font-extrabold tabular-nums" style={{ color: 'var(--app-heading)' }}>
                    {agreement.operating_fee?.toLocaleString('en-US')}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--app-surface-2)' }}>
                  <div className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                    {isEn ? 'Coupon Value' : 'قيمة الكوبون'}
                  </div>
                  <div className="text-sm font-extrabold tabular-nums" style={{ color: 'var(--app-heading)' }}>
                    {agreement.coupon_value?.toLocaleString('en-US')}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--app-surface-2)' }}>
                  <div className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                    {isEn ? 'Total' : 'الإجمالي'}
                  </div>
                  <div className="text-sm font-extrabold tabular-nums" style={{ color: 'var(--app-heading)' }}>
                    {totalCoupons.toLocaleString('en-US')}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--app-primary-soft)' }}>
                  <div className="text-[11px]" style={{ color: 'var(--app-primary)' }}>
                    {isEn ? 'Used' : 'المستخدم'}
                  </div>
                  <div className="text-sm font-extrabold tabular-nums" style={{ color: 'var(--app-primary)' }}>
                    {usedSoFar.toLocaleString('en-US')}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl" style={{ backgroundColor: 'var(--app-success-soft)' }}>
                  <div className="text-[11px]" style={{ color: 'var(--app-success-text)' }}>
                    {isEn ? 'Remaining' : 'المتبقي'}
                  </div>
                  <div className="text-sm font-extrabold tabular-nums" style={{ color: 'var(--app-success-text)' }}>
                    {remainingCoupons?.toLocaleString('en-US')}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Barcode latest count card */}
          {agreement.kind === 'barcode' && canViewReports && (
            <div className="app-card rounded-2xl p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold" style={{ color: 'var(--app-muted)' }}>
                  {isEn ? 'Cumulative Barcode Uses' : 'إجمالي استخدامات الباركود (تراكمي)'}
                </div>
                <div className="text-2xl font-extrabold tabular-nums" style={{ color: 'var(--app-heading)' }}>
                  {usedSoFar.toLocaleString('en-US')}
                </div>
              </div>
              {latestReport && (
                <div className="text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
                  {isEn ? 'Last report:' : 'آخر تقرير:'} {latestReport.reported_on}
                </div>
              )}
            </div>
          )}

          {/* Terms & Notes */}
          {agreement.terms_notes && (
            <div className="app-card rounded-2xl p-4 space-y-1.5">
              <div className="text-xs font-bold" style={{ color: 'var(--app-heading)' }}>
                {isEn ? 'Agreement Terms' : 'شروط الاتفاق'}
              </div>
              <p className="text-sm whitespace-pre-wrap leading-relaxed" style={{ color: 'var(--app-text)' }}>
                {agreement.terms_notes}
              </p>
            </div>
          )}

          {/* Private Follow-up Card (isolated table & permission) */}
          {(canViewFollowups || canEditFollowups) && (
            <div
              className="rounded-2xl p-4 space-y-3 border"
              style={{
                backgroundColor: 'var(--app-surface-2)',
                borderColor: 'var(--app-border-strong)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--app-heading)' }}>
                  <Lock className="w-3.5 h-3.5" style={{ color: 'var(--app-gold)' }} />
                  {isEn ? 'Private Follow-up (Internal Only)' : 'متابعة خاصة (داخل الإدارة فقط)'}
                </div>
                {canEditFollowups && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={savingFollowup}
                      onClick={() => void handleSaveFollowup(addDaysIso(7))}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold border"
                      style={{
                        backgroundColor: 'var(--app-surface)',
                        borderColor: 'var(--app-border)',
                        color: 'var(--app-primary)',
                      }}
                    >
                      {isEn ? '+7 days' : '+7 أيام'}
                    </button>
                    <button
                      type="button"
                      disabled={savingFollowup}
                      onClick={() => void handleSaveFollowup(addDaysIso(30))}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold border"
                      style={{
                        backgroundColor: 'var(--app-surface)',
                        borderColor: 'var(--app-border)',
                        color: 'var(--app-primary)',
                      }}
                    >
                      {isEn ? '+30 days' : '+30 يوماً'}
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold" style={{ color: 'var(--app-muted)' }}>
                    {isEn ? 'Next Call Date' : 'موعد المكالمة القادمة'}
                  </label>
                  <input
                    type="date"
                    value={followupDate}
                    onChange={(e) => setFollowupDate(e.target.value)}
                    disabled={!canEditFollowups}
                    className="w-full min-h-[40px] px-3 rounded-xl app-input tabular-nums disabled:opacity-60"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-[11px] font-semibold" style={{ color: 'var(--app-muted)' }}>
                    {isEn ? 'Private Note' : 'ملاحظة خاصة'}
                  </label>
                  <input
                    type="text"
                    value={privateNote}
                    onChange={(e) => setPrivateNote(e.target.value)}
                    disabled={!canEditFollowups}
                    placeholder={isEn ? 'Call notes visible only to authorized staff' : 'ملاحظات المكالمة — لا تظهر لأي شريك'}
                    className="w-full min-h-[40px] px-3 rounded-xl app-input disabled:opacity-60"
                  />
                </div>
              </div>

              {canEditFollowups && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingFollowup}
                    onClick={() => void handleSaveFollowup()}
                    className="min-h-[38px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
                    style={{
                      backgroundColor: 'var(--app-primary)',
                      color: 'var(--app-text-on-accent)',
                    }}
                  >
                    {savingFollowup ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CalendarClock className="w-3.5 h-3.5" />}
                    {isEn ? 'Save Follow-up' : 'حفظ المتابعة'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Usage Reports Timeline */}
          {agreement.kind !== 'general' && canViewReports && (
            <div className="space-y-2">
              <div className="text-xs font-bold" style={{ color: 'var(--app-heading)' }}>
                {isEn ? 'Usage Reports Timeline' : 'الخط الزمني لتقارير الاستهلاك'} ({sortedReports.length})
              </div>
              {sortedReports.length === 0 ? (
                <div
                  className="rounded-xl p-4 text-center text-xs border border-dashed"
                  style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
                >
                  {isEn ? 'No reports recorded yet.' : 'لا توجد تقارير مسجّلة بعد.'}
                </div>
              ) : (
                <div className="space-y-2">
                  {sortedReports.map((rep, idx) => {
                    const isLatest = idx === 0;
                    const prevCount = sortedReports[idx + 1]?.used_count ?? 0;
                    const delta = rep.used_count - prevCount;
                    return (
                      <div
                        key={rep.id}
                        className="app-card rounded-xl p-3 flex items-center justify-between gap-3"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap text-xs">
                            <span className="font-bold tabular-nums" style={{ color: 'var(--app-heading)' }}>
                              {rep.reported_on}
                            </span>
                            <span
                              className="px-2 py-0.5 rounded-md font-bold tabular-nums"
                              style={{
                                backgroundColor: 'var(--app-primary-soft)',
                                color: 'var(--app-primary)',
                              }}
                            >
                              {rep.used_count.toLocaleString('en-US')}
                            </span>
                            {delta > 0 && (
                              <span className="text-[11px] tabular-nums" style={{ color: 'var(--app-success-text)' }}>
                                +{delta.toLocaleString('en-US')}
                              </span>
                            )}
                          </div>
                          {rep.note && (
                            <p className="text-xs truncate" style={{ color: 'var(--app-muted)' }}>
                              {rep.note}
                            </p>
                          )}
                          <p className="text-[11px]" style={{ color: 'var(--app-muted-2)' }}>
                            {isEn ? 'By:' : 'بواسطة:'} {rep.created_by_name}
                          </p>
                        </div>
                        {isLatest && canDeleteLastReport && (
                          <button
                            type="button"
                            disabled={deletingReportId === rep.id}
                            onClick={() => void handleDeleteLastReport(rep)}
                            className="shrink-0 min-h-[36px] px-3 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 disabled:opacity-50"
                            style={{
                              backgroundColor: 'var(--app-danger-soft)',
                              borderColor: 'var(--app-danger-border)',
                              color: 'var(--app-danger-text)',
                            }}
                          >
                            {deletingReportId === rep.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                            {isEn ? 'Undo Last' : 'حذف الأخير'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </BottomSheet>

      {/* Compact 3-field report modal with live remaining preview */}
      <BottomSheet
        open={reportSheetOpen}
        onClose={() => setReportSheetOpen(false)}
        title={isEn ? 'Record Usage Report' : 'تسجيل تقرير استهلاك'}
        subtitle={`${agreement.agreement_code} — ${agreement.title}`}
        maxWidthClass="sm:max-w-md"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReportSheetOpen(false)}
              className="min-h-[42px] px-4 rounded-xl text-sm font-semibold border"
              style={{
                backgroundColor: 'var(--app-surface)',
                borderColor: 'var(--app-border)',
                color: 'var(--app-muted)',
              }}
            >
              {isEn ? 'Cancel' : 'إلغاء'}
            </button>
            <button
              type="submit"
              form="usage-report-form"
              disabled={savingReport}
              className="min-h-[42px] px-5 rounded-xl text-sm font-bold inline-flex items-center gap-2 disabled:opacity-50 btn-glow"
              style={{
                backgroundColor: 'var(--app-primary)',
                color: 'var(--app-text-on-accent)',
              }}
            >
              {savingReport && <Loader2 className="w-4 h-4 animate-spin" />}
              {isEn ? 'Save Report' : 'حفظ التقرير'}
            </button>
          </div>
        }
      >
        <form id="usage-report-form" onSubmit={handleSubmitReport} className="space-y-3.5">
          <div className="space-y-1">
            <label className="block text-xs font-bold" style={{ color: 'var(--app-heading)' }}>
              {isEn ? 'Report Date *' : 'تاريخ التقرير *'}
            </label>
            <input
              type="date"
              max={getCairoTodayIso()}
              value={reportDate}
              onChange={(e) => setReportDate(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl app-input tabular-nums"
              required
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold" style={{ color: 'var(--app-heading)' }}>
              {isEn ? 'Cumulative Used Count *' : 'العدد التراكمي المستخدم *'}
            </label>
            <input
              type="number"
              step="1"
              min={latestReport ? latestReport.used_count : 0}
              max={isCoupons ? totalCoupons : undefined}
              value={reportCount}
              onChange={(e) => setReportCount(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl app-input tabular-nums"
              required
            />
            {isCoupons && previewRemaining != null && (
              <div
                className="text-xs font-bold pt-1 tabular-nums"
                style={{
                  color: previewRemaining < 0 ? 'var(--app-danger-text)' : 'var(--app-success-text)',
                }}
              >
                {isEn ? 'Remaining after this report:' : 'المتبقي بعد التقرير:'}{' '}
                {previewRemaining.toLocaleString('en-US')}
              </div>
            )}
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold" style={{ color: 'var(--app-heading)' }}>
              {isEn ? 'Note (optional)' : 'ملاحظة (اختياري)'}
            </label>
            <input
              type="text"
              value={reportNote}
              onChange={(e) => setReportNote(e.target.value)}
              placeholder={isEn ? 'e.g. Excel sheet from 4B main panel' : 'مثال: من تقرير Excel بتاريخ اليوم'}
              className="w-full min-h-[42px] px-3 rounded-xl app-input"
            />
          </div>
        </form>
      </BottomSheet>
    </>
  );
}
