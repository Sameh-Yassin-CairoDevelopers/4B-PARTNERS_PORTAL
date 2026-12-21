# دليل نظام التصميم والواجهات الموحّد — Software Factory Design System Spec

> **طريقة استخدام هذه المذكرة:**
> انسخ هذا الملف كما هو وأرسله لأي مطور أو نموذج ذكاء اصطناعي عند بناء برنامج جديد في مصنع البرمجيات (Software Factory).
> يحتوي هذا المستند **حصرياً** على الهوية البصرية، الـ 6 ثيمات بأكواد الألوان الدقيقة، الخطوط، القوائم، شكل المكونات، وتخطيط **الديسك توب** و**الموبايل** — **دون أي منطق برمجي أو قواعد بيانات أو تفاصيل أعمال خاصة بمشروع بعينه**.

---

## 1. ملخص الفلسفة البصرية

- واجهة عربية أولاً (`RTL` افتراضياً) مع دعم ثنائي اللغة كامل (`LTR` عند التبديل للإنجليزية).
- نظام ألوان ديناميكي بالكامل يعتمد على **6 ثيمات جاهزة** (3 نهاريّة + 3 ليلية)، ولكل ثيم **شريط هوية رباعي الألوان** (4 Signature Colors) يميّزه ويظهر أسفل الشريط العلوي وداخل بطاقة اختيار الثيم.
- الاعتماد الكامل على **متغيرات الألوان الدلالية (CSS Variables)** بدلاً من أي ألوان ثابتة داخل المكونات، بحيث يغيّر تبديل الثيم كل شاشة وبطاقة ونافذة وشريط تنقل فوراً وبتناسق تام.
- فصل واضح بين **هيكلين للواجهة**:
  1. **هيكل لوحات الإدارة (Dashboard Shell):** للشاشات الإدارية والمكتبية (مع نسخة موبايل متجاوبة بشريط تنقل سفلي مقوّس).
  2. **هيكل التطبيق الميداني (Mobile-App Shell):** مظهر تطبيق موبايل أصيل متمركز داخل إطار `max-w-lg` على جميع الشاشات.
- حواف ناعمة، مساحات تنفس مريحة، وتفاصيل معمارية مميزة (شريط التبويبات المقوّس مع البحث المدمج، الشريط السفلي المقوّس مع الأيقونة المرتفعة، وزر العرض الجانبي الزجاجي المنقط `.eye-arch-btn`).

---

## 2. الخطوط، المقاسات، وقواعد الاتجاه (RTL / LTR)

### الخطوط
| الاستخدام | اسم الخط | الأوزان | ملاحظات |
|---|---|---|---|
| **الخط الأساسي للواجهات** | `Cairo` | `500, 600, 700, 800` | الخط الافتراضي للعناوين والنصوص والأزرار والقوائم |
| **البديل الاحتياطي** | `IBM Plex Sans Arabic`, `ui-sans-serif`, `system-ui`, `-apple-system`, `sans-serif` | — | يُطبّق تلقائياً عند عدم توفر الخط الأساسي |
| **الأرقام والأكواد والجداول** (`.tabular-nums`) | `IBM Plex Sans Arabic`, `Cairo`, `sans-serif` | — | مع `font-variant-numeric: tabular-nums` لمحاذاة الأرقام عمودياً بدقة |

### مقاسات حقول الإدخال
- **موبايل (`< 640px`):** `font-size: 16px` (لمنع التكبير التلقائي في متصفحات iOS).
- **ديسك توب (`>= 640px`):** `font-size: 14px`.

### قواعد الاتجاه واللغة
- الاتجاه الافتراضي: `dir="rtl"` ولغة الصفحة `lang="ar"`.
- عند التبديل للإنجليزية: `dir="ltr"` و`lang="en"`.
- **استثناء ثابت:** قفل الهوية التجارية في الشريط العلوي (`[الشعار] اسم النظام`) يبقى دائماً `dir="ltr"` للحفاظ على الترتيب البصري للشعار بجانب الاسم.
- حفظ تفضيل اللغة محلياً باسم مستقل لكل مشروع (مثال: `app-lang`) وتفضيل الثيم باسم مستقل (مثال: `app-theme`).

### نقاط التوقف (Breakpoints)
- **الموبايل:** `< 640px` (تخطيط عمود واحد، نوافذ سفلية Bottom Sheet).
- **التابلت:** `640px – 1023px` (تظهر النوافذ في المنتصف كـ Modal، ويبدأ عرض البحث بجانب التبويبات من `md` = `768px`).
- **الديسك توب:** `>= 1024px` (`lg` — تظهر القائمة الجانبية القابلة للطي والشريط العلوي الثابت).

### المساحات الآمنة وأشرطة التمرير
- استخدام `.pt-safe` و`.pb-safe` لاحترام حواف الشاشات الحديثة (Notch / Home Indicator).
- حجز مسافة سفلية عند الحاجة عبر `.bottom-nav-clearance` (`calc(7.75rem + env(safe-area-inset-bottom, 0px))`).
- شريط التمرير (Scrollbar) رفيع وأنيق `6px × 6px` بحواف دائرية كاملة `border-radius: 9999px` ملوّن ديناميكياً حسب الثيم النشط (`--scroll-track`, `--scroll-thumb`, `--scroll-thumb-hover`).

---

## 3. نظام الـ 6 ثيمات (الرباعية اللونية المميزة)

يُفعّل الثيم بوضع السمة `data-theme="<id>"` على وسم `<html>`.
وللثيمات الليلية الثلاثة (`dark`, `crest_dark`, `nile_emerald`) يُضاف أيضاً الكلاس `.dark` على وسم `<html>` ويُحدَّث `<meta name="theme-color">` ليطابق لون الشريط العلوي.

| # | المعرّف (`id`) | الاسم العربي | الاسم الإنجليزي | النوع | الألوان الأربعة المميزة (بالترتيب) | لون المتصفح (`theme-color`) |
|---|---|---|---|---|---|---|
| 1 | `light` | نهاري 4B *(افتراضي)* | 4B Light | نهاري | `#F3F7FC` · `#2563EB` · `#0891B2` · `#EA580C` | `#1D426E` |
| 2 | `dark` | ليلي 4B | 4B Dark | ليلي | `#08121E` · `#3B82F6` · `#22D3EE` · `#F97316` | `#08121E` |
| 3 | `pharaonic` | ملكي فرعوني | Pharaonic Royal | نهاري | `#F7EED7` (عاجي) · `#0D9488` (فيروزي) · `#D9A441` (ذهب ملكي) · `#08734A` (ملاكيت) | `#03263B` |
| 4 | `crest_dark` | ملكي أوروبي | European Royal | ليلي | `#0D1B2A` · `#2B4570` · `#D4AF37` · `#F5F1E6` | `#0D1B2A` |
| 5 | `crest_cream` | عاجي ملكي | Ivory Royal | نهاري | `#F5F1E6` · `#0D1B2A` · `#B88B20` · `#0D7A72` | `#0D1B2A` |
| 6 | `nile_emerald` | زمردي ليلي | Night Emerald | ليلي | `#071916` · `#10B981` · `#2DD4BF` · `#E5B94C` | `#071916` |

> **شريط الهوية الرباعي (`.app-palette-ribbon`):**
> شريط بارتفاع `2.5px` وعرض `100%` مقسّم إلى 4 أجزاء متساوية تماماً (`25%` لكل لون بدون تدرّج بينهم)، يُوضع مباشرةً أسفل الشريط العلوي للديسك توب وأسفل الهيدر في الموبايل، وبنفس الشكل بارتفاع `4px` (`h-1`) في أسفل كل بطاقة اختيار ثيم.

