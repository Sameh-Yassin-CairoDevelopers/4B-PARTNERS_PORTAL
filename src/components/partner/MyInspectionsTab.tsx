import { ChevronLeft, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatPortalDate, useI18n } from '../../lib/i18n.ts';
import type { PartnerBranch, VehicleInspection } from '../../types/portal.ts';
import { InspectionDetailSheet } from '../shared/InspectionDetailSheet.tsx';
import { VerdictText } from '../ui/StatusLabels.tsx';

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
  const { lang } = useI18n();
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
    <div className="space-y-3">
      <div className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#062F4A] dark:text-slate-100 tabular-nums">
        {lang === 'ar'
          ? `إجمالي الكشوفات المرسلة: ${inspections.length}`
          : `Total Submitted Inspections: ${inspections.length}`}
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={
            lang === 'ar'
              ? 'ابحث بكود الكشف أو اللوحة أو الكابتن...'
              : 'Search by code, plate, or captain...'
          }
          className="w-full min-h-[42px] ps-9 pe-3.5 rounded-xl border border-slate-200 dark:border-[#1D3A4F] bg-white dark:bg-[#0D202E] text-sm text-[#062F4A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#07558B]"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-6 text-center">
          <p className="text-xs font-medium text-[#062F4A] dark:text-slate-200">
            {query
              ? lang === 'ar'
                ? 'لا توجد نتائج مطابقة للبحث'
                : 'No matching results'
              : lang === 'ar'
                ? 'لم يتم إرسال أي كشوفات بعد'
                : 'No inspections submitted yet'}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl divide-y divide-slate-200 dark:divide-[#1D3A4F] overflow-hidden">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelected(item)}
              className="w-full min-h-[64px] px-3.5 py-3 flex items-center justify-between gap-2.5 text-start hover:bg-slate-50 dark:hover:bg-[#132C3E] transition-colors"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-[#07558B] dark:text-[#60A5FA] tabular-nums" dir="ltr">
                    {item.inspection_code}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{formatPortalDate(item.created_at, lang)}</span>
                </div>
                <div className="text-xs sm:text-sm font-semibold text-[#062F4A] dark:text-slate-100 truncate">
                  {item.vehicle_make} {item.vehicle_model} — {item.plate_number}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                  <span className="text-slate-600 dark:text-slate-300">{item.captain_name}</span>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                    ·
                  </span>
                  <VerdictText verdict={item.verdict} />
                </div>
              </div>
              <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0 ltr:rotate-180" />
            </button>
          ))}
        </div>
      )}

      <InspectionDetailSheet
        inspection={selected}
        partnerName={partnerName}
        branchName={selected?.branch_id ? branchMap.get(selected.branch_id) : undefined}
        showReviewStatus={false}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
