import { Languages } from 'lucide-react';
import { useI18n, type PortalLang } from '../../lib/i18n.ts';

interface LanguageToggleProps {
  variant?: 'segmented' | 'compact' | 'header';
}

export function LanguageToggle({ variant = 'segmented' }: LanguageToggleProps) {
  const { lang, setLang } = useI18n();

  if (variant === 'header') {
    const next: PortalLang = lang === 'ar' ? 'en' : 'ar';
    return (
      <button
        type="button"
        onClick={() => setLang(next)}
        aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
        className="min-w-[38px] min-h-[38px] px-2.5 rounded-xl bg-white/12 hover:bg-white/20 active:scale-[0.94] inline-flex items-center justify-center gap-1 text-[11px] font-bold transition-all border border-white/15"
        style={{ color: 'var(--nav-label-active)' }}
      >
        <Languages className="w-3.5 h-3.5 shrink-0" />
        <span>{lang === 'ar' ? 'EN' : 'ع'}</span>
      </button>
    );
  }

  if (variant === 'compact') {
    const next: PortalLang = lang === 'ar' ? 'en' : 'ar';
    return (
      <button
        type="button"
        onClick={() => setLang(next)}
        aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
        className="min-w-[44px] min-h-[44px] px-3 rounded-2xl bg-slate-100/90 dark:bg-[#1A314A] text-[#0E1A2B] dark:text-slate-100 active:scale-[0.94] inline-flex items-center justify-center gap-1.5 text-xs font-bold transition-all border border-transparent hover:border-[var(--app-border-strong)]"
      >
        <Languages className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
        <span>{lang === 'ar' ? 'EN' : 'ع'}</span>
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