---

## 4. الأكواد الكاملة للـ 6 ثيمات (جاهزة للنسخ واللصق 1:1)

ضع هذا البلوك مباشرةً داخل ملف الـ CSS الرئيسي للمشروع الجديد (مع `@import "tailwindcss";`):

```css
/* =========================================================
   THEME 1: نهاري 4B (4B Light — Default)
   ========================================================= */
:root,
[data-theme="light"] {
  color-scheme: light;
  --safe-bottom: env(safe-area-inset-bottom, 0px);
  --safe-top: env(safe-area-inset-top, 0px);

  --app-bg: #F3F7FC;
  --app-shell-bg: #E4EDF7;
  --app-surface: #FFFFFF;
  --app-surface-elevated: #FFFFFF;
  --app-surface-2: #EEF3F9;
  --app-input-bg: #F6F9FD;
  --app-input-border: #CBD5E1;
  --app-heading: #0E1A2B;
  --app-text: #162438;
  --app-muted: #5A6A80;
  --app-muted-2: #7A899E;

  --app-primary: #2563EB;
  --app-primary-hover: #1D4ED8;
  --app-primary-soft: rgba(37, 99, 235, 0.10);
  --app-primary-border: rgba(37, 99, 235, 0.30);
  --app-text-on-accent: #FFFFFF;

  --app-gold: #EA580C;
  --app-turquoise: #0891B2;
  --app-accent-soft: rgba(8, 145, 178, 0.10);
  --app-palette-1: #F3F7FC;
  --app-palette-2: #2563EB;
  --app-palette-3: #0891B2;
  --app-palette-4: #EA580C;

  --app-border: #DDE5F0;
  --app-border-strong: #C3D0E0;
  --app-hover: #EDF3FA;

  --app-success: #15803D;
  --app-success-soft: rgba(22, 163, 74, 0.10);
  --app-success-border: rgba(22, 163, 74, 0.38);
  --app-success-text: #14532D;

  --app-warning: #B45309;
  --app-warning-soft: rgba(245, 158, 11, 0.12);
  --app-warning-border: rgba(217, 119, 6, 0.42);
  --app-warning-text: #78350F;

  --app-danger: #DC2626;
  --app-danger-soft: rgba(220, 38, 38, 0.10);
  --app-danger-border: rgba(220, 38, 38, 0.35);
  --app-danger-text: #7F1D1D;

  --card-done-bg: #ECFDF5;
  --card-done-border: rgba(22, 163, 74, 0.48);
  --app-card-shadow: 0 2px 10px -2px rgba(15, 38, 68, 0.06);

  --topbar-bg: #1D426E;
  --topbar-text: #FFFFFF;
  --topbar-muted: rgba(226, 238, 252, 0.80);
  --topbar-border: rgba(255, 255, 255, 0.14);
  --topbar-shadow: 0 4px 18px rgba(15, 38, 68, 0.18);
  --topbar-btn-bg: #2563EB;
  --topbar-btn-hover: #1D4ED8;
  --topbar-btn-text: #FFFFFF;

  --sidebar-bg: #FFFFFF;
  --sidebar-text: #0E1A2B;
  --sidebar-muted: #5F6E82;
  --sidebar-border: #E2E8F0;
  --sidebar-hover: #F1F5F9;
  --sidebar-active-bg: #2563EB;
  --sidebar-active-text: #FFFFFF;
  --sidebar-active-shadow: 0 4px 16px rgba(37, 99, 235, 0.34);
  --sidebar-btn-bg: #F1F5F9;
  --sidebar-btn-border: #CBD5E1;
  --sidebar-logout-bg: rgba(220, 38, 38, 0.08);
  --sidebar-logout-text: #B91C1C;
  --sidebar-logout-border: rgba(220, 38, 38, 0.30);
  --sidebar-lang-color: #1E140B;
  --sidebar-theme-color: #7C3F0E;
  --sidebar-account-color: #0F5288;

  --nav-bar-bg: #1D4675;
  --nav-bar-border: rgba(56, 189, 248, 0.30);
  --nav-bar-shadow: 0 12px 30px rgba(16, 40, 71, 0.32);
  --nav-active-bg: #FFFFFF;
  --nav-active-icon: #EA580C;
  --nav-active-glow: 0 8px 22px rgba(249, 115, 22, 0.40);
  --nav-label-inactive: rgba(255, 255, 255, 0.78);
  --nav-label-active: #FFFFFF;

  --tab-bar-bg: #1D4675;
  --tab-bar-border: rgba(56, 189, 248, 0.30);
  --tab-bar-shadow: 0 8px 22px rgba(16, 40, 71, 0.22);
  --tab-active-bg: #FFFFFF;
  --tab-active-icon: #EA580C;
  --tab-active-pill-text: #0E1A2B;
  --tab-active-glow: 0 6px 18px rgba(249, 115, 22, 0.36);
  --tab-active-text: #FFFFFF;
  --tab-inactive-text: rgba(255, 255, 255, 0.80);
  --tab-disabled-text: rgba(255, 255, 255, 0.36);

  --sheet-backdrop: rgba(15, 38, 68, 0.55);
  --sheet-bg: #FFFFFF;
  --sheet-header-bg: #F6F9FD;
  --sheet-footer-bg: #EEF3F9;
  --sheet-border: #DDE5F0;

  --toast-success-bg: #15803D;
  --toast-success-border: rgba(22, 163, 74, 0.85);
  --toast-error-bg: #DC2626;
  --toast-error-border: rgba(220, 38, 38, 0.85);

  --primary-glow: 0 6px 20px rgba(37, 99, 235, 0.28);
  --error-glow: 0 0 0 3px rgba(220, 38, 38, 0.18), 0 4px 16px rgba(220, 38, 38, 0.24);
  --success-glow: 0 8px 24px rgba(22, 163, 74, 0.32);

  --scroll-track: rgba(14, 26, 43, 0.05);
  --scroll-thumb: rgba(37, 99, 235, 0.30);
  --scroll-thumb-hover: rgba(23, 56, 97, 0.55);
}

/* =========================================================
   THEME 2: ليلي 4B (4B Dark)
   ========================================================= */
.dark,
[data-theme="dark"] {
  color-scheme: dark;
  --app-bg: #08121E;
  --app-shell-bg: #050C15;
  --app-surface: #112234;
  --app-surface-elevated: #162B42;
  --app-surface-2: #1A324D;
  --app-input-bg: #0C1A29;
  --app-input-border: #2B4A6E;
  --app-heading: #F1F5F9;
  --app-text: #E2E8F0;
  --app-muted: #9FB1C6;
  --app-muted-2: #768DA8;

  --app-primary: #3B82F6;
  --app-primary-hover: #2563EB;
  --app-primary-soft: rgba(59, 130, 246, 0.16);
  --app-primary-border: rgba(59, 130, 246, 0.38);
  --app-text-on-accent: #FFFFFF;

  --app-gold: #F97316;
  --app-turquoise: #22D3EE;
  --app-accent-soft: rgba(34, 211, 238, 0.14);
  --app-palette-1: #08121E;
  --app-palette-2: #3B82F6;
  --app-palette-3: #22D3EE;
  --app-palette-4: #F97316;

  --app-border: #213B58;
  --app-border-strong: #32547B;
  --app-hover: #19314A;

  --app-success: #22C55E;
  --app-success-soft: rgba(34, 197, 94, 0.14);
  --app-success-border: rgba(52, 211, 153, 0.42);
  --app-success-text: #86EFAC;

  --app-warning: #F59E0B;
  --app-warning-soft: rgba(245, 158, 11, 0.16);
  --app-warning-border: rgba(251, 191, 36, 0.42);
  --app-warning-text: #FDE68A;

  --app-danger: #EF4444;
  --app-danger-soft: rgba(239, 68, 68, 0.16);
  --app-danger-border: rgba(248, 113, 113, 0.42);
  --app-danger-text: #FCA5A5;

  --card-done-bg: #0C2920;
  --card-done-border: rgba(52, 211, 153, 0.48);
  --app-card-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);

  --topbar-bg: #102238;
  --topbar-text: #F8FAFC;
  --topbar-muted: #94A3B8;
  --topbar-border: rgba(56, 189, 248, 0.18);
  --topbar-shadow: 0 6px 22px rgba(0, 0, 0, 0.45);
  --topbar-btn-bg: #0EA5E9;
  --topbar-btn-hover: #0284C7;
  --topbar-btn-text: #FFFFFF;

  --sidebar-bg: #0C1929;
  --sidebar-text: #F1F5F9;
  --sidebar-muted: #8BA2BD;
  --sidebar-border: rgba(56, 189, 248, 0.14);
  --sidebar-hover: rgba(56, 189, 248, 0.10);
  --sidebar-active-bg: #0EA5E9;
  --sidebar-active-text: #FFFFFF;
  --sidebar-active-shadow: 0 4px 20px rgba(14, 165, 233, 0.45);
  --sidebar-btn-bg: rgba(255, 255, 255, 0.08);
  --sidebar-btn-border: rgba(255, 255, 255, 0.14);
  --sidebar-logout-bg: rgba(239, 68, 68, 0.16);
  --sidebar-logout-text: #FCA5A5;
  --sidebar-logout-border: rgba(248, 113, 113, 0.36);
  --sidebar-lang-color: #F1F5F9;
  --sidebar-theme-color: #FB923C;
  --sidebar-account-color: #38BDF8;

  --nav-bar-bg: #152D47;
  --nav-bar-border: rgba(56, 189, 248, 0.25);
  --nav-bar-shadow: 0 14px 34px rgba(0, 0, 0, 0.58);
  --nav-active-bg: #FFFFFF;
  --nav-active-icon: #F97316;
  --nav-active-glow: 0 8px 24px rgba(249, 115, 22, 0.48);
  --nav-label-inactive: rgba(255, 255, 255, 0.74);
  --nav-label-active: #FFFFFF;

  --tab-bar-bg: #152D47;
  --tab-bar-border: rgba(56, 189, 248, 0.25);
  --tab-bar-shadow: 0 10px 26px rgba(0, 0, 0, 0.45);
  --tab-active-bg: #FFFFFF;
  --tab-active-icon: #F97316;
  --tab-active-pill-text: #0E1A2B;
  --tab-active-glow: 0 6px 20px rgba(249, 115, 22, 0.42);
  --tab-active-text: #FFFFFF;
  --tab-inactive-text: rgba(255, 255, 255, 0.76);
  --tab-disabled-text: rgba(255, 255, 255, 0.34);

  --sheet-backdrop: rgba(0, 0, 0, 0.75);
  --sheet-bg: #112234;
  --sheet-header-bg: #0E1D2D;
  --sheet-footer-bg: #0C1929;
  --sheet-border: #213B58;

  --toast-success-bg: #15803D;
  --toast-success-border: rgba(34, 197, 94, 0.65);
  --toast-error-bg: #B91C1C;
  --toast-error-border: rgba(239, 68, 68, 0.65);

  --primary-glow: 0 6px 22px rgba(56, 189, 248, 0.36);
  --error-glow: 0 0 0 3px rgba(248, 113, 113, 0.25), 0 4px 18px rgba(239, 68, 68, 0.35);
  --success-glow: 0 8px 26px rgba(52, 211, 153, 0.30);

  --scroll-track: rgba(255, 255, 255, 0.04);
  --scroll-thumb: rgba(123, 180, 245, 0.30);
  --scroll-thumb-hover: rgba(123, 180, 245, 0.55);
}

/* =========================================================
   THEME 3: ملكي فرعوني (Pharaonic Royal)
   Ivory #F7EED7 · Turquoise #0D9488 · Royal Gold #D9A441 · Malachite #08734A
   ========================================================= */
[data-theme="pharaonic"] {
  color-scheme: light;
  --app-ivory: #F7EED7;
  --app-bg: #EFE2C1;
  --app-shell-bg: #E4CF9F;
  --app-surface: #FFFDF5;
  --app-surface-elevated: #FFFDF9;
  --app-surface-2: #F4E9CE;
  --app-input-bg: #FFFBF0;
  --app-input-border: rgba(13, 148, 136, 0.36);
  --app-heading: #062F4A;
  --app-text: #0C3147;
  --app-muted: #506170;
  --app-muted-2: #6E7B85;
  --app-text-on-accent: #FAF2DF;

  --app-primary: #0B7A72;
  --app-primary-hover: #062F4A;
  --app-primary-soft: rgba(13, 148, 136, 0.12);
  --app-primary-border: rgba(13, 148, 136, 0.36);

  --app-navy-deep: #03263B;
  --app-gold: #D9A441;
  --app-turquoise: #0D9488;
  --app-accent-soft: rgba(217, 164, 65, 0.14);

  --app-palette-1: #F7EED7;
  --app-palette-2: #0D9488;
  --app-palette-3: #D9A441;
  --app-palette-4: #08734A;

  --app-border: rgba(217, 164, 65, 0.36);
  --app-border-strong: rgba(13, 148, 136, 0.45);
  --app-hover: #F5E9CE;

  --app-success: #08734A;
  --app-success-soft: rgba(8, 115, 74, 0.11);
  --app-success-border: rgba(8, 115, 74, 0.44);
  --app-success-text: #064E32;

  --app-warning: #B47A18;
  --app-warning-soft: rgba(217, 164, 65, 0.16);
  --app-warning-border: rgba(217, 164, 65, 0.50);
  --app-warning-text: #713F12;

  --app-danger: #B71919;
  --app-danger-soft: rgba(183, 25, 25, 0.10);
  --app-danger-border: rgba(183, 25, 25, 0.38);
  --app-danger-text: #7F1D1D;

  --card-done-bg: #E7F4E2;
  --card-done-border: rgba(8, 115, 74, 0.54);
  --app-card-shadow: inset 0 1px 0 rgba(255, 253, 245, 0.96), 0 3px 12px -3px rgba(6, 47, 74, 0.09);

  --topbar-bg: #03263B;
  --topbar-text: #FAF2DF;
  --topbar-muted: rgba(247, 238, 215, 0.82);
  --topbar-border: rgba(217, 164, 65, 0.48);
  --topbar-shadow: 0 6px 22px rgba(3, 38, 59, 0.24);
  --topbar-btn-bg: #D9A441;
  --topbar-btn-hover: #C28D2C;
  --topbar-btn-text: #03263B;

  --sidebar-bg: #EFE1C0;
  --sidebar-text: #062F4A;
  --sidebar-muted: #4A5B6B;
  --sidebar-border: rgba(217, 164, 65, 0.42);
  --sidebar-hover: rgba(13, 148, 136, 0.11);
  --sidebar-active-bg: #0B7A72;
  --sidebar-active-text: #FAF2DF;
  --sidebar-active-shadow: 0 4px 18px rgba(13, 148, 136, 0.36);
  --sidebar-btn-bg: #FAF2DF;
  --sidebar-btn-border: rgba(217, 164, 65, 0.45);
  --sidebar-logout-bg: rgba(183, 25, 25, 0.10);
  --sidebar-logout-text: #991B1B;
  --sidebar-logout-border: rgba(183, 25, 25, 0.35);
  --sidebar-lang-color: #2B1708;
  --sidebar-theme-color: #8A4A0B;
  --sidebar-account-color: #0B7A72;

  --nav-bar-bg: #043B47;
  --nav-bar-border: rgba(217, 164, 65, 0.46);
  --nav-bar-shadow: 0 12px 32px rgba(3, 38, 59, 0.38);
  --nav-active-bg: #E0AE46;
  --nav-active-icon: #03263B;
  --nav-active-glow: 0 6px 22px rgba(217, 164, 65, 0.54);
  --nav-label-inactive: rgba(252, 240, 216, 0.78);
  --nav-label-active: #F5CE75;

  --tab-bar-bg: #043B47;
  --tab-bar-border: rgba(217, 164, 65, 0.42);
  --tab-bar-shadow: 0 10px 26px rgba(3, 38, 59, 0.28);
  --tab-active-bg: #E0AE46;
  --tab-active-icon: #03263B;
  --tab-active-pill-text: #03263B;
  --tab-active-glow: 0 6px 20px rgba(217, 164, 65, 0.48);
  --tab-active-text: #F5CE75;
  --tab-inactive-text: rgba(252, 240, 216, 0.80);
  --tab-disabled-text: rgba(252, 240, 216, 0.36);

  --sheet-backdrop: rgba(3, 38, 59, 0.58);
  --sheet-bg: #FFFDF5;
  --sheet-header-bg: #F5E8C8;
  --sheet-footer-bg: #EFE0BC;
  --sheet-border: rgba(182, 134, 48, 0.44);

  --toast-success-bg: #08734A;
  --toast-success-border: rgba(217, 164, 65, 0.65);
  --toast-error-bg: #B71919;
  --toast-error-border: rgba(217, 164, 65, 0.55);

  --primary-glow: 0 6px 22px rgba(11, 114, 133, 0.34);
  --error-glow: 0 0 0 3px rgba(183, 25, 25, 0.22), 0 4px 16px rgba(183, 25, 25, 0.28);
  --success-glow: 0 8px 24px rgba(8, 115, 74, 0.36);

  --scroll-track: rgba(6, 47, 74, 0.08);
  --scroll-thumb: rgba(11, 114, 133, 0.38);
  --scroll-thumb-hover: rgba(6, 47, 74, 0.65);
}

/* لمسة عاجية إضافية لبطاقات الثيم الفرعوني */
[data-theme="pharaonic"] .app-card {
  background-image: linear-gradient(
    180deg,
    rgba(255, 253, 245, 0.96) 0%,
    rgba(247, 238, 215, 0.42) 100%
  );
}

/* =========================================================
   THEME 4: ملكي أوروبي (European Royal Dark)
   ========================================================= */
[data-theme="crest_dark"] {
  color-scheme: dark;
  --app-bg: #0D1B2A;
  --app-shell-bg: #08121D;
  --app-surface: #132235;
  --app-surface-elevated: #1B263B;
  --app-surface-2: #1E2E47;
  --app-input-bg: #0E1B2B;
  --app-input-border: rgba(212, 175, 55, 0.32);
  --app-heading: #F5F1E6;
  --app-text: #EFEAD9;
  --app-muted: #A6B2C4;
  --app-muted-2: #7E8DA3;

  --app-primary: #D4AF37;
  --app-primary-hover: #E0BE4F;
  --app-primary-soft: rgba(212, 175, 55, 0.16);
  --app-primary-border: rgba(212, 175, 55, 0.42);
  --app-text-on-accent: #0D1B2A;

  --app-gold: #D4AF37;
  --app-turquoise: #2B4570;
  --app-accent-soft: rgba(212, 175, 55, 0.14);
  --app-palette-1: #0D1B2A;
  --app-palette-2: #2B4570;
  --app-palette-3: #D4AF37;
  --app-palette-4: #F5F1E6;

  --app-border: rgba(212, 175, 55, 0.24);
  --app-border-strong: rgba(212, 175, 55, 0.56);
  --app-hover: #1E2E47;

  --app-success: #22A06B;
  --app-success-soft: rgba(34, 160, 107, 0.16);
  --app-success-border: rgba(52, 211, 153, 0.42);
  --app-success-text: #6EE7B7;

  --app-warning: #D4AF37;
  --app-warning-soft: rgba(212, 175, 55, 0.16);
  --app-warning-border: rgba(212, 175, 55, 0.44);
  --app-warning-text: #FDE68A;

  --app-danger: #DC4B4B;
  --app-danger-soft: rgba(220, 75, 75, 0.16);
  --app-danger-border: rgba(248, 113, 113, 0.42);
  --app-danger-text: #FECACA;

  --card-done-bg: #0E2B25;
  --card-done-border: rgba(34, 160, 107, 0.52);
  --app-card-shadow: 0 4px 16px rgba(0, 0, 0, 0.34);

  --topbar-bg: #091420;
  --topbar-text: #F5F1E6;
  --topbar-muted: #A6B2C4;
  --topbar-border: rgba(212, 175, 55, 0.28);
  --topbar-shadow: 0 6px 24px rgba(0, 0, 0, 0.55);
  --topbar-btn-bg: #D4AF37;
  --topbar-btn-hover: #E0BE4F;
  --topbar-btn-text: #0D1B2A;

  --sidebar-bg: #111F31;
  --sidebar-text: #F5F1E6;
  --sidebar-muted: #98A5B8;
  --sidebar-border: rgba(212, 175, 55, 0.24);
  --sidebar-hover: rgba(212, 175, 55, 0.12);
  --sidebar-active-bg: #D4AF37;
  --sidebar-active-text: #0D1B2A;
  --sidebar-active-shadow: 0 4px 20px rgba(212, 175, 55, 0.42);
  --sidebar-btn-bg: rgba(212, 175, 55, 0.12);
  --sidebar-btn-border: rgba(212, 175, 55, 0.30);
  --sidebar-logout-bg: rgba(220, 75, 75, 0.16);
  --sidebar-logout-text: #FECACA;
  --sidebar-logout-border: rgba(248, 113, 113, 0.36);
  --sidebar-lang-color: #F5F1E6;
  --sidebar-theme-color: #D4AF37;
  --sidebar-account-color: #7DD3FC;

  --nav-bar-bg: #132033;
  --nav-bar-border: rgba(212, 175, 55, 0.36);
  --nav-bar-shadow: 0 14px 36px rgba(0, 0, 0, 0.65);
  --nav-active-bg: #D4AF37;
  --nav-active-icon: #0D1B2A;
  --nav-active-glow: 0 6px 24px rgba(212, 175, 55, 0.52);
  --nav-label-inactive: rgba(245, 241, 230, 0.72);
  --nav-label-active: #D4AF37;

  --tab-bar-bg: #132033;
  --tab-bar-border: rgba(212, 175, 55, 0.36);
  --tab-bar-shadow: 0 10px 28px rgba(0, 0, 0, 0.52);
  --tab-active-bg: #D4AF37;
  --tab-active-icon: #0D1B2A;
  --tab-active-pill-text: #0D1B2A;
  --tab-active-glow: 0 6px 20px rgba(212, 175, 55, 0.46);
  --tab-active-text: #D4AF37;
  --tab-inactive-text: rgba(245, 241, 230, 0.74);
  --tab-disabled-text: rgba(245, 241, 230, 0.34);

  --sheet-backdrop: rgba(4, 10, 18, 0.78);
  --sheet-bg: #132235;
  --sheet-header-bg: #0E1B2B;
  --sheet-footer-bg: #111F31;
  --sheet-border: rgba(212, 175, 55, 0.30);

  --toast-success-bg: #158055;
  --toast-success-border: rgba(212, 175, 55, 0.55);
  --toast-error-bg: #B93232;
  --toast-error-border: rgba(212, 175, 55, 0.45);

  --primary-glow: 0 6px 24px rgba(212, 175, 55, 0.38);
  --error-glow: 0 0 0 3px rgba(220, 75, 75, 0.28), 0 4px 18px rgba(220, 75, 75, 0.35);
  --success-glow: 0 8px 26px rgba(34, 160, 107, 0.32);

  --scroll-track: rgba(245, 241, 230, 0.05);
  --scroll-thumb: rgba(212, 175, 55, 0.35);
  --scroll-thumb-hover: rgba(212, 175, 55, 0.65);
}

/* =========================================================
   THEME 5: عاجي ملكي (Ivory Royal)
   ========================================================= */
[data-theme="crest_cream"] {
  color-scheme: light;
  --app-bg: #F5F1E6;
  --app-shell-bg: #E8E0CE;
  --app-surface: #FFFDF8;
  --app-surface-elevated: #FFFFFF;
  --app-surface-2: #EDE5D4;
  --app-input-bg: #FFFDF8;
  --app-input-border: rgba(27, 38, 59, 0.24);
  --app-heading: #0D1B2A;
  --app-text: #1B263B;
  --app-muted: #586270;
  --app-muted-2: #76808E;

  --app-primary: #1B263B;
  --app-primary-hover: #0D1B2A;
  --app-primary-soft: rgba(27, 38, 59, 0.09);
  --app-primary-border: rgba(27, 38, 59, 0.28);
  --app-text-on-accent: #F5F1E6;

  --app-gold: #B88B20;
  --app-turquoise: #0D7A72;
  --app-accent-soft: rgba(184, 139, 32, 0.13);
  --app-palette-1: #F5F1E6;
  --app-palette-2: #0D1B2A;
  --app-palette-3: #B88B20;
  --app-palette-4: #0D7A72;

  --app-border: rgba(27, 38, 59, 0.15);
  --app-border-strong: rgba(184, 139, 32, 0.60);
  --app-hover: #F0E9DA;

  --app-success: #1F8B55;
  --app-success-soft: rgba(31, 139, 85, 0.10);
  --app-success-border: rgba(31, 139, 85, 0.42);
  --app-success-text: #0F5132;

  --app-warning: #9A6B12;
  --app-warning-soft: rgba(184, 139, 32, 0.13);
  --app-warning-border: rgba(184, 139, 32, 0.45);
  --app-warning-text: #6E4A08;

  --app-danger: #B5302F;
  --app-danger-soft: rgba(181, 48, 47, 0.10);
  --app-danger-border: rgba(181, 48, 47, 0.36);
  --app-danger-text: #7A1A1A;

  --card-done-bg: #EAF4E4;
  --card-done-border: rgba(31, 139, 85, 0.50);
  --app-card-shadow: 0 2px 10px -2px rgba(13, 27, 42, 0.06);

  --topbar-bg: #0D1B2A;
  --topbar-text: #F5F1E6;
  --topbar-muted: rgba(245, 241, 230, 0.78);
  --topbar-border: rgba(212, 175, 55, 0.35);
  --topbar-shadow: 0 6px 20px rgba(13, 27, 42, 0.20);
  --topbar-btn-bg: #C49A2C;
  --topbar-btn-hover: #B08720;
  --topbar-btn-text: #0D1B2A;

  --sidebar-bg: #EFE7D6;
  --sidebar-text: #0D1B2A;
  --sidebar-muted: #5C6573;
  --sidebar-border: rgba(27, 38, 59, 0.14);
  --sidebar-hover: rgba(27, 38, 59, 0.06);
  --sidebar-active-bg: #1B263B;
  --sidebar-active-text: #F5F1E6;
  --sidebar-active-shadow: 0 4px 16px rgba(13, 27, 42, 0.24);
  --sidebar-btn-bg: #FFFFFF;
  --sidebar-btn-border: rgba(27, 38, 59, 0.18);
  --sidebar-logout-bg: rgba(181, 48, 47, 0.08);
  --sidebar-logout-text: #B5302F;
  --sidebar-logout-border: rgba(181, 48, 47, 0.30);
  --sidebar-lang-color: #1A120B;
  --sidebar-theme-color: #7C4410;
  --sidebar-account-color: #0D5C63;

  --nav-bar-bg: #182C42;
  --nav-bar-border: rgba(212, 175, 55, 0.44);
  --nav-bar-shadow: 0 12px 30px rgba(13, 27, 42, 0.34);
  --nav-active-bg: #D4AF37;
  --nav-active-icon: #0D1B2A;
  --nav-active-glow: 0 6px 22px rgba(212, 175, 55, 0.48);
  --nav-label-inactive: rgba(245, 241, 230, 0.76);
  --nav-label-active: #D4AF37;

  --tab-bar-bg: #182C42;
  --tab-bar-border: rgba(212, 175, 55, 0.44);
  --tab-bar-shadow: 0 10px 26px rgba(13, 27, 42, 0.24);
  --tab-active-bg: #D4AF37;
  --tab-active-icon: #0D1B2A;
  --tab-active-pill-text: #0D1B2A;
  --tab-active-glow: 0 6px 18px rgba(212, 175, 55, 0.44);
  --tab-active-text: #D4AF37;
  --tab-inactive-text: rgba(245, 241, 230, 0.78);
  --tab-disabled-text: rgba(245, 241, 230, 0.36);

  --sheet-backdrop: rgba(13, 27, 42, 0.58);
  --sheet-bg: #FFFDF8;
  --sheet-header-bg: #F3ECE0;
  --sheet-footer-bg: #EDE5D4;
  --sheet-border: rgba(27, 38, 59, 0.16);

  --toast-success-bg: #1F8B55;
  --toast-success-border: rgba(212, 175, 55, 0.55);
  --toast-error-bg: #B5302F;
  --toast-error-border: rgba(212, 175, 55, 0.45);

  --primary-glow: 0 6px 20px rgba(13, 27, 42, 0.26);
  --error-glow: 0 0 0 3px rgba(181, 48, 47, 0.18), 0 4px 16px rgba(181, 48, 47, 0.22);
  --success-glow: 0 8px 24px rgba(31, 139, 85, 0.30);

  --scroll-track: rgba(13, 27, 42, 0.06);
  --scroll-thumb: rgba(27, 38, 59, 0.28);
  --scroll-thumb-hover: rgba(13, 27, 42, 0.55);
}

/* =========================================================
   THEME 6: زمردي ليلي (Night Emerald)
   ========================================================= */
[data-theme="nile_emerald"] {
  color-scheme: dark;
  --app-bg: #071916;
  --app-shell-bg: #04100E;
  --app-surface: #0D2621;
  --app-surface-elevated: #12332C;
  --app-surface-2: #153A32;
  --app-input-bg: #091E1A;
  --app-input-border: rgba(45, 212, 191, 0.28);
  --app-heading: #ECFDF5;
  --app-text: #D9F5EA;
  --app-muted: #8EB8AA;
  --app-muted-2: #669486;

  --app-primary: #10B981;
  --app-primary-hover: #059669;
  --app-primary-soft: rgba(16, 185, 129, 0.16);
  --app-primary-border: rgba(16, 185, 129, 0.42);
  --app-text-on-accent: #04100E;

  --app-gold: #E5B94C;
  --app-turquoise: #2DD4BF;
  --app-accent-soft: rgba(45, 212, 191, 0.14);
  --app-palette-1: #071916;
  --app-palette-2: #10B981;
  --app-palette-3: #2DD4BF;
  --app-palette-4: #E5B94C;

  --app-border: rgba(16, 185, 129, 0.22);
  --app-border-strong: rgba(229, 185, 76, 0.52);
  --app-hover: #153A32;

  --app-success: #10B981;
  --app-success-soft: rgba(16, 185, 129, 0.16);
  --app-success-border: rgba(52, 211, 153, 0.44);
  --app-success-text: #6EE7B7;

  --app-warning: #E5B94C;
  --app-warning-soft: rgba(229, 185, 76, 0.16);
  --app-warning-border: rgba(229, 185, 76, 0.44);
  --app-warning-text: #FDE68A;

  --app-danger: #EF4444;
  --app-danger-soft: rgba(239, 68, 68, 0.16);
  --app-danger-border: rgba(248, 113, 113, 0.42);
  --app-danger-text: #FECACA;

  --card-done-bg: #0F342A;
  --card-done-border: rgba(16, 185, 129, 0.58);
  --app-card-shadow: 0 4px 16px rgba(0, 0, 0, 0.34);

  --topbar-bg: #041411;
  --topbar-text: #ECFDF5;
  --topbar-muted: #8EB8AA;
  --topbar-border: rgba(45, 212, 191, 0.26);
  --topbar-shadow: 0 6px 24px rgba(0, 0, 0, 0.52);
  --topbar-btn-bg: #10B981;
  --topbar-btn-hover: #059669;
  --topbar-btn-text: #04100E;

  --sidebar-bg: #0A231E;
  --sidebar-text: #ECFDF5;
  --sidebar-muted: #8EB8AA;
  --sidebar-border: rgba(16, 185, 129, 0.24);
  --sidebar-hover: rgba(16, 185, 129, 0.14);
  --sidebar-active-bg: #10B981;
  --sidebar-active-text: #04100E;
  --sidebar-active-shadow: 0 4px 20px rgba(16, 185, 129, 0.45);
  --sidebar-btn-bg: rgba(16, 185, 129, 0.12);
  --sidebar-btn-border: rgba(16, 185, 129, 0.28);
  --sidebar-logout-bg: rgba(239, 68, 68, 0.18);
  --sidebar-logout-text: #FECACA;
  --sidebar-logout-border: rgba(248, 113, 113, 0.36);
  --sidebar-lang-color: #ECFDF5;
  --sidebar-theme-color: #E5B94C;
  --sidebar-account-color: #2DD4BF;

  --nav-bar-bg: #0A2520;
  --nav-bar-border: rgba(45, 212, 191, 0.36);
  --nav-bar-shadow: 0 14px 36px rgba(0, 0, 0, 0.62);
  --nav-active-bg: #E5B94C;
  --nav-active-icon: #071916;
  --nav-active-glow: 0 6px 24px rgba(229, 185, 76, 0.52);
  --nav-label-inactive: rgba(236, 253, 245, 0.74);
  --nav-label-active: #E5B94C;

  --tab-bar-bg: #0A2520;
  --tab-bar-border: rgba(45, 212, 191, 0.36);
  --tab-bar-shadow: 0 10px 28px rgba(0, 0, 0, 0.50);
  --tab-active-bg: #E5B94C;
  --tab-active-icon: #071916;
  --tab-active-pill-text: #071916;
  --tab-active-glow: 0 6px 20px rgba(229, 185, 76, 0.46);
  --tab-active-text: #E5B94C;
  --tab-inactive-text: rgba(236, 253, 245, 0.76);
  --tab-disabled-text: rgba(236, 253, 245, 0.34);

  --sheet-backdrop: rgba(2, 12, 10, 0.78);
  --sheet-bg: #0D2621;
  --sheet-header-bg: #091D19;
  --sheet-footer-bg: #0A211D;
  --sheet-border: rgba(16, 185, 129, 0.28);

  --toast-success-bg: #059669;
  --toast-success-border: rgba(229, 185, 76, 0.55);
  --toast-error-bg: #DC2626;
  --toast-error-border: rgba(229, 185, 76, 0.45);

  --primary-glow: 0 6px 22px rgba(16, 185, 129, 0.34);
  --error-glow: 0 0 0 3px rgba(239, 68, 68, 0.25), 0 4px 18px rgba(239, 68, 68, 0.32);
  --success-glow: 0 8px 26px rgba(16, 185, 129, 0.32);

  --scroll-track: rgba(236, 253, 245, 0.05);
  --scroll-thumb: rgba(16, 185, 129, 0.32);
  --scroll-thumb-hover: rgba(16, 185, 129, 0.58);
}

/* شريط الهوية الرباعي */
.app-palette-ribbon {
  height: 2.5px;
  width: 100%;
  background-image: linear-gradient(
    90deg,
    var(--app-palette-1) 0%,
    var(--app-palette-1) 25%,
    var(--app-palette-2) 25%,
    var(--app-palette-2) 50%,
    var(--app-palette-3) 50%,
    var(--app-palette-3) 75%,
    var(--app-palette-4) 75%,
    var(--app-palette-4) 100%
  );
  opacity: 0.92;
}
```

