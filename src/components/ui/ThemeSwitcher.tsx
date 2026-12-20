import { Check, Palette } from 'lucide-react';
import { useState } from 'react';
import { useI18n } from '../../lib/i18n.ts';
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
  nameEn: string;
  subtitle: string;
  subtitleEn: string;
  isDark: boolean;
  swatches: [string, string, string];
  themeColor: string;
}

export const PORTAL_THEMES: ThemeMeta[] = [
  {
    id: 'light',
    name: 'نهاري 4B',
    nameEn: '4B Light',
    subtitle: 'الأزرق السماوي الرسمي',
    subtitleEn: 'Official 4B Light',
    isDark: false,
    swatches: ['#F7F9FC', '#30649C', '#F97316'],
    themeColor: '#1F4571',
  },
  {
    id: 'dark',
    name: 'ليلي 4B',
    nameEn: '4B Dark',
    subtitle: 'الأزرق الليلي الهادئ',
    subtitleEn: 'Calm Midnight Blue',
    isDark: true,
    swatches: ['#0B1623', '#30649C', '#F97316'],
    themeColor: '#0B1623',
  },
  {
    id: 'pharaonic',
    name: 'ملكي فرعوني',
    nameEn: 'Pharaonic Royal',
    subtitle: 'بردي وفيروزي وذهب ملكي',
    subtitleEn: 'Papyrus, Turquoise & Royal Gold',
    isDark: false,
    swatches: ['#0D9488', '#D9A441', '#08734A'],
    themeColor: '#03263B',
  },
  {
    id: 'crest_dark',
    name: 'ملكي أوروبي',
    nameEn: 'European Royal',
    subtitle: 'أسود كحلي وذهب كريست',
    subtitleEn: 'Obsidian Navy & Gold',
    isDark: true,
    swatches: ['#0D1B2A', '#1B263B', '#D4AF37'],
    themeColor: '#0D1B2A',
  },
  {
    id: 'crest_cream',
    name: 'عاجي ملكي',
    nameEn: 'Ivory Royal',
    subtitle: 'كريمي فاخر وكحلي',
    subtitleEn: 'Champagne Cream & Navy',
    isDark: false,
    swatches: ['#F5F1E6', '#0D1B2A', '#D4AF37'],
    themeColor: '#0D1B2A',
  },
  {
    id: 'nile_emerald',
    name: 'زمردي ليلي',
    nameEn: 'Night Emerald',
    subtitle: 'أخضر ليلي وذهب دافئ',
    subtitleEn: 'Deep Emerald & Gold',
    isDark: true,
    swatches: ['#071916', '#10B981', '#E5B94C'],
    themeColor: '#071916',
  },
];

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
  surface?: 'default' | 'sidebar';
  iconOnly?: boolean;
}

function ThemeGrid({
  theme,
  onChange,
}: {
  theme: PortalTheme;
  onChange: (theme: PortalTheme) => void;
}) {
  const { lang } = useI18n();

  return (
    <div
      role="radiogroup"
      aria-label={lang === 'ar' ? 'اختيار مظهر التطبيق' : 'Select app theme'}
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
            className={`relative text-start p-3 rounded-xl border transition-all active:scale-[0.98] ${
              active
                ? 'border-[var(--app-primary)] ring-2 ring-[var(--app-primary)]/25 bg-[var(--app-surface-2)]'
                : 'border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-hover)]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center -space-x-1 rtl:space-x-reverse">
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
              {lang === 'en' ? item.nameEn : item.name}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {lang === 'en' ? item.subtitleEn : item.subtitle}
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function ThemeSwitcher({
  theme,
  onChange,
  variant = 'grid',
  surface = 'default',
  iconOnly = false,
}: ThemeSwitcherProps) {
  const { lang } = useI18n();
  const [open, setOpen] = useState(false);

  if (variant === 'grid') {
    return <ThemeGrid theme={theme} onChange={onChange} />;
  }

  const currentMeta = PORTAL_THEMES.find((t) => t.id === theme) || PORTAL_THEMES[0];
  const currentName = lang === 'en' ? currentMeta.nameEn : currentMeta.name;
  const isSidebar = surface === 'sidebar';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={currentName}
        aria-label={lang === 'ar' ? `تغيير المظهر (${currentName})` : `Change theme (${currentName})`}
        className={`${
          isSidebar ? 'w-full h-10 hover:bg-[var(--sidebar-hover)]' : 'w-10 h-10'
        } rounded-xl active:scale-[0.94] inline-flex items-center justify-center transition-all ${
          isSidebar
            ? 'bg-transparent border border-transparent'
            : 'border bg-[var(--app-surface-2)] text-[var(--app-heading)] border-[var(--app-border)] hover:border-[var(--app-border-strong)]'
        }`}
        style={
          isSidebar
            ? {
                color: 'var(--sidebar-theme-color)',
              }
            : undefined
        }
      >
        <Palette
          className="w-[18px] h-[18px] shrink-0"
          style={{ color: isSidebar ? 'var(--sidebar-theme-color)' : 'var(--app-gold)' }}
        />
      </button>

      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title={lang === 'ar' ? 'اختر مظهر التطبيق' : 'Choose App Theme'}
        subtitle={lang === 'ar' ? `المظهر النشط الآن: ${currentName}` : `Active: ${currentName}`}
        maxWidthClass="sm:max-w-md"
        footer={
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="btn-glow w-full min-h-[44px] rounded-xl text-sm font-semibold transition-colors"
            style={{
              backgroundColor: 'var(--app-primary)',
              color: 'var(--app-text-on-accent)',
            }}
          >
            {lang === 'ar' ? 'تم — إغلاق' : 'Done'}
          </button>
        }
      >
        <ThemeGrid theme={theme} onChange={onChange} />
      </BottomSheet>
    </>
  );
}
