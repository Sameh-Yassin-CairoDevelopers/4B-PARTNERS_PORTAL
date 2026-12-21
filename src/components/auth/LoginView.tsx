import { Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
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
  const isEn = lang === 'en';

  const [checkingInit, setCheckingInit] = useState(portalService.isRemote);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);

  // Sign-in state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [demoSheetOpen, setDemoSheetOpen] = useState(false);

  // First-run Super Admin setup state
  const [setupDisplayName, setSetupDisplayName] = useState('');
  const [setupPhone, setSetupPhone] = useState('');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupConfirmPassword, setSetupConfirmPassword] = useState('');

  useEffect(() => {
    if (!portalService.isRemote) return;
    let cancelled = false;
    portalService
      .isInitialized()
      .then((initialized) => {
        if (!cancelled) {
          setNeedsBootstrap(!initialized);
          setCheckingInit(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setNeedsBootstrap(false);
          setCheckingInit(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError(isEn ? 'Enter username and password' : 'أدخل اسم المستخدم وكلمة المرور');
      return;
    }

    setLoading(true);
    try {
      const user = await portalService.login(username, password);
      if (!user) {
        setError(
          isEn
            ? 'Invalid credentials, or account is suspended or temporarily locked'
            : 'اسم المستخدم أو كلمة المرور غير صحيحة، أو الحساب موقوف أو مقفل مؤقتاً'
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

  const handleBootstrapSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (username.trim().length < 3) {
      setError(isEn ? 'Username must be at least 3 characters' : 'اسم المستخدم يجب أن لا يقل عن 3 أحرف');
      return;
    }
    if (setupDisplayName.trim().length < 2) {
      setError(isEn ? 'Enter your full name' : 'أدخل الاسم الكامل للمسؤول العام');
      return;
    }
    if (password.trim().length < 8) {
      setError(
        isEn
          ? 'Password must be at least 8 characters'
          : 'كلمة المرور يجب أن لا تقل عن 8 أحرف'
      );
      return;
    }
    if (password !== setupConfirmPassword) {
      setError(isEn ? 'Passwords do not match' : 'كلمتا المرور غير متطابقتين');
      return;
    }

    setLoading(true);
    try {
      const user = await portalService.bootstrapAdmin({
        username,
        display_name: setupDisplayName,
        password,
        phone: setupPhone,
        email: setupEmail,
      });
      setNeedsBootstrap(false);
      onSuccess(user);
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'تعذر إنشاء حساب المسؤول العام';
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
              {needsBootstrap && !checkingInit && (
                <p className="mt-1.5 text-xs font-medium" style={{ color: 'var(--app-muted)' }}>
                  {isEn
                    ? 'First-time setup: create the Super Admin account'
                    : 'إعداد أول تشغيل: أنشئ حساب المسؤول العام'}
                </p>
              )}
            </div>

            {checkingInit ? (
              <div className="app-card rounded-3xl p-8 flex flex-col items-center justify-center gap-3">
                <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'var(--app-primary)' }} />
                <span className="text-xs font-medium" style={{ color: 'var(--app-muted)' }}>
                  {isEn ? 'Checking system status...' : 'جارٍ التحقق من حالة البوابة...'}
                </span>
              </div>
            ) : needsBootstrap ? (
              <form
                onSubmit={handleBootstrapSubmit}
                className="app-card rounded-3xl p-5 space-y-3.5"
                noValidate
              >
                <div
                  className="flex items-start gap-2.5 rounded-2xl p-3 border text-xs leading-relaxed"
                  style={{
                    backgroundColor: 'var(--app-surface-2)',
                    borderColor: 'var(--app-border)',
                    color: 'var(--app-muted)',
                  }}
                >
                  <ShieldCheck
                    className="w-4.5 h-4.5 shrink-0 mt-0.5"
                    style={{ color: 'var(--app-primary)' }}
                  />
                  <span>
                    {isEn
                      ? 'This one-time screen locks permanently right after creating the first Super Admin.'
                      : 'تظهر هذه الشاشة مرة واحدة فقط وتُقفل تلقائياً للأبد فور إنشاء أول حساب مسؤول عام.'}
                  </span>
                </div>

                <div>
                  <label
                    htmlFor="setup-display-name"
                    className="block text-xs font-semibold mb-1.5"
                    style={{ color: 'var(--app-heading)' }}
                  >
                    {isEn ? 'Full Name *' : 'الاسم الكامل *'}
                  </label>
                  <input
                    id="setup-display-name"
                    type="text"
                    value={setupDisplayName}
                    onChange={(e) => {
                      setSetupDisplayName(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder={isEn ? 'e.g. Sameh — Admin' : 'مثال: سامح — المسؤول العام'}
                    className="app-input w-full min-h-[46px] px-3.5 rounded-xl"
                  />
                </div>

                <div>
                  <label
                    htmlFor="setup-username"
                    className="block text-xs font-semibold mb-1.5"
                    style={{ color: 'var(--app-heading)' }}
                  >
                    {isEn ? 'Username *' : 'اسم المستخدم *'}
                  </label>
                  <input
                    id="setup-username"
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
                    placeholder="admin"
                    className="app-input w-full min-h-[46px] px-3.5 rounded-xl text-start"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="setup-phone"
                      className="block text-xs font-semibold mb-1.5"
                      style={{ color: 'var(--app-heading)' }}
                    >
                      {isEn ? 'Phone' : 'الهاتف'}
                    </label>
                    <input
                      id="setup-phone"
                      type="tel"
                      dir="ltr"
                      value={setupPhone}
                      onChange={(e) => setSetupPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="app-input w-full min-h-[44px] px-3 rounded-xl text-start tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="setup-email"
                      className="block text-xs font-semibold mb-1.5"
                      style={{ color: 'var(--app-heading)' }}
                    >
                      {isEn ? 'Email' : 'البريد الإلكتروني'}
                    </label>
                    <input
                      id="setup-email"
                      type="email"
                      dir="ltr"
                      value={setupEmail}
                      onChange={(e) => setSetupEmail(e.target.value)}
                      placeholder="admin@domain.com"
                      className="app-input w-full min-h-[44px] px-3 rounded-xl text-start"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="setup-password"
                    className="block text-xs font-semibold mb-1.5"
                    style={{ color: 'var(--app-heading)' }}
                  >
                    {isEn ? 'Password (min 8 chars) *' : 'كلمة المرور (8 أحرف على الأقل) *'}
                  </label>
                  <div className="relative">
                    <input
                      id="setup-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      dir="ltr"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder="••••••••"
                      className="app-input w-full min-h-[46px] ps-3.5 pe-12 rounded-xl text-start"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute inset-y-0 end-0 w-11 inline-flex items-center justify-center rounded-xl transition-opacity hover:opacity-100 opacity-75"
                      style={{ color: 'var(--app-muted)' }}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="setup-confirm-password"
                    className="block text-xs font-semibold mb-1.5"
                    style={{ color: 'var(--app-heading)' }}
                  >
                    {isEn ? 'Confirm Password *' : 'تأكيد كلمة المرور *'}
                  </label>
                  <input
                    id="setup-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    dir="ltr"
                    value={setupConfirmPassword}
                    onChange={(e) => {
                      setSetupConfirmPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="••••••••"
                    className="app-input w-full min-h-[46px] px-3.5 rounded-xl text-start"
                  />
                </div>

                {error && (
                  <p
                    role="alert"
                    className="text-sm font-medium rounded-xl px-3.5 py-2.5 border"
                    style={{
                      backgroundColor: 'var(--app-danger-soft)',
                      borderColor: 'var(--app-danger-border)',
                      color: 'var(--app-danger-text)',
                    }}
                  >
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-glow w-full min-h-[48px] px-4 rounded-xl font-bold text-sm disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.99]"
                  style={{
                    backgroundColor: 'var(--app-primary)',
                    color: 'var(--app-text-on-accent)',
                  }}
                >
                  {loading && <Loader2 className="w-4.5 h-4.5 animate-spin" />}
                  <span>
                    {isEn ? 'Create Admin & Enter' : 'إنشاء حساب المسؤول والدخول'}
                  </span>
                </button>
              </form>
            ) : (
              <form
                onSubmit={handleLoginSubmit}
                className="app-card rounded-3xl p-5 space-y-4"
                noValidate
              >
                <div>
                  <label
                    htmlFor="login-username"
                    className="block text-xs font-semibold mb-1.5"
                    style={{ color: 'var(--app-heading)' }}
                  >
                    {isEn ? 'Username' : 'اسم المستخدم'}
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
                    className={`app-input w-full min-h-[46px] px-3.5 rounded-xl text-start ${
                      error && !username.trim() ? 'input-error-glow' : ''
                    }`}
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold mb-1.5"
                    style={{ color: 'var(--app-heading)' }}
                  >
                    {isEn ? 'Password' : 'كلمة المرور'}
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
                      className={`app-input w-full min-h-[46px] ps-3.5 pe-12 rounded-xl text-start ${
                        error && !password ? 'input-error-glow' : ''
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute inset-y-0 end-0 w-11 inline-flex items-center justify-center rounded-xl transition-opacity hover:opacity-100 opacity-75"
                      style={{ color: 'var(--app-muted)' }}
                      aria-label={
                        showPassword
                          ? isEn
                            ? 'Hide password'
                            : 'إخفاء كلمة المرور'
                          : isEn
                            ? 'Show password'
                            : 'إظهار كلمة المرور'
                      }
                    >
                      {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <p
                    role="alert"
                    className="text-sm font-medium rounded-xl px-3.5 py-2.5 border"
                    style={{
                      backgroundColor: 'var(--app-danger-soft)',
                      borderColor: 'var(--app-danger-border)',
                      color: 'var(--app-danger-text)',
                    }}
                  >
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-glow w-full min-h-[48px] px-4 rounded-xl font-bold text-sm disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.99]"
                  style={{
                    backgroundColor: 'var(--app-primary)',
                    color: 'var(--app-text-on-accent)',
                  }}
                >
                  {loading && <Loader2 className="w-4.5 h-4.5 animate-spin" />}
                  <span>{isEn ? 'Sign In' : 'تسجيل الدخول'}</span>
                </button>
              </form>
            )}

            <div className="mt-4 flex justify-center">
              <PWAInstallButton variant="subtle" />
            </div>

            {!portalService.isRemote && (
              <div className="mt-3 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => setDemoSheetOpen(true)}
                  className="text-xs font-semibold hover:underline min-h-[36px] px-2"
                  style={{ color: 'var(--app-primary)' }}
                >
                  {isEn ? 'Demo Accounts' : 'حسابات التجربة'}
                </button>
              </div>
            )}
          </div>
        </main>
      </div>

      <BottomSheet
        open={demoSheetOpen}
        onClose={() => setDemoSheetOpen(false)}
        title={isEn ? 'Demo Accounts' : 'حسابات التجربة'}
        maxWidthClass="max-w-lg"
      >
        <div className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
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
              className="w-full min-h-[56px] py-3 flex items-center justify-between gap-3 text-start -mx-2 px-2 rounded-xl transition-colors hover:bg-black/5 dark:hover:bg-white/5"
              style={{ borderColor: 'var(--app-border)' }}
            >
              <div className="min-w-0">
                <div className="text-sm font-bold truncate" style={{ color: 'var(--app-heading)' }}>
                  {acc.label}
                </div>
                <div className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--app-muted)' }}>
                  {getRoleLabel(acc.role, lang)} · <span dir="ltr">{acc.username}</span>
                </div>
              </div>
              <span
                className="text-xs font-bold whitespace-nowrap shrink-0"
                style={{ color: 'var(--app-primary)' }}
              >
                {isEn ? 'Fill' : 'تعبئة'}
              </span>
            </button>
          ))}
        </div>
      </BottomSheet>
    </div>
  );
}