---

## 5. تصميم هيكل الديسك توب (`>= 1024px`)

### هيكل لوحة الإدارة (Dashboard Shell)
1. **القائمة الجانبية الثابتة والقابلة للطي (Sidebar)**
   - ارتفاع الشاشة الكامل (`h-dvh`) مثبتة بالجانب (`border-e` بحد `--sidebar-border`).
   - **مفتوحة:** العرض `w-64` (`256px`).
   - **مطويّة:** العرض `w-[78px]` (`78px`).
   - **ترويسة الشعار:** بارتفاع مطابق للشريط العلوي تماماً `h-20` (`80px`) وبنفس لونه (`--topbar-bg`) لتحقيق خط أفقي متصل وموحّد عبر كامل الشاشة.
   - **روابط التنقل:**
     - ارتفاع العنصر لا يقل عن `min-h-[46px]` بحواف `rounded-xl`.
     - العنصر النشط يحمل الخلفية `--sidebar-active-bg` ولون النص `--sidebar-active-text` وظل التوهج `--sidebar-active-shadow`.
     - عند الطي، تظهر الأيقونات فقط في المنتصف مع شارة عدّاد دائرية صغيرة إن وجدت.
   - **تذييل القائمة الجانبية (Footer Utilities) — قاعدة توحيد المقاسات:**
     - عند التوسيع: شبكة `2 × 2` للأزرار السفلية الأربعة.
     - عند الطي: عمود رأسي متراص لنفس الأزرار الأربعة.
     - **جميع الأزرار الأربعة بنفس الارتفاع تماماً (`h-10` = `40px`)** وبعرض متساوٍ، **وبدون نصوص طويلة**:
       1. زر اللغة: نص `EN` أو `AR` **فقط — بدون أي أيقونة بجانبه**.
       2. زر الثيم: أيقونة الباليت **فقط — بدون كتابة اسم الثيم بجانبها** (عند الضغط يفتح نافذة اختيار الثيم).
       3. زر الحساب: أيقونة الحساب (`--sidebar-account-color`).
       4. زر تسجيل الخروج: أيقونة الخروج (`--sidebar-logout-bg` / `--sidebar-logout-text`).

