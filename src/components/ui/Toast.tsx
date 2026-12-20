import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { useEffect } from 'react';
import { useI18n } from '../../lib/i18n.ts';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
  durationMs?: number;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  const { lang } = useI18n();
  const duration = toast?.durationMs ?? (toast?.type === 'error' ? 4400 : 3800);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDismiss, duration);
    return () => window.clearTimeout(timer);
  }, [toast, duration, onDismiss]);

  if (!toast) return null;

  const isSuccess = toast.type === 'success';
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-4 inset-x-4 z-[80] flex justify-center pointer-events-none pt-safe"
    >
      <div
        key={toast.id}
        className={`pointer-events-auto fade-enter max-w-md w-full rounded-2xl border overflow-hidden text-white ${
          isSuccess ? 'toast-success-glow' : 'toast-error-glow'
        }`}
        style={{
          backgroundColor: isSuccess ? 'var(--toast-success-bg)' : 'var(--toast-error-bg)',
          borderColor: isSuccess ? 'var(--toast-success-border)' : 'var(--toast-error-border)',
        }}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 text-sm font-semibold">
          <span className="w-8 h-8 rounded-full bg-white/18 inline-flex items-center justify-center shrink-0">
            {isSuccess ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : (
              <AlertCircle className="w-5 h-5" />
            )}
          </span>
          <span className="flex-1 leading-snug">{toast.text}</span>
          <button
            type="button"
            onClick={onDismiss}
            className="min-w-[36px] min-h-[36px] -m-1 inline-flex items-center justify-center rounded-xl hover:bg-white/18 focus-visible:outline-2 focus-visible:outline-white"
            aria-label={lang === 'ar' ? 'إغلاق الإشعار' : 'Dismiss'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {/* Animated remaining time bar */}
        <div className="h-1 w-full bg-black/15 overflow-hidden">
          <div
            className="h-full w-full bg-white/85 toast-progress"
            style={{ animationDuration: `${duration}ms` }}
          />
        </div>
      </div>
    </div>
  );
}
