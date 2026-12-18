import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  maxWidthClass?: string;
}

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidthClass = 'sm:max-w-2xl',
}: BottomSheetProps) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute inset-0 bg-[#062F4A]/50 dark:bg-black/70 backdrop-blur-[2px] cursor-default"
        aria-label="إغلاق النافذة"
      />
      <div
        className={`relative sheet-enter w-full ${maxWidthClass} max-h-[92dvh] sm:max-h-[86vh] flex flex-col bg-white dark:bg-[#0D202E] rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-[#1D3A4F] overflow-hidden`}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-600" />
        </div>
        <div className="flex items-start justify-between gap-4 px-5 py-3.5 border-b border-slate-200 dark:border-[#1D3A4F]">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-semibold text-[#062F4A] dark:text-slate-100 truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] -m-2 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-[#062F4A] dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#132C3E] transition-colors shrink-0"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="border-t border-slate-200 dark:border-[#1D3A4F] px-5 py-3.5 pb-safe bg-slate-50 dark:bg-[#0A1924]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
