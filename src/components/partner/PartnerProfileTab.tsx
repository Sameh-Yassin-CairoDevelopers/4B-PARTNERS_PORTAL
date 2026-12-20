import { CheckCircle2, Circle, Lock, LogOut, MapPin, Phone } from 'lucide-react';
import {
  getPartnerCategoryLabel,
  getPartnerDisplayName,
  getPartnerStatusLabel,
  getPartnerTierLabel,
  useI18n,
} from '../../lib/i18n.ts';
import type { Partner, PartnerBranch, PortalUser } from '../../types/portal.ts';
import { PasswordChangeForm } from '../shared/PasswordChangeForm.tsx';
import { LanguageToggle } from '../ui/LanguageToggle.tsx';
import { PWAInstallButton } from '../ui/PWAInstallButton.tsx';
import { ThemeSwitcher, type PortalTheme } from '../ui/ThemeSwitcher.tsx';

interface PartnerProfileTabProps {
  user: PortalUser;
  partner: Partner | null;
  branches: PartnerBranch[];
  selectedBranchId: string;
  canViewProfile?: boolean;
  canSwitchBranch?: boolean;
  onSelectBranch: (branchId: string) => void;
  theme: PortalTheme;
  onChangeTheme: (theme: PortalTheme) => void;
  onLogout: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function PartnerProfileTab({
  user,
  partner,
  branches,
  selectedBranchId,
  canViewProfile = true,
  canSwitchBranch = true,
  onSelectBranch,
  theme,
  onChangeTheme,
  onLogout,
  onNotify,
}: PartnerProfileTabProps) {
  const { lang } = useI18n();
  const partnerTitle = getPartnerDisplayName(partner, lang, user.display_name);

  return (
    <div className="space-y-3.5">
      {/* Partner summary */}
      <section className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[#062F4A] dark:text-slate-100">
              {partnerTitle}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {partner?.partner_code || user.linked_partner_code || '—'}
              {partner
                ? ` · ${getPartnerCategoryLabel(partner.category, lang)} · ${getPartnerTierLabel(partner.tier, lang)}`
                : ''}
            </p>
          </div>
          <span className="text-[11px] font-semibold text-[#08734A] dark:text-[#34D399]">
            {partner ? getPartnerStatusLabel(partner.status, lang) : lang === 'ar' ? 'نشط' : 'Active'}
          </span>
        </div>

        {partner && canViewProfile && (
          <dl className="grid grid-cols-2 gap-2.5 pt-2.5 border-t border-slate-200 dark:border-[#1D3A4F] text-xs">
            <div>
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'ar' ? 'مواعيد العمل' : 'Working Hours'}
              </dt>
              <dd className="font-medium text-[#062F4A] dark:text-slate-200 mt-0.5">
                {partner.working_hours || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'ar' ? 'مسؤول الحساب' : 'Account Manager'}
              </dt>
              <dd className="font-medium text-[#062F4A] dark:text-slate-200 mt-0.5">
                {partner.internal_account_manager || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'ar' ? 'الخدمات المعتمدة' : 'Services'}
              </dt>
              <dd className="font-medium text-[#062F4A] dark:text-slate-200 mt-0.5 leading-relaxed">
                {partner.services_offered || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'ar' ? 'إجمالي الكشوفات' : 'Total Inspections'}
              </dt>
              <dd className="font-semibold text-[#062F4A] dark:text-slate-100 mt-0.5 tabular-nums">
                {partner.inspections_count}
              </dd>
            </div>
          </dl>
        )}
      </section>

      {/* Branches — selectable working branch */}
      <section className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold text-[#062F4A] dark:text-slate-100">
            {lang === 'ar' ? `فرع العمل (${branches.length})` : `Working Branch (${branches.length})`}
          </h2>
          {branches.length > 1 && (
            <span className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
              {!canSwitchBranch && <Lock className="w-3 h-3" />}
              <span>
                {canSwitchBranch
                  ? lang === 'ar'
                    ? 'اختر فرع الفحص'
                    : 'Tap to switch'
                  : lang === 'ar'
                    ? 'تبديل الفرع مقيد من الإدارة'
                    : 'Branch locked by admin'}
              </span>
            </span>
          )}
        </div>
        {branches.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'ar' ? 'لا توجد فروع مسجلة' : 'No registered branches'}
          </p>
        ) : (
          <ul className="space-y-2">
            {branches.map((branch) => {
              const isSelected = branch.id === selectedBranchId;
              return (
                <li key={branch.id}>
                  <button
                    type="button"
                    disabled={!branch.is_active || !canSwitchBranch}
                    onClick={() => canSwitchBranch && onSelectBranch(branch.id)}
                    className={`w-full text-start rounded-xl border p-2.5 transition-colors flex items-start gap-2.5 disabled:opacity-70 ${
                      isSelected
                        ? 'card-completed'
                        : 'border-slate-200 dark:border-[#1D3A4F] bg-[#F8FAFC] dark:bg-[#081520] hover:bg-slate-100 dark:hover:bg-[#132C3E]'
                    }`}
                  >
                    {isSelected ? (
                      <CheckCircle2 className="w-4 h-4 text-[#1F8B55] dark:text-[#34D399] shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#062F4A] dark:text-slate-100 truncate">
                          {branch.branch_name}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0" dir="ltr">
                          {branch.branch_code}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate">
                          {branch.governorate}
                          {branch.area ? ` — ${branch.area}` : ''}
                          {branch.address ? ` · ${branch.address}` : ''}
                        </span>
                      </p>
                      {branch.phone && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 tabular-nums">
                          <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                          <span dir="ltr">{branch.phone}</span>
                          {branch.working_hours && <span>· {branch.working_hours}</span>}
                        </p>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Change password */}
      <section className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-3.5 space-y-2.5">
        <h2 className="text-xs font-bold text-[#062F4A] dark:text-slate-100">
          {lang === 'ar' ? 'تغيير كلمة المرور' : 'Change Password'}
        </h2>
        <PasswordChangeForm
          userId={user.id}
          onSuccess={(msg) => onNotify('success', msg)}
          onError={(msg) => onNotify('error', msg)}
        />
      </section>

      {/* Language, theme, install & logout */}
      <section className="bg-white dark:bg-[#122336] border border-slate-200 dark:border-[#233E5C] rounded-2xl divide-y divide-slate-200 dark:divide-[#233E5C] overflow-hidden">
        <div className="p-3.5 space-y-2">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {lang === 'ar' ? 'اللغة' : 'Language'}
          </div>
          <LanguageToggle variant="segmented" />
        </div>
        <div className="p-3.5 space-y-2">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {lang === 'ar' ? 'المظهر' : 'Theme'}
          </div>
          <ThemeSwitcher theme={theme} onChange={onChangeTheme} />
        </div>
        <PWAInstallButton variant="row" />
        <button
          type="button"
          onClick={onLogout}
          className="w-full min-h-[46px] px-3.5 flex items-center justify-between text-xs sm:text-sm font-semibold text-[#B71919] dark:text-[#FCA5A5] hover:bg-[#B71919]/5 dark:hover:bg-[#B71919]/15 transition-colors"
        >
          <span>{lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}</span>
          <LogOut className="w-4.5 h-4.5" />
        </button>
      </section>
    </div>
  );
}
