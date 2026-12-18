import { Eye, EyeOff, Loader2, Moon, Sun } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { BrandMark } from '../ui/BrandMark.tsx';
import { BottomSheet } from '../ui/BottomSheet.tsx';
import { DEMO_ACCOUNTS_INFO } from '../../lib/seedData.ts';
import { portalService } from '../../lib/portalService.ts';
import { ROLE_LABELS, type PortalUser } from '../../types/portal.ts';

interface LoginViewProps {
  onSuccess: (user: PortalUser) => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

export function LoginView({ onSuccess, isDark, onToggleTheme }: LoginViewProps) {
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
      setError('أدخل اسم المستخدم وكلمة المرور');
      return;
    }

    setLoading(true);
    try {
      const user = await portalService.login(username, password);
      if (!user) {
        setError('اسم المستخدم أو كلمة المرور غير صحيحة، أو الحساب موقوف');
        return;
      }
      onSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#EBF0F5] dark:bg-[#040B11] flex justify-center">
      <div className="w-full max-w-lg min-h-dvh bg-[#F8FAFC] dark:bg-[#07131C] sm:border-x sm:border-slate-200 dark:sm:border-[#1D3A4F] flex flex-col px-5 py-6 pt-safe pb-safe">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onToggleTheme}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-[#1D3A4F] bg-white dark:bg-[#0D202E] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#132C3E] transition-colors"
            aria-label={isDark ? 'التبديل للوضع الفاتح' : 'التبديل للوضع الداكن'}
          >
            {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
        </div>

        <main className="flex-1 flex items-center justify-center py-4">
          <div className="w-full max-w-sm">
            <div className="flex flex-col items-center text-center mb-7">
              <BrandMark size="xl" />
              <h1 className="mt-4 text-2xl font-bold text-[#062F4A] dark:text-slate-100">
                بوابة شركاء 4B
              </h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                شركة مشاوير للمنصات الرقمية
              </p>
            </div>

          <form
            onSubmit={handleSubmit}
            className="bg-white dark:bg-[#0D202E] border border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-5 space-y-4"
            noValidate
          >
            <div>
              <label
                htmlFor="login-username"
                className="block text-sm font-medium text-[#062F4A] dark:text-slate-200 mb-1.5"
              >
                اسم المستخدم
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                dir="ltr"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="username"
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 text-right placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#07558B] focus:border-[#07558B]"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-[#062F4A] dark:text-slate-200 mb-1.5"
              >
                كلمة المرور
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[46px] ps-3.5 pe-12 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 text-right placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#07558B] focus:border-[#07558B]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 end-0 w-11 inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-[#062F4A] dark:hover:text-white"
                  aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                >
                  {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                </button>
              </div>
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
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#062F4A] hover:bg-[#07558B] dark:bg-[#07558B] dark:hover:bg-[#0969AB] text-white font-semibold text-sm transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {loading && <Loader2 className="w-4.5 h-4.5 animate-spin" />}
              <span>تسجيل الدخول</span>
            </button>
          </form>

          {!portalService.isRemote && (
            <div className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>وضع المعاينة المحلية</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setDemoSheetOpen(true)}
                className="font-semibold text-[#07558B] dark:text-[#60A5FA] hover:underline min-h-[36px] px-1"
              >
                حسابات التجربة
              </button>
            </div>
          )}
        </div>
      </main>
      </div>

      <BottomSheet
        open={demoSheetOpen}
        onClose={() => setDemoSheetOpen(false)}
        title="حسابات التجربة السريعة"
        subtitle="اضغط على أي حساب لتعبئة بيانات الدخول"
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
              className="w-full min-h-[56px] py-3 flex items-center justify-between gap-3 text-right hover:bg-slate-50 dark:hover:bg-[#132C3E] -mx-2 px-2 rounded-lg transition-colors"
            >
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#062F4A] dark:text-slate-100 truncate">
                  {acc.label}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {ROLE_LABELS[acc.role]} · <span dir="ltr">{acc.username}</span>
                </div>
              </div>
              <span className="text-xs font-semibold text-[#07558B] dark:text-[#60A5FA] whitespace-nowrap shrink-0">
                تعبئة
              </span>
            </button>
          ))}
        </div>
      </BottomSheet>
    </div>
  );
}
