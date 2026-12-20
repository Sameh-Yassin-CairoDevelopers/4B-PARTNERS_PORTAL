import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../../lib/i18n.ts';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  maxWidthClass?: string;
  zIndexClass?: string;
}

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidthClass = 'sm:max-w-2xl',
  zIndexClass = 'z-[70]',
}: BottomSheetProps) {
  const { lang } = useI18n();

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-end sm:items-center justify-center`}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute inset-0 backdrop-blur-[2px] cursor-default touch-none"
        style={{ backgroundColor: 'var(--sheet-backdrop)' }}
        aria-label={lang === 'ar' ? 'إغلاق النافذة' : 'Close dialog'}
      />
      <div
        className={`relative sheet-enter w-full ${maxWidthClass} max-h-[85dvh] sm:max-h-[86vh] flex flex-col rounded-t-3xl sm:rounded-2xl border shadow-2xl overflow-hidden`}
        style={{
          backgroundColor: 'var(--sheet-bg)',
          borderColor: 'var(--sheet-border)',
          color: 'var(--app-text)',
        }}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <div className="w-10 h-1 rounded-full opacity-35" style={{ backgroundColor: 'var(--app-muted)' }} />
        </div>
        <div
          className="flex items-start justify-between gap-4 px-5 py-3.5 border-b shrink-0"
          style={{
            backgroundColor: 'var(--sheet-header-bg)',
            borderColor: 'var(--sheet-border)',
          }}
        >
          <div className="min-w-0">
            <h2
              className="text-base sm:text-lg font-semibold truncate"
              style={{ color: 'var(--app-heading)' }}
            >
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--app-muted)' }}>
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] -m-1 inline-flex items-center justify-center rounded-xl transition-opacity hover:opacity-80 shrink-0 border"
            style={{
              backgroundColor: 'var(--app-surface)',
              borderColor: 'var(--app-border)',
              color: 'var(--app-heading)',
            }}
            aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
        {footer && (
          <div
            className="border-t px-5 py-3.5 pb-safe shrink-0"
            style={{
              backgroundColor: 'var(--sheet-footer-bg)',
              borderColor: 'var(--sheet-border)',
            }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
