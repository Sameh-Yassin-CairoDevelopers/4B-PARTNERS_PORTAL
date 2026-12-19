import { LogOut, MapPin, Phone } from 'lucide-react';
import { PasswordChangeForm } from '../shared/PasswordChangeForm.tsx';
import { PWAInstallButton } from '../ui/PWAInstallButton.tsx';
import { ThemeSwitcher, type PortalTheme } from '../ui/ThemeSwitcher.tsx';
import type { Partner, PartnerBranch, PortalUser } from '../../types/portal.ts';

interface PartnerProfileTabProps {
  user: PortalUser;
  partner: Partner | null;
  branches: PartnerBranch[];
  theme: PortalTheme;
  onChangeTheme: (theme: PortalTheme) => void;
  onLogout: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function PartnerProfileTab({
  user,
  partner,
  branches,
  theme,
  onChangeTheme,
  onLogout,
  onNotify,
}: PartnerProfileTabProps) {
  return (
    <div className="space-y-5">
      {/* Partner summary */}
      <section className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-[#062F4A] dark:text-slate-100">
              {partner?.name_ar || user.display_name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {partner?.partner_code || user.linked_partner_code || '—'}
              {partner ? ` · ${partner.category} · ${partner.tier}` : ''}
            </p>
          </div>
          <span className="text-xs font-semibold text-[#08734A] dark:text-[#34D399]">
            {partner?.status || 'نشط'}
          </span>
        </div>

        {partner && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-200 dark:border-[#1D3A4F] text-sm">
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">مواعيد العمل</dt>
              <dd className="font-medium text-[#062F4A] dark:text-slate-200 mt-0.5">
                {partner.working_hours || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">مسؤول الحساب في 4B</dt>
              <dd className="font-medium text-[#062F4A] dark:text-slate-200 mt-0.5">
                {partner.internal_account_manager || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">الخدمات المعتمدة</dt>
              <dd className="font-medium text-[#062F4A] dark:text-slate-200 mt-0.5 leading-relaxed">
                {partner.services_offered || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">إجمالي الكشوفات</dt>
              <dd className="font-semibold text-[#062F4A] dark:text-slate-100 mt-0.5 tabular-nums">
                {partner.inspections_count}
              </dd>
            </div>
          </dl>
        )}
      </section>

      {/* Branches */}
      <section className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-[#062F4A] dark:text-slate-100 mb-3">
          الفروع المسجلة ({branches.length})
        </h2>
        {branches.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">لا توجد فروع مسجلة</p>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-[#1D3A4F]">
            {branches.map((branch) => (
              <li key={branch.id} className="py-3 first:pt-1 last:pb-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#062F4A] dark:text-slate-100">
                    {branch.branch_name}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums" dir="ltr">
                    {branch.branch_code}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>
                    {branch.governorate}
                    {branch.area ? ` — ${branch.area}` : ''}
                    {branch.address ? ` · ${branch.address}` : ''}
                  </span>
                </p>
                {branch.phone && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 tabular-nums">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span dir="ltr">{branch.phone}</span>
                    {branch.working_hours && <span>· {branch.working_hours}</span>}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Change password */}
      <section className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-4 sm:p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#062F4A] dark:text-slate-100">
          تغيير كلمة المرور
        </h2>
        <PasswordChangeForm
          userId={user.id}
          onSuccess={(msg) => onNotify('success', msg)}
          onError={(msg) => onNotify('error', msg)}
        />
      </section>

      {/* App install, theme & logout */}
      <section className="bg-white dark:bg-[#122336] border border-slate-200 dark:border-[#233E5C] rounded-2xl divide-y divide-slate-200 dark:divide-[#233E5C] overflow-hidden">
        <div className="p-4 sm:px-5 space-y-2.5">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            مظهر التطبيق (نهاري · رملي فرعوني · ليلي)
          </div>
          <ThemeSwitcher theme={theme} onChange={onChangeTheme} />
        </div>
        <PWAInstallButton variant="row" />
        <button
          type="button"
          onClick={onLogout}
          className="w-full min-h-[52px] px-4 sm:px-5 flex items-center justify-between text-sm font-semibold text-[#B71919] dark:text-[#FCA5A5] hover:bg-[#B71919]/5 dark:hover:bg-[#B71919]/15 transition-colors"
        >
          <span>تسجيل الخروج</span>
          <LogOut className="w-5 h-5" />
        </button>
      </section>
    </div>
  );
}
