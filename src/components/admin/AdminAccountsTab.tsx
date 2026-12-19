import { KeyRound, Loader2, Plus, Power } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { BottomSheet } from '../ui/BottomSheet.tsx';
import { logActivity } from '../../lib/activityLog.ts';
import {
  formatPortalDateTime,
  getPartnerDisplayName,
  getRoleLabel,
  translateServerError,
  useI18n,
} from '../../lib/i18n.ts';
import { portalService } from '../../lib/portalService.ts';
import {
  ROLE_LABELS,
  type Partner,
  type PortalUser,
  type UserRole,
} from '../../types/portal.ts';

interface AdminAccountsTabProps {
  currentUser: PortalUser;
  users: PortalUser[];
  partners: Partner[];
  onDataChanged: () => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function AdminAccountsTab({
  currentUser,
  users,
  partners,
  onDataChanged,
  onNotify,
}: AdminAccountsTabProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const [createOpen, setCreateOpen] = useState(false);
  const [role, setRole] = useState<Exclude<UserRole, 'super_admin'>>('field_partner');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [linkedPartnerId, setLinkedPartnerId] = useState(partners[0]?.id || '');
  const [saving, setSaving] = useState(false);

  // Reset password sheet
  const [resetTarget, setResetTarget] = useState<PortalUser | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [resetting, setResetting] = useState(false);

  const [togglingId, setTogglingId] = useState<string | null>(null);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !displayName.trim() || password.trim().length < 6) {
      onNotify(
        'error',
        isEn
          ? 'Enter username, display name, and a password of at least 6 characters'
          : 'أدخل اسم المستخدم والاسم الظاهر وكلمة مرور من 6 أحرف على الأقل'
      );
      return;
    }
    const partner =
      role === 'field_partner' ? partners.find((p) => p.id === linkedPartnerId) : undefined;
    if (role === 'field_partner' && !partner) {
      onNotify('error', isEn ? 'Select a linked partner' : 'اختر الشريك المرتبط بهذا الحساب');
      return;
    }

