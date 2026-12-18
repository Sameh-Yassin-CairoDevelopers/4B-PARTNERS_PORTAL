import { ChevronLeft, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { InspectionDetailSheet } from '../shared/InspectionDetailSheet.tsx';
import { ReviewStatusText, VerdictText } from '../ui/StatusLabels.tsx';
import {
  formatArabicDate,
  type AdminReviewStatus,
  type Partner,
  type PartnerBranch,
  type VehicleInspection,
} from '../../types/portal.ts';

interface AdminInspectionsTabProps {
  inspections: VehicleInspection[];
  partners: Partner[];
  branches: PartnerBranch[];
  onReviewDecision: (
    inspectionId: string,
    status: Exclude<AdminReviewStatus, 'pending'>,
    note: string
  ) => Promise<void>;
}

export function AdminInspectionsTab({
  inspections,
  partners,
  branches,
  onReviewDecision,
}: AdminInspectionsTabProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AdminReviewStatus>('all');
  const [selected, setSelected] = useState<VehicleInspection | null>(null);

  const partnerMap = useMemo(() => new Map(partners.map((p) => [p.id, p.name_ar])), [partners]);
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

  const handleReview = async (
    inspectionId: string,
    status: Exclude<AdminReviewStatus, 'pending'>,
    note: string
  ) => {
    await onReviewDecision(inspectionId, status, note);
    setSelected(null);
  };

  return (
    <div className="space-y-4">
      {/* Calm hairline summary strip */}
      <div className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl grid grid-cols-4 divide-x divide-x-reverse divide-slate-200 dark:divide-[#1D3A4F]">
        <div className="px-3 py-3 text-center">
          <div className="text-lg sm:text-xl font-bold text-[#062F4A] dark:text-slate-100 tabular-nums">
            {counts.total}
          </div>
          <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">الإجمالي</div>
        </div>
        <div className="px-3 py-3 text-center">
          <div className="text-lg sm:text-xl font-bold text-[#9A6B12] dark:text-[#D9A441] tabular-nums">
            {counts.pending}
          </div>
          <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">بانتظار</div>
        </div>
        <div className="px-3 py-3 text-center">
          <div className="text-lg sm:text-xl font-bold text-[#08734A] dark:text-[#34D399] tabular-nums">
            {counts.approved}
          </div>
          <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">معتمد</div>
        </div>
        <div className="px-3 py-3 text-center">
          <div className="text-lg sm:text-xl font-bold text-[#B71919] dark:text-[#F87171] tabular-nums">
            {counts.rejected}
          </div>
          <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">مرفوض</div>
        </div>
      </div>

      {/* Search & Status select */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4.5 h-4.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث بالكود أو الشريك أو اللوحة أو الكابتن..."
            className="w-full min-h-[46px] ps-10 pe-4 rounded-xl border border-slate-200 dark:border-[#1D3A4F] bg-white dark:bg-[#0D202E] text-[#062F4A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#07558B]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | AdminReviewStatus)}
          aria-label="فلترة حالة المراجعة"
          className="sm:w-52 min-h-[46px] px-3.5 rounded-xl border border-slate-200 dark:border-[#1D3A4F] bg-white dark:bg-[#0D202E] text-[#062F4A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#07558B]"
        >
          <option value="all">جميع الحالات</option>
          <option value="pending">بانتظار المراجعة</option>
          <option value="approved">معتمدة لتطبيق 4B</option>
          <option value="rejected">مرفوضة</option>
        </select>
      </div>

      {/* Inspections list */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-8 text-center">
          <p className="text-sm font-medium text-[#062F4A] dark:text-slate-200">
            لا توجد كشوفات مطابقة للبحث أو التصفية
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl divide-y divide-slate-200 dark:divide-[#1D3A4F] overflow-hidden">
          {filtered.map((item) => {
            const pName = partnerMap.get(item.partner_id) || 'شريك';
            const bName = item.branch_id ? branchMap.get(item.branch_id) : undefined;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item)}
                className="w-full min-h-[76px] p-4 flex items-center justify-between gap-3 text-right hover:bg-slate-50 dark:hover:bg-[#132C3E] transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-[#07558B] dark:text-[#60A5FA] tabular-nums" dir="ltr">
                      {item.inspection_code}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{pName}</span>
                    {bName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{bName}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatArabicDate(item.created_at)}</span>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                    <div className="text-sm font-semibold text-[#062F4A] dark:text-slate-100 truncate">
                      {item.vehicle_make} {item.vehicle_model} ({item.vehicle_year}) — {item.plate_number}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <VerdictText verdict={item.verdict} />
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                        ·
                      </span>
                      <ReviewStatusText status={item.admin_review_status} />
                    </div>
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                    الكابتن: {item.captain_name} · <span className="tabular-nums">{item.captain_phone}</span>
                    {item.photos.length > 0 && ` · ${item.photos.length} صور`}
                  </div>
                </div>
                <ChevronLeft className="w-4.5 h-4.5 text-slate-400 shrink-0" />
              </button>
            );
          })}
        </div>
      )}

      <InspectionDetailSheet
        inspection={selected}
        partnerName={selected ? partnerMap.get(selected.partner_id) : undefined}
        branchName={selected?.branch_id ? branchMap.get(selected.branch_id) : undefined}
        canReview
        onClose={() => setSelected(null)}
        onReviewDecision={handleReview}
      />
    </div>
  );
}
