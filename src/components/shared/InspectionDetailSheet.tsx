import {
  AlertTriangle,
  CheckCircle2,
  Forward,
  History,
  Loader2,
  Receipt,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BottomSheet } from '../ui/BottomSheet.tsx';
import { ReviewStatusText, VerdictText } from '../ui/StatusLabels.tsx';
import {
  ACTIVITY_ACTION_LABELS,
  findVehicleHistory,
  readActivityLogs,
} from '../../lib/activityLog.ts';
import {
  formatPortalDateTime,
  getActivityActionLabel,
  getCheckItemLabel,
  getPhotoSlotLabel,
  getVehicleCategoryLabel,
  translateServerError,
  useI18n,
} from '../../lib/i18n.ts';
import { getCenterServiceLabel } from '../../lib/vehicleCatalog.ts';
import {
  isSafeUrl,
  type AdminReviewStatus,
  type VehicleInspection,
} from '../../types/portal.ts';

type SheetDecisionType = 'pass' | Exclude<AdminReviewStatus, 'pending'>;

interface InspectionDetailSheetProps {
  inspection: VehicleInspection | null;
  allInspections?: VehicleInspection[];
  partnerMap?: Map<string, string>;
  partnerName?: string;
  branchName?: string;
  canReview?: boolean;
  canPassPreliminary?: boolean;
  canFinalApprove?: boolean;
  canReject?: boolean;
  showReviewStatus?: boolean;
  mobileFrame?: boolean;
  focusReviewNote?: boolean;
  onClose: () => void;
  onPreliminaryPass?: (inspectionId: string, note: string) => Promise<void>;
  onReviewDecision?: (
    inspectionId: string,
    status: Exclude<AdminReviewStatus, 'pending'>,
    note: string
  ) => Promise<void>;
}

