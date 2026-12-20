import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Eye,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatPortalDate, useI18n } from '../../lib/i18n.ts';
import type {
  InspectionVerdict,
  PartnerBranch,
  VehicleInspection,
} from '../../types/portal.ts';
import { InspectionDetailSheet } from '../shared/InspectionDetailSheet.tsx';
import { VerdictText } from '../ui/StatusLabels.tsx';

interface MyInspectionsTabProps {
  inspections: VehicleInspection[];
  branches: PartnerBranch[];
  partnerName: string;
}

type VerdictFilter = 'all' | InspectionVerdict;

export function MyInspectionsTab({
  inspections,
  branches,
  partnerName,
}: MyInspectionsTabProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const [query, setQuery] = useState('');
  const [verdictFilter, setVerdictFilter] = useState<VerdictFilter>('all');
  const [selected, setSelected] = useState<VehicleInspection | null>(null);

  const branchMap = useMemo(
    () => new Map(branches.map((b) => [b.id, b.branch_name])),
    [branches]
  );

  const counts = useMemo(() => {
    let fit = 0;
    let conditional = 0;
    let unfit = 0;
    for (const item of inspections) {
      if (item.verdict === 'fit') fit += 1;
      else if (item.verdict === 'conditional') conditional += 1;
      else unfit += 1;
    }
    return { all: inspections.length, fit, conditional, unfit };
  }, [inspections]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inspections.filter((item) => {
      if (verdictFilter !== 'all' && item.verdict !== verdictFilter) return false;
      if (!q) return true;
      return [
        item.inspection_code,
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
  }, [inspections, query, verdictFilter]);

  const filterChips: {
    id: VerdictFilter;
    label: string;
    count: number;
    accent: string;
    soft: string;
    border: string;
  }[] = [
    {
      id: 'all',
      label: isEn ? 'All' : 'الكل',
      count: counts.all,
      accent: 'var(--app-primary)',
      soft: 'var(--app-primary-soft)',
      border: 'var(--app-primary-border)',
    },
    {
      id: 'fit',
      label: isEn ? 'Fit' : 'لائقة',
      count: counts.fit,
      accent: 'var(--app-success-text)',
      soft: 'var(--app-success-soft)',
      border: 'var(--app-success-border)',
    },
    {
      id: 'conditional',
      label: isEn ? 'Cond.' : 'بشروط',
      count: counts.conditional,
      accent: 'var(--app-warning-text)',
      soft: 'var(--app-warning-soft)',
      border: 'var(--app-warning-border)',
    },
    {
      id: 'unfit',
      label: isEn ? 'Unfit' : 'غير لائقة',
      count: counts.unfit,
      accent: 'var(--app-danger-text)',
      soft: 'var(--app-danger-soft)',
      border: 'var(--app-danger-border)',
    },
  ];

  return (
    <div className="space-y-3">
      {/* Compact themed summary & integrated search */}
      <section className="app-card rounded-2xl p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 min-w-0">
            <span
              className="w-8 h-8 rounded-xl inline-flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--app-primary-soft)',
                color: 'var(--app-primary)',
              }}
            >
              <ClipboardList className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div
                className="text-xs font-bold leading-tight truncate"
                style={{ color: 'var(--app-heading)' }}
              >
                {isEn ? 'Submitted Reports' : 'الكشوفات المرسلة'}
              </div>
              <div
                className="text-[11px] leading-tight tabular-nums"
                style={{ color: 'var(--app-muted)' }}
              >
                {isEn
                  ? `${filtered.length} of ${inspections.length} shown`
                  : `عرض ${filtered.length} من ${inspections.length}`}
              </div>
            </div>
          </div>

          <span
            className="text-lg font-bold tabular-nums px-2.5 py-0.5 rounded-xl"
            style={{
              backgroundColor: 'var(--app-surface-2)',
              color: 'var(--app-heading)',
            }}
          >
            {inspections.length}
          </span>
        </div>

        {/* Search box */}
        <div className="relative">
          <Search
            className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
            style={{ color: 'var(--app-muted)' }}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isEn
                ? 'Search by code, plate, or captain...'
                : 'ابحث بكود الكشف أو اللوحة أو الكابتن...'
            }
            className="app-input w-full min-h-[42px] ps-9 pe-9 rounded-xl text-sm"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={isEn ? 'Clear search' : 'مسح البحث'}
              className="absolute inset-y-0 end-0 w-9 inline-flex items-center justify-center rounded-xl transition-opacity hover:opacity-100 opacity-70"
              style={{ color: 'var(--app-muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Compact mobile verdict filter strip */}
        <div className="grid grid-cols-4 gap-1.5">
          {filterChips.map((chip) => {
            const active = verdictFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setVerdictFilter(chip.id)}
                aria-pressed={active}
                className="min-h-[36px] px-1.5 rounded-xl border text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-all active:scale-[0.97] whitespace-nowrap truncate"
                style={
                  active
                    ? {
                        backgroundColor: chip.soft,
                        borderColor: chip.border,
                        color: chip.accent,
                      }
                    : {
                        backgroundColor: 'var(--app-input-bg)',
                        borderColor: 'var(--app-border)',
                        color: 'var(--app-muted)',
                      }
                }
              >
                <span className="truncate">{chip.label}</span>
                <span className="tabular-nums opacity-85">{chip.count}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Cards list */}
      {filtered.length === 0 ? (
        <div className="app-card rounded-2xl p-8 text-center space-y-2">
          <span
            className="w-11 h-11 rounded-2xl mx-auto inline-flex items-center justify-center"
            style={{
              backgroundColor: 'var(--app-surface-2)',
              color: 'var(--app-muted)',
            }}
          >
            {verdictFilter === 'unfit' ? (
              <XCircle className="w-5 h-5" />
            ) : verdictFilter === 'conditional' ? (
              <AlertTriangle className="w-5 h-5" />
            ) : verdictFilter === 'fit' ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : (
              <ClipboardList className="w-5 h-5" />
            )}
          </span>
          <p className="text-sm font-bold" style={{ color: 'var(--app-heading)' }}>
            {query || verdictFilter !== 'all'
              ? isEn
                ? 'No matching inspections'
                : 'لا توجد نتائج مطابقة'
              : isEn
                ? 'No inspections submitted yet'
                : 'لم يتم إرسال أي كشوفات بعد'}
          </p>
          {(query || verdictFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setVerdictFilter('all');
              }}
              className="text-xs font-semibold hover:underline min-h-[32px] px-2"
              style={{ color: 'var(--app-primary)' }}
            >
              {isEn ? 'Reset filters' : 'إعادة تعيين التصفية'}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => {
            const isFit = item.verdict === 'fit';
            const isUnfit = item.verdict === 'unfit';
            const borderColor = isFit
              ? 'var(--app-success-border)'
              : isUnfit
                ? 'var(--app-danger-border)'
                : 'var(--app-warning-border)';
            const archClass = isFit
              ? 'eye-arch-approved'
              : isUnfit
                ? 'eye-arch-rejected'
                : 'eye-arch-passed';
            const cardShadowClass = isFit
              ? 'card-arc-approved'
              : isUnfit
                ? 'card-arc-rejected'
                : 'card-arc-passed';

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item)}
                className={`group row-card-interactive app-card ${cardShadowClass} w-full rounded-2xl flex items-stretch justify-between text-start overflow-hidden active:scale-[0.99]`}
                style={{ borderColor }}
              >
                <div className="min-w-0 flex-1 px-3.5 py-3 space-y-1.5">
                  <div
                    className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px]"
                    style={{ color: 'var(--app-muted)' }}
                  >
                    <span
                      className="font-bold tabular-nums"
                      style={{ color: 'var(--app-primary)' }}
                      dir="ltr"
                    >
                      {item.inspection_code}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {formatPortalDate(item.created_at, lang)}
                    </span>
                  </div>

                  <div
                    className="text-[13.5px] font-bold leading-snug truncate"
                    style={{ color: 'var(--app-heading)' }}
                  >
                    {item.vehicle_make} {item.vehicle_model}{' '}
                    <span
                      className="font-semibold text-xs tabular-nums"
                      style={{ color: 'var(--app-muted)' }}
                    >
                      ({item.vehicle_year})
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px]">
                    <span
                      className="font-semibold truncate max-w-[140px]"
                      style={{ color: 'var(--app-text)' }}
                    >
                      {item.plate_number}
                    </span>
                    <span aria-hidden="true" style={{ color: 'var(--app-muted-2)' }}>
                      ·
                    </span>
                    <span
                      className="font-medium truncate max-w-[120px]"
                      style={{ color: 'var(--app-muted)' }}
                    >
                      {item.captain_name}
                    </span>
                  </div>

                  <div className="pt-0.5 flex items-center gap-2">
                    <VerdictText verdict={item.verdict} />
                    {item.photos.length > 0 && (
                      <>
                        <span aria-hidden="true" style={{ color: 'var(--app-muted-2)' }}>
                          ·
                        </span>
                        <span
                          className="text-[11px] font-medium tabular-nums"
                          style={{ color: 'var(--app-muted)' }}
                        >
                          {isEn
                            ? `${item.photos.length} photos`
                            : `${item.photos.length} صور`}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Mobile curved side arch view indicator matching Admin language */}
                <div
                  className={`eye-arch-btn ${archClass} w-[68px] shrink-0 flex flex-col items-center justify-center gap-1 rounded-s-full my-1.5 me-0`}
                  aria-hidden="true"
                >
                  <Eye className="w-4.5 h-4.5" />
                  <span className="text-[10px] font-bold leading-none">
                    {isEn ? 'View' : 'عرض'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <InspectionDetailSheet
        inspection={selected}
        partnerName={partnerName}
        branchName={selected?.branch_id ? branchMap.get(selected.branch_id) : undefined}
        showReviewStatus={false}
        mobileFrame
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