    setSaving(true);
    try {
      await portalService.createUser({
        username: username.trim().toLowerCase(),
        display_name: displayName.trim(),
        role,
        password,
        phone: phone.trim(),
        email: email.trim(),
        linked_partner_id: partner?.id || null,
        linked_partner_code: partner?.partner_code || null,
        must_change_password: true,
      });
      await onDataChanged();
      logActivity({
        category: 'accounts',
        action: 'user_created',
        actor_name: currentUser.display_name,
        actor_role: currentUser.role,
        summary: `إنشاء حساب "${displayName.trim()}" (${username.trim().toLowerCase()})`,
        details: `الصلاحية: ${ROLE_LABELS[role]}${partner ? ` · الشريك: ${partner.name_ar}` : ''}`,
      });
      setCreateOpen(false);
      setUsername('');
      setDisplayName('');
      setPassword('');
      setPhone('');
      setEmail('');
      onNotify(
        'success',
        isEn
          ? 'Account created. Password change required on first sign-in.'
          : 'تم إنشاء الحساب بنجاح وسيُطلب تغيير كلمة المرور عند أول دخول'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر إنشاء الحساب';
      onNotify('error', translateServerError(msg, lang));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (target: PortalUser) => {
    if (target.id === currentUser.id) {
      onNotify('error', isEn ? 'Cannot suspend your own account' : 'لا يمكن تعطيل حسابك الحالي');
      return;
    }
    setTogglingId(target.id);
    try {
      await portalService.updateUserMeta(target.id, { is_active: !target.is_active });
      await onDataChanged();
      logActivity({
        category: 'accounts',
        action: 'user_updated',
        actor_name: currentUser.display_name,
        actor_role: currentUser.role,
        summary: target.is_active
          ? `تعطيل حساب "${target.display_name}" (${target.username})`
          : `تفعيل حساب "${target.display_name}" (${target.username})`,
      });
      onNotify(
        'success',
        target.is_active
          ? isEn
            ? 'Account suspended'
            : 'تم تعطيل الحساب'
          : isEn
            ? 'Account activated'
            : 'تم تفعيل الحساب'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تحديث حالة الحساب';
      onNotify('error', translateServerError(msg, lang));
    } finally {
      setTogglingId(null);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetTarget || resetPassword.trim().length < 6) {
      onNotify(
        'error',
        isEn
          ? 'Temporary password must be at least 6 characters'
          : 'كلمة المرور المؤقتة يجب أن لا تقل عن 6 أحرف'
      );
      return;
    }
    setResetting(true);
    try {
      await portalService.changePassword(resetTarget.id, resetPassword, {
        mustChangeAfter: true,
      });
      await onDataChanged();
      logActivity({
        category: 'accounts',
        action: 'password_changed',
        actor_name: currentUser.display_name,
        actor_role: currentUser.role,
        summary: `إعادة تعيين كلمة المرور لحساب "${resetTarget.display_name}" (${resetTarget.username})`,
        details: 'مع إلزام التغيير عند أول دخول تالٍ',
      });
      setResetTarget(null);
      setResetPassword('');
      onNotify(
        'success',
        isEn
          ? 'Password reset. Change required on next sign-in.'
          : 'تمت إعادة تعيين كلمة المرور مع إلزام التغيير عند الدخول التالي'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر إعادة التعيين';
      onNotify('error', translateServerError(msg, lang));
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-[#062F4A] dark:text-slate-100">
          {isEn ? `Accounts (${users.length})` : `إدارة الحسابات (${users.length})`}
        </h2>
        <button
          type="button"
          onClick={() => {
            setLinkedPartnerId(partners[0]?.id || '');
            setCreateOpen(true);
          }}
          className="min-h-[44px] px-4 rounded-xl bg-[#062F4A] hover:bg-[#07558B] dark:bg-[#07558B] dark:hover:bg-[#0969AB] text-white text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Plus className="w-4 h-4" />
          {isEn ? 'Create Account' : 'إنشاء حساب'}
        </button>
      </div>

      <div className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl divide-y divide-slate-200 dark:divide-[#1D3A4F] overflow-hidden">
        {users.map((u) => (
          <div
            key={u.id}
            className="p-4 lg:px-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-[#07558B] dark:text-[#60A5FA]" dir="ltr">
                  {u.username}
                </span>
                <span aria-hidden="true">·</span>
                <span>{getRoleLabel(u.role, lang)}</span>
                {u.linked_partner_code && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums" dir="ltr">
                      {u.linked_partner_code}
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span
                  className={
                    u.is_active
                      ? 'text-[#08734A] dark:text-[#34D399] font-semibold'
                      : 'text-[#B71919] dark:text-[#F87171] font-semibold'
                  }
                >
                  {u.is_active ? (isEn ? 'Active' : 'نشط') : isEn ? 'Suspended' : 'موقوف'}
                </span>
              </div>
              <div className="text-sm font-semibold text-[#062F4A] dark:text-slate-100 truncate">
                {u.display_name}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {isEn ? 'Last sign-in:' : 'آخر دخول:'} {formatPortalDateTime(u.last_login_at, lang)}
                {u.must_change_password &&
                  (isEn ? ' · Password change pending' : ' · بانتظار تغيير كلمة المرور')}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setResetTarget(u);
                  setResetPassword('');
                }}
                className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] text-[#062F4A] dark:text-slate-100 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-[#132C3E] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {isEn ? 'Reset Password' : 'إعادة تعيين'}
              </button>
              {u.id !== currentUser.id && (
                <button
                  type="button"
                  disabled={togglingId === u.id}
                  onClick={() => handleToggleActive(u)}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                    u.is_active
                      ? 'border-[#B71919]/40 text-[#B71919] dark:text-[#FCA5A5] hover:bg-[#B71919]/10'
                      : 'border-[#08734A]/40 text-[#08734A] dark:text-[#34D399] hover:bg-[#08734A]/10'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  {u.is_active ? (isEn ? 'Suspend' : 'تعطيل') : isEn ? 'Activate' : 'تفعيل'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Create account sheet */}
      <BottomSheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={isEn ? 'Create New Account' : 'إنشاء حساب جديد'}
        maxWidthClass="sm:max-w-lg"
        footer={
          <button
            type="submit"
            form="create-user-form"
            disabled={saving}
            className="w-full min-h-[48px] px-4 rounded-xl bg-[#062F4A] hover:bg-[#07558B] dark:bg-[#07558B] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{isEn ? 'Create Account' : 'إنشاء الحساب'}</span>
          </button>
        }
      >
        <form id="create-user-form" onSubmit={handleCreate} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-[#081520] rounded-xl">
            <button
              type="button"
              onClick={() => setRole('field_partner')}
              className={`min-h-[42px] rounded-lg text-xs font-semibold transition-colors ${
                role === 'field_partner'
                  ? 'bg-white dark:bg-[#07558B] text-[#062F4A] dark:text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {getRoleLabel('field_partner', lang)}
            </button>
            <button
              type="button"
              onClick={() => setRole('staff_reviewer')}
              className={`min-h-[42px] rounded-lg text-xs font-semibold transition-colors ${
                role === 'staff_reviewer'
                  ? 'bg-white dark:bg-[#07558B] text-[#062F4A] dark:text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {getRoleLabel('staff_reviewer', lang)}
            </button>
          </div>

          {role === 'field_partner' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Linked Partner *' : 'الشريك المرتبط *'}
              </label>
              <select
                value={linkedPartnerId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setLinkedPartnerId(nextId);
                  const found = partners.find((p) => p.id === nextId);
                  if (found && !displayName) {
                    setDisplayName(getPartnerDisplayName(found, lang, found.name_ar));
                  }
                }}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520]"
              >
                {partners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {getPartnerDisplayName(p, lang, p.name_ar)} ({p.partner_code})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              {isEn ? 'Display Name *' : 'الاسم الظاهر *'}
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Username *' : 'اسم المستخدم *'}
              </label>
              <input
                type="text"
                dir="ltr"
                autoCapitalize="none"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="partner_name"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-start"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Temporary Password *' : 'كلمة المرور المؤقتة *'}
              </label>
              <input
                type="password"
                dir="ltr"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isEn ? 'Min 6 characters' : '6 أحرف على الأقل'}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-start"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Phone' : 'الهاتف'}
              </label>
              <input
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-start tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Email' : 'البريد الإلكتروني'}
              </label>
              <input
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-start"
              />
            </div>
          </div>
        </form>
      </BottomSheet>

      {/* Reset password sheet */}
      <BottomSheet
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={isEn ? 'Reset Password' : 'إعادة تعيين كلمة المرور'}
        subtitle={resetTarget ? `${resetTarget.display_name} (${resetTarget.username})` : undefined}
        maxWidthClass="sm:max-w-md"
        footer={
          <button
            type="submit"
            form="reset-pw-form"
            disabled={resetting}
            className="w-full min-h-[48px] px-4 rounded-xl bg-[#062F4A] hover:bg-[#07558B] dark:bg-[#07558B] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {resetting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {isEn ? 'Save & Require Change on Login' : 'حفظ وإلزام التغيير عند الدخول'}
            </span>
          </button>
        }
      >
        <form id="reset-pw-form" onSubmit={handleResetPassword} className="space-y-3">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
            {isEn ? 'New Temporary Password' : 'كلمة المرور المؤقتة الجديدة'}
          </label>
          <input
            type="password"
            dir="ltr"
            autoComplete="new-password"
            value={resetPassword}
            onChange={(e) => setResetPassword(e.target.value)}
            placeholder={isEn ? 'Min 6 characters' : '6 أحرف على الأقل'}
            className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-start"
          />
        </form>
      </BottomSheet>
    </div>
  );
}
