import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  Forward,
  Layers,
  Loader2,
  Phone,
  Receipt,
  Search,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  formatPortalDate,
  getPartnerDisplayName,
  getReviewStatusLabel,
  translateServerError,
  useI18n,
} from '../../lib/i18n.ts';
import { triggerHaptic } from '../../lib/telegram.ts';
import { InspectionDetailSheet } from '../shared/InspectionDetailSheet.tsx';
import { BottomSheet } from '../ui/BottomSheet.tsx';
import { CurvedTabBar } from '../ui/CurvedTabBar.tsx';
import { ReviewStatusText, VerdictText } from '../ui/StatusLabels.tsx';
import type {
  AdminReviewStatus,
  Partner,
  PartnerBranch,
  VehicleInspection,
} from '../../types/portal.ts';

type ReviewActionType = 'pass' | Exclude<AdminReviewStatus, 'pending'>;

interface AdminInspectionsTabProps {
  inspections: VehicleInspection[];
  partners: Partner[];
  branches: PartnerBranch[];
  canPassPreliminary?: boolean;
  canFinalApprove?: boolean;
  canReject?: boolean;
  onPreliminaryPass?: (inspectionId: string, note: string) => Promise<void>;
  onReviewDecision: (
    inspectionId: string,
    status: Exclude<AdminReviewStatus, 'pending'>,
    note: string
  ) => Promise<void>;
}

interface PendingConfirmAction {
  item: VehicleInspection;
  decision: ReviewActionType;
}

