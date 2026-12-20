import {
  Building2,
  Camera,
  CheckCircle2,
  ClipboardPlus,
  History,
  LogIn,
  LogOut,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  ACTIVITY_ACTION_LABELS,
  buildMergedTimeline,
  readActivityLogs,
  type ActivityActionType,
  type ActivityCategory,
  type ActivityLogEntry,
} from '../../lib/activityLog.ts';
import {
  formatPortalDateTime,
  getActivityActionLabel,
  getPartnerDisplayName,
  getRoleLabel,
  useI18n,
} from '../../lib/i18n.ts';
import type { Partner, VehicleInspection } from '../../types/portal.ts';
import { CurvedTabBar } from '../ui/CurvedTabBar.tsx';

interface AdminActivityLogTabProps {
  inspections: VehicleInspection[];
  partners: Partner[];
}

function getActionMeta(action: ActivityActionType) {
  switch (action) {
    case 'inspection_approved':
      return {
        icon: CheckCircle2,
        tone: 'text-[#1F8B55] bg-[#E6F6EE] dark:text-[#34D399] dark:bg-[#1F8B55]/20',
      };
    case 'inspection_rejected':
      return {
        icon: XCircle,
        tone: 'text-[#B5302F] bg-[#FCEAEA] dark:text-[#FCA5A5] dark:bg-[#B5302F]/25',
      };
    case 'inspection_created':
      return {
        icon: ClipboardPlus,
        tone: 'text-[#30649C] bg-[#EAF1F8] dark:text-[#7BB4F5] dark:bg-[#30649C]/25',
      };
    case 'photo_added':
      return {
        icon: Camera,
        tone: 'text-[#30649C] bg-[#EAF1F8] dark:text-[#7BB4F5] dark:bg-[#30649C]/25',
      };
    case 'photo_removed':
      return {
        icon: Trash2,
        tone: 'text-[#A86A00] bg-[#FFF6E5] dark:text-[#FBBF24] dark:bg-[#A86A00]/25',
      };
    case 'login':
      return {
        icon: LogIn,
        tone: 'text-[#1F8B55] bg-[#E6F6EE] dark:text-[#34D399] dark:bg-[#1F8B55]/20',
      };
    case 'logout':
      return {
        icon: LogOut,
        tone: 'text-slate-600 bg-slate-100 dark:text-slate-300 dark:bg-slate-700/40',
      };
    case 'user_created':
    case 'user_updated':
    case 'password_changed':
      return {
        icon: ShieldCheck,
        tone: 'text-[#28557F] bg-[#EAF1F8] dark:text-[#7BB4F5] dark:bg-[#30649C]/25',
      };
    default:
      return {
        icon: Users,
        tone: 'text-[#28557F] bg-[#EAF1F8] dark:text-[#7BB4F5] dark:bg-[#30649C]/25',
      };
  }
}

