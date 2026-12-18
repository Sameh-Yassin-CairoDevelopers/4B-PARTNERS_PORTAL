interface TelegramWebApp {
  ready?: () => void;
  expand?: () => void;
  colorScheme?: 'light' | 'dark';
  HapticFeedback?: {
    notificationOccurred?: (type: 'error' | 'success' | 'warning') => void;
    selectionChanged?: () => void;
  };
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

export function initTelegramMiniApp(): void {
  try {
    const webApp = window.Telegram?.WebApp;
    if (!webApp) return;
    webApp.ready?.();
    webApp.expand?.();
  } catch {
    // Running outside Telegram WebApp
  }
}

export function triggerHaptic(type: 'success' | 'error' | 'warning' | 'select'): void {
  try {
    const haptic = window.Telegram?.WebApp?.HapticFeedback;
    if (!haptic) return;
    if (type === 'select') {
      haptic.selectionChanged?.();
    } else {
      haptic.notificationOccurred?.(type);
    }
  } catch {
    // Ignore when unavailable
  }
}
