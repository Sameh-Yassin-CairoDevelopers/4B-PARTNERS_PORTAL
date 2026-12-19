import {
  Building2,
  ClipboardCheck,
  ClipboardPlus,
  FileText,
  Loader2,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
  UserCircle2,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AdminAccountsTab } from './components/admin/AdminAccountsTab.tsx';
import { AdminInspectionsTab } from './components/admin/AdminInspectionsTab.tsx';
import { AdminPartnersTab } from './components/admin/AdminPartnersTab.tsx';
import { ForcePasswordChangeView } from './components/auth/ForcePasswordChangeView.tsx';
import { LoginView } from './components/auth/LoginView.tsx';
import { MyInspectionsTab } from './components/partner/MyInspectionsTab.tsx';
import { NewInspectionTab } from './components/partner/NewInspectionTab.tsx';
import { PartnerProfileTab } from './components/partner/PartnerProfileTab.tsx';
import { PasswordChangeForm } from './components/shared/PasswordChangeForm.tsx';
import { BottomSheet } from './components/ui/BottomSheet.tsx';
import { BrandMark } from './components/ui/BrandMark.tsx';
import { Toast, type ToastMessage } from './components/ui/Toast.tsx';
import { portalService } from './lib/portalService.ts';
import { initTelegramMiniApp, triggerHaptic } from './lib/telegram.ts';
import {
  ROLE_LABELS,
  type AdminReviewStatus,
  type AdvertisingPartner,
  type Partner,
  type PartnerBranch,
  type PartnerStaff,
  type PortalUser,
  type VehicleInspection,
} from './types/portal.ts';

type PartnerTab = 'new' | 'profile' | 'list';
type AdminTab = 'inspections' | 'partners' | 'accounts';

