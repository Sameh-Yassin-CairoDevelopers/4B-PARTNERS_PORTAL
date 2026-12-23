import {
  Building2,
  Check,
  KeyRound,
  Loader2,
  Plus,
  Power,
  Shield,
  SlidersHorizontal,
  UserCheck,
  Users,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { logActivity } from '../../lib/activityLog.ts';
import {
  formatPortalDateTime,
  getPartnerDisplayName,
  getRoleLabel,
  translateServerError,
  useI18n,
} from '../../lib/i18n.ts';
import {
  getDefaultPermissions,
  PARTNER_PERMISSION_ITEMS,
  PARTNER_PRESETS,
  resolvePermissions,
  STAFF_PERMISSION_ITEMS,
  STAFF_PRESETS,
  summarizeUserPermissions,
} from '../../lib/permissions.ts';
import { portalService } from '../../lib/portalService.ts';
import {
  ROLE_LABELS,
  type Partner,
  type PortalUser,
  type UserPermissions,
  type UserRole,
} from '../../types/portal.ts';
import { BottomSheet } from '../ui/BottomSheet.tsx';
import { CurvedTabBar } from '../ui/CurvedTabBar.tsx';

interface AdminAccountsTabProps {
  currentUser: PortalUser;
  users: PortalUser[];
  partners: Partner[];
  onDataChanged: () => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

function PermissionsEditor({
  role,
  permissions,
  onChange,
  isEn,
}: {
  role: Exclude<UserRole, 'super_admin'>;
  permissions: UserPermissions;
  onChange: (next: UserPermissions) => void;
  isEn: boolean;
}) {
  const presets = role === 'staff_reviewer' ? STAFF_PRESETS : PARTNER_PRESETS;
  const items = role === 'staff_reviewer' ? STAFF_PERMISSION_ITEMS : PARTNER_PERMISSION_ITEMS;

  const applyPreset = (presetPerms: Partial<UserPermissions>) => {
    onChange({
      ...getDefaultPermissions(role),
      ...presetPerms,
    });
  };

  const toggleKey = (key: keyof UserPermissions) => {
    const next = { ...permissions, [key]: !permissions[key] };
    // If staff has final approve or preliminary pass, ensure view_inspections stays enabled
    if (
      role === 'staff_reviewer' &&
      (key === 'can_pass_preliminary' ||
        key === 'can_final_approve' ||
        key === 'can_reject_inspections') &&
      next[key]
    ) {
      next.can_view_inspections = true;
    }
    onChange(next);
  };

  return (
    <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-[#1D3A4F]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#062F4A] dark:text-slate-100 inline-flex items-center gap-1.5">
          <Shield className="w-3.5 h-3.5 text-[#0D9488]" />
          {isEn ? 'Permissions & Access' : 'الصلاحيات والتحكم'}
        </span>
        <div className="flex flex-wrap gap-1.5">
          {presets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.permissions)}
              className="min-h-[28px] px-2.5 rounded-lg bg-[#0D9488]/12 hover:bg-[#0D9488] text-[#0F766E] dark:text-[#5EEAD4] hover:text-white border border-[#0D9488]/30 text-[11px] font-semibold transition-colors"
            >
              {isEn ? preset.labelEn : preset.labelAr}
            </button>
          ))}
        </div>
      </div>

      {role === 'staff_reviewer' ? (
        <div className="space-y-4">
          {(
            [
              { id: 'core', ar: 'الكشوفات والإدارة الأساسية', en: 'Inspections & Core Admin' },
              { id: 'agreements', ar: 'اتفاقات الشركاء', en: 'Partner Agreements' },
              { id: 'reports', ar: 'تقارير الاستهلاك التراكمي', en: 'Usage Reports' },
              { id: 'followups', ar: 'المتابعات والملاحظات الخاصة', en: 'Private Follow-ups' },
            ] as const
          ).map((group) => {
            const groupItems = items.filter((item) => (item.group || 'core') === group.id);
            if (groupItems.length === 0) return null;
            return (
              <div key={group.id} className="space-y-2">
                <div className="text-[11px] font-bold text-[#0F766E] dark:text-[#5EEAD4] px-0.5">
                  {isEn ? group.en : group.ar}
                </div>
                <div className="space-y-2">
                  {groupItems.map((item) => {
                    const enabled = Boolean(permissions[item.key]);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => toggleKey(item.key)}
                        aria-pressed={enabled}
                        className={`w-full text-start rounded-xl border p-2.5 flex items-start justify-between gap-3 transition-all ${
                          enabled
                            ? 'border-[#10B981]/50 bg-[#10B981]/[0.07] dark:bg-[#10B981]/[0.12]'
                            : 'border-slate-200 dark:border-[#1D3A4F] bg-slate-50/70 dark:bg-[#081520]/60 opacity-85 hover:opacity-100'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#062F4A] dark:text-slate-100">
                            {isEn ? item.labelEn : item.labelAr}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                            {isEn ? item.descEn : item.descAr}
                          </div>
                        </div>
                        <span
                          className={`w-5 h-5 rounded-md shrink-0 mt-0.5 inline-flex items-center justify-center border transition-colors ${
                            enabled
                              ? 'bg-[#059669] border-[#059669] text-white'
                              : 'bg-white dark:bg-[#0D202E] border-slate-300 dark:border-[#244861]'
                          }`}
                        >
                          {enabled && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item) => {
            const enabled = Boolean(permissions[item.key]);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => toggleKey(item.key)}
                aria-pressed={enabled}
                className={`w-full text-start rounded-xl border p-2.5 flex items-start justify-between gap-3 transition-all ${
                  enabled
                    ? 'border-[#10B981]/50 bg-[#10B981]/[0.07] dark:bg-[#10B981]/[0.12]'
                    : 'border-slate-200 dark:border-[#1D3A4F] bg-slate-50/70 dark:bg-[#081520]/60 opacity-85 hover:opacity-100'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#062F4A] dark:text-slate-100">
                    {isEn ? item.labelEn : item.labelAr}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    {isEn ? item.descEn : item.descAr}
                  </div>
                </div>
                <span
                  className={`w-5 h-5 rounded-md shrink-0 mt-0.5 inline-flex items-center justify-center border transition-colors ${
                    enabled
                      ? 'bg-[#059669] border-[#059669] text-white'
                      : 'bg-white dark:bg-[#0D202E] border-slate-300 dark:border-[#244861]'
                  }`}
                >
                  {enabled && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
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
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [query, setQuery] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [role, setRole] = useState<Exclude<UserRole, 'super_admin'>>('field_partner');

  const roleCounts = useMemo(() => {
    let admins = 0;
    let staffCount = 0;
    let partnerUsers = 0;
    for (const u of users) {
      if (u.role === 'super_admin') admins += 1;
      else if (u.role === 'staff_reviewer') staffCount += 1;
      else if (u.role === 'field_partner') partnerUsers += 1;
    }
    return {
      all: users.length,
      super_admin: admins,
      staff_reviewer: staffCount,
      field_partner: partnerUsers,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return [u.display_name, u.username, u.linked_partner_code, u.phone, u.email]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [users, roleFilter, query]);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [linkedPartnerId, setLinkedPartnerId] = useState(partners[0]?.id || '');
  const [createPermissions, setCreatePermissions] = useState<UserPermissions>(() =>
    getDefaultPermissions('field_partner')
  );
  const [saving, setSaving] = useState(false);

  // Edit user & permissions sheet
  const [editTarget, setEditTarget] = useState<PortalUser | null>(null);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPartnerId, setEditPartnerId] = useState('');
  const [editPermissions, setEditPermissions] = useState<UserPermissions>(() =>
    getDefaultPermissions('staff_reviewer')
  );
  const [savingEdit, setSavingEdit] = useState(false);

  // Reset password sheet
  const [resetTarget, setResetTarget] = useState<PortalUser | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [resetting, setResetting] = useState(false);

  const [togglingId, setTogglingId] = useState<string | null>(null);

  const handleSelectCreateRole = (nextRole: Exclude<UserRole, 'super_admin'>) => {
    setRole(nextRole);
    setCreatePermissions(getDefaultPermissions(nextRole));
  };

  const openEditUser = (u: PortalUser) => {
    setEditTarget(u);
    setEditDisplayName(u.display_name);
    setEditPhone(u.phone || '');
    setEditEmail(u.email || '');
    setEditPartnerId(u.linked_partner_id || partners[0]?.id || '');
    setEditPermissions(resolvePermissions(u));
  };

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
        permissions: createPermissions,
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
          : 'تم إنشاء الحساب وتعيين الصلاحيات بنجاح'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر إنشاء الحساب';
      onNotify('error', translateServerError(msg, lang));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTarget || !editDisplayName.trim()) {
      onNotify('error', isEn ? 'Enter display name' : 'أدخل الاسم الظاهر');
      return;
    }
    const partner =
      editTarget.role === 'field_partner'
        ? partners.find((p) => p.id === editPartnerId)
        : undefined;
    setSavingEdit(true);
    try {
      await portalService.updateUserMeta(editTarget.id, {
        display_name: editDisplayName.trim(),
        phone: editPhone.trim() || null,
        email: editEmail.trim() || null,
        ...(editTarget.role === 'field_partner' && partner
          ? {
              linked_partner_id: partner.id,
              linked_partner_code: partner.partner_code,
            }
          : {}),
        ...(editTarget.role !== 'super_admin' ? { permissions: editPermissions } : {}),
      });
      await onDataChanged();
      logActivity({
        category: 'accounts',
        action: 'user_updated',
        actor_name: currentUser.display_name,
        actor_role: currentUser.role,
        summary: `تحديث بيانات وصلاحيات حساب "${editDisplayName.trim()}" (${editTarget.username})`,
      });
      setEditTarget(null);
      onNotify(
        'success',
        isEn ? 'Account and permissions updated' : 'تم حفظ تعديلات الحساب والصلاحيات بنجاح'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تحديث بيانات الحساب';
      onNotify('error', translateServerError(msg, lang));
    } finally {
      setSavingEdit(false);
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
          {isEn ? `Accounts (${users.length})` : `إدارة الحسابات والصلاحيات (${users.length})`}
        </h2>
        <button
          type="button"
          onClick={() => {
            setLinkedPartnerId(partners[0]?.id || '');
            setCreatePermissions(getDefaultPermissions(role));
            setCreateOpen(true);
          }}
          className="btn-glow min-h-[42px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          style={{
            backgroundColor: 'var(--app-primary)',
            color: 'var(--app-text-on-accent)',
          }}
        >
          <Plus className="w-4 h-4" />
          {isEn ? 'Create Account' : 'إنشاء حساب'}
        </button>
      </div>

      <CurvedTabBar
        ariaLabel={isEn ? 'Filter accounts by role' : 'تصفية الحسابات حسب الدور'}
        activeId={roleFilter}
        onSelect={(id) => setRoleFilter(id as 'all' | UserRole)}
        search={{
          value: query,
          onChange: setQuery,
          placeholder: isEn
            ? 'Search name, username, or partner code...'
            : 'ابحث بالاسم أو اسم المستخدم أو كود الشريك...',
        }}
        items={[
          {
            id: 'all',
            label: isEn ? 'All' : 'الكل',
            icon: Users,
            count: roleCounts.all,
          },
          {
            id: 'field_partner',
            label: isEn ? 'Partners' : 'الشركاء',
            icon: Building2,
            count: roleCounts.field_partner,
          },
          {
            id: 'staff_reviewer',
            label: isEn ? 'Reviewers' : 'الموظفون',
            icon: UserCheck,
            count: roleCounts.staff_reviewer,
          },
          {
            id: 'super_admin',
            label: isEn ? 'Admins' : 'الإدارة',
            icon: Shield,
            count: roleCounts.super_admin,
            disabled: roleCounts.super_admin === 0,
          },
        ]}
      />

      {/* Separated Stacked Account Cards with Crisp Borders & Contrasting Action Buttons */}
      {filteredUsers.length === 0 ? (
        <div className="bg-white dark:bg-[#0D202E] border-[1.5px] border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          {isEn ? 'No matching accounts' : 'لا توجد حسابات مطابقة للبحث'}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredUsers.map((u) => {
          const permTags = summarizeUserPermissions(u, lang);
          return (
            <article
              key={u.id}
              className={`row-card-interactive bg-white dark:bg-[#0D202E] border-[1.5px] rounded-2xl p-4 lg:px-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 ${
                u.is_active
                  ? 'border-[#10B981]/50 dark:border-[#10B981]/40'
                  : 'border-[#EF4444]/45 dark:border-[#EF4444]/40'
              }`}
            >
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-bold text-[#0E64B5] dark:text-[#60A5FA]" dir="ltr">
                    {u.username}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[#062F4A] dark:text-slate-200">
                    {getRoleLabel(u.role, lang)}
                  </span>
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

                <div className="text-[15px] font-bold text-[#062F4A] dark:text-slate-100 truncate">
                  {u.display_name}
                </div>

                {/* Permission summary line */}
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {permTags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#0D9488]/10 text-[#0F766E] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4] border border-[#0D9488]/25"
                    >
                      {tag}
                    </span>
                  ))}
                  {permTags.length === 0 && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-[#132C3E] text-slate-500 dark:text-slate-400">
                      {isEn ? 'No permissions assigned' : 'بدون صلاحيات مفعلة'}
                    </span>
                  )}
                </div>

                <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {isEn ? 'Last sign-in:' : 'آخر دخول:'}{' '}
                  {formatPortalDateTime(u.last_login_at, lang)}
                  {u.must_change_password &&
                    (isEn ? ' · Password change pending' : ' · بانتظار تغيير كلمة المرور')}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100 dark:border-[#1D3A4F]">
                {u.role !== 'super_admin' && (
                  <button
                    type="button"
                    onClick={() => openEditUser(u)}
                    className="btn-neon-turquoise min-h-[40px] px-3.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    {isEn ? 'Permissions' : 'الصلاحيات'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setResetTarget(u);
                    setResetPassword('');
                  }}
                  className="min-h-[40px] px-3 rounded-xl bg-[#D9A441]/18 hover:bg-[#D9A441] text-[#784F0A] dark:text-[#FDE68A] hover:text-white border border-[#D9A441]/50 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  {isEn ? 'Reset Password' : 'إعادة تعيين'}
                </button>

                {u.id !== currentUser.id && (
                  <button
                    type="button"
                    disabled={togglingId === u.id}
                    onClick={() => handleToggleActive(u)}
                    className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                      u.is_active
                        ? 'bg-[#DC2626]/12 hover:bg-[#DC2626] border-[#DC2626]/40 text-[#991B1B] dark:text-[#FCA5A5] hover:text-white'
                        : 'bg-[#059669]/14 hover:bg-[#059669] border-[#059669]/45 text-[#065F46] dark:text-[#6EE7B7] hover:text-white'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    {u.is_active ? (isEn ? 'Suspend' : 'تعطيل') : isEn ? 'Activate' : 'تفعيل'}
                  </button>
                )}
              </div>
            </article>
          );
        })}
        </div>
      )}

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
            className="btn-neon-turquoise w-full min-h-[48px] px-4 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{isEn ? 'Create Account' : 'إنشاء الحساب'}</span>
          </button>
        }
      >
        <form id="create-user-form" onSubmit={handleCreate} className="space-y-3.5">
          <CurvedTabBar
            ariaLabel={isEn ? 'Account Role' : 'نوع الحساب'}
            activeId={role}
            onSelect={(id) => handleSelectCreateRole(id as Exclude<UserRole, 'super_admin'>)}
            items={[
              {
                id: 'field_partner',
                label: getRoleLabel('field_partner', lang),
                icon: Building2,
              },
              {
                id: 'staff_reviewer',
                label: getRoleLabel('staff_reviewer', lang),
                icon: UserCheck,
              },
            ]}
          />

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

          <PermissionsEditor
            role={role}
            permissions={createPermissions}
            onChange={setCreatePermissions}
            isEn={isEn}
          />
        </form>
      </BottomSheet>

      {/* Edit user & permissions sheet */}
      <BottomSheet
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={isEn ? 'Edit Account & Permissions' : 'تعديل الحساب والصلاحيات'}
        subtitle={
          editTarget
            ? `${editTarget.username} · ${getRoleLabel(editTarget.role, lang)}`
            : undefined
        }
        maxWidthClass="sm:max-w-lg"
        footer={
          <button
            type="submit"
            form="edit-user-form"
            disabled={savingEdit}
            className="btn-neon-turquoise w-full min-h-[48px] px-4 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {savingEdit && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{isEn ? 'Save Changes' : 'حفظ التغييرات'}</span>
          </button>
        }
      >
        {editTarget && (
          <form id="edit-user-form" onSubmit={handleSaveEdit} className="space-y-3.5">
            {editTarget.role === 'field_partner' && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {isEn ? 'Linked Partner' : 'الشريك المرتبط'}
                </label>
                <select
                  value={editPartnerId}
                  onChange={(e) => setEditPartnerId(e.target.value)}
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
                value={editDisplayName}
                onChange={(e) => setEditDisplayName(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {isEn ? 'Phone' : 'الهاتف'}
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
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
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-start"
                />
              </div>
            </div>

            {editTarget.role !== 'super_admin' && (
              <PermissionsEditor
                role={editTarget.role}
                permissions={editPermissions}
                onChange={setEditPermissions}
                isEn={isEn}
              />
            )}
          </form>
        )}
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
            className="btn-glow w-full min-h-[48px] px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
            style={{
              backgroundColor: 'var(--app-primary)',
              color: 'var(--app-text-on-accent)',
            }}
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
