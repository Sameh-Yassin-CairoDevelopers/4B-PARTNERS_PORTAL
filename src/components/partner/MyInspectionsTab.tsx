import { ChevronLeft, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { InspectionDetailSheet } from '../shared/InspectionDetailSheet.tsx';
import { ReviewStatusText, VerdictText } from '../ui/StatusLabels.tsx';
import {
  formatArabicDate,
  type PartnerBranch,
  type VehicleInspection,
} from '../../types/portal.ts';

interface MyInspectionsTabProps {
  inspections: VehicleInspection[];
  branches: PartnerBranch[];
  partnerName: string;
}

export function MyInspectionsTab({
  inspections,
  branches,
  partnerName,
}: MyInspectionsTabProps) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<VehicleInspection | null>(null);

  const branchMap = useMemo(
    () => new Map(branches.map((b) => [b.id, b.branch_name])),
    [branches]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return inspections;
    return inspections.filter((item) =>
      [
        item.inspection_code,
        item.captain_name,
        item.captain_phone,
        item.plate_number,
        item.vehicle_make,
        item.vehicle_model,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [inspections, query]);

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="w-4.5 h-4.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ابحث بكود الكشف أو اللوحة أو الكابتن..."
          className="w-full min-h-[46px] ps-10 pe-4 rounded-xl border border-slate-200 dark:border-[#1D3A4F] bg-white dark:bg-[#0D202E] text-[#062F4A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#07558B]"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-8 text-center">
          <p className="text-sm font-medium text-[#062F4A] dark:text-slate-200">
            {query ? 'لا توجد نتائج مطابقة للبحث' : 'لم يتم إرسال أي كشوفات بعد'}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl divide-y divide-slate-200 dark:divide-[#1D3A4F] overflow-hidden">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelected(item)}
              className="w-full min-h-[72px] p-4 flex items-center justify-between gap-3 text-right hover:bg-slate-50 dark:hover:bg-[#132C3E] transition-colors"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-[#07558B] dark:text-[#60A5FA] tabular-nums" dir="ltr">
                    {item.inspection_code}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{formatArabicDate(item.created_at)}</span>
                </div>
                <div className="text-sm font-semibold text-[#062F4A] dark:text-slate-100 truncate">
                  {item.vehicle_make} {item.vehicle_model} — {item.plate_number}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  <span className="text-slate-600 dark:text-slate-300">{item.captain_name}</span>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                    ·
                  </span>
                  <VerdictText verdict={item.verdict} />
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                    ·
                  </span>
                  <ReviewStatusText status={item.admin_review_status} />
                </div>
                {item.admin_review_status === 'rejected' && item.admin_review_note && (
                  <p className="text-xs text-[#B71919] dark:text-[#FCA5A5] truncate">
                    سبب الرفض: {item.admin_review_note}
                  </p>
                )}
              </div>
              <ChevronLeft className="w-4.5 h-4.5 text-slate-400 shrink-0" />
            </button>
          ))}
        </div>
      )}

      <InspectionDetailSheet
        inspection={selected}
        partnerName={partnerName}
        branchName={selected?.branch_id ? branchMap.get(selected.branch_id) : undefined}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
