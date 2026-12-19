import { Download, Share, Smartphone } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../../hooks/usePWAInstall.ts';
import { useI18n } from '../../lib/i18n.ts';
import { BottomSheet } from './BottomSheet.tsx';

interface PWAInstallButtonProps {
  variant?: 'row' | 'compact' | 'subtle';
}

export function PWAInstallButton({ variant = 'row' }: PWAInstallButtonProps) {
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
          className="w-full min-h-[44px] px-3 rounded-xl border border-[#07558B]/30 dark:border-[#60A5FA]/30 bg-[#07558B]/5 dark:bg-[#07558B]/15 text-[#062F4A] dark:text-slate-100 hover:bg-[#07558B]/10 dark:hover:bg-[#07558B]/25 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
        >
          <Download className="w-4 h-4 text-[#07558B] dark:text-[#60A5FA] shrink-0" />
          <span>{lang === 'ar' ? 'تثبيت التطبيق' : 'Install App'}</span>
        </button>
      )}

      {variant === 'subtle' && (
        <button
          type="button"
          onClick={handleClick}
          className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-[#1D3A4F] bg-white dark:bg-[#0D202E] text-xs font-semibold text-[#062F4A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#132C3E] inline-flex items-center gap-2 transition-colors"
        >
          <Download className="w-3.5 h-3.5 text-[#07558B] dark:text-[#60A5FA]" />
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