2. **منطقة المحتوى الرئيسية**
   - **الشريط العلوي الثابت (Topbar):** ارتفاع `h-20` (`80px`)، خلفية `--topbar-bg`، يتضمن:
     - زر طي/توسيع القائمة الجانبية.
     - عنوان الشاشة الرئيسية + وصف فرعي مختصر (`--topbar-muted`).
     - زر الإجراء الأساسي على الطرف المقابل (`--topbar-btn-bg` / `--topbar-btn-text`).
     - **شريط الهوية الرباعي (`.app-palette-ribbon`)** ملتصق تماماً بالحافة السفلية للشريط العلوي.
   - **حاوية المحتوى:** `max-w-7xl` مع حشوة أفقية `px-7` ورأسية `py-6` فوق خلفية `--app-bg`.

---

## 6. تصميم هيكل الموبايل (`< 1024px`)

### الهيكل العام الثابت (No-Overlap Docked Shell)
- الحاوية الرئيسية بارتفاع الشاشة الدقيق `h-dvh overflow-hidden flex flex-col`.
- **لا يطفو شريط التنقل السفلي فوق المحتوى أبداً**؛ بل يُوضع كعنصر `shrink-0` أسفل منطقة التمرير `<main>`، فتنتهي البطاقات والتمرير فوقه مباشرةً بدون تداخل أو إخفاء آخر عنصر.

