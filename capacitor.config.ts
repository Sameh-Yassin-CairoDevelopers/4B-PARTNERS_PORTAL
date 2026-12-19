/**
 * إعداد Capacitor لتحويل بوابة شركاء 4B إلى تطبيق Android (AAB / APK).
 *
 * ملاحظة: لتوليد ملف APK/AAB بأسرع طريقة بدون تثبيت Android Studio،
 * يمكنك استخدام موقع https://www.pwabuilder.com وإدخال رابط GitHub Pages المباشر
 * (التطبيق مهيّأ بالكامل كـ PWA مع manifest وأيقونات maskable و Service Worker).
 *
 * وعند الرغبة في تغليف محلي لاحقاً عبر Capacitor:
 * 1. npm install @capacitor/core @capacitor/cli @capacitor/android
 * 2. npx vite build --base=./
 * 3. npx cap add android
 * 4. npx cap sync android
 * 5. npx cap open android  (لإصدار ملف .aab موقّع أو .apk)
 */
const config = {
  appId: 'com.mashawir.partners4b',
  appName: 'بوابة شركاء 4B',
  webDir: 'dist',
  bundledWebRuntime: false,
  backgroundColor: '#F8FAFC',
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  // اختياري: إذا أردت أن يحدّث الـ APK واجهته تلقائياً من GitHub Pages دون إعادة رفع للمتجر:
  // server: {
  //   url: 'https://YOUR-USERNAME.github.io/YOUR-REPO/',
  //   cleartext: false,
  // },
};

export default config;
