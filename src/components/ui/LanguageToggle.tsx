import { useI18n, type PortalLang } from '../../lib/i18n.ts';

interface LanguageToggleProps {
  variant?: 'segmented' | 'compact' | 'header';
  surface?: 'default' | 'sidebar';
}

export function LanguageToggle({
  variant = 'segmented',
  surface = 'default',
}: LanguageToggleProps) {
  const { lang, setLang } = useI18n();

  if (variant === 'header') {
    const next: PortalLang = lang === 'ar' ? 'en' : 'ar';
    return (
      <button
        type="button"
        onClick={() => setLang(next)}
        aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
        className="min-w-[38px] min-h-[38px] px-2.5 rounded-xl bg-white/12 hover:bg-white/20 active:scale-[0.94] inline-flex items-center justify-center text-xs font-bold tracking-wide transition-all border border-white/15"
        style={{ color: 'var(--nav-label-active)' }}
      >
        <span>{lang === 'ar' ? 'EN' : 'AR'}</span>
      </button>
    );
  }

  if (variant === 'compact') {
    const next: PortalLang = lang === 'ar' ? 'en' : 'ar';
    const isSidebar = surface === 'sidebar';
    return (
      <button
        type="button"
        onClick={() => setLang(next)}
        title={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
        aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
        className={`${
          isSidebar ? 'w-full h-10' : 'min-w-[40px] h-10 px-3'
        } rounded-xl active:scale-[0.94] inline-flex items-center justify-center text-xs font-bold tracking-wide transition-all border ${
          isSidebar
            ? 'hover:opacity-90'
            : 'bg-[var(--app-surface-2)] text-[var(--app-heading)] border-[var(--app-border)] hover:border-[var(--app-border-strong)]'
        }`}
        style={
          isSidebar
            ? {
                backgroundColor: 'var(--sidebar-btn-bg)',
                borderColor: 'var(--sidebar-btn-border)',
                color: 'var(--sidebar-text)',
              }
            : undefined
        }
      >
        <span>{lang === 'ar' ? 'EN' : 'AR'}</span>
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label={lang === 'ar' ? 'لغة التطبيق' : 'App Language'}
      className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#081520] border border-[var(--app-border)]"
    >
      <button
        type="button"
        onClick={() => setLang('ar')}
        aria-pressed={lang === 'ar'}
        className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-all ${
          lang === 'ar'
            ? 'bg-[var(--app-primary)] text-[var(--app-text-on-accent)] shadow-xs'
            : 'text-slate-600 dark:text-slate-300 hover:text-[#0E1A2B] dark:hover:text-white'
        }`}
      >
        العربية
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-all ${
          lang === 'en'
            ? 'bg-[var(--app-primary)] text-[var(--app-text-on-accent)] shadow-xs'
            : 'text-slate-600 dark:text-slate-300 hover:text-[#0E1A2B] dark:hover:text-white'
        }`}
      >
        English
      </button>
    </div>
  );
}
