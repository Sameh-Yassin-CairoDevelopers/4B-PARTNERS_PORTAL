import { KeyRound, Loader2, LogOut } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { translateServerError, useI18n } from '../../lib/i18n.ts';
import { portalService } from '../../lib/portalService.ts';
import type { PortalUser } from '../../types/portal.ts';
import { BrandMark } from '../ui/BrandMark.tsx';

interface ForcePasswordChangeViewProps {
  user: PortalUser;
  onPasswordChanged: (updatedUser: PortalUser) => void;
  onLogout: () => void;
}

export function ForcePasswordChangeView({
  user,
  onPasswordChanged,
  onLogout,
}: ForcePasswordChangeViewProps) {
  const { lang } = useI18n();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword.trim().length < 6) {
      setError(
        lang === 'ar'
          ? 'كلمة المرور الجديدة يجب أن لا تقل عن 6 أحرف'
          : 'New password must be at least 6 characters'
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(lang === 'ar' ? 'كلمتا المرور غير متطابقتين' : 'Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const ok = await portalService.changePassword(user.id, newPassword, {
        mustChangeAfter: false,
      });
      if (!ok) {
        setError(lang === 'ar' ? 'تعذر تحديث كلمة المرور' : 'Failed to update password');
        return;
      }
      onPasswordChanged({ ...user, must_change_password: false });
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'تعذر تحديث كلمة المرور';
      setError(translateServerError(raw, lang));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#EBF0F5] dark:bg-[#040B11] flex justify-center">
      <div className="w-full max-w-lg min-h-dvh bg-[#F8FAFC] dark:bg-[#07131C] sm:border-x sm:border-slate-200 dark:sm:border-[#1D3A4F] flex items-center justify-center px-5 py-8 pt-safe pb-safe">
        <div className="w-full max-w-sm">
          <div className="flex flex-col items-center text-center mb-6">
            <BrandMark size="lg" />
            <h1 className="mt-4 text-xl font-bold text-[#062F4A] dark:text-slate-100">
              {lang === 'ar' ? 'تعيين كلمة مرور جديدة' : 'Set New Password'}
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {user.display_name}
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-5 space-y-4"
          >
            <div>
              <label
                htmlFor="force-new-pw"
                className="block text-sm font-medium text-[#062F4A] dark:text-slate-200 mb-1.5"
              >
                {lang === 'ar' ? 'كلمة المرور الجديدة' : 'New Password'}
              </label>
              <input
                id="force-new-pw"
                type="password"
                dir="ltr"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={lang === 'ar' ? '6 أحرف على الأقل' : 'At least 6 characters'}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 text-start focus:outline-none focus:ring-2 focus:ring-[#07558B]"
              />
            </div>

            <div>
              <label
                htmlFor="force-confirm-pw"
                className="block text-sm font-medium text-[#062F4A] dark:text-slate-200 mb-1.5"
              >
                {lang === 'ar' ? 'تأكيد كلمة المرور' : 'Confirm Password'}
              </label>
              <input
                id="force-confirm-pw"
                type="password"
                dir="ltr"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 text-start focus:outline-none focus:ring-2 focus:ring-[#07558B]"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="text-sm text-[#B71919] dark:text-[#FCA5A5] bg-[#B71919]/8 dark:bg-[#B71919]/20 rounded-xl px-3.5 py-2.5"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-glow w-full min-h-[48px] px-4 rounded-xl font-semibold text-sm transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
              style={{
                backgroundColor: 'var(--app-primary)',
                color: 'var(--app-text-on-accent)',
              }}
            >
              {loading ? <Loader2 className="w-4.5 h-4.5 animate-spin" /> : <KeyRound className="w-4 h-4" />}
              <span>{lang === 'ar' ? 'حفظ والمتابعة' : 'Save & Continue'}</span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="w-full min-h-[44px] px-4 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#132C3E] text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>{lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
