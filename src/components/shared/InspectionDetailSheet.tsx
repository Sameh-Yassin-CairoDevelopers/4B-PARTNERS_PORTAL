import { AlertTriangle, CheckCircle2, History, Loader2, Receipt, Wrench, X, XCircle } from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';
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

interface InspectionDetailSheetProps {
  inspection: VehicleInspection | null;
  allInspections?: VehicleInspection[];
  partnerMap?: Map<string, string>;
  partnerName?: string;
  branchName?: string;
  canReview?: boolean;
  showReviewStatus?: boolean;
  onClose: () => void;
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
  showReviewStatus = false,
  onClose,
  onReviewDecision,
}: InspectionDetailSheetProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const [reviewNote, setReviewNote] = useState('');
  const [submitting, setSubmitting] = useState<'approved' | 'rejected' | null>(null);
  const [error, setError] = useState('');
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  useEffect(() => {
    setReviewNote(inspection?.admin_review_note || '');
    setError('');
    setSubmitting(null);
    setLightboxUrl(null);
  }, [inspection?.id, inspection?.admin_review_note]);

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

  const handleDecision = async (status: Exclude<AdminReviewStatus, 'pending'>) => {
    if (!inspection || !onReviewDecision) return;
    if (status === 'rejected' && !reviewNote.trim()) {
      setError(
        isEn ? 'Please enter a rejection reason or reviewer note' : 'يرجى كتابة سبب الرفض أو ملاحظة المراجع'
      );
      return;
    }
    setError('');
    setSubmitting(status);
    try {
      await onReviewDecision(inspection.id, status, reviewNote.trim());
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر حفظ القرار';
      setError(translateServerError(msg, lang));
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <>
      <BottomSheet
        open={Boolean(inspection)}
        onClose={onClose}
        maxWidthClass="sm:max-w-2xl lg:max-w-4xl"
        title={inspection ? inspection.inspection_code : ''}
        subtitle={
          inspection
            ? `${inspection.vehicle_make} ${inspection.vehicle_model} · ${inspection.plate_number}`
            : undefined
        }
        footer={
          canReview && inspection ? (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="review-note-input"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                >
                  {isEn ? 'Reviewer Note (required when rejecting)' : 'ملاحظة المراجع (إلزامية عند الرفض)'}
                </label>
                <textarea
                  id="review-note-input"
                  rows={2}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder={
                    isEn ? 'Add approval note or rejection reason...' : 'أضف ملاحظة اعتماد أو سبب الرفض...'
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#244861] bg-white dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#07558B]"
                />
              </div>
              {error && (
                <p className="text-xs font-medium text-[#B71919] dark:text-[#FCA5A5]">{error}</p>
              )}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={submitting !== null}
                  onClick={() => handleDecision('approved')}
                  className="min-h-[46px] px-4 rounded-xl bg-[#08734A] hover:bg-[#065E3C] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  {submitting === 'approved' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>{isEn ? 'Approve for 4B' : 'اعتماد لتطبيق 4B'}</span>
                </button>
                <button
                  type="button"
                  disabled={submitting !== null}
                  onClick={() => handleDecision('rejected')}
                  className="min-h-[46px] px-4 rounded-xl bg-[#B71919] hover:bg-[#961414] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  {submitting === 'rejected' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <XCircle className="w-4 h-4" />
                  )}
                  <span>{isEn ? 'Reject' : 'رفض الكشف'}</span>
                </button>
              </div>
            </div>
          ) : undefined
        }
      >
        {inspection && (
          <div className="space-y-5">
            {/* Summary strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-[#1D3A4F]">
              {showReviewStatus ? (
                <ReviewStatusText status={inspection.admin_review_status} />
              ) : (
                <VerdictText verdict={inspection.verdict} />
              )}
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                {showReviewStatus && (
                  <>
                    <VerdictText verdict={inspection.verdict} />
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span className="tabular-nums">{formatPortalDateTime(inspection.created_at, lang)}</span>
              </div>
            </div>

            {/* Review note readout (admin only) */}
            {showReviewStatus && (inspection.admin_review_note || inspection.reviewed_by) && (
              <div
                className={`rounded-xl px-4 py-3 text-sm ${
                  inspection.admin_review_status === 'rejected'
                    ? 'bg-[#B71919]/8 dark:bg-[#B71919]/18 text-[#7A1010] dark:text-[#FECACA]'
                    : 'bg-[#08734A]/8 dark:bg-[#08734A]/18 text-[#064E32] dark:text-[#A7F3D0]'
                }`}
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

            <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-5 lg:gap-6 items-start">
              <div className="space-y-5">
                {/* Captain & partner details */}
                <section>
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                    {isEn ? 'Captain & Partner' : 'بيانات الكابتن والشريك'}
                  </h3>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
                    <div>
                      <dt className="text-xs text-slate-500 dark:text-slate-400">
                        {isEn ? 'Captain' : 'الكابتن'}
                      </dt>
                      <dd className="font-medium text-[#062F4A] dark:text-slate-100 mt-0.5">
                        {inspection.captain_name}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500 dark:text-slate-400">
                        {isEn ? 'Phone' : 'الهاتف'}
                      </dt>
                      <dd className="font-medium text-[#062F4A] dark:text-slate-100 mt-0.5 tabular-nums" dir="ltr">
                        {inspection.captain_phone}
                      </dd>
                    </div>
                    {inspection.captain_national_id && (
                      <div>
                        <dt className="text-xs text-slate-500 dark:text-slate-400">
                          {isEn ? 'National ID' : 'الرقم القومي'}
                        </dt>
                        <dd className="font-medium text-[#062F4A] dark:text-slate-100 mt-0.5 tabular-nums">
                          {inspection.captain_national_id}
                        </dd>
                      </div>
                    )}
                    {(partnerName || branchName) && (
                      <div>
                        <dt className="text-xs text-slate-500 dark:text-slate-400">
                          {isEn ? 'Partner / Branch' : 'الشريك / الفرع'}
                        </dt>
                        <dd className="font-medium text-[#062F4A] dark:text-slate-100 mt-0.5">
                          {[partnerName, branchName].filter(Boolean).join(' · ')}
                        </dd>
                      </div>
                    )}
                  </dl>
                </section>

                {/* Vehicle details */}
                <section className="pt-4 border-t border-slate-200 dark:border-[#1D3A4F]">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                    {isEn ? 'Vehicle Details' : 'بيانات المركبة'}
                  </h3>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
                    <div>
                      <dt className="text-xs text-slate-500 dark:text-slate-400">
                        {isEn ? 'Plate Number' : 'رقم اللوحة'}
                      </dt>
                      <dd className="font-semibold text-[#062F4A] dark:text-slate-100 mt-0.5">
                        {inspection.plate_number}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500 dark:text-slate-400">
                        {isEn ? 'Make & Model' : 'الماركة والموديل'}
                      </dt>
                      <dd className="font-medium text-[#062F4A] dark:text-slate-100 mt-0.5">
                        {inspection.vehicle_make} {inspection.vehicle_model}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500 dark:text-slate-400">
                        {isEn ? 'Year & Color' : 'السنة واللون'}
                      </dt>
                      <dd className="font-medium text-[#062F4A] dark:text-slate-100 mt-0.5 tabular-nums">
                        {inspection.vehicle_year} · {inspection.vehicle_color}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500 dark:text-slate-400">
                        {isEn ? 'Odometer' : 'قراءة العداد'}
                      </dt>
                      <dd className="font-medium text-[#062F4A] dark:text-slate-100 mt-0.5 tabular-nums">
                        {inspection.odometer_km.toLocaleString(isEn ? 'en-US' : 'ar-EG')}{' '}
                        {isEn ? 'km' : 'كم'}
                      </dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-xs text-slate-500 dark:text-slate-400">
                        {isEn ? 'Category' : 'الفئة'}
                      </dt>
                      <dd className="font-medium text-[#062F4A] dark:text-slate-100 mt-0.5">
                        {getVehicleCategoryLabel(inspection.vehicle_category, lang)}
                      </dd>
                    </div>
                  </dl>
                </section>

                {/* Detailed checks */}
                <section className="pt-4 border-t border-slate-200 dark:border-[#1D3A4F]">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                    {isEn ? 'Detailed Inspection Checklist' : 'جدول الفحص التفصيلي'}
                  </h3>
                  <ul className="divide-y divide-slate-100 dark:divide-[#173042]">
                    {inspection.checks.map((item) => {
                      const passed = item.status === 'pass';
                      return (
                        <li key={item.key} className="py-2.5">
                          <div className="flex items-center justify-between gap-3 text-sm">
                            <span className="text-[#062F4A] dark:text-slate-100">
                              {getCheckItemLabel(item, lang)}
                            </span>
                            <div className="inline-flex items-center gap-2 shrink-0">
                              {typeof item.score === 'number' && (
                                <span className="text-xs font-bold tabular-nums text-[#062F4A] dark:text-slate-200">
                                  {item.score}%
                                </span>
                              )}
                              <span
                                className={`inline-flex items-center gap-1 text-xs font-semibold ${
                                  passed
                                    ? 'text-[#08734A] dark:text-[#34D399]'
                                    : 'text-[#9A6B12] dark:text-[#D9A441]'
                                }`}
                              >
                                {passed ? (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                ) : (
                                  <AlertTriangle className="w-3.5 h-3.5" />
                                )}
                                {passed ? (isEn ? 'Pass' : 'سليم') : isEn ? 'Alert' : 'تنبيه'}
                              </span>
                            </div>
                          </div>
                          {item.note && (
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{item.note}</p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>

                {/* Technician notes */}
                {inspection.technician_notes && (
                  <section className="pt-4 border-t border-slate-200 dark:border-[#1D3A4F]">
                    <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                      {isEn ? 'Technician Notes' : 'ملاحظات الفني'}
                    </h3>
                    <p className="text-sm text-[#062F4A] dark:text-slate-200 leading-relaxed">
                      {inspection.technician_notes}
                    </p>
                  </section>
                )}

                {/* Center services & invoice details */}
                {inspection.center_work && (
                  <section className="pt-4 border-t border-slate-200 dark:border-[#1D3A4F] space-y-2.5">
                    <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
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
                            className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium bg-[#30649C]/10 text-[#062F4A] dark:bg-[#30649C]/25 dark:text-slate-100 border border-[#30649C]/25"
                          >
                            {getCenterServiceLabel(svcId, lang)}
                          </span>
                        ))}
                        {inspection.center_work.custom_service && (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium bg-[#30649C]/10 text-[#062F4A] dark:bg-[#30649C]/25 dark:text-slate-100 border border-[#30649C]/25">
                            {inspection.center_work.custom_service}
                          </span>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {isEn
                          ? 'Technical inspection only (no additional maintenance performed)'
                          : 'فحص فني فقط (لم تُنفذ أعمال صيانة إضافية)'}
                      </p>
                    )}

                    <div
                      className={`rounded-xl px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs border ${
                        inspection.center_work.invoice_issued
                          ? 'bg-[#08734A]/8 dark:bg-[#08734A]/18 border-[#08734A]/30 text-[#064E32] dark:text-[#A7F3D0]'
                          : 'bg-slate-50 dark:bg-[#081520] border-slate-200 dark:border-[#1D3A4F] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 font-semibold">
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
              <section className="pt-4 border-t border-slate-200 dark:border-[#1D3A4F] lg:pt-0 lg:border-t-0 lg:border-s lg:ps-5">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  {isEn
                    ? `Vehicle Photos (${inspection.photos.length}/4)`
                    : `صور المركبة (${inspection.photos.length}/4)`}
                </h3>
                {inspection.photos.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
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
                          className="group relative aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 dark:bg-[#081520] border border-slate-200 dark:border-[#1D3A4F] text-start"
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
              <section className="pt-4 border-t border-slate-200 dark:border-[#233E5C] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[#30649C] dark:text-[#7BB4F5] inline-flex items-center gap-1.5">
                    <History className="w-4 h-4" />
                    <span>
                      {isEn
                        ? `Vehicle & Captain History (${vehicleHistory.length})`
                        : `سجل المركبة والكابتن (${vehicleHistory.length} طلبات)`}
                    </span>
                  </h3>
                  {inspection.submitted_by_name && (
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isEn ? 'Submitted by:' : 'أُرسل بواسطة:'}{' '}
                      <strong className="text-[#0E1A2B] dark:text-slate-200">
                        {inspection.submitted_by_name}
                      </strong>
                    </span>
                  )}
                </div>

                {vehicleHistory.length > 1 && (
                  <p className="text-xs text-[#A86A00] dark:text-[#FBBF24] bg-[#FFF6E5] dark:bg-[#A86A00]/20 border border-[#A86A00]/30 rounded-xl px-3 py-2">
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
                          className={`rounded-xl border px-3.5 py-2.5 text-xs space-y-1 ${
                            isCurrent
                              ? 'border-[#30649C]/40 bg-[#EAF1F8]/60 dark:bg-[#30649C]/15'
                              : 'border-slate-200 dark:border-[#233E5C] bg-slate-50/70 dark:bg-[#0B1623]/70'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-[#30649C] dark:text-[#7BB4F5] tabular-nums" dir="ltr">
                                {hist.inspection_code}
                              </span>
                              {isCurrent && (
                                <span className="text-[10px] font-bold text-[#30649C] dark:text-[#7BB4F5]">
                                  {isEn ? '(Current)' : '(الطلب الحالي)'}
                                </span>
                              )}
                              <span className="text-slate-500 dark:text-slate-400">· {histPartner}</span>
                            </div>
                            <span className="tabular-nums text-slate-500 dark:text-slate-400">
                              {formatPortalDateTime(hist.created_at, lang)}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <VerdictText verdict={hist.verdict} />
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                            <ReviewStatusText status={hist.admin_review_status} />
                            {hist.reviewed_by && (
                              <span className="text-slate-500 dark:text-slate-400">
                                · {isEn ? 'Reviewer:' : 'المراجع:'} {hist.reviewed_by}
                              </span>
                            )}
                          </div>
                          {hist.admin_review_note && (
                            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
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
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {isEn ? 'Activity & Photo Events' : 'حركة الصور والأحداث المسجلة لهذه المركبة'}
                    </div>
                    <ul className="divide-y divide-slate-100 dark:divide-[#1B314A] rounded-xl border border-slate-200 dark:border-[#233E5C] px-3">
                      {linkedEvents.map((ev) => (
                        <li key={ev.id} className="py-2 flex items-start justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <span className="font-semibold text-[#0E1A2B] dark:text-slate-100">
                              {getActivityActionLabel(ev.action, ACTIVITY_ACTION_LABELS[ev.action], lang)}:
                            </span>{' '}
                            <span className="text-slate-600 dark:text-slate-300">{ev.summary}</span>
                            <span className="text-slate-500 dark:text-slate-400"> — {ev.actor_name}</span>
                          </div>
                          <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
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