export function AdminActivityLogTab({ inspections, partners }: AdminActivityLogTabProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const [localLogs, setLocalLogs] = useState<ActivityLogEntry[]>(() => readActivityLogs());
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | ActivityCategory>('all');

  useEffect(() => {
    const sync = () => setLocalLogs(readActivityLogs());
    window.addEventListener('4b-activity-updated', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('4b-activity-updated', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const partnerMap = useMemo(
    () => new Map(partners.map((p) => [p.id, getPartnerDisplayName(p, lang, p.name_ar)])),
    [partners, lang]
  );

  const timeline = useMemo(
    () => buildMergedTimeline(localLogs, inspections, partnerMap),
    [localLogs, inspections, partnerMap]
  );

  const counts = useMemo(() => {
    let inspectionsCount = 0;
    let reviewsCount = 0;
    let partnersCount = 0;
    let accountsCount = 0;
    for (const row of timeline) {
      if (row.category === 'inspections') inspectionsCount += 1;
      else if (row.category === 'reviews') reviewsCount += 1;
      else if (row.category === 'partners') partnersCount += 1;
      else if (row.category === 'accounts') accountsCount += 1;
    }
    return {
      total: timeline.length,
      inspections: inspectionsCount,
      reviews: reviewsCount,
      partners: partnersCount,
      accounts: accountsCount,
    };
  }, [timeline]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return timeline.filter((row) => {
      if (category !== 'all' && row.category !== category) return false;
      if (!q) return true;
      return [
        row.summary,
        row.details,
        row.actor_name,
        row.inspection_code,
        row.plate_number,
        row.captain_name,
        row.captain_phone,
        ACTIVITY_ACTION_LABELS[row.action],
        getActivityActionLabel(row.action, ACTIVITY_ACTION_LABELS[row.action], lang),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [timeline, category, query, lang]);

  return (
    <div className="space-y-4 lg:space-y-5">
      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-[#122336] border border-slate-200 dark:border-[#233E5C] rounded-2xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isEn ? 'Total Events' : 'إجمالي الأحداث'}
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#0E1A2B] dark:text-slate-100 tabular-nums">
            {counts.total}
          </div>
        </div>
        <div className="bg-white dark:bg-[#122336] border border-slate-200 dark:border-[#233E5C] rounded-2xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isEn ? 'Inspections & Photos' : 'كشوفات وصور'}
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#30649C] dark:text-[#7BB4F5] tabular-nums">
            {counts.inspections}
          </div>
        </div>
        <div className="bg-white dark:bg-[#122336] border border-slate-200 dark:border-[#233E5C] rounded-2xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isEn ? 'Approvals & Rejections' : 'اعتماد ورفض'}
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#1F8B55] dark:text-[#34D399] tabular-nums">
            {counts.reviews}
          </div>
        </div>
        <div className="bg-white dark:bg-[#122336] border border-slate-200 dark:border-[#233E5C] rounded-2xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isEn ? 'Partners & Branches' : 'الشركاء والفروع'}
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#A86A00] dark:text-[#FBBF24] tabular-nums">
            {counts.partners}
          </div>
        </div>
      </div>

      {/* Filters: Search + Curved Category Tab Bar */}
      <div className="flex flex-col xl:flex-row xl:items-end gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4.5 h-4.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isEn
                ? 'Search by user, code, plate, or event...'
                : 'ابحث بالموظف أو الكود أو رقم اللوحة أو الحدث...'
            }
            className="w-full h-[50px] ps-10 pe-4 rounded-2xl border border-slate-200 dark:border-[#233E5C] bg-white dark:bg-[#122336] text-[#0E1A2B] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#30649C]"
          />
        </div>
        <CurvedTabBar
          maxWidthClass="w-full xl:w-[560px] shrink-0"
          ariaLabel={isEn ? 'Filter event type' : 'تصفية نوع الحدث'}
          activeId={category}
          onSelect={(id) => setCategory(id as 'all' | ActivityCategory)}
          items={[
            {
              id: 'all',
              label: isEn ? 'All' : 'الكل',
              icon: History,
              count: counts.total,
            },
            {
              id: 'inspections',
              label: isEn ? 'Inspect' : 'الكشوفات',
              icon: ClipboardPlus,
              count: counts.inspections,
            },
            {
              id: 'reviews',
              label: isEn ? 'Reviews' : 'الاعتماد',
              icon: CheckCircle2,
              count: counts.reviews,
            },
            {
              id: 'partners',
              label: isEn ? 'Partners' : 'الشركاء',
              icon: Building2,
              count: counts.partners,
            },
            {
              id: 'accounts',
              label: isEn ? 'Accounts' : 'الحسابات',
              icon: Users,
              count: counts.accounts,
            },
          ]}
        />
      </div>

      {/* Timeline */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#122336] border-[1.5px] border-slate-200 dark:border-[#233E5C] rounded-2xl p-10 text-center space-y-2">
          <History className="w-7 h-7 mx-auto text-slate-400" />
          <p className="text-sm font-medium text-[#0E1A2B] dark:text-slate-200">
            {isEn ? 'No matching events' : 'لا توجد أحداث مسجلة مطابقة للبحث'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => {
            const { icon: Icon, tone } = getActionMeta(item.action);
            return (
              <article
                key={item.id}
                className="row-card-interactive bg-white dark:bg-[#122336] border-[1.5px] border-[#0D9488]/30 dark:border-[#233E5C] rounded-2xl p-4 lg:px-5 flex items-start gap-3.5"
              >
                <span
                  className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 mt-0.5 ${tone}`}
                >
                  <Icon className="w-4.5 h-4.5" />
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="text-xs font-bold text-[#30649C] dark:text-[#7BB4F5]">
                        {getActivityActionLabel(item.action, ACTIVITY_ACTION_LABELS[item.action], lang)}
                      </span>
                      {item.inspection_code && (
                        <span
                          className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums"
                          dir="ltr"
                        >
                          {item.inspection_code}
                        </span>
                      )}
                      {item.plate_number && (
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          · {item.plate_number}
                        </span>
                      )}
                    </div>
                    <time className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      {formatPortalDateTime(item.timestamp, lang)}
                    </time>
                  </div>

                  <p className="text-sm font-medium text-[#0E1A2B] dark:text-slate-100 leading-snug">
                    {item.summary}
                  </p>

                  {item.details && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {item.details}
                    </p>
                  )}

                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isEn ? 'By:' : 'بواسطة:'}{' '}
                    <span className="font-semibold text-[#0E1A2B] dark:text-slate-200">
                      {item.actor_name}
                    </span>
                    {item.actor_role ? ` · ${getRoleLabel(item.actor_role, lang)}` : ''}
                    {item.captain_name ? ` · ${isEn ? 'Captain:' : 'الكابتن:'} ${item.captain_name}` : ''}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