### الحالة الأولى: لوحة الإدارة على الموبايل (`< 1024px`)
- **الهيدر العلوي:** ارتفاع `h-14` (`56px`)، خلفية `--topbar-bg`:
  - جهة الهوية (دائماً `dir="ltr"`): الشعار + اسم النظام.
  - جهة الأدوات: 3 أزرار مربعة موحّدة المقاس `38px × 38px`: **تحديث** + **اللغة (`EN`/`AR` نص فقط)** + **الحساب**.
- **شريط الهوية الرباعي** أسفل الهيدر.
- **منطقة التمرير الوسطى:** `max-w-lg mx-auto px-4 py-3.5`.
- **الشريط السفلي المقوّس (`CurvedBottomNav`)** مثبّت في الأسفل مع `pb-safe`.

### الحالة الثانية: واجهة التطبيق الميداني (Mobile-App Shell — على كل الشاشات)
- متمركزة بعرض `max-w-lg` في منتصف الشاشة، محاطة بإطار لوني ناعم `--app-shell-bg` مع حدود جانبية `sm:border-x` على الشاشات الكبيرة لتبدو كتطبيق هاتف حقيقي.
- **الهيدر العلوي:** ارتفاع `h-14` (`56px`) مع `dir="ltr"` لقفل الشعار، وعلى الجانب المقابل: **تحديث** + **`EN`/`AR`** + **زر القائمة الجانبية (Hamburger)**.
- **شريط الهوية الرباعي** ملتصق أسفل الهيدر.
- الضغط على زر القائمة (Hamburger) يفتح `BottomSheet` يحتوي على: روابط تنقل سريعة، مبدّل الفرع/النطاق (إن وُجد)، شبكة اختيار الثيمات الـ 6 (عمودان)، زر تحديث، وزر خروج.
- **الشريط السفلي المقوّس (`CurvedBottomNav`)** في الأسفل دائماً.