interface NavTabItem {
  id: PartnerTab | AdminTab;
  label: string;
  pageTitle: string;
  icon: typeof ClipboardPlus;
  featured?: boolean;
}

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return document.documentElement.classList.contains('dark');
    } catch {
      return false;
    }
  });

  const [user, setUser] = useState<PortalUser | null>(null);
  const [partnerTab, setPartnerTab] = useState<PartnerTab>('new');
  const [adminTab, setAdminTab] = useState<AdminTab>('inspections');

  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');

  const [partners, setPartners] = useState<Partner[]>([]);
  const [branches, setBranches] = useState<PartnerBranch[]>([]);
  const [staff, setStaff] = useState<PartnerStaff[]>([]);
  const [inspections, setInspections] = useState<VehicleInspection[]>([]);
  const [users, setUsers] = useState<PortalUser[]>([]);
  const [adPartners, setAdPartners] = useState<AdvertisingPartner[]>([]);

  const [accountSheetOpen, setAccountSheetOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    initTelegramMiniApp();
  }, []);

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      try {
        localStorage.setItem('4b-portal-theme', next ? 'dark' : 'light');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), type, text });
  }, []);

  const loadWorkspaceData = useCallback(async (activeUser: PortalUser) => {
    setLoadingData(true);
    setDataError('');
    try {
      if (activeUser.role === 'field_partner') {
        const pid = activeUser.linked_partner_id;
        if (!pid) {
          setPartners([]);
          setBranches([]);
          setInspections([]);
          return;
        }
        const [pRows, bRows, iRows] = await Promise.all([
          portalService.listPartners(pid),
          portalService.listBranches(pid),
          portalService.listInspections(pid),
        ]);
        setPartners(pRows);
        setBranches(bRows);
        setInspections(iRows);
        setStaff([]);
        setUsers([]);
        setAdPartners([]);
      } else {
        const [pRows, bRows, sRows, iRows, adRows, uRows] = await Promise.all([
          portalService.listPartners(),
          portalService.listBranches(),
          portalService.listStaff(),
          portalService.listInspections(),
          portalService.listAdPartners(),
          activeUser.role === 'super_admin' ? portalService.listUsers() : Promise.resolve([]),
        ]);
        setPartners(pRows);
        setBranches(bRows);
        setStaff(sRows);
        setInspections(iRows);
        setAdPartners(adRows);
        setUsers(uRows);
      }
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'تعذر تحميل البيانات');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (user && !user.must_change_password) {
      void loadWorkspaceData(user);
    }
  }, [user, loadWorkspaceData]);

  const handleLogout = useCallback(() => {
    setUser(null);
    setPartners([]);
    setBranches([]);
    setStaff([]);
    setInspections([]);
    setUsers([]);
    setAdPartners([]);
    setAccountSheetOpen(false);
    setPartnerTab('new');
    setAdminTab('inspections');
  }, []);

  const handleLoginSuccess = useCallback((loggedIn: PortalUser) => {
    setUser(loggedIn);
    if (loggedIn.role === 'field_partner') {
      setPartnerTab('new');
    } else {
      setAdminTab('inspections');
    }
  }, []);

  const handleInspectionCreated = useCallback(
    async (created: VehicleInspection) => {
      setInspections((prev) => [created, ...prev]);
      setPartners((prev) =>
        prev.map((p) =>
          p.id === created.partner_id ? { ...p, inspections_count: p.inspections_count + 1 } : p
        )
      );
      setPartnerTab('list');
    },
    []
  );

  const handleReviewDecision = useCallback(
    async (
      inspectionId: string,
      status: Exclude<AdminReviewStatus, 'pending'>,
      note: string
    ) => {
      if (!user) return;
      const updated = await portalService.reviewInspection(
        inspectionId,
        status,
        note,
        user.display_name
      );
      setInspections((prev) => prev.map((row) => (row.id === inspectionId ? updated : row)));
      triggerHaptic('success');
      notify(
        'success',
        status === 'approved' ? 'تم اعتماد الكشف لتطبيق 4B' : 'تم رفض الكشف وتسجيل الملاحظة'
      );
    },
    [user, notify]
  );

  if (!user) {
    return (
      <>
        <LoginView
          onSuccess={handleLoginSuccess}
          isDark={isDark}
          onToggleTheme={toggleTheme}
        />
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  if (user.must_change_password) {
    return (
      <>
        <ForcePasswordChangeView
          user={user}
          onPasswordChanged={(updated) => {
            setUser(updated);
            notify('success', 'تم تعيين كلمة المرور بنجاح');
          }}
          onLogout={handleLogout}
        />
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  const isPartner = user.role === 'field_partner';
  const isSuperAdmin = user.role === 'super_admin';

  // In RTL grid: index 0 renders on the RIGHT, index 1 in the CENTER (elevated circular button), index 2 on the LEFT
  const navItems: NavTabItem[] = isPartner
    ? [
        { id: 'new', label: 'فحص جديد', pageTitle: 'فحص جديد', icon: ClipboardPlus },
        { id: 'profile', label: 'بياناتي', pageTitle: 'بياناتي', icon: UserCircle2, featured: true },
        { id: 'list', label: 'كشوفاتي', pageTitle: 'كشوفاتي', icon: FileText },
      ]
    : isSuperAdmin
      ? [
          { id: 'inspections', label: 'الكشوفات', pageTitle: 'الكشوفات', icon: ClipboardCheck },
          { id: 'partners', label: 'الشركاء', pageTitle: 'الشركاء والفروع', icon: Building2, featured: true },
          { id: 'accounts', label: 'الحسابات', pageTitle: 'الحسابات', icon: Users },
        ]
      : [
          { id: 'inspections', label: 'الكشوفات', pageTitle: 'الكشوفات', icon: ClipboardCheck },
          { id: 'partners', label: 'الشركاء', pageTitle: 'الشركاء والفروع', icon: Building2 },
        ];

  const activeNavId = isPartner ? partnerTab : adminTab;
  const currentTabMeta = navItems.find((n) => n.id === activeNavId);
  const currentPartner = isPartner ? partners[0] || null : null;

  const selectTab = (id: PartnerTab | AdminTab) => {
    triggerHaptic('select');
    if (isPartner) setPartnerTab(id as PartnerTab);
    else setAdminTab(id as AdminTab);
  };

  return (
    <div className="min-h-dvh bg-[#EBF0F5] dark:bg-[#040B11] text-[#062F4A] dark:text-slate-100 flex justify-center">
      <div className="w-full max-w-lg min-h-dvh bg-[#F8FAFC] dark:bg-[#07131C] sm:border-x sm:border-slate-200 dark:sm:border-[#1D3A4F] relative flex flex-col">
        {/* Clean Mobile App Header — Large 4B Logo on Right, Centered Title, Theme Toggle on Left */}
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0D202E]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-[#1D3A4F] pt-safe">
          <div className="px-4 h-16 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            {/* Right slot (start in RTL): Prominent 4B Logo */}
            <div className="flex items-center justify-start">
              <BrandMark size="header" />
            </div>

            {/* Center slot: Title alone */}
            <span className="text-[17px] font-bold text-[#062F4A] dark:text-slate-100 whitespace-nowrap tracking-tight text-center">
              بوابة شركاء 4B
            </span>

            {/* Left slot (end in RTL): Theme Toggle (+ subtle account shortcut for admin/reviewer only) */}
            <div className="flex items-center justify-end gap-1">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('select');
                  toggleTheme();
                }}
                className="min-w-[44px] min-h-[44px] rounded-2xl bg-slate-100/90 dark:bg-[#132C3E] text-slate-700 dark:text-slate-200 active:scale-[0.94] inline-flex items-center justify-center transition-transform"
                aria-label={isDark ? 'الوضع الفاتح' : 'الوضع الداكن'}
              >
                {isDark ? (
                  <Sun className="w-5 h-5 text-[#D9A441]" />
                ) : (
                  <Moon className="w-5 h-5 text-[#07558B]" />
                )}
              </button>
              {!isPartner && (
                <button
                  type="button"
                  onClick={() => setAccountSheetOpen(true)}
                  className="min-w-[44px] min-h-[44px] rounded-2xl bg-slate-100/90 dark:bg-[#132C3E] text-[#062F4A] dark:text-slate-200 active:scale-[0.94] inline-flex items-center justify-center transition-transform"
                  aria-label="حسابي"
                >
                  <UserCircle2 className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main scrollable content */}
        <main className="flex-1 px-4 py-4 bottom-nav-clearance">
          {/* Clean mobile screen title row */}
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-[#062F4A] dark:text-slate-100 truncate">
                {currentTabMeta?.pageTitle}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {user.display_name}
              </p>
            </div>
            <button
              type="button"
              disabled={loadingData}
              onClick={() => {
                triggerHaptic('select');
                void loadWorkspaceData(user);
              }}
              className="min-w-[44px] min-h-[44px] rounded-2xl border border-slate-200 dark:border-[#1D3A4F] bg-white dark:bg-[#0D202E] text-slate-600 dark:text-slate-300 active:scale-[0.94] inline-flex items-center justify-center shrink-0 transition-transform disabled:opacity-50"
              aria-label="تحديث البيانات"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-4.5 h-4.5 ${loadingData ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {loadingData ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-[#07558B]" />
              <span className="text-sm">جارٍ التحميل...</span>
            </div>
          ) : dataError ? (
            <div className="bg-white dark:bg-[#0D202E] border border-[#B71919]/40 rounded-2xl p-6 text-center space-y-3">
              <p className="text-sm text-[#B71919] dark:text-[#FCA5A5]">{dataError}</p>
              <button
                type="button"
                onClick={() => void loadWorkspaceData(user)}
                className="min-h-[44px] px-5 rounded-xl bg-[#062F4A] text-white text-sm font-semibold active:scale-[0.97] transition-transform"
              >
                إعادة المحاولة
              </button>
            </div>
          ) : isPartner ? (
            <>
              {partnerTab === 'new' && (
                <NewInspectionTab
                  user={user}
                  branches={branches}
                  onCreated={handleInspectionCreated}
                  onNotify={notify}
                />
              )}
              {partnerTab === 'list' && (
                <MyInspectionsTab
                  inspections={inspections}
                  branches={branches}
                  partnerName={currentPartner?.name_ar || user.display_name}
                />
              )}
              {partnerTab === 'profile' && (
                <PartnerProfileTab
                  user={user}
                  partner={currentPartner}
                  branches={branches}
                  isDark={isDark}
                  onToggleTheme={toggleTheme}
                  onLogout={handleLogout}
                  onNotify={notify}
                />
              )}
            </>
          ) : (
            <>
              {adminTab === 'inspections' && (
                <AdminInspectionsTab
                  inspections={inspections}
                  partners={partners}
                  branches={branches}
                  onReviewDecision={handleReviewDecision}
                />
              )}
              {adminTab === 'partners' && (
                <AdminPartnersTab
                  partners={partners}
                  branches={branches}
                  staff={staff}
                  adPartners={adPartners}
                  onDataChanged={() => loadWorkspaceData(user)}
                  onNotify={notify}
                />
              )}
              {adminTab === 'accounts' && isSuperAdmin && (
                <AdminAccountsTab
                  currentUser={user}
                  users={users}
                  partners={partners}
                  onDataChanged={() => loadWorkspaceData(user)}
                  onNotify={notify}
                />
              )}
            </>
          )}
        </main>

        {/* Native Mobile App Bottom Navigation Bar with Elevated Circular Center Button */}
        <nav
          aria-label="التنقل السفلي"
          className="fixed bottom-0 inset-x-0 z-40 flex justify-center pointer-events-none"
        >
          <div className="pointer-events-auto relative w-full max-w-lg bg-white/95 dark:bg-[#0D202E]/95 backdrop-blur-md border-t border-slate-200/90 dark:border-[#1D3A4F] sm:border-x rounded-t-2xl pb-safe">
            <div
              className={`grid ${navItems.length === 3 ? 'grid-cols-3' : 'grid-cols-2'} items-end`}
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeNavId === item.id;

                if (item.featured) {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectTab(item.id)}
                      className="group relative flex flex-col items-center justify-end pb-2 pt-1 min-h-[66px] active:scale-[0.95] transition-transform"
                    >
                      <span
                        className={`-mt-7 mb-1 w-[58px] h-[58px] rounded-full inline-flex items-center justify-center ring-4 ring-[#F8FAFC] dark:ring-[#07131C] transition-colors ${
                          active
                            ? 'bg-[#062F4A] dark:bg-[#07558B] text-white shadow-lg shadow-[#062F4A]/25 dark:shadow-[#07558B]/35'
                            : 'bg-[#07558B] dark:bg-[#133B57] text-white shadow-md shadow-[#062F4A]/18'
                        }`}
                      >
                        <Icon className="w-6.5 h-6.5" strokeWidth={active ? 2.25 : 2} />
                      </span>
                      <span
                        className={`text-[11px] font-bold leading-none whitespace-nowrap ${
                          active
                            ? 'text-[#062F4A] dark:text-[#60A5FA]'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {item.label}
                      </span>
                    </button>
                  );
                }

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={`min-h-[64px] px-2 pt-2.5 pb-2 flex flex-col items-center justify-end gap-1 active:scale-[0.95] transition-all ${
                      active
                        ? 'text-[#062F4A] dark:text-[#60A5FA]'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="w-5.5 h-5.5" strokeWidth={active ? 2.3 : 1.75} />
                    <span
                      className={`text-[11px] leading-none whitespace-nowrap ${
                        active ? 'font-bold' : 'font-medium'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>
      </div>

      {/* Admin / Reviewer Account & Password Sheet */}
      <BottomSheet
        open={accountSheetOpen}
        onClose={() => setAccountSheetOpen(false)}
        title={user.display_name}
        subtitle={`${ROLE_LABELS[user.role]} · ${user.username}`}
        maxWidthClass="sm:max-w-md"
      >
        <div className="space-y-5">
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#062F4A] dark:text-slate-100">
              تغيير كلمة المرور
            </h3>
            <PasswordChangeForm
              userId={user.id}
              onSuccess={(msg) => {
                notify('success', msg);
                setAccountSheetOpen(false);
              }}
              onError={(msg) => notify('error', msg)}
            />
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-[#1D3A4F]">
            <button
              type="button"
              onClick={handleLogout}
              className="w-full min-h-[46px] px-4 rounded-xl border border-[#B71919]/40 text-[#B71919] dark:text-[#FCA5A5] hover:bg-[#B71919]/8 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        </div>
      </BottomSheet>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