export function AdminInspectionsTab({
  inspections,
  partners,
  branches,
  canPassPreliminary = true,
  canFinalApprove = true,
  canReject = true,
  onPreliminaryPass,
  onReviewDecision,
}: AdminInspectionsTabProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AdminReviewStatus>('all');
  const [selected, setSelected] = useState<VehicleInspection | null>(null);
  const [confirmAction, setConfirmAction] = useState<PendingConfirmAction | null>(null);
  const [confirmNote, setConfirmNote] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [confirmSubmitting, setConfirmSubmitting] = useState(false);

  const partnerMap = useMemo(
    () => new Map(partners.map((p) => [p.id, getPartnerDisplayName(p, lang, p.name_ar)])),
    [partners, lang]
  );
  const branchMap = useMemo(() => new Map(branches.map((b) => [b.id, b.branch_name])), [branches]);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const row of inspections) {
      if (row.admin_review_status === 'pending') pending += 1;
      else if (row.admin_review_status === 'approved') approved += 1;
      else if (row.admin_review_status === 'rejected') rejected += 1;
    }
    return { total: inspections.length, pending, approved, rejected };
  }, [inspections]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inspections.filter((item) => {
      if (statusFilter !== 'all' && item.admin_review_status !== statusFilter) return false;
      if (!q) return true;
      const partnerName = partnerMap.get(item.partner_id) || '';
      return [
        item.inspection_code,
        partnerName,
        item.captain_name,
        item.captain_phone,
        item.plate_number,
        item.vehicle_make,
        item.vehicle_model,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [inspections, statusFilter, query, partnerMap]);

  const openDetails = (item: VehicleInspection) => {
    triggerHaptic('select');
    setSelected(item);
  };

  const openConfirmModal = (
    item: VehicleInspection,
    decision: ReviewActionType
  ) => {
    triggerHaptic('select');
    setConfirmNote('');
    setConfirmError('');
    setConfirmAction({ item, decision });
  };

  const closeConfirmModal = () => {
    if (confirmSubmitting) return;
    setConfirmAction(null);
    setConfirmNote('');
    setConfirmError('');
  };

  const handleConfirmSubmit = async () => {
    if (!confirmAction || confirmSubmitting) return;
    const trimmed = confirmNote.trim();
    if (confirmAction.decision === 'rejected' && !trimmed) {
      setConfirmError(
        isEn
          ? 'Please enter a rejection reason before confirming'
          : 'يرجى كتابة سبب الرفض قبل التأكيد'
      );
      return;
    }
    setConfirmError('');
    setConfirmSubmitting(true);
    try {
      if (confirmAction.decision === 'pass') {
        if (onPreliminaryPass) {
          await onPreliminaryPass(confirmAction.item.id, trimmed);
        }
      } else {
        await onReviewDecision(confirmAction.item.id, confirmAction.decision, trimmed);
      }
      setConfirmAction(null);
      setConfirmNote('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر حفظ القرار';
      setConfirmError(translateServerError(msg, lang));
    } finally {
      setConfirmSubmitting(false);
    }
  };

  const handleReviewFromSheet = async (
    inspectionId: string,
    status: Exclude<AdminReviewStatus, 'pending'>,
    note: string
  ) => {
    await onReviewDecision(inspectionId, status, note);
    setSelected(null);
  };

  const handlePassFromSheet = async (inspectionId: string, note: string) => {
    if (!onPreliminaryPass) return;
    await onPreliminaryPass(inspectionId, note);
    setSelected(null);
  };

  return (
    <div className="space-y-4 lg:space-y-5">
      {/* Interactive KPI Strip (Mobile) */}
      <div className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl grid grid-cols-4 divide-x rtl:divide-x-reverse divide-slate-200 dark:divide-[#1D3A4F] lg:hidden overflow-hidden">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`px-2 py-3 text-center transition-colors ${
            statusFilter === 'all' ? 'bg-[#0E64B5]/12' : ''
          }`}
        >
          <div className="text-lg font-bold text-[#062F4A] dark:text-slate-100 tabular-nums">
            {counts.total}
          </div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {isEn ? 'Total' : 'الإجمالي'}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('pending')}
          className={`px-2 py-3 text-center transition-colors ${
            statusFilter === 'pending' ? 'bg-[#D9A441]/14' : ''
          }`}
        >
          <div className="text-lg font-bold text-[#9A6B12] dark:text-[#D9A441] tabular-nums">
            {counts.pending}
          </div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {isEn ? 'Pending' : 'بانتظار'}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('approved')}
          className={`px-2 py-3 text-center transition-colors ${
            statusFilter === 'approved' ? 'bg-[#059669]/12' : ''
          }`}
        >
          <div className="text-lg font-bold text-[#08734A] dark:text-[#34D399] tabular-nums">
            {counts.approved}
          </div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {isEn ? 'Approved' : 'معتمد'}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('rejected')}
          className={`px-2 py-3 text-center transition-colors ${
            statusFilter === 'rejected' ? 'bg-[#DC2626]/12' : ''
          }`}
        >
          <div className="text-lg font-bold text-[#B71919] dark:text-[#F87171] tabular-nums">
            {counts.rejected}
          </div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {isEn ? 'Rejected' : 'مرفوض'}
          </div>
        </button>
      </div>

      {/* Interactive KPI Cards (Desktop) */}
      <div className="hidden lg:grid lg:grid-cols-4 lg:gap-4">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`text-start rounded-2xl border p-4 transition-all bg-white dark:bg-[#0D202E] ${
            statusFilter === 'all'
              ? 'border-[#0D9488] btn-neon-turquoise'
              : 'border-slate-200 dark:border-[#1D3A4F] hover:border-[#0D9488]/60'
          }`}
        >
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {isEn ? 'Total Inspections' : 'إجمالي الكشوفات'}
          </div>
          <div className="mt-2 text-3xl font-bold text-[#062F4A] dark:text-slate-100 tabular-nums">
            {counts.total}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('pending')}
          className={`text-start rounded-2xl border p-4 transition-all bg-white dark:bg-[#0D202E] ${
            statusFilter === 'pending'
              ? 'border-[#D9A441] btn-neon-amber'
              : 'border-slate-200 dark:border-[#1D3A4F] hover:border-[#D9A441]/60'
          }`}
        >
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {getReviewStatusLabel('pending', lang)}
          </div>
          <div className="mt-2 text-3xl font-bold text-[#9A6B12] dark:text-[#D9A441] tabular-nums">
            {counts.pending}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('approved')}
          className={`text-start rounded-2xl border p-4 transition-all bg-white dark:bg-[#0D202E] ${
            statusFilter === 'approved'
              ? 'border-[#059669] btn-neon-emerald'
              : 'border-slate-200 dark:border-[#1D3A4F] hover:border-[#059669]/60'
          }`}
        >
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {getReviewStatusLabel('approved', lang)}
          </div>
          <div className="mt-2 text-3xl font-bold text-[#08734A] dark:text-[#34D399] tabular-nums">
            {counts.approved}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('rejected')}
          className={`text-start rounded-2xl border p-4 transition-all bg-white dark:bg-[#0D202E] ${
            statusFilter === 'rejected'
              ? 'border-[#DC2626] shadow-[0_4px_18px_rgba(220,38,38,0.32)]'
              : 'border-slate-200 dark:border-[#1D3A4F] hover:border-[#DC2626]/50'
          }`}
        >
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {getReviewStatusLabel('rejected', lang)}
          </div>
          <div className="mt-2 text-3xl font-bold text-[#B71919] dark:text-[#F87171] tabular-nums">
            {counts.rejected}
          </div>
        </button>
      </div>

      {/* Search + Curved Status Tab Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4.5 h-4.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isEn
                ? 'Search by code, partner, plate, or captain...'
                : 'ابحث بالكود أو الشريك أو اللوحة أو الكابتن...'
            }
            className="w-full h-[50px] ps-10 pe-4 rounded-2xl border border-slate-200 dark:border-[#1D3A4F] bg-white dark:bg-[#0D202E] text-[#062F4A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
          />
        </div>
        <CurvedTabBar
          maxWidthClass="w-full lg:w-[440px] shrink-0"
          ariaLabel={isEn ? 'Filter review status' : 'فلترة حالة المراجعة'}
          activeId={statusFilter}
          onSelect={(id) => {
            triggerHaptic('select');
            setStatusFilter(id as 'all' | AdminReviewStatus);
          }}
          items={[
            {
              id: 'all',
              label: isEn ? 'All' : 'الكل',
              icon: Layers,
              count: counts.total,
            },
            {
              id: 'pending',
              label: isEn ? 'Pending' : 'بانتظار',
              icon: Clock,
              count: counts.pending,
            },
            {
              id: 'approved',
              label: isEn ? 'Approved' : 'معتمد',
              icon: CheckCircle2,
              count: counts.approved,
            },
            {
              id: 'rejected',
              label: isEn ? 'Rejected' : 'مرفوض',
              icon: XCircle,
              count: counts.rejected,
            },
          ]}
        />
      </div>

      {/* Clickable Stacked Row Cards with Curved Left-Side Neon Status Arcs */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-10 text-center">
          <p className="text-sm font-medium text-[#062F4A] dark:text-slate-200">
            {isEn ? 'No matching inspections' : 'لا توجد كشوفات مطابقة للبحث أو التصفية'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const pName = partnerMap.get(item.partner_id) || (isEn ? 'Partner' : 'شريك');
            const bName = item.branch_id ? branchMap.get(item.branch_id) : undefined;
            const isPending = item.admin_review_status === 'pending';
            const isApproved = item.admin_review_status === 'approved';
            const isRejected = item.admin_review_status === 'rejected';
            const isPrelimPassed = isPending && item.preliminary_status === 'passed';
            const servicesCount =
              (item.center_work?.services_done.length || 0) +
              (item.center_work?.custom_service ? 1 : 0);

            const showPassBtn =
              isPending && !isPrelimPassed && canPassPreliminary && Boolean(onPreliminaryPass) && !canFinalApprove;
            const showApproveBtn = isPending && canFinalApprove;
            const showRejectBtn = isPending && canReject;
            const hasCardActions = showPassBtn || showApproveBtn || showRejectBtn || isPrelimPassed;

            return (
              <article
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => openDetails(item)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openDetails(item);
                  }
                }}
                className={`group row-card-interactive cursor-pointer bg-white dark:bg-[#0D202E] border-[1.5px] rounded-2xl p-4 pe-[78px] sm:pe-[92px] focus:outline-none focus:ring-2 focus:ring-[#0D9488] ${
                  isApproved
                    ? 'card-arc-approved border-[#10B981]/60 dark:border-[#34D399]/55'
                    : isRejected
                      ? 'card-arc-rejected border-[#EF4444]/55 dark:border-[#F87171]/55'
                      : isPrelimPassed
                        ? 'card-arc-passed border-[#D9A441]/65 dark:border-[#FBBF24]/55'
                        : 'border-[#0D9488]/45 dark:border-[#2DD4BF]/40'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3.5 relative z-[1]">
                  {/* Main Details Area */}
                  <div className="min-w-0 flex-1 space-y-1.5 text-start">
                    {/* Metadata line: Code · Partner · Branch · Date · Photos · Invoice */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span
                        className="font-bold tabular-nums"
                        style={{ color: 'var(--app-turquoise)' }}
                        dir="ltr"
                      >
                        {item.inspection_code}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[#062F4A] dark:text-slate-200">
                        {pName}
                        {bName ? ` — ${bName}` : ''}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatPortalDate(item.created_at, lang)}</span>
                      {item.photos.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Camera className="w-3.5 h-3.5" />
                            {item.photos.length} {isEn ? 'photos' : 'صور'}
                          </span>
                        </>
                      )}
                      {item.center_work?.invoice_issued && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#08734A] dark:text-[#34D399] tabular-nums">
                            <Receipt className="w-3.5 h-3.5" />
                            {isEn
                              ? `Inv #${item.center_work.invoice_number || '—'}`
                              : `فاتورة ${item.center_work.invoice_number || '—'}`}
                            {servicesCount > 0
                              ? ` (${servicesCount} ${isEn ? 'svc' : 'خدمة'})`
                              : ''}
                          </span>
                        </>
                      )}
                    </div>

                    {/* Vehicle Title + Plate */}
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      <h3 className="text-[15px] font-bold text-[#062F4A] dark:text-slate-100 leading-snug">
                        {item.vehicle_make} {item.vehicle_model} ({item.vehicle_year})
                      </h3>
                      <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                        {item.plate_number} · {item.vehicle_color}
                      </span>
                    </div>

                    {/* Captain + Verdict + Review Decision */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 font-medium">
                        <span>
                          {isEn ? 'Captain:' : 'الكابتن:'} {item.captain_name}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums" dir="ltr">
                          <Phone className="w-3 h-3 text-slate-400" />
                          {item.captain_phone}
                        </span>
                      </span>
                      <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                        |
                      </span>
                      <VerdictText verdict={item.verdict} />
                      <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <ReviewStatusText status={item.admin_review_status} />
                    </div>

                    {isPrelimPassed && (
                      <div className="inline-flex flex-wrap items-center gap-1.5 rounded-lg bg-[#D9A441]/14 border border-[#D9A441]/45 px-2.5 py-1 text-[11px] font-semibold text-[#92400E] dark:text-[#FDE68A]">
                        <Forward className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isEn
                            ? 'Passed for Final Approval'
                            : 'مُمرَّر للاعتماد النهائي'}
                          {item.preliminary_by
                            ? isEn
                              ? ` · by ${item.preliminary_by}`
                              : ` · بواسطة ${item.preliminary_by}`
                            : ''}
                        </span>
                        {item.preliminary_note && (
                          <span className="font-normal opacity-90">
                            — {item.preliminary_note}
                          </span>
                        )}
                      </div>
                    )}

                    {item.admin_review_note && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 pt-0.5">
                        {isEn ? 'Note:' : 'ملاحظة الإدارة:'} {item.admin_review_note}
                      </p>
                    )}
                  </div>

                  {/* Action Options Bar */}
                  {isPending && hasCardActions && (
                    <div
                      className="flex flex-wrap items-center gap-2 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-[#1D3A4F]"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {showApproveBtn && (
                        <button
                          type="button"
                          onClick={() => openConfirmModal(item, 'approved')}
                          className="btn-neon-emerald min-h-[38px] px-3.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Final Approve' : 'اعتماد نهائي'}</span>
                        </button>
                      )}

                      {showPassBtn && (
                        <button
                          type="button"
                          onClick={() => openConfirmModal(item, 'pass')}
                          className="btn-neon-amber min-h-[38px] px-3.5 rounded-xl bg-[#D9A441] hover:bg-[#C28D2C] text-[#062F4A] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Forward className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Pass to Final' : 'تمرير للاعتماد'}</span>
                        </button>
                      )}

                      {isPrelimPassed && !canFinalApprove && (
                        <span className="min-h-[36px] px-3 rounded-xl bg-[#D9A441]/15 border border-[#D9A441]/45 text-[#92400E] dark:text-[#FDE68A] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap">
                          <Forward className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Awaiting Final' : 'بانتظار الاعتماد النهائي'}</span>
                        </span>
                      )}

                      {showRejectBtn && (
                        <button
                          type="button"
                          onClick={() => openConfirmModal(item, 'rejected')}
                          className="btn-neon-crimson min-h-[38px] px-3.5 rounded-xl bg-[#DC2626]/14 hover:bg-[#DC2626] text-[#9F1239] dark:text-[#FECDD3] hover:text-white border border-[#DC2626]/45 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Reject' : 'رفض'}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Sculpted Wide Curved Half-Oval Frosted-Glass Eye Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openDetails(item);
                  }}
                  title={isEn ? 'Inspect details' : 'عرض التفاصيل'}
                  aria-label={isEn ? 'Inspect details' : 'عرض التفاصيل'}
                  className={`eye-arch-btn absolute inset-y-0 end-0 w-[66px] sm:w-[78px] rounded-s-[999px] flex flex-col items-center justify-center gap-0.5 z-[2] ps-1.5 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-current/40 ${
                    isApproved
                      ? 'eye-arch-approved'
                      : isRejected
                        ? 'eye-arch-rejected'
                        : isPrelimPassed
                          ? 'eye-arch-passed'
                          : 'eye-arch-pending'
                  }`}
                >
                  <Eye className="w-5 h-5" strokeWidth={2.2} />
                  <span className="text-[10px] font-bold leading-none tracking-tight opacity-95">
                    {isEn ? 'View' : 'عرض'}
                  </span>
                </button>
              </article>
            );
          })}
        </div>
      )}

      {/* Decision Confirmation Modal */}
      <BottomSheet
        open={Boolean(confirmAction)}
        onClose={closeConfirmModal}
        zIndexClass="z-[85]"
        maxWidthClass="sm:max-w-md"
        title={
          confirmAction?.decision === 'approved'
            ? isEn
              ? 'Confirm Final Approval'
              : 'تأكيد الاعتماد النهائي للسيارة'
            : confirmAction?.decision === 'pass'
              ? isEn
                ? 'Pass for Final Approval'
                : 'تمرير الكشف للاعتماد النهائي'
              : isEn
                ? 'Confirm Rejection'
                : 'تأكيد رفض الكشف'
        }
        subtitle={
          confirmAction
            ? `${confirmAction.item.inspection_code} · ${confirmAction.item.vehicle_make} ${confirmAction.item.vehicle_model} (${confirmAction.item.plate_number})`
            : undefined
        }
        footer={
          confirmAction && (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={confirmSubmitting}
                onClick={() => void handleConfirmSubmit()}
                className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 ${
                  confirmAction.decision === 'approved'
                    ? 'btn-neon-emerald bg-[#059669] hover:bg-[#047857] text-white'
                    : confirmAction.decision === 'pass'
                      ? 'btn-neon-amber bg-[#D9A441] hover:bg-[#C28D2C] text-[#062F4A]'
                      : 'btn-neon-crimson bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                }`}
              >
                {confirmSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : confirmAction.decision === 'approved' ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : confirmAction.decision === 'pass' ? (
                  <Forward className="w-4 h-4" />
                ) : (
                  <XCircle className="w-4 h-4" />
                )}
                <span>
                  {confirmAction.decision === 'approved'
                    ? isEn
                      ? 'Confirm Approval'
                      : 'تأكيد الاعتماد'
                    : confirmAction.decision === 'pass'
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
                disabled={confirmSubmitting}
                onClick={closeConfirmModal}
                className="min-h-[44px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#132C3E] dark:hover:bg-[#1A3950] border border-slate-300 dark:border-[#244861] text-[#062F4A] dark:text-slate-100 text-sm font-semibold transition-colors disabled:opacity-50"
              >
                {isEn ? 'Cancel' : 'إلغاء'}
              </button>
            </div>
          )
        }
      >
        {confirmAction && (
          <div className="space-y-4">
            <div
              className={`rounded-2xl border p-4 flex items-start gap-3 ${
                confirmAction.decision === 'approved'
                  ? 'bg-[#059669]/10 border-[#059669]/35 text-[#065F46] dark:text-[#A7F3D0]'
                  : confirmAction.decision === 'pass'
                    ? 'bg-[#D9A441]/12 border-[#D9A441]/45 text-[#92400E] dark:text-[#FDE68A]'
                    : 'bg-[#DC2626]/10 border-[#DC2626]/35 text-[#7F1D1D] dark:text-[#FECACA]'
              }`}
            >
              {confirmAction.decision === 'approved' ? (
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-[#059669] dark:text-[#34D399]" />
              ) : confirmAction.decision === 'pass' ? (
                <Forward className="w-5 h-5 shrink-0 mt-0.5 text-[#B45309] dark:text-[#FBBF24]" />
              ) : (
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#DC2626] dark:text-[#F87171]" />
              )}
              <div className="space-y-1 text-sm">
                <p className="font-bold">
                  {confirmAction.decision === 'approved'
                    ? isEn
                      ? 'Are you sure you want to issue final approval for 4B?'
                      : 'هل أنت متأكد من الاعتماد النهائي لهذه السيارة لتطبيق 4B؟'
                    : confirmAction.decision === 'pass'
                      ? isEn
                        ? 'Forward this vehicle for final approval?'
                        : 'هل تريد تمرير هذا الكشف إلى المسؤول المختص للاعتماد النهائي؟'
                      : isEn
                        ? 'Are you sure you want to reject this inspection?'
                        : 'هل أنت متأكد من رفض هذا الكشف؟'}
                </p>
                <p className="text-xs opacity-90 leading-relaxed">
                  {confirmAction.decision === 'approved'
                    ? isEn
                      ? 'This approval decision is final and cannot be undone once confirmed.'
                      : 'هذا القرار نهائي ولا يمكن التراجع عنه أو رفض الكشف بعد الاعتماد.'
                    : confirmAction.decision === 'pass'
                      ? isEn
                        ? 'The inspection will be marked as reviewed by you and queued for final sign-off.'
                        : 'سيُسجَّل مرور الكشف من جهتك وسيظهر لدى مسؤول الاعتماد النهائي.'
                      : isEn
                        ? 'This rejection is permanent and cannot be undone once confirmed.'
                        : 'هذا الرفض نهائي ولن يتم التراجع عنه بعد التأكيد.'}
                </p>
              </div>
            </div>

            {confirmAction.decision === 'rejected' ? (
              <div className="space-y-1.5">
                <label
                  htmlFor="quick-reject-reason"
                  className="block text-xs font-semibold text-[#062F4A] dark:text-slate-200"
                >
                  {isEn ? 'Rejection Reason *' : 'سبب الرفض (إلزامي) *'}
                </label>
                <textarea
                  id="quick-reject-reason"
                  rows={3}
                  autoFocus
                  value={confirmNote}
                  onChange={(e) => {
                    setConfirmNote(e.target.value);
                    if (confirmError) setConfirmError('');
                  }}
                  placeholder={
                    isEn ? 'Explain why this vehicle is rejected...' : 'اكتب سبب رفض المركبة بوضوح...'
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-[#244861] bg-white dark:bg-[#081520] text-sm text-[#062F4A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#DC2626]"
                />
                {confirmError && (
                  <p className="text-xs font-semibold text-[#B71919] dark:text-[#FCA5A5]">
                    {confirmError}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                <label
                  htmlFor="quick-approve-note"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  {confirmAction.decision === 'pass'
                    ? isEn
                      ? 'Preliminary Review Note (Optional)'
                      : 'ملاحظة المراجع قبل التمرير (اختياري)'
                    : isEn
                      ? 'Optional Note'
                      : 'ملاحظة اعتماد (اختياري)'}
                </label>
                <textarea
                  id="quick-approve-note"
                  rows={2}
                  value={confirmNote}
                  onChange={(e) => setConfirmNote(e.target.value)}
                  placeholder={
                    confirmAction.decision === 'pass'
                      ? isEn
                        ? 'Optional note for final approver...'
                        : 'أضف ملاحظة اختيارية لمسؤول الاعتماد النهائي...'
                      : isEn
                        ? 'Optional reviewer note...'
                        : 'أضف ملاحظة اختيارية عند الاعتماد...'
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#244861] bg-white dark:bg-[#081520] text-sm text-[#062F4A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#059669]"
                />
                {confirmError && (
                  <p className="text-xs font-semibold text-[#B71919] dark:text-[#FCA5A5]">
                    {confirmError}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </BottomSheet>

      <InspectionDetailSheet
        inspection={selected}
        allInspections={inspections}
        partnerMap={partnerMap}
        partnerName={selected ? partnerMap.get(selected.partner_id) : undefined}
        branchName={selected?.branch_id ? branchMap.get(selected.branch_id) : undefined}
        canReview={canFinalApprove || canPassPreliminary || canReject}
        canPassPreliminary={canPassPreliminary}
        canFinalApprove={canFinalApprove}
        canReject={canReject}
        showReviewStatus
        onClose={() => setSelected(null)}
        onPreliminaryPass={onPreliminaryPass ? handlePassFromSheet : undefined}
        onReviewDecision={handleReviewFromSheet}
      />
    </div>
  );
}

