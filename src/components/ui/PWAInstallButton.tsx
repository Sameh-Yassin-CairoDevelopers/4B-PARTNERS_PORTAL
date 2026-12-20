import { Download, Share, Smartphone } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../../hooks/usePWAInstall.ts';
import { useI18n } from '../../lib/i18n.ts';
import { BottomSheet } from './BottomSheet.tsx';

interface PWAInstallButtonProps {
  variant?: 'row' | 'compact' | 'subtle';
  surface?: 'default' | 'sidebar';
  iconOnly?: boolean;
}

export function PWAInstallButton({
  variant = 'row',
  surface = 'default',
  iconOnly = false,
}: PWAInstallButtonProps) {
  const { lang } = useI18n();
  const { canPromptNatively, shouldShowInstallUI, install } = usePWAInstall();
  const [iosModalOpen, setIosModalOpen] = useState(false);

  if (!shouldShowInstallUI) return null;

  const handleClick = async () => {
    if (canPromptNatively) {
      await install();
    } else {
      setIosModalOpen(true);
    }
  };

  const isSidebar = surface === 'sidebar';

  return (
    <>
      {variant === 'row' && (
        <button
          type="button"
          onClick={handleClick}
          className="w-full min-h-[52px] px-4 sm:px-5 flex items-center justify-between text-sm font-medium text-[#07558B] dark:text-[#60A5FA] hover:bg-slate-50 dark:hover:bg-[#132C3E] transition-colors"
        >
          <span className="inline-flex items-center gap-2.5">
            <Smartphone className="w-4.5 h-4.5 shrink-0" />
            <span>{lang === 'ar' ? 'تثبيت التطبيق على الهاتف' : 'Install App'}</span>
          </span>
          <Download className="w-4.5 h-4.5 shrink-0" />
        </button>
      )}

      {variant === 'compact' && (
        <button
          type="button"
          onClick={handleClick}
          title={lang === 'ar' ? 'تثبيت التطبيق' : 'Install App'}
          className={`w-full h-10 ${
            iconOnly ? 'px-0' : 'px-3'
          } rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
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
          <Download
            className="w-4 h-4 shrink-0"
            style={{ color: isSidebar ? 'var(--app-turquoise)' : 'var(--app-primary)' }}
          />
          {!iconOnly && <span className="truncate">{lang === 'ar' ? 'تثبيت التطبيق' : 'Install App'}</span>}
        </button>
      )}

      {variant === 'subtle' && (
        <button
          type="button"
          onClick={handleClick}
          className="h-10 px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors hover:opacity-90"
          style={{
            backgroundColor: 'var(--app-surface)',
            borderColor: 'var(--app-border)',
            color: 'var(--app-heading)',
          }}
        >
          <Download className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
          <span>{lang === 'ar' ? 'تثبيت التطبيق' : 'Install App'}</span>
        </button>
      )}

      <BottomSheet
        open={iosModalOpen}
        onClose={() => setIosModalOpen(false)}
        title={lang === 'ar' ? 'تثبيت 4B Partner' : 'Install 4B Partner'}
        subtitle={lang === 'ar' ? 'iPhone / iPad' : 'Add to Home Screen'}
        maxWidthClass="sm:max-w-sm"
      >
        <ol className="space-y-3 text-sm text-[#062F4A] dark:text-slate-200 leading-relaxed">
          <li className="flex items-start gap-2.5">
            <span className="w-6 h-6 rounded-full bg-[#07558B]/10 text-[#07558B] dark:text-[#60A5FA] text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
              1
            </span>
            <span>
              {lang === 'ar' ? (
                <>
                  اضغط على زر المشاركة <Share className="w-4 h-4 inline mx-0.5 text-[#07558B] dark:text-[#60A5FA]" /> في Safari.
                </>
              ) : (
                <>
                  Tap Share <Share className="w-4 h-4 inline mx-0.5 text-[#07558B] dark:text-[#60A5FA]" /> in Safari.
                </>
              )}
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="w-6 h-6 rounded-full bg-[#07558B]/10 text-[#07558B] dark:text-[#60A5FA] text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
              2
            </span>
            <span>
              {lang === 'ar'
                ? 'اختر «إضافة إلى الشاشة الرئيسية».'
                : 'Select "Add to Home Screen".'}
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="w-6 h-6 rounded-full bg-[#07558B]/10 text-[#07558B] dark:text-[#60A5FA] text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
              3
            </span>
            <span>{lang === 'ar' ? 'اضغط «إضافة».' : 'Tap "Add".'}</span>
          </li>
        </ol>
      </BottomSheet>
    </>
  );
}