---

## 7. المواصفات الهندسية للمكونات المميزة

### أ) شريط التبويبات المقوّس مع البحث المدمج (`CurvedTabBar`)
- **الفكرة:** شريط فلترة وتبويبات ممتد بالكامل يحتوي **بداخله** على خانة البحث البيضاء في آخر الطرف.
- **التجاوب:**
  - **ديسك توب / تابلت (`md+`):** صف واحد أفقي (`flex-row`)؛ التبويبات بجانب خانة البحث (`md:w-[245px] lg:w-[285px] xl:w-[320px]`).
  - **موبايل:** تلتف خانة البحث **فوق** شريط التبويبات (`flex-col-reverse`).
- **الأبعاد والحواف:**
  - ارتفاع الشريط: `64px`، تدوير الأركان: `20px`.
  - خانة البحث المدمجة: خلفية بيضاء صافية، ارتفاع `42px`، تدوير `rounded-xl`.
- **الكبسولة النشطة البيضاوية المتدلية للأسفل (Downward Oval Pill):**
  - بارزة نحو الأسفل لتُشير مباشرةً إلى المحتوى الذي يتغير تحتها.
  - ارتفاع الكبسولة: `PUCK_HEIGHT = 46px`، الإزاحة السفلية: `bottom = -15px`.
  - تقوّس الحضن (SVG Cradle): `CRADLE_RADIUS = 27px`، نصف قطر الانسياب: `FILLET_RADIUS = 8px`، عرض الكتف: `SHOULDER_DX = 35px`.
  - عرض الكبسولة ديناميكي حسب عرض الخانة: `clamp(round(slotWidth * 0.90), 96px, 232px)`.
  - **الاسم + العدد + الأيقونة كلها داخل الكبسولة النشطة** مضاءة بلون `--tab-active-bg` وأيقونة `--tab-active-icon` ونص `--tab-active-pill-text`.
