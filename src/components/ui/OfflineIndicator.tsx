import { WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useI18n } from '../../lib/i18n.ts';

export function OfflineIndicator() {
  const { lang } = useI18n();
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed top-3 inset-x-4 z-[60] mx-auto max-w-sm rounded-xl border px-4 py-2.5 flex items-center justify-center gap-2 text-xs font-semibold shadow-lg"
      style={{
        backgroundColor: 'var(--topbar-bg)',
        color: 'var(--topbar-text)',
        borderColor: 'var(--app-gold)',
      }}
    >
      <WifiOff className="w-4 h-4 shrink-0" style={{ color: 'var(--app-gold)' }} />
      <span>{lang === 'ar' ? 'لا يوجد اتصال بالإنترنت' : 'No internet connection'}</span>
    </div>
  );
}
