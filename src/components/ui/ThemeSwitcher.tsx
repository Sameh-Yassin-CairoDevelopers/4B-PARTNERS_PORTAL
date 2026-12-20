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
  swatches: [string, string, string, string];
  themeColor: string;
}

export const PORTAL_THEMES: ThemeMeta[] = [
  {
    id: 'light',
    name: 'نهاري 4B',
    nameEn: '4B Light',
    subtitle: 'سحابي وأزرق وفيروزي وبرتقالي',
    subtitleEn: 'Cloud, Blue, Cyan & Orange',
    isDark: false,
    swatches: ['#F3F7FC', '#2563EB', '#0891B2', '#EA580C'],
    themeColor: '#1D426E',
  },
  {
    id: 'dark',
    name: 'ليلي 4B',
    nameEn: '4B Dark',
    subtitle: 'كحلي ليلي وأزرق وسماوي وبرتقالي',
    subtitleEn: 'Midnight, Azure, Cyan & Orange',
    isDark: true,
    swatches: ['#08121E', '#3B82F6', '#22D3EE', '#F97316'],
    themeColor: '#08121E',
  },
  {
    id: 'pharaonic',
    name: 'ملكي فرعوني',
    nameEn: 'Pharaonic Royal',
    subtitle: 'عاجي وفيروزي وذهب ملكي وملاكيت',
    subtitleEn: 'Ivory, Turquoise, Gold & Malachite',
    isDark: false,
    swatches: ['#F7EED7', '#0D9488', '#D9A441', '#08734A'],
    themeColor: '#03263B',
  },
  {
    id: 'crest_dark',
    name: 'ملكي أوروبي',
    nameEn: 'European Royal',
    subtitle: 'كحلي وأزرق فولاذي وذهب وعاجي',
    subtitleEn: 'Obsidian, Steel Blue, Gold & Ivory',
    isDark: true,
    swatches: ['#0D1B2A', '#2B4570', '#D4AF37', '#F5F1E6'],
    themeColor: '#0D1B2A',
  },
  {
    id: 'crest_cream',
    name: 'عاجي ملكي',
    nameEn: 'Ivory Royal',
    subtitle: 'عاجي وكحلي وذهب وفيروزي داكن',
    subtitleEn: 'Ivory, Navy, Gold & Deep Teal',
    isDark: false,
    swatches: ['#F5F1E6', '#0D1B2A', '#B88B20', '#0D7A72'],
    themeColor: '#0D1B2A',
  },
  {
    id: 'nile_emerald',
    name: 'زمردي ليلي',
    nameEn: 'Night Emerald',
    subtitle: 'أخضر ليلي وزمردي وفيروزي وذهب',
    subtitleEn: 'Forest, Emerald, Teal & Gold',
    isDark: true,
    swatches: ['#071916', '#10B981', '#2DD4BF', '#E5B94C'],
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
            className="relative overflow-hidden text-start p-3 pb-3.5 rounded-2xl border transition-all active:scale-[0.98]"
            style={
              active
                ? {
                    borderColor: 'var(--app-primary)',
                    backgroundColor: 'var(--app-surface-2)',
                    boxShadow: '0 0 0 2px var(--app-primary-soft)',
                  }
                : {
                    borderColor: 'var(--app-border)',
                    backgroundColor: 'var(--app-surface)',
                  }
            }
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center -space-x-1 rtl:space-x-reverse">
                {item.swatches.map((color, idx) => (
                  <span
                    key={`${item.id}-${idx}`}
                    className="w-4.5 h-4.5 rounded-full border shrink-0 shadow-2xs"
                    style={{
                      backgroundColor: color,
                      borderColor: 'rgba(15, 23, 42, 0.18)',
                    }}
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
            <div
              className="text-xs font-bold truncate"
              style={{ color: 'var(--app-heading)' }}
            >
              {lang === 'en' ? item.nameEn : item.name}
            </div>
            <div
              className="text-[10.5px] truncate mt-0.5 leading-snug"
              style={{ color: 'var(--app-muted)' }}
            >
              {lang === 'en' ? item.subtitleEn : item.subtitle}
            </div>
            {/* 4-color signature accent strip */}
            <div
              className="absolute inset-x-0 bottom-0 h-1 grid grid-cols-4"
              aria-hidden="true"
            >
              {item.swatches.map((color, idx) => (
                <span key={`${item.id}-bar-${idx}`} style={{ backgroundColor: color }} />
              ))}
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