- **التحجيم المدروس داخل الكبسولة (Proportional Scaling):**
  كلما اتّسعت الكبسولة يكبر المحتوى تلقائياً بمعادلة سلسة (`scaleT = clamp((pillWidth - 104) / 118, 0, 1)`):
  - حجم الخط: من `12px` إلى `15.5px`.
  - حجم الأيقونة: من `16.5px` إلى `21px`.
  - المسافة بين الأيقونة والنص: من `6px` إلى `9.5px`.
  - الحشوة الأفقية: من `10px` إلى `16px`.
- **الحالات الأخرى:**
  - **غير النشط:** محاط بإطار خفيف شفاف (`border-white/18 bg-white/[0.08]`) لوضوح الحدود.
  - **المعطّل:** إطار متقطع (`border-dashed border-white/15 bg-white/[0.03]`).
- **الحركة:** منحنى `easeOutBackSoft` (`c1 = 1.05`) لمدة `260ms` بانسيابية 60 إطار/ثانية.

### ب) شريط التنقل السفلي المقوّس (`CurvedBottomNav`)
- **الأبعاد:** أقصى عرض `max-w-[460px]`، ارتفاع الشريط `BAR_HEIGHT = 62px`، تدوير الأركان `PILL_RADIUS = 24px`، هامش علوي `pt-[18px]` لاحتضان الكرة المرتفعة بدون اقتصاص.
- **الدائرة النشطة المرتفعة للأعلى (Upward Circular Puck):**
  - المقاس: `46px × 46px`، الإزاحة العلوية: `top = -16px`.
  - تقوّس الحضن (SVG Cradle): `CRADLE_RADIUS = 27.5px`، `FILLET_RADIUS = 8px`، `SHOULDER_DX ≈ 35.49px`.
  - خلفية `--nav-active-bg`، أيقونة `--nav-active-icon`، وتوهّج `--nav-active-glow`.
- **الخط والأيقونات:**
  - الأيقونات غير النشطة: `19px` مع إمكانية وضع شارة عدّاد صغيرة فوقها.
  - النصوص: `10.5px` (`font-bold` للنشط بلون `--nav-label-active`، `font-medium` لغير النشط بلون `--nav-label-inactive`).
- **المحاذاة والـ RTL:** يُعكس ترتيب الفهارس تلقائياً في العربية بحيث يكون العنصر الأول على اليمين.
- **الحركة:** `easeOutBackSoft` (`c1 = 1.15`) لمدة `280ms`.

