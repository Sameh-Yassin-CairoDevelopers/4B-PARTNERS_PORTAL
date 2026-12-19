import { ChevronLeft, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  formatPortalDate,
  getPartnerDisplayName,
  getReviewStatusLabel,
  useI18n,
} from '../../lib/i18n.ts';
import { InspectionDetailSheet } from '../shared/InspectionDetailSheet.tsx';
import { ReviewStatusText, VerdictText } from '../ui/StatusLabels.tsx';
import type {
  AdminReviewStatus,
  Partner,
  PartnerBranch,
  VehicleInspection,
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
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AdminReviewStatus>('all');
  const [selected, setSelected] = useState<VehicleInspection | null>(null);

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

  const handleReview = async (
    inspectionId: string,
    status: Exclude<AdminReviewStatus, 'pending'>,
    note: string
  ) => {
    await onReviewDecision(inspectionId, status, note);
    setSelected(null);
  };

  return (
    <div className="space-y-4 lg:space-y-5">
      {/* Summary KPI strip */}
      <div className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl grid grid-cols-4 divide-x rtl:divide-x-reverse divide-slate-200 dark:divide-[#1D3A4F] lg:hidden">
        <div className="px-3 py-3 text-center">
          <div className="text-lg font-bold text-[#062F4A] dark:text-slate-100 tabular-nums">
            {counts.total}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {isEn ? 'Total' : 'الإجمالي'}
          </div>
        </div>
        <div className="px-3 py-3 text-center">
          <div className="text-lg font-bold text-[#9A6B12] dark:text-[#D9A441] tabular-nums">
            {counts.pending}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {isEn ? 'Pending' : 'بانتظار'}
          </div>
        </div>
        <div className="px-3 py-3 text-center">
          <div className="text-lg font-bold text-[#08734A] dark:text-[#34D399] tabular-nums">
            {counts.approved}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {isEn ? 'Approved' : 'معتمد'}
          </div>
        </div>
        <div className="px-3 py-3 text-center">
          <div className="text-lg font-bold text-[#B71919] dark:text-[#F87171] tabular-nums">
            {counts.rejected}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {isEn ? 'Rejected' : 'مرفوض'}
          </div>
        </div>
      </div>

      <div className="hidden lg:grid lg:grid-cols-4 lg:gap-4">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`text-start rounded-2xl border p-5 transition-colors bg-white dark:bg-[#0D202E] ${
            statusFilter === 'all'
              ? 'border-[#07558B] ring-1 ring-[#07558B]/20'
              : 'border-slate-200 dark:border-[#1D3A4F] hover:border-slate-300 dark:hover:border-[#244861]'
          }`}
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {isEn ? 'Total Inspections' : 'إجمالي الكشوفات'}
          </div>
          <div className="mt-2 text-3xl font-bold text-[#062F4A] dark:text-slate-100 tabular-nums">
            {counts.total}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('pending')}
          className={`text-start rounded-2xl border p-5 transition-colors bg-white dark:bg-[#0D202E] ${
            statusFilter === 'pending'
              ? 'border-[#D9A441] ring-1 ring-[#D9A441]/25'
              : 'border-slate-200 dark:border-[#1D3A4F] hover:border-slate-300 dark:hover:border-[#244861]'
          }`}
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {getReviewStatusLabel('pending', lang)}
          </div>
          <div className="mt-2 text-3xl font-bold text-[#9A6B12] dark:text-[#D9A441] tabular-nums">
            {counts.pending}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('approved')}
          className={`text-start rounded-2xl border p-5 transition-colors bg-white dark:bg-[#0D202E] ${
            statusFilter === 'approved'
              ? 'border-[#08734A] ring-1 ring-[#08734A]/25'
              : 'border-slate-200 dark:border-[#1D3A4F] hover:border-slate-300 dark:hover:border-[#244861]'
          }`}
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {getReviewStatusLabel('approved', lang)}
          </div>
          <div className="mt-2 text-3xl font-bold text-[#08734A] dark:text-[#34D399] tabular-nums">
            {counts.approved}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('rejected')}
          className={`text-start rounded-2xl border p-5 transition-colors bg-white dark:bg-[#0D202E] ${
            statusFilter === 'rejected'
              ? 'border-[#B71919] ring-1 ring-[#B71919]/25'
              : 'border-slate-200 dark:border-[#1D3A4F] hover:border-slate-300 dark:hover:border-[#244861]'
          }`}
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {getReviewStatusLabel('rejected', lang)}
          </div>
          <div className="mt-2 text-3xl font-bold text-[#B71919] dark:text-[#F87171] tabular-nums">
            {counts.rejected}
          </div>
        </button>
      </div>

      {/* Search & Status select */}
      <div className="flex flex-col lg:flex-row gap-2.5 lg:gap-3">
        <div className="relative flex-1">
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
            className="w-full min-h-[46px] ps-10 pe-4 rounded-xl border border-slate-200 dark:border-[#1D3A4F] bg-white dark:bg-[#0D202E] text-[#062F4A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#07558B]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | AdminReviewStatus)}
          aria-label={isEn ? 'Filter review status' : 'فلترة حالة المراجعة'}
          className="w-full lg:w-56 min-h-[46px] px-3.5 rounded-xl border border-slate-200 dark:border-[#1D3A4F] bg-white dark:bg-[#0D202E] text-[#062F4A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#07558B]"
        >
          <option value="all">{isEn ? 'All Statuses' : 'جميع الحالات'}</option>
          <option value="pending">{getReviewStatusLabel('pending', lang)}</option>
          <option value="approved">{getReviewStatusLabel('approved', lang)}</option>
          <option value="rejected">{getReviewStatusLabel('rejected', lang)}</option>
        </select>
      </div>

      {/* Inspections list / Desktop table */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-10 text-center">
          <p className="text-sm font-medium text-[#062F4A] dark:text-slate-200">
            {isEn ? 'No matching inspections' : 'لا توجد كشوفات مطابقة للبحث أو التصفية'}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl overflow-hidden">
          {/* Desktop table view */}
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="bg-slate-50/90 dark:bg-[#0A1924] border-b border-slate-200 dark:border-[#1D3A4F] text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-4 whitespace-nowrap">{isEn ? 'Code' : 'الكود'}</th>
                  <th className="py-3.5 px-4">{isEn ? 'Vehicle & Plate' : 'المركبة واللوحة'}</th>
                  <th className="py-3.5 px-4">{isEn ? 'Captain' : 'الكابتن'}</th>
                  <th className="py-3.5 px-4">{isEn ? 'Partner & Branch' : 'الشريك والفرع'}</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">
                    {isEn ? 'Partner Verdict' : 'رأي الشريك'}
                  </th>
                  <th className="py-3.5 px-4 whitespace-nowrap">
                    {isEn ? 'Admin Decision' : 'قرار الإدارة'}
                  </th>
                  <th className="py-3.5 px-4 whitespace-nowrap">{isEn ? 'Date' : 'التاريخ'}</th>
                  <th className="py-3.5 px-3 w-10" aria-label={isEn ? 'View' : 'عرض'} />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#1D3A4F]">
                {filtered.map((item) => {
                  const pName = partnerMap.get(item.partner_id) || (isEn ? 'Partner' : 'شريك');
                  const bName = item.branch_id ? branchMap.get(item.branch_id) : undefined;
                  return (
                    <tr
                      key={item.id}
                      onClick={() => setSelected(item)}
                      className="cursor-pointer hover:bg-slate-50 dark:hover:bg-[#132C3E] transition-colors"
                    >
                      <td className="py-3.5 px-4 text-xs font-semibold text-[#07558B] dark:text-[#60A5FA] tabular-nums whitespace-nowrap" dir="ltr">
                        {item.inspection_code}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-sm font-semibold text-[#062F4A] dark:text-slate-100">
                          {item.vehicle_make} {item.vehicle_model} ({item.vehicle_year})
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {item.plate_number}
                          {item.photos.length > 0
                            ? ` · ${item.photos.length} ${isEn ? 'photos' : 'صور'}`
                            : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-sm font-medium text-[#062F4A] dark:text-slate-200">
                          {item.captain_name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5" dir="ltr">
                          {item.captain_phone}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-sm text-[#062F4A] dark:text-slate-200">{pName}</div>
                        {bName && (
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {bName}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <VerdictText verdict={item.verdict} />
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <ReviewStatusText status={item.admin_review_status} />
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {formatPortalDate(item.created_at, lang)}
                      </td>
                      <td className="py-3.5 px-3 text-slate-400">
                        <ChevronLeft className="w-4.5 h-4.5 ltr:rotate-180" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile list view */}
          <div className="lg:hidden divide-y divide-slate-200 dark:divide-[#1D3A4F]">
            {filtered.map((item) => {
              const pName = partnerMap.get(item.partner_id) || (isEn ? 'Partner' : 'شريك');
              const bName = item.branch_id ? branchMap.get(item.branch_id) : undefined;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelected(item)}
                  className="w-full min-h-[76px] p-4 flex items-center justify-between gap-3 text-start hover:bg-slate-50 dark:hover:bg-[#132C3E] transition-colors"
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
                      <span className="tabular-nums">{formatPortalDate(item.created_at, lang)}</span>
                    </div>

                    <div className="flex flex-col gap-1">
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
                      {isEn ? 'Captain:' : 'الكابتن:'} {item.captain_name} ·{' '}
                      <span className="tabular-nums" dir="ltr">{item.captain_phone}</span>
                      {item.photos.length > 0 &&
                        ` · ${item.photos.length} ${isEn ? 'photos' : 'صور'}`}
                    </div>
                  </div>
                  <ChevronLeft className="w-4.5 h-4.5 text-slate-400 shrink-0 ltr:rotate-180" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      <InspectionDetailSheet
        inspection={selected}
        allInspections={inspections}
        partnerMap={partnerMap}
        partnerName={selected ? partnerMap.get(selected.partner_id) : undefined}
        branchName={selected?.branch_id ? branchMap.get(selected.branch_id) : undefined}
        canReview
        showReviewStatus
        onClose={() => setSelected(null)}
        onReviewDecision={handleReview}
      />
    </div>
  );
}
