import { Check, Palette } from 'lucide-react';
import { useState } from 'react';
import { BottomSheet } from './BottomSheet.tsx';

export type PortalTheme =
  | 'light'
  | 'dark'
  | 'pharaonic'
  | 'crest_dark'
  | 'crest_cream'
  | 'nile_emerald';

export interface ThemeMeta {
  id: PortalTheme;
  name: string;
  subtitle: string;
  isDark: boolean;
  swatches: [string, string, string];
  themeColor: string;
}

export const PORTAL_THEMES: ThemeMeta[] = [
  {
    id: 'light',
    name: 'نهاري 4B',
    subtitle: 'الأزرق السماوي الرسمي',
    isDark: false,
    swatches: ['#F7F9FC', '#30649C', '#F97316'],
    themeColor: '#1F4571',
  },
  {
    id: 'dark',
    name: 'ليلي 4B',
    subtitle: 'الأزرق الليلي الهادئ',
    isDark: true,
    swatches: ['#0B1623', '#30649C', '#F97316'],
    themeColor: '#0B1623',
  },
  {
    id: 'pharaonic',
    name: 'ملكي فرعوني',
    subtitle: 'رمال دافئة وذهب ملكي',
    isDark: false,
    swatches: ['#F4D7A2', '#07558B', '#D9A441'],
    themeColor: '#03263B',
  },
  {
    id: 'crest_dark',
    name: 'ملكي أوروبي',
    subtitle: 'أسود كحلي وذهب كريست',
    isDark: true,
    swatches: ['#0D1B2A', '#1B263B', '#D4AF37'],
    themeColor: '#0D1B2A',
  },
  {
    id: 'crest_cream',
    name: 'عاجي ملكي',
    subtitle: 'كريمي فاخر وكحلي',
    isDark: false,
    swatches: ['#F5F1E6', '#0D1B2A', '#D4AF37'],
    themeColor: '#0D1B2A',
  },
  {
    id: 'nile_emerald',
    name: 'زمردي ليلي',
    subtitle: 'أخضر ليلي وذهب دافئ',
    isDark: true,
    swatches: ['#071916', '#10B981', '#E5B94C'],
    themeColor: '#071916',
  },
];

export const THEME_LABELS: Record<PortalTheme, string> = PORTAL_THEMES.reduce(
  (acc, t) => {
    acc[t.id] = t.name;
    return acc;
  },
  {} as Record<PortalTheme, string>
);

export function isValidPortalTheme(value: string | null | undefined): value is PortalTheme {
  return PORTAL_THEMES.some((t) => t.id === value);
}

export function applyPortalTheme(theme: PortalTheme) {
  const meta = PORTAL_THEMES.find((t) => t.id === theme) || PORTAL_THEMES[0];
  const root = document.documentElement;
  root.classList.remove('dark', 'sand');
  if (meta.isDark) {
    root.classList.add('dark');
  }
  root.setAttribute('data-theme', meta.id);

  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', meta.themeColor);
  }

  try {
    localStorage.setItem('4b-portal-theme', meta.id);
  } catch {
    // Ignore storage errors
  }
}

interface ThemeSwitcherProps {
  theme: PortalTheme;
  onChange: (theme: PortalTheme) => void;
  variant?: 'grid' | 'icon';
}

function ThemeGrid({
  theme,
  onChange,
}: {
  theme: PortalTheme;
  onChange: (theme: PortalTheme) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="اختيار مظهر التطبيق"
      className="grid grid-cols-2 gap-2.5"
    >
      {PORTAL_THEMES.map((item) => {
        const active = theme === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(item.id)}
            className={`relative text-right p-3 rounded-xl border transition-all active:scale-[0.98] ${
              active
                ? 'border-[var(--app-primary)] ring-2 ring-[var(--app-primary)]/25 bg-[var(--app-surface-2)]'
                : 'border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-hover)]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center -space-x-1 space-x-reverse">
                {item.swatches.map((color, idx) => (
                  <span
                    key={`${item.id}-${idx}`}
                    className="w-4.5 h-4.5 rounded-full border border-black/15 dark:border-white/20 shrink-0"
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
              {active && (
                <span
                  className="w-5 h-5 rounded-full inline-flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: 'var(--app-primary)',
                    color: 'var(--app-text-on-accent)',
                  }}
                >
                  <Check className="w-3 h-3" strokeWidth={2.75} />
                </span>
              )}
            </div>
            <div className="text-xs font-bold text-[#0E1A2B] dark:text-slate-100 truncate">
              {item.name}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {item.subtitle}
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function ThemeSwitcher({ theme, onChange, variant = 'grid' }: ThemeSwitcherProps) {
  const [open, setOpen] = useState(false);

  if (variant === 'grid') {
    return <ThemeGrid theme={theme} onChange={onChange} />;
  }

  const currentMeta = PORTAL_THEMES.find((t) => t.id === theme) || PORTAL_THEMES[0];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={`المظهر الحالي: ${currentMeta.name}`}
        aria-label={`تغيير المظهر (${currentMeta.name})`}
        className="min-w-[44px] min-h-[44px] px-2.5 rounded-2xl bg-slate-100/90 dark:bg-[#1A314A] text-[#0E1A2B] dark:text-slate-100 active:scale-[0.94] inline-flex items-center justify-center gap-1.5 transition-all border border-transparent hover:border-[var(--app-border-strong)]"
      >
        <Palette className="w-4.5 h-4.5 shrink-0" style={{ color: 'var(--app-gold)' }} />
        <span className="hidden sm:inline text-xs font-semibold whitespace-nowrap">
          {currentMeta.name}
        </span>
      </button>

      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title="اختر مظهر التطبيق"
        subtitle={`المظهر النشط الآن: ${currentMeta.name}`}
        maxWidthClass="sm:max-w-md"
      >
        <ThemeGrid
          theme={theme}
          onChange={(next) => {
            onChange(next);
            setOpen(false);
          }}
        />
      </BottomSheet>
    </>
  );
}
