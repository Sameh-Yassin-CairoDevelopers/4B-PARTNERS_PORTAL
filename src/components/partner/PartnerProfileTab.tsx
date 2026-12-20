import {
  Building2,
  CheckCircle2,
  Circle,
  Clock,
  ClipboardCheck,
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  Phone,
  UserCheck,
  Wrench,
} from 'lucide-react';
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
  const isEn = lang === 'en';
  const partnerTitle = getPartnerDisplayName(partner, lang, user.display_name);
  const initialLetter = partnerTitle.trim().charAt(0) || '4B';

  return (
    <div className="space-y-3.5">
      {/* Partner identity hero card */}
      <section className="app-card rounded-3xl p-4 space-y-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-12 h-12 rounded-2xl inline-flex items-center justify-center text-base font-bold shrink-0 border"
              style={{
                backgroundColor: 'var(--app-primary-soft)',
                borderColor: 'var(--app-primary-border)',
                color: 'var(--app-primary)',
              }}
              aria-hidden="true"
            >
              {initialLetter.length <= 2 ? initialLetter : <Building2 className="w-5.5 h-5.5" />}
            </span>
            <div className="min-w-0">
              <h2
                className="text-[15px] font-bold leading-snug truncate"
                style={{ color: 'var(--app-heading)' }}
              >
                {partnerTitle}
              </h2>
              <p
                className="text-[11px] mt-0.5 tabular-nums truncate"
                style={{ color: 'var(--app-muted)' }}
              >
                <span dir="ltr">{partner?.partner_code || user.linked_partner_code || '—'}</span>
                {partner
                  ? ` · ${getPartnerCategoryLabel(partner.category, lang)} · ${getPartnerTierLabel(partner.tier, lang)}`
                  : ''}
              </p>
            </div>
          </div>

          <span
            className="text-[11px] font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1 pt-0.5"
            style={{ color: 'var(--app-success-text)' }}
          >
            <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--app-success)' }} />
            <span>
              {partner
                ? getPartnerStatusLabel(partner.status, lang)
                : isEn
                  ? 'Active'
                  : 'نشط'}
            </span>
          </span>
        </div>

        {partner && canViewProfile && (
          <dl
            className="grid grid-cols-2 gap-2 pt-3 border-t text-xs"
            style={{ borderColor: 'var(--app-border)' }}
          >
            <div className="app-card-subtle rounded-2xl px-3 py-2.5 space-y-1">
              <dt
                className="text-[11px] inline-flex items-center gap-1"
                style={{ color: 'var(--app-muted)' }}
              >
                <Clock className="w-3 h-3 shrink-0" />
                <span>{isEn ? 'Working Hours' : 'مواعيد العمل'}</span>
              </dt>
              <dd
                className="font-semibold leading-snug truncate"
                style={{ color: 'var(--app-heading)' }}
              >
                {partner.working_hours || '—'}
              </dd>
            </div>

            <div className="app-card-subtle rounded-2xl px-3 py-2.5 space-y-1">
              <dt
                className="text-[11px] inline-flex items-center gap-1"
                style={{ color: 'var(--app-muted)' }}
              >
                <UserCheck className="w-3 h-3 shrink-0" />
                <span>{isEn ? 'Account Manager' : 'مسؤول الحساب'}</span>
              </dt>
              <dd
                className="font-semibold leading-snug truncate"
                style={{ color: 'var(--app-heading)' }}
              >
                {partner.internal_account_manager || '—'}
              </dd>
            </div>

            <div className="app-card-subtle rounded-2xl px-3 py-2.5 space-y-1">
              <dt
                className="text-[11px] inline-flex items-center gap-1"
                style={{ color: 'var(--app-muted)' }}
              >
                <Wrench className="w-3 h-3 shrink-0" />
                <span>{isEn ? 'Services' : 'الخدمات المعتمدة'}</span>
              </dt>
              <dd
                className="font-medium leading-snug line-clamp-2"
                style={{ color: 'var(--app-text)' }}
              >
                {partner.services_offered || '—'}
              </dd>
            </div>

            <div className="app-card-subtle rounded-2xl px-3 py-2.5 space-y-1">
              <dt
                className="text-[11px] inline-flex items-center gap-1"
                style={{ color: 'var(--app-muted)' }}
              >
                <ClipboardCheck className="w-3 h-3 shrink-0" />
                <span>{isEn ? 'Total Inspections' : 'إجمالي الكشوفات'}</span>
              </dt>
              <dd
                className="text-base font-bold tabular-nums leading-tight"
                style={{ color: 'var(--app-primary)' }}
              >
                {partner.inspections_count}
              </dd>
            </div>
          </dl>
        )}
      </section>

      {/* Branches — selectable working branch */}
      <section className="app-card rounded-3xl p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold" style={{ color: 'var(--app-heading)' }}>
            {isEn
              ? `Working Branch (${branches.length})`
              : `فرع العمل (${branches.length})`}
          </h2>
          {branches.length > 1 && (
            <span
              className="text-[11px] inline-flex items-center gap-1"
              style={{ color: 'var(--app-muted)' }}
            >
              {!canSwitchBranch && <Lock className="w-3 h-3" />}
              <span>
                {canSwitchBranch
                  ? isEn
                    ? 'Tap to switch'
                    : 'اختر فرع الفحص'
                  : isEn
                    ? 'Branch locked by admin'
                    : 'تبديل الفرع مقيد من الإدارة'}
              </span>
            </span>
          )}
        </div>
        {branches.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
            {isEn ? 'No registered branches' : 'لا توجد فروع مسجلة'}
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
                    className={`w-full min-h-[52px] text-start rounded-2xl border p-3 transition-all flex items-start gap-2.5 disabled:opacity-70 active:scale-[0.99] ${
                      isSelected ? 'card-completed' : 'hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                    style={
                      isSelected
                        ? undefined
                        : {
                            borderColor: 'var(--app-border)',
                            backgroundColor: 'var(--app-input-bg)',
                          }
                    }
                  >
                    {isSelected ? (
                      <CheckCircle2
                        className="w-4.5 h-4.5 shrink-0 mt-0.5"
                        style={{ color: 'var(--app-success)' }}
                      />
                    ) : (
                      <Circle
                        className="w-4.5 h-4.5 shrink-0 mt-0.5"
                        style={{ color: 'var(--app-muted-2)' }}
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-xs font-bold truncate"
                          style={{ color: 'var(--app-heading)' }}
                        >
                          {branch.branch_name}
                        </span>
                        <span
                          className="text-[11px] tabular-nums shrink-0"
                          style={{ color: 'var(--app-muted)' }}
                          dir="ltr"
                        >
                          {branch.branch_code}
                        </span>
                      </div>
                      <p
                        className="text-[11px] flex items-center gap-1"
                        style={{ color: 'var(--app-text)' }}
                      >
                        <MapPin
                          className="w-3 h-3 shrink-0"
                          style={{ color: 'var(--app-primary)' }}
                        />
                        <span className="truncate">
                          {branch.governorate}
                          {branch.area ? ` — ${branch.area}` : ''}
                          {branch.address ? ` · ${branch.address}` : ''}
                        </span>
                      </p>
                      {branch.phone && (
                        <p
                          className="text-[11px] flex items-center gap-1 tabular-nums"
                          style={{ color: 'var(--app-muted)' }}
                        >
                          <Phone className="w-3 h-3 shrink-0" />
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
      <section className="app-card rounded-3xl p-4 space-y-3">
        <h2
          className="text-xs font-bold inline-flex items-center gap-1.5"
          style={{ color: 'var(--app-heading)' }}
        >
          <KeyRound className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
          <span>{isEn ? 'Change Password' : 'تغيير كلمة المرور'}</span>
        </h2>
        <PasswordChangeForm
          userId={user.id}
          onSuccess={(msg) => onNotify('success', msg)}
          onError={(msg) => onNotify('error', msg)}
        />
      </section>

      {/* Language, theme, install & logout */}
      <section className="app-card rounded-3xl divide-y overflow-hidden" style={{ borderColor: 'var(--app-border)' }}>
        <div className="p-4 space-y-2" style={{ borderColor: 'var(--app-border)' }}>
          <div className="text-[11px] font-semibold" style={{ color: 'var(--app-muted)' }}>
            {isEn ? 'Language' : 'اللغة'}
          </div>
          <LanguageToggle variant="segmented" />
        </div>
        <div className="p-4 space-y-2" style={{ borderColor: 'var(--app-border)' }}>
          <div className="text-[11px] font-semibold" style={{ color: 'var(--app-muted)' }}>
            {isEn ? 'Theme' : 'المظهر'}
          </div>
          <ThemeSwitcher theme={theme} onChange={onChangeTheme} />
        </div>
        <div style={{ borderColor: 'var(--app-border)' }}>
          <PWAInstallButton variant="row" />
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full min-h-[48px] px-4 flex items-center justify-between text-xs sm:text-sm font-bold transition-colors hover:bg-black/5 dark:hover:bg-white/5"
          style={{
            color: 'var(--app-danger-text)',
            borderColor: 'var(--app-border)',
          }}
        >
          <span>{isEn ? 'Sign Out' : 'تسجيل الخروج'}</span>
          <LogOut className="w-4.5 h-4.5" style={{ color: 'var(--app-danger)' }} />
        </button>
      </section>
    </div>
  );
}
