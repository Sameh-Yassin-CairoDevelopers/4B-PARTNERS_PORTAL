import { Moon, Sun, Sunrise } from 'lucide-react';

export type PortalTheme = 'light' | 'sand' | 'dark';

export const THEME_LABELS: Record<PortalTheme, string> = {
  light: 'نهاري',
  sand: 'رملي',
  dark: 'ليلي',
};

interface ThemeSwitcherProps {
  theme: PortalTheme;
  onChange: (theme: PortalTheme) => void;
  variant?: 'segmented' | 'icon';
}

export function applyPortalTheme(theme: PortalTheme) {
  const root = document.documentElement;
  root.classList.remove('dark', 'sand');
  if (theme === 'dark') root.classList.add('dark');
  else if (theme === 'sand') root.classList.add('sand');
  try {
    localStorage.setItem('4b-portal-theme', theme);
  } catch {
    // Ignore storage errors
  }
}

export function nextPortalTheme(current: PortalTheme): PortalTheme {
  if (current === 'light') return 'sand';
  if (current === 'sand') return 'dark';
  return 'light';
}

export function ThemeSwitcher({ theme, onChange, variant = 'segmented' }: ThemeSwitcherProps) {
  if (variant === 'icon') {
    const next = nextPortalTheme(theme);
    const label = `المظهر: ${THEME_LABELS[theme]} — اضغط للتبديل إلى ${THEME_LABELS[next]}`;
    return (
      <button
        type="button"
        onClick={() => onChange(next)}
        title={label}
        aria-label={label}
        className="min-w-[44px] min-h-[44px] rounded-2xl bg-slate-100/90 dark:bg-[#1A314A] text-slate-700 dark:text-slate-200 active:scale-[0.94] inline-flex items-center justify-center transition-all hover:shadow-sm"
      >
        {theme === 'light' && <Sun className="w-5 h-5 text-[#30649C]" />}
        {theme === 'sand' && <Sunrise className="w-5 h-5 text-[#C47C1A]" />}
        {theme === 'dark' && <Moon className="w-5 h-5 text-[#FBBF24]" />}
      </button>
    );
  }

  const options: { id: PortalTheme; label: string; icon: typeof Sun }[] = [
    { id: 'light', label: 'نهاري', icon: Sun },
    { id: 'sand', label: 'رملي', icon: Sunrise },
    { id: 'dark', label: 'ليلي', icon: Moon },
  ];

  return (
    <div
      role="group"
      aria-label="اختيار مظهر التطبيق"
      className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0B1623] border border-slate-200 dark:border-[#233E5C]"
    >
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = theme === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`min-h-[40px] px-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${
              active
                ? opt.id === 'sand'
                  ? 'bg-[#D97706] text-white shadow-sm'
                  : 'bg-[#30649C] text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-[#122336]'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
