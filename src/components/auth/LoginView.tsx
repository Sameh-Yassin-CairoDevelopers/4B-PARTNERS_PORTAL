import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { getRoleLabel, translateServerError, useI18n } from '../../lib/i18n.ts';
import { portalService } from '../../lib/portalService.ts';
import { DEMO_ACCOUNTS_INFO } from '../../lib/seedData.ts';
import type { PortalUser } from '../../types/portal.ts';
import { BottomSheet } from '../ui/BottomSheet.tsx';
import { BrandMark } from '../ui/BrandMark.tsx';
import { LanguageToggle } from '../ui/LanguageToggle.tsx';
import { PWAInstallButton } from '../ui/PWAInstallButton.tsx';
import { ThemeSwitcher, type PortalTheme } from '../ui/ThemeSwitcher.tsx';

interface LoginViewProps {
  onSuccess: (user: PortalUser) => void;
  theme: PortalTheme;
  onChangeTheme: (theme: PortalTheme) => void;
}

export function LoginView({ onSuccess, theme, onChangeTheme }: LoginViewProps) {
  const { lang } = useI18n();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [demoSheetOpen, setDemoSheetOpen] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError(
        lang === 'ar'
          ? 'أدخل اسم المستخدم وكلمة المرور'
          : 'Enter username and password'
      );
      return;
    }

    setLoading(true);
    try {
      const user = await portalService.login(username, password);
      if (!user) {
        setError(
          lang === 'ar'
            ? 'اسم المستخدم أو كلمة المرور غير صحيحة، أو الحساب موقوف'
            : 'Invalid credentials or suspended account'
        );
        return;
      }
      onSuccess(user);
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'تعذر تسجيل الدخول';
      setError(translateServerError(raw, lang));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-dvh flex justify-center"
      style={{ backgroundColor: 'var(--app-shell-bg)', color: 'var(--app-text)' }}
    >
      <div
        className="w-full max-w-lg min-h-dvh sm:border-x flex flex-col px-5 py-6 pt-safe pb-safe"
        style={{ backgroundColor: 'var(--app-bg)', borderColor: 'var(--app-border)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <LanguageToggle variant="compact" />
          <ThemeSwitcher theme={theme} onChange={onChangeTheme} variant="icon" />
        </div>

        <main className="flex-1 flex items-center justify-center py-4">
          <div className="w-full max-w-sm">
            <div className="flex flex-col items-center text-center mb-7">
              <BrandMark size="xl" />
              <h1
                dir="ltr"
                className="mt-4 text-2xl font-bold"
                style={{ color: 'var(--app-heading)' }}
              >
                4B Partner
              </h1>
            </div>

            <form
              onSubmit={handleSubmit}
              className="border rounded-2xl p-5 space-y-4 shadow-sm"
              style={{
                backgroundColor: 'var(--app-surface)',
                borderColor: 'var(--app-border)',
              }}
              noValidate
            >
              <div>
                <label
                  htmlFor="login-username"
                  className="block text-sm font-medium text-[#0E1A2B] dark:text-slate-200 mb-1.5"
                >
                  {lang === 'ar' ? 'اسم المستخدم' : 'Username'}
                </label>
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  dir="ltr"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="username"
                  className={`w-full min-h-[46px] px-3.5 rounded-xl border bg-[#F7F9FC] dark:bg-[#0B1623] text-[#0E1A2B] dark:text-slate-100 text-start placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#30649C] focus:border-[#30649C] transition-shadow ${
                    error && !username.trim()
                      ? 'input-error-glow'
                      : 'border-[#E5EAF0] dark:border-[#233E5C]'
                  }`}
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-sm font-medium text-[#0E1A2B] dark:text-slate-200 mb-1.5"
                >
                  {lang === 'ar' ? 'كلمة المرور' : 'Password'}
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    dir="ltr"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="••••••••"
                    className={`w-full min-h-[46px] ps-3.5 pe-12 rounded-xl border bg-[#F7F9FC] dark:bg-[#0B1623] text-[#0E1A2B] dark:text-slate-100 text-start placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#30649C] focus:border-[#30649C] transition-shadow ${
                      error && !password
                        ? 'input-error-glow'
                        : 'border-[#E5EAF0] dark:border-[#233E5C]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute inset-y-0 end-0 w-11 inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-[#0E1A2B] dark:hover:text-white"
                    aria-label={
                      showPassword
                        ? lang === 'ar'
                          ? 'إخفاء كلمة المرور'
                          : 'Hide password'
                        : lang === 'ar'
                          ? 'إظهار كلمة المرور'
                          : 'Show password'
                    }
                  >
                    {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                  </button>
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="text-sm font-medium text-[#B5302F] dark:text-[#FCA5A5] bg-[#FCEAEA] dark:bg-[#B5302F]/22 border border-[#B5302F]/35 rounded-xl px-3.5 py-2.5"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-glow w-full min-h-[48px] px-4 rounded-xl font-semibold text-sm disabled:opacity-60 inline-flex items-center justify-center gap-2"
                style={{
                  backgroundColor: 'var(--app-primary)',
                  color: 'var(--app-text-on-accent)',
                }}
              >
                {loading && <Loader2 className="w-4.5 h-4.5 animate-spin" />}
                <span>{lang === 'ar' ? 'تسجيل الدخول' : 'Sign In'}</span>
              </button>
            </form>

            <div className="mt-4 flex justify-center">
              <PWAInstallButton variant="subtle" />
            </div>

            {!portalService.isRemote && (
              <div className="mt-3 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => setDemoSheetOpen(true)}
                  className="text-xs font-semibold text-[#07558B] dark:text-[#60A5FA] hover:underline min-h-[36px] px-2"
                >
                  {lang === 'ar' ? 'حسابات التجربة' : 'Demo Accounts'}
                </button>
              </div>
            )}
          </div>
        </main>
      </div>

      <BottomSheet
        open={demoSheetOpen}
        onClose={() => setDemoSheetOpen(false)}
        title={lang === 'ar' ? 'حسابات التجربة' : 'Demo Accounts'}
        maxWidthClass="sm:max-w-md"
      >
        <div className="divide-y divide-slate-200 dark:divide-[#1D3A4F]">
          {DEMO_ACCOUNTS_INFO.map((acc) => (
            <button
              key={acc.username}
              type="button"
              onClick={() => {
                setUsername(acc.username);
                setPassword(acc.hint);
                setError('');
                setDemoSheetOpen(false);
              }}
              className="w-full min-h-[56px] py-3 flex items-center justify-between gap-3 text-start hover:bg-slate-50 dark:hover:bg-[#132C3E] -mx-2 px-2 rounded-lg transition-colors"
            >
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#062F4A] dark:text-slate-100 truncate">
                  {acc.label}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {getRoleLabel(acc.role, lang)} · <span dir="ltr">{acc.username}</span>
                </div>
              </div>
              <span className="text-xs font-semibold text-[#07558B] dark:text-[#60A5FA] whitespace-nowrap shrink-0">
                {lang === 'ar' ? 'تعبئة' : 'Fill'}
              </span>
            </button>
          ))}
        </div>
      </BottomSheet>
    </div>
  );
}