### ج) نوافذ العرض السفلية / المنبثقة (`BottomSheet`)
- **موبايل:** تنزلق من الأسفل (`rounded-t-3xl max-h-[85dvh]`) مع مقبض سحب علوي (`w-10 h-1 rounded-full`).
- **ديسك توب / تابلت (`sm+`):** تتحول تلقائياً لنافذة منبثقة في منتصف الشاشة (`sm:rounded-2xl sm:max-h-[86vh] sm:max-w-2xl`).
- **البنية:**
  - خلفية معتمة بضبابية خفيفة (`backdrop-blur-[2px]`, `--sheet-backdrop`).
  - ترويسة منظمة (`--sheet-header-bg`).
  - محتوى قابل للتمرير (`--sheet-bg`).
  - تذييل ثابت لأزرار الإجراءات (`--sheet-footer-bg` + `pb-safe`).
- تُغلق بزر `Escape` وتمنع تمرير الصفحة الخلفية أثناء فتحها.

### د) منتقي الثيمات (`ThemeSwitcher`)
- **في القائمة الجانبية / الهيدر (`icon` mode):** زر مربع `40px × 40px` (`h-10`) يحتوي **أيقونة الباليت فقط** بدون كتابة اسم الثيم. عند الضغط يفتح `BottomSheet`.
- **داخل نافذة الاختيار (`grid` mode):** شبكة عمودين (`grid-cols-2 gap-2.5`)؛ كل بطاقة (`p-3 pb-3.5 rounded-2xl`) تعرض:
  - **4 دوائر لونية متداخلة** تمثّل ألوان الثيم الأربعة (`w-4.5 h-4.5`).
  - اسم الثيم بالعربية/الإنجليزية + وصف مختصر للألوان الأربعة.
  - علامة اختيار (Checkmark) واضحة للثيم النشط.
  - **شريط رباعي الألوان بارتفاع `4px` (`h-1`)** ملتصق تماماً بأسفل البطاقة.

### هـ) زر اللغة (`LanguageToggle`)
- **في الهيدر أو القائمة الجانبية (`header` / `compact`):** نص واضح ومباشر فقط — **`EN`** أو **`AR`** — **بدون أي أيقونة كرة أرضية أو شعار ترجمة**، وبنفس ارتفاع الأزرار المجاورة (`40px` في الديسك توب، `38px` في الموبايل).
- **داخل صفحة إعدادات الحساب (`segmented`):** زر مقسّم من عمودين (`العربية` / `English`).

### و) بطاقات الصفوف وزر العرض الجانبي الزجاجي (`.eye-arch-btn`)
- **البطاقة:** `rounded-2xl border-[1.5px]` بحشوة مريحة مع ظلال خفيفة وهادئة ملوّنة حسب الحالة (بدون توهج نيون مزعج):
  - مقبول / مكتمل: `.card-arc-approved` (`0 3px 12px -4px rgba(16, 185, 129, 0.16)`).
  - مرفوض: `.card-arc-rejected` (`0 3px 12px -4px rgba(220, 38, 38, 0.15)`).
  - مرحّل / تحت المراجعة: `.card-arc-passed` (`0 3px 12px -4px rgba(217, 164, 65, 0.16)`).
- **زر العرض الجانبي المقوّس (`.eye-arch-btn`):**
  - شكل نصف بيضاوي عريض يمتد بطول جانب البطاقة، بتأثير **زجاج مصنفر (`backdrop-filter: blur(8px)`)** وخلفية **نقاط شبكية دقيقة (`7px × 7px`) + تدرّج لوني خفيف**، ويحتوي أيقونة عين + كلمة "عرض".
  - 4 درجات لونية دلالية (مع نسخ مخصّصة للثيمات الليلية):
    - `approved`: أخضر زمردي (`#065F46` نهاري / `#A7F3D0` ليلي).
    - `rejected`: أحمر وردي (`#9F1239` نهاري / `#FECDD3` ليلي).
    - `passed`: كهرماني ذهبي (`#92400E` نهاري / `#FDE68A` ليلي).
    - `pending`: أزرق سماوي (`#0369A1` نهاري / `#BAE6FD` ليلي).
  - تفاعل التحويم: تكبير لطيف `scale(1.035) translateY(-1px)`.
- **أزرار القرار المتراصة داخل البطاقات:** عند وجود زرّي قرار متقابلين (مثل: قبول / رفض)، يُوضعان **فوق بعضهما رأسياً** بحجم مدمج داخل البطاقة لتفادي تطويل الصف أفقياً.

---

## 8. الحركة والإشعارات (Motion & Toasts)

- **تبديل الثيمات:** انتقال لوني سلس `background-color 0.22s ease, color 0.22s ease` على `html` و`body`.
- **دخول النوافذ:** `.sheet-enter` (`0.22s cubic-bezier(0.16, 1, 0.3, 1)`).
- **الظهور التدريجي:** `.fade-enter` (`0.18s`).
- **الأدراج الجانبية:** `.drawer-enter` (`0.22s`).
- **ضغط الأزرار:** تصغير خفيف `active:scale-[0.97]` مع ظل توهج ناعم (`.btn-glow`, `.btn-neon-blue`, `.btn-neon-emerald`, `.btn-neon-amber`, `.btn-neon-crimson`, `.btn-neon-turquoise`).
- **الإشعارات (Toasts):** ملوّنة عبر `--toast-success-bg` و`--toast-error-bg` مع شريط تقدّم متناقص (`.toast-progress`) ينكمش من اليمين في `RTL` ومن اليسار في `LTR`.

---

## 9. قائمة القواعد الذهبية (مطلوب ✅ / ممنوع ❌)

### مطلوب ✅
1. استخدام متغيرات الثيم الدلالية (`var(--app-surface)`, `var(--app-heading)`, `var(--app-border)`...) في **كل** شاشة ومكوّن.
2. تطبيق الـ 6 ثيمات بنفس الأكواد الرباعية والمسمّيات، مع إتاحة التبديل بينها في كل من الديسك توب والموبايل.
3. توحيد مقاسات جميع أزرار الأدوات الجانبية والعلوية (`h-10` = `40px` ديسك توب / `38px` موبايل).
4. إبقاء شريط التنقل السفلي مدمجاً (`docked`) أسفل منطقة التمرير بحيث لا يغطي المحتوى أبداً.
5. استخدام `tabular-nums` لجميع الأرقام والتواريخ والأكواد والعدّادات.
6. احترام الحد الأدنى لمساحة اللمس على الموبايل (`38px – 46px`).
7. وضع شريط الهوية الرباعي (`.app-palette-ribbon`) أسفل الشريط العلوي في كل شاشة رئيسية.

### ممنوع ❌
1. **ممنوع** كتابة ألوان ثابتة مثل `bg-white` أو `text-slate-800` داخل المكونات الأساسية بدون ربطها بمتغيرات الثيم (لأن ذلك يكسر الثيمات الليلية والعاجية والفرعونية).
2. **ممنوع** وضع أيقونة بجانب زر اللغة `EN` / `AR`.
3. **ممنوع** كتابة اسم الثيم بجانب أيقونة الباليت في القائمة الجانبية أو الشريط العلوي.
4. **ممنوع** جعل شريط التنقل السفلي `position: fixed` فوق محتوى قابل للتمرير بدون عزل منطقة التمرير.
5. **ممنوع** استخدام توهجات نيون حادة أو ظلال سوداء ثقيلة على البطاقات؛ الالتزام بالظلال الهادئة المتزنة.
6. **ممنوع** وضع أزرار القرار المتقابلة جنب بعضها بشكل يمدّ البطاقة عمودياً؛ تُرتّب فوق بعضها بتنسيق مدمج.