export function InspectionDetailSheet({
  inspection,
  allInspections = [],
  partnerMap,
  partnerName,
  branchName,
  canReview = false,
  canPassPreliminary = true,
  canFinalApprove = true,
  canReject = true,
  showReviewStatus = false,
  mobileFrame = false,
  focusReviewNote = false,
  onClose,
  onPreliminaryPass,
  onReviewDecision,
}: InspectionDetailSheetProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const isMobileMode = mobileFrame || !showReviewStatus;
  const [reviewNote, setReviewNote] = useState('');
  const [confirmDecision, setConfirmDecision] = useState<SheetDecisionType | null>(null);
  const [submitting, setSubmitting] = useState<SheetDecisionType | null>(null);
  const [error, setError] = useState('');
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const reviewNoteRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setReviewNote(inspection?.admin_review_note || '');
    setConfirmDecision(null);
    setError('');
    setSubmitting(null);
    setLightboxUrl(null);
  }, [inspection?.id, inspection?.admin_review_note]);

  useEffect(() => {
    if (inspection && focusReviewNote) {
      const t = window.setTimeout(() => {
        reviewNoteRef.current?.focus();
      }, 160);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [inspection, focusReviewNote]);

  const vehicleHistory = useMemo(() => {
    if (!showReviewStatus || !inspection || allInspections.length === 0) return [];
    return findVehicleHistory(inspection, allInspections);
  }, [showReviewStatus, inspection, allInspections]);

  const linkedEvents = useMemo(() => {
    if (!showReviewStatus || !inspection) return [];
    const logs = readActivityLogs();
    const plate = inspection.plate_number.trim();
    return logs
      .filter(
        (evt) =>
          evt.inspection_code === inspection.inspection_code ||
          (plate && evt.plate_number === plate)
      )
      .slice(0, 12);
  }, [showReviewStatus, inspection]);

  const requestDecision = (status: SheetDecisionType) => {
    if (!inspection) return;
    if (status === 'pass' && !onPreliminaryPass) return;
    if (status !== 'pass' && !onReviewDecision) return;
    if (status === 'rejected' && !reviewNote.trim()) {
      setError(
        isEn
          ? 'Please enter a rejection reason or reviewer note'
          : 'يرجى كتابة سبب الرفض أو ملاحظة المراجع'
      );
      reviewNoteRef.current?.focus();
      return;
    }
    setError('');
    setConfirmDecision(status);
  };

  const executeConfirmedDecision = async () => {
    if (!inspection || !confirmDecision) return;
    setError('');
    setSubmitting(confirmDecision);
    try {
      if (confirmDecision === 'pass') {
        if (onPreliminaryPass) {
          await onPreliminaryPass(inspection.id, reviewNote.trim());
        }
      } else if (onReviewDecision) {
        await onReviewDecision(inspection.id, confirmDecision, reviewNote.trim());
      }
      setConfirmDecision(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر حفظ القرار';
      setError(translateServerError(msg, lang));
      setConfirmDecision(null);
    } finally {
      setSubmitting(null);
    }
  };

  const isPendingReview = inspection?.admin_review_status === 'pending';
  const isPrelimPassed = Boolean(
    inspection && isPendingReview && inspection.preliminary_status === 'passed'
  );
  const canDoPassBtn = Boolean(
    canPassPreliminary && onPreliminaryPass && !isPrelimPassed
  );
  const canDoApproveBtn = Boolean(canFinalApprove && onReviewDecision);
  const canDoRejectBtn = Boolean(canReject && onReviewDecision);
  const hasPendingActions = canDoPassBtn || canDoApproveBtn || canDoRejectBtn;
  const actionCount =
    (canDoApproveBtn ? 1 : 0) + (canDoPassBtn ? 1 : 0) + (canDoRejectBtn ? 1 : 0);

  return (
    <>
      <BottomSheet
        open={Boolean(inspection)}
        onClose={onClose}
        maxWidthClass={isMobileMode ? 'max-w-lg' : 'sm:max-w-2xl lg:max-w-4xl'}
        title={inspection ? inspection.inspection_code : ''}
        subtitle={
          inspection
            ? `${inspection.vehicle_make} ${inspection.vehicle_model} · ${inspection.plate_number}`
            : undefined
        }
        footer={
          canReview && inspection && isPendingReview && hasPendingActions ? (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="review-note-input"
                  className="block text-xs font-semibold mb-1.5"
                  style={{ color: 'var(--app-muted)' }}
                >
                  {canDoRejectBtn
                    ? isEn
                      ? 'Reviewer Note (required when rejecting)'
                      : 'ملاحظة المراجع (إلزامية عند الرفض)'
                    : isEn
                      ? 'Reviewer Note (Optional)'
                      : 'ملاحظة المراجع (اختيارية)'}
                </label>
                <textarea
                  ref={reviewNoteRef}
                  id="review-note-input"
                  rows={2}
                  value={reviewNote}
                  onChange={(e) => {
                    setReviewNote(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder={
                    isEn ? 'Add review note...' : 'أضف ملاحظة المراجعة أو الاعتماد...'
                  }
                  className={`app-input w-full px-3 py-2 rounded-xl text-sm ${
                    focusReviewNote || error ? 'input-error-glow' : ''
                  }`}
                />
              </div>
              {error && (
                <p className="text-xs font-semibold" style={{ color: 'var(--app-danger-text)' }}>
                  {error}
                </p>
              )}
              <div
                className={`grid gap-2.5 ${
                  actionCount >= 3
                    ? 'grid-cols-1 sm:grid-cols-3'
                    : actionCount === 2
                      ? 'grid-cols-2'
                      : 'grid-cols-1'
                }`}
              >
                {canDoApproveBtn && (
                  <button
                    type="button"
                    disabled={submitting !== null}
                    onClick={() => requestDecision('approved')}
                    className="btn-neon-emerald min-h-[46px] px-4 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isEn ? 'Final Approve' : 'اعتماد نهائي لتطبيق 4B'}</span>
                  </button>
                )}
                {canDoPassBtn && (
                  <button
                    type="button"
                    disabled={submitting !== null}
                    onClick={() => requestDecision('pass')}
                    className="btn-neon-amber min-h-[46px] px-4 rounded-xl bg-[#D9A441] hover:bg-[#C28D2C] text-[#062F4A] text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <Forward className="w-4 h-4" />
                    <span>{isEn ? 'Pass to Final' : 'تمرير للاعتماد النهائي'}</span>
                  </button>
                )}
                {canDoRejectBtn && (
                  <button
                    type="button"
                    disabled={submitting !== null}
                    onClick={() => requestDecision('rejected')}
                    className="btn-neon-crimson min-h-[46px] px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>{isEn ? 'Reject' : 'رفض الكشف'}</span>
                  </button>
                )}
              </div>
            </div>
          ) : canReview && inspection ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              {isPrelimPassed ? (
                <span
                  className="inline-flex items-center gap-1.5 text-xs font-bold"
                  style={{ color: 'var(--app-warning-text)' }}
                >
                  <Forward className="w-4 h-4" style={{ color: 'var(--app-warning)' }} />
                  <span>
                    {isEn ? 'Passed — Awaiting Final Approval' : 'تم التمرير — بانتظار الاعتماد النهائي'}
                  </span>
                </span>
              ) : (
                <ReviewStatusText status={inspection.admin_review_status} />
              )}
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 rounded-xl border text-xs font-bold transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                style={{
                  backgroundColor: 'var(--app-surface-2)',
                  borderColor: 'var(--app-border-strong)',
                  color: 'var(--app-heading)',
                }}
              >
                {isEn ? 'Close' : 'إغلاق'}
              </button>
            </div>
          ) : undefined
        }
      >
        {inspection && (
          <div className="space-y-4">
            {/* Summary strip */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b"
              style={{ borderColor: 'var(--app-border)' }}
            >
              {showReviewStatus ? (
                <ReviewStatusText status={inspection.admin_review_status} />
              ) : (
                <VerdictText verdict={inspection.verdict} />
              )}
              <div
                className="flex items-center gap-2 text-xs"
                style={{ color: 'var(--app-muted)' }}
              >
                {showReviewStatus && (
                  <>
                    <VerdictText verdict={inspection.verdict} />
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span className="tabular-nums">{formatPortalDateTime(inspection.created_at, lang)}</span>
              </div>
            </div>

            {/* Preliminary pass banner (admin only) */}
            {showReviewStatus && inspection.preliminary_status === 'passed' && (
              <div
                className="rounded-xl border px-4 py-3 text-sm space-y-1"
                style={{
                  borderColor: 'var(--app-warning-border)',
                  backgroundColor: 'var(--app-warning-soft)',
                  color: 'var(--app-warning-text)',
                }}
              >
                <div className="font-bold flex items-center gap-1.5 text-xs">
                  <Forward className="w-4 h-4 shrink-0" style={{ color: 'var(--app-warning)' }} />
                  <span>
                    {isEn
                      ? 'Preliminary Review Passed — Forwarded for Final Approval'
                      : 'تم التمرير المبدئي للاعتماد النهائي'}
                  </span>
                </div>
                {inspection.preliminary_note && (
                  <p className="text-xs leading-relaxed opacity-95">{inspection.preliminary_note}</p>
                )}
                {inspection.preliminary_by && (
                  <p className="text-[11px] opacity-80 tabular-nums">
                    {isEn ? 'Passed by:' : 'مُمرَّر بواسطة:'} {inspection.preliminary_by}
                    {inspection.preliminary_at
                      ? ` · ${formatPortalDateTime(inspection.preliminary_at, lang)}`
                      : ''}
                  </p>
                )}
              </div>
            )}

            {/* Review note readout (admin only) */}
            {showReviewStatus && (inspection.admin_review_note || inspection.reviewed_by) && (
              <div
                className="rounded-xl border px-4 py-3 text-sm"
                style={
                  inspection.admin_review_status === 'rejected'
                    ? {
                        backgroundColor: 'var(--app-danger-soft)',
                        borderColor: 'var(--app-danger-border)',
                        color: 'var(--app-danger-text)',
                      }
                    : {
                        backgroundColor: 'var(--app-success-soft)',
                        borderColor: 'var(--app-success-border)',
                        color: 'var(--app-success-text)',
                      }
                }
              >
                {inspection.admin_review_note && (
                  <p className="font-medium leading-relaxed">{inspection.admin_review_note}</p>
                )}
                {inspection.reviewed_by && (
                  <p className="text-xs opacity-80 mt-1 tabular-nums">
                    {isEn ? 'Reviewer:' : 'المراجع:'} {inspection.reviewed_by}
                    {inspection.reviewed_at ? ` · ${formatPortalDateTime(inspection.reviewed_at, lang)}` : ''}
                  </p>
                )}
              </div>
            )}

            <div
              className={
                isMobileMode
                  ? 'grid grid-cols-1 gap-4 items-start'
                  : 'grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-5 lg:gap-6 items-start'
              }
            >
              <div className="space-y-4">
                {/* Captain & partner details */}
                <section className="app-card-subtle rounded-2xl p-3.5">
                  <h3
                    className="text-xs font-bold mb-2.5"
                    style={{ color: 'var(--app-muted)' }}
                  >
                    {isEn ? 'Captain & Partner' : 'بيانات الكابتن والشريك'}
                  </h3>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
                    <div>
                      <dt className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                        {isEn ? 'Captain' : 'الكابتن'}
                      </dt>
                      <dd className="font-semibold mt-0.5" style={{ color: 'var(--app-heading)' }}>
                        {inspection.captain_name}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                        {isEn ? 'Phone' : 'الهاتف'}
                      </dt>
                      <dd
                        className="font-semibold mt-0.5 tabular-nums text-start"
                        style={{ color: 'var(--app-heading)' }}
                        dir="ltr"
                      >
                        {inspection.captain_phone}
                      </dd>
                    </div>
                    {inspection.captain_national_id && (
                      <div>
                        <dt className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                          {isEn ? 'National ID' : 'الرقم القومي'}
                        </dt>
                        <dd
                          className="font-semibold mt-0.5 tabular-nums"
                          style={{ color: 'var(--app-heading)' }}
                        >
                          {inspection.captain_national_id}
                        </dd>
                      </div>
                    )}
                    {(partnerName || branchName) && (
                      <div>
                        <dt className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                          {isEn ? 'Partner / Branch' : 'الشريك / الفرع'}
                        </dt>
                        <dd className="font-semibold mt-0.5" style={{ color: 'var(--app-heading)' }}>
                          {[partnerName, branchName].filter(Boolean).join(' · ')}
                        </dd>
                      </div>
                    )}
                  </dl>
                </section>

                {/* Vehicle details */}
                <section className="app-card-subtle rounded-2xl p-3.5">
                  <h3
                    className="text-xs font-bold mb-2.5"
                    style={{ color: 'var(--app-muted)' }}
                  >
                    {isEn ? 'Vehicle Details' : 'بيانات المركبة'}
                  </h3>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
                    <div>
                      <dt className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                        {isEn ? 'Plate Number' : 'رقم اللوحة'}
                      </dt>
                      <dd className="font-bold mt-0.5" style={{ color: 'var(--app-heading)' }}>
                        {inspection.plate_number}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                        {isEn ? 'Make & Model' : 'الماركة والموديل'}
                      </dt>
                      <dd className="font-semibold mt-0.5" style={{ color: 'var(--app-heading)' }}>
                        {inspection.vehicle_make} {inspection.vehicle_model}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                        {isEn ? 'Year & Color' : 'السنة واللون'}
                      </dt>
                      <dd
                        className="font-semibold mt-0.5 tabular-nums"
                        style={{ color: 'var(--app-heading)' }}
                      >
                        {inspection.vehicle_year} · {inspection.vehicle_color}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                        {isEn ? 'Odometer' : 'قراءة العداد'}
                      </dt>
                      <dd
                        className="font-semibold mt-0.5 tabular-nums"
                        style={{ color: 'var(--app-heading)' }}
                      >
                        {inspection.odometer_km.toLocaleString(isEn ? 'en-US' : 'ar-EG')}{' '}
                        {isEn ? 'km' : 'كم'}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                        {isEn ? 'Category' : 'الفئة'}
                      </dt>
                      <dd className="font-semibold mt-0.5" style={{ color: 'var(--app-heading)' }}>
                        {getVehicleCategoryLabel(inspection.vehicle_category, lang)}
                      </dd>
                    </div>
                  </dl>
                </section>

                {/* Detailed checks */}
                <section
                  className="pt-3 border-t"
                  style={{ borderColor: 'var(--app-border)' }}
                >
                  <h3
                    className="text-xs font-bold mb-2"
                    style={{ color: 'var(--app-muted)' }}
                  >
                    {isEn ? 'Detailed Inspection Checklist' : 'جدول الفحص التفصيلي'}
                  </h3>
                  <ul className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
                    {inspection.checks.map((item) => {
                      const passed = item.status === 'pass';
                      return (
                        <li
                          key={item.key}
                          className="py-2.5"
                          style={{ borderColor: 'var(--app-border)' }}
                        >
                          <div className="flex items-center justify-between gap-3 text-sm">
                            <span style={{ color: 'var(--app-heading)' }}>
                              {getCheckItemLabel(item, lang)}
                            </span>
                            <div className="inline-flex items-center gap-2 shrink-0">
                              {typeof item.score === 'number' && (
                                <span
                                  className="text-xs font-bold tabular-nums"
                                  style={{ color: 'var(--app-text)' }}
                                >
                                  {item.score}%
                                </span>
                              )}
                              <span
                                className="inline-flex items-center gap-1 text-xs font-bold"
                                style={{
                                  color: passed
                                    ? 'var(--app-success-text)'
                                    : 'var(--app-warning-text)',
                                }}
                              >
                                {passed ? (
                                  <CheckCircle2
                                    className="w-3.5 h-3.5"
                                    style={{ color: 'var(--app-success)' }}
                                  />
                                ) : (
                                  <AlertTriangle
                                    className="w-3.5 h-3.5"
                                    style={{ color: 'var(--app-warning)' }}
                                  />
                                )}
                                {passed ? (isEn ? 'Pass' : 'سليم') : isEn ? 'Alert' : 'تنبيه'}
                              </span>
                            </div>
                          </div>
                          {item.note && (
                            <p className="text-xs mt-1" style={{ color: 'var(--app-muted)' }}>
                              {item.note}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>

                {/* Technician notes */}
                {inspection.technician_notes && (
                  <section
                    className="pt-3 border-t"
                    style={{ borderColor: 'var(--app-border)' }}
                  >
                    <h3
                      className="text-xs font-bold mb-1.5"
                      style={{ color: 'var(--app-muted)' }}
                    >
                      {isEn ? 'Technician Notes' : 'ملاحظات الفني'}
                    </h3>
                    <p
                      className="text-sm leading-relaxed"
                      style={{ color: 'var(--app-text)' }}
                    >
                      {inspection.technician_notes}
                    </p>
                  </section>
                )}

                {/* Center services & invoice details */}
                {inspection.center_work && (
                  <section
                    className="pt-3 border-t space-y-2.5"
                    style={{ borderColor: 'var(--app-border)' }}
                  >
                    <h3
                      className="text-xs font-bold flex items-center gap-1.5"
                      style={{ color: 'var(--app-muted)' }}
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      <span>
                        {isEn ? 'Center Services & Invoice' : 'خدمات المركز والفاتورة'}
                      </span>
                    </h3>

                    {(inspection.center_work.services_done.length > 0 ||
                      inspection.center_work.custom_service) ? (
                      <div className="flex flex-wrap gap-1.5">
                        {inspection.center_work.services_done.map((svcId) => (
                          <span
                            key={svcId}
                            className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold border"
                            style={{
                              backgroundColor: 'var(--app-primary-soft)',
                              borderColor: 'var(--app-primary-border)',
                              color: 'var(--app-heading)',
                            }}
                          >
                            {getCenterServiceLabel(svcId, lang)}
                          </span>
                        ))}
                        {inspection.center_work.custom_service && (
                          <span
                            className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold border"
                            style={{
                              backgroundColor: 'var(--app-primary-soft)',
                              borderColor: 'var(--app-primary-border)',
                              color: 'var(--app-heading)',
                            }}
                          >
                            {inspection.center_work.custom_service}
                          </span>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                        {isEn
                          ? 'Technical inspection only (no additional maintenance performed)'
                          : 'فحص فني فقط (لم تُنفذ أعمال صيانة إضافية)'}
                      </p>
                    )}

                    <div
                      className="rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs border"
                      style={
                        inspection.center_work.invoice_issued
                          ? {
                              backgroundColor: 'var(--app-success-soft)',
                              borderColor: 'var(--app-success-border)',
                              color: 'var(--app-success-text)',
                            }
                          : {
                              backgroundColor: 'var(--app-surface-2)',
                              borderColor: 'var(--app-border)',
                              color: 'var(--app-muted)',
                            }
                      }
                    >
                      <span className="inline-flex items-center gap-1.5 font-bold">
                        <Receipt className="w-3.5 h-3.5 shrink-0" />
                        {inspection.center_work.invoice_issued
                          ? isEn
                            ? `Invoice #${inspection.center_work.invoice_number || '—'}`
                            : `فاتورة رقم: ${inspection.center_work.invoice_number || '—'}`
                          : isEn
                            ? 'No invoice issued'
                            : 'بدون فاتورة'}
                      </span>
                      {inspection.center_work.invoice_issued &&
                        typeof inspection.center_work.invoice_amount === 'number' &&
                        inspection.center_work.invoice_amount > 0 && (
                          <span className="font-bold tabular-nums">
                            {inspection.center_work.invoice_amount.toLocaleString(
                              isEn ? 'en-US' : 'ar-EG'
                            )}{' '}
                            {isEn ? 'EGP' : 'ج.م'}
                          </span>
                        )}
                    </div>
                  </section>
                )}
              </div>

              {/* Photos column */}
              <section
                className={
                  isMobileMode
                    ? 'pt-3 border-t'
                    : 'pt-4 border-t lg:pt-0 lg:border-t-0 lg:border-s lg:ps-5'
                }
                style={{ borderColor: 'var(--app-border)' }}
              >
                <h3
                  className="text-xs font-bold mb-2"
                  style={{ color: 'var(--app-muted)' }}
                >
                  {isEn
                    ? `Vehicle Photos (${inspection.photos.length}/4)`
                    : `صور المركبة (${inspection.photos.length}/4)`}
                </h3>
                {inspection.photos.length === 0 ? (
                  <p className="text-sm" style={{ color: 'var(--app-muted)' }}>
                    {isEn ? 'No photos attached' : 'لا توجد صور مرفقة بهذا الكشف'}
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    {inspection.photos.map((photo, index) => {
                      const slotLabel = getPhotoSlotLabel(photo.slot, photo.label, lang);
                      return isSafeUrl(photo.url) ? (
                        <button
                          key={`${photo.slot}-${index}`}
                          type="button"
                          onClick={() => setLightboxUrl(photo.url)}
                          className="group relative aspect-[4/3] rounded-xl overflow-hidden border text-start transition-transform active:scale-[0.98]"
                          style={{
                            backgroundColor: 'var(--app-input-bg)',
                            borderColor: 'var(--app-border)',
                          }}
                        >
                          <img
                            src={photo.url}
                            alt={slotLabel}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-2.5 py-2">
                            <span className="text-[11px] font-medium text-white block truncate">
                              {slotLabel}
                            </span>
                          </div>
                        </button>
                      ) : null;
                    })}
                  </div>
                )}
              </section>
            </div>

            {/* Admin-only Vehicle & Captain Lifecycle History */}
            {showReviewStatus && (vehicleHistory.length > 0 || linkedEvents.length > 0) && (
              <section
                className="pt-4 border-t space-y-3"
                style={{ borderColor: 'var(--app-border)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3
                    className="text-xs font-bold inline-flex items-center gap-1.5"
                    style={{ color: 'var(--app-primary)' }}
                  >
                    <History className="w-4 h-4" />
                    <span>
                      {isEn
                        ? `Vehicle & Captain History (${vehicleHistory.length})`
                        : `سجل المركبة والكابتن (${vehicleHistory.length} طلبات)`}
                    </span>
                  </h3>
                  {inspection.submitted_by_name && (
                    <span className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                      {isEn ? 'Submitted by:' : 'أُرسل بواسطة:'}{' '}
                      <strong style={{ color: 'var(--app-heading)' }}>
                        {inspection.submitted_by_name}
                      </strong>
                    </span>
                  )}
                </div>

                {vehicleHistory.length > 1 && (
                  <p
                    className="text-xs rounded-xl px-3 py-2 border font-medium"
                    style={{
                      color: 'var(--app-warning-text)',
                      backgroundColor: 'var(--app-warning-soft)',
                      borderColor: 'var(--app-warning-border)',
                    }}
                  >
                    {isEn
                      ? `Previous submissions found (${vehicleHistory.length} total)`
                      : `تم إرسال هذه المركبة أو رقم الكابتن مسبقاً (${vehicleHistory.length} طلبات)`}
                  </p>
                )}

                {vehicleHistory.length > 0 && (
                  <ol className="space-y-2">
                    {vehicleHistory.map((hist) => {
                      const isCurrent = hist.id === inspection.id;
                      const histPartner = partnerMap?.get(hist.partner_id) || (isEn ? 'Partner' : 'شريك');
                      return (
                        <li
                          key={hist.id}
                          className="rounded-xl border px-3.5 py-2.5 text-xs space-y-1"
                          style={
                            isCurrent
                              ? {
                                  borderColor: 'var(--app-primary-border)',
                                  backgroundColor: 'var(--app-primary-soft)',
                                }
                              : {
                                  borderColor: 'var(--app-border)',
                                  backgroundColor: 'var(--app-surface-2)',
                                }
                          }
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className="font-bold tabular-nums"
                                style={{ color: 'var(--app-primary)' }}
                                dir="ltr"
                              >
                                {hist.inspection_code}
                              </span>
                              {isCurrent && (
                                <span
                                  className="text-[10px] font-bold"
                                  style={{ color: 'var(--app-primary)' }}
                                >
                                  {isEn ? '(Current)' : '(الطلب الحالي)'}
                                </span>
                              )}
                              <span style={{ color: 'var(--app-muted)' }}>· {histPartner}</span>
                            </div>
                            <span className="tabular-nums" style={{ color: 'var(--app-muted)' }}>
                              {formatPortalDateTime(hist.created_at, lang)}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <VerdictText verdict={hist.verdict} />
                            <span aria-hidden="true" style={{ color: 'var(--app-muted-2)' }}>·</span>
                            <ReviewStatusText status={hist.admin_review_status} />
                            {hist.reviewed_by && (
                              <span style={{ color: 'var(--app-muted)' }}>
                                · {isEn ? 'Reviewer:' : 'المراجع:'} {hist.reviewed_by}
                              </span>
                            )}
                          </div>
                          {hist.admin_review_note && (
                            <p className="leading-relaxed" style={{ color: 'var(--app-text)' }}>
                              {isEn ? 'Admin note:' : 'ملاحظة الإدارة:'} {hist.admin_review_note}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                )}

                {linkedEvents.length > 0 && (
                  <div className="pt-2 space-y-1.5">
                    <div
                      className="text-[11px] font-semibold"
                      style={{ color: 'var(--app-muted)' }}
                    >
                      {isEn ? 'Activity & Photo Events' : 'حركة الصور والأحداث المسجلة لهذه المركبة'}
                    </div>
                    <ul
                      className="divide-y rounded-xl border px-3"
                      style={{ borderColor: 'var(--app-border)' }}
                    >
                      {linkedEvents.map((ev) => (
                        <li
                          key={ev.id}
                          className="py-2 flex items-start justify-between gap-2 text-xs"
                          style={{ borderColor: 'var(--app-border)' }}
                        >
                          <div className="min-w-0">
                            <span className="font-semibold" style={{ color: 'var(--app-heading)' }}>
                              {getActivityActionLabel(ev.action, ACTIVITY_ACTION_LABELS[ev.action], lang)}:
                            </span>{' '}
                            <span style={{ color: 'var(--app-text)' }}>{ev.summary}</span>
                            <span style={{ color: 'var(--app-muted)' }}> — {ev.actor_name}</span>
                          </div>
                          <span
                            className="text-[11px] tabular-nums shrink-0"
                            style={{ color: 'var(--app-muted-2)' }}
                          >
                            {formatPortalDateTime(ev.timestamp, lang)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </BottomSheet>

      <BottomSheet
        open={Boolean(confirmDecision && inspection)}
        onClose={() => {
          if (!submitting) setConfirmDecision(null);
        }}
        zIndexClass="z-[85]"
        maxWidthClass="sm:max-w-md"
        title={
          confirmDecision === 'approved'
            ? isEn
              ? 'Confirm Final Approval'
              : 'تأكيد الاعتماد النهائي للسيارة'
            : confirmDecision === 'pass'
              ? isEn
                ? 'Confirm Preliminary Pass'
                : 'تأكيد تمرير الكشف للاعتماد النهائي'
              : isEn
                ? 'Confirm Rejection'
                : 'تأكيد رفض الكشف'
        }
        subtitle={
          inspection
            ? `${inspection.inspection_code} · ${inspection.vehicle_make} ${inspection.vehicle_model} (${inspection.plate_number})`
            : undefined
        }
        footer={
          confirmDecision && (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={submitting !== null}
                onClick={() => void executeConfirmedDecision()}
                className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 ${
                  confirmDecision === 'approved'
                    ? 'btn-neon-emerald bg-[#059669] hover:bg-[#047857] text-white'
                    : confirmDecision === 'pass'
                      ? 'btn-neon-amber bg-[#D9A441] hover:bg-[#C28D2C] text-[#062F4A]'
                      : 'btn-neon-crimson bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                }`}
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : confirmDecision === 'approved' ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : confirmDecision === 'pass' ? (
                  <Forward className="w-4 h-4" />
                ) : (
                  <XCircle className="w-4 h-4" />
                )}
                <span>
                  {confirmDecision === 'approved'
                    ? isEn
                      ? 'Confirm Approval'
                      : 'تأكيد الاعتماد'
                    : confirmDecision === 'pass'
                      ? isEn
                        ? 'Confirm Pass'
                        : 'تأكيد التمرير'
                      : isEn
                        ? 'Confirm Rejection'
                        : 'تأكيد الرفض'}
                </span>
              </button>
              <button
                type="button"
                disabled={submitting !== null}
                onClick={() => setConfirmDecision(null)}
                className="min-h-[44px] px-4 rounded-xl border text-sm font-semibold transition-colors disabled:opacity-50 hover:bg-black/5 dark:hover:bg-white/5"
                style={{
                  backgroundColor: 'var(--app-surface-2)',
                  borderColor: 'var(--app-border-strong)',
                  color: 'var(--app-heading)',
                }}
              >
                {isEn ? 'Cancel' : 'إلغاء'}
              </button>
            </div>
          )
        }
      >
        {confirmDecision && (
          <div className="space-y-3">
            <div
              className="rounded-2xl border p-4 flex items-start gap-3"
              style={
                confirmDecision === 'approved'
                  ? {
                      backgroundColor: 'var(--app-success-soft)',
                      borderColor: 'var(--app-success-border)',
                      color: 'var(--app-success-text)',
                    }
                  : confirmDecision === 'pass'
                    ? {
                        backgroundColor: 'var(--app-warning-soft)',
                        borderColor: 'var(--app-warning-border)',
                        color: 'var(--app-warning-text)',
                      }
                    : {
                        backgroundColor: 'var(--app-danger-soft)',
                        borderColor: 'var(--app-danger-border)',
                        color: 'var(--app-danger-text)',
                      }
              }
            >
              {confirmDecision === 'approved' ? (
                <CheckCircle2
                  className="w-5 h-5 shrink-0 mt-0.5"
                  style={{ color: 'var(--app-success)' }}
                />
              ) : confirmDecision === 'pass' ? (
                <Forward
                  className="w-5 h-5 shrink-0 mt-0.5"
                  style={{ color: 'var(--app-warning)' }}
                />
              ) : (
                <AlertTriangle
                  className="w-5 h-5 shrink-0 mt-0.5"
                  style={{ color: 'var(--app-danger)' }}
                />
              )}
              <div className="space-y-1 text-sm">
                <p className="font-bold">
                  {confirmDecision === 'approved'
                    ? isEn
                      ? 'Are you sure you want to issue final approval for 4B?'
                      : 'هل أنت متأكد من الاعتماد النهائي لهذه السيارة لتطبيق 4B؟'
                    : confirmDecision === 'pass'
                      ? isEn
                        ? 'Forward this vehicle for final approval?'
                        : 'هل تريد تمرير هذا الكشف إلى المسؤول المختص للاعتماد النهائي؟'
                      : isEn
                        ? 'Are you sure you want to reject this inspection?'
                        : 'هل أنت متأكد من رفض هذا الكشف؟'}
                </p>
                <p className="text-xs opacity-90 leading-relaxed">
                  {confirmDecision === 'approved'
                    ? isEn
                      ? 'This decision is final and cannot be undone after confirmation.'
                      : 'هذا القرار نهائي ولا يمكن التراجع عنه أو رفض الكشف بعد الاعتماد.'
                    : confirmDecision === 'pass'
                      ? isEn
                        ? 'The inspection will be marked as reviewed by you and queued for final sign-off.'
                        : 'سيُسجَّل مرور الكشف من جهتك وسيظهر لدى مسؤول الاعتماد النهائي.'
                      : isEn
                        ? 'This rejection cannot be undone after confirmation.'
                        : 'هذا الرفض نهائي ولن يتم التراجع عنه بعد التأكيد.'}
                </p>
              </div>
            </div>
            {reviewNote.trim() && (
              <div
                className="rounded-xl border px-3.5 py-2.5 text-xs"
                style={{
                  borderColor: 'var(--app-border)',
                  backgroundColor: 'var(--app-surface-2)',
                  color: 'var(--app-heading)',
                }}
              >
                <span className="font-semibold">
                  {isEn ? 'Note to be saved: ' : 'الملاحظة المسجلة: '}
                </span>
                <span>{reviewNote.trim()}</span>
              </div>
            )}
          </div>
        )}
      </BottomSheet>

      {lightboxUrl && isSafeUrl(lightboxUrl) && (
        <div
          className="fixed inset-0 z-[80] bg-black/90 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? 'Photo Preview' : 'معاينة الصورة'}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 end-4 min-w-[44px] min-h-[44px] rounded-xl bg-white/15 hover:bg-white/25 text-white inline-flex items-center justify-center"
            aria-label={isEn ? 'Close photo preview' : 'إغلاق معاينة الصورة'}
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt={isEn ? 'Vehicle photo' : 'صورة المركبة'}
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[85vh] rounded-xl object-contain"
          />
        </div>
      )}
    </>
  );
}
