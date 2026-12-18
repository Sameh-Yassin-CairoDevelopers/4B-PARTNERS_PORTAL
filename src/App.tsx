import {
  Building2,
  ClipboardCheck,
  ClipboardPlus,
  FileText,
  KeyRound,
  Loader2,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Sun,
  UserCircle2,
  Users,
  X,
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

type PartnerTab = 'new' | 'list' | 'profile';
type AdminTab = 'inspections' | 'partners' | 'accounts';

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

  const [menuDrawerOpen, setMenuDrawerOpen] = useState(false);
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
    setMenuDrawerOpen(false);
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

  const navItems = isPartner
    ? [
        { id: 'new' as const, label: 'فحص جديد', icon: ClipboardPlus },
        { id: 'list' as const, label: 'كشوفاتي', icon: FileText },
        { id: 'profile' as const, label: 'بياناتي', icon: UserCircle2 },
      ]
    : [
        { id: 'inspections' as const, label: 'الكشوفات', icon: ClipboardCheck },
        { id: 'partners' as const, label: 'الشركاء والفروع', icon: Building2 },
        ...(isSuperAdmin ? [{ id: 'accounts' as const, label: 'الحسابات', icon: Users }] : []),
      ];

  const activeNavId = isPartner ? partnerTab : adminTab;

  const currentPartner = isPartner ? partners[0] || null : null;

  return (
    <div className="min-h-dvh bg-[#EBF0F5] dark:bg-[#040B11] text-[#062F4A] dark:text-slate-100 flex justify-center">
      <div className="w-full max-w-lg min-h-dvh bg-[#F8FAFC] dark:bg-[#07131C] sm:border-x sm:border-slate-200 dark:sm:border-[#1D3A4F] relative flex flex-col">
        {/* Compact Telegram Mini App Header */}
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0D202E]/95 backdrop-blur-md border-b border-slate-200 dark:border-[#1D3A4F] pt-safe">
          <div className="px-3 h-15 flex items-center justify-between gap-2">
            {/* Hamburger Menu Button */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('select');
                setMenuDrawerOpen(true);
              }}
              className="min-w-[44px] min-h-[44px] rounded-xl inline-flex items-center justify-center text-[#062F4A] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#132C3E] transition-colors shrink-0"
              aria-label="فتح القائمة الرئيسية"
            >
              <Menu className="w-5.5 h-5.5" />
            </button>

            {/* Centered Prominent 4B Logo + Title */}
            <div className="flex items-center gap-2.5 min-w-0">
              <BrandMark size="sm" />
              <span className="text-base font-bold text-[#062F4A] dark:text-slate-100 whitespace-nowrap truncate">
                بوابة شركاء 4B
              </span>
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="min-w-[44px] min-h-[44px] rounded-xl inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#132C3E] transition-colors shrink-0"
              aria-label={isDark ? 'الوضع الفاتح' : 'الوضع الداكن'}
            >
              {isDark ? <Sun className="w-5 h-5 text-[#D9A441]" /> : <Moon className="w-5 h-5 text-[#07558B]" />}
            </button>
          </div>
        </header>

        {/* Main scrollable content */}
        <main className="flex-1 px-4 py-4 bottom-nav-clearance">
          {/* Quiet page heading */}
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-[#062F4A] dark:text-slate-100 truncate">
                {navItems.find((n) => n.id === activeNavId)?.label}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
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
              className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 dark:border-[#1D3A4F] bg-white dark:bg-[#0D202E] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#132C3E] inline-flex items-center justify-center shrink-0 transition-colors disabled:opacity-50"
              aria-label="تحديث البيانات"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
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
                className="min-h-[44px] px-5 rounded-xl bg-[#062F4A] text-white text-sm font-semibold"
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

        {/* Persistent Mini App Bottom Navigation Bar (All Screen Sizes) */}
        <nav
          aria-label="التنقل السفلي"
          className="fixed bottom-0 inset-x-0 z-40 flex justify-center pointer-events-none"
        >
          <div className="pointer-events-auto w-full max-w-lg bg-white/95 dark:bg-[#0D202E]/95 backdrop-blur-md border-t border-slate-200 dark:border-[#1D3A4F] sm:border-x pb-safe">
            <div
              className={`grid ${navItems.length === 3 ? 'grid-cols-3' : 'grid-cols-2'} items-stretch`}
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeNavId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('select');
                      if (isPartner) setPartnerTab(item.id as PartnerTab);
                      else setAdminTab(item.id as AdminTab);
                    }}
                    className={`min-h-[60px] px-2 py-2 flex flex-col items-center justify-center gap-1 transition-colors ${
                      active
                        ? 'text-[#062F4A] dark:text-[#60A5FA]'
                        : 'text-slate-500 dark:text-slate-400 hover:text-[#062F4A] dark:hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-5 h-5" strokeWidth={active ? 2.25 : 1.75} />
                    <span className="text-[11px] font-semibold leading-none whitespace-nowrap">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>
      </div>

      {/* Hamburger Side Menu Drawer (Telegram Mini App Style) */}
      {menuDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="القائمة الرئيسية"
        >
          <div className="relative w-full max-w-lg h-full flex justify-start overflow-hidden">
            <button
              type="button"
              onClick={() => setMenuDrawerOpen(false)}
              className="absolute inset-0 bg-[#062F4A]/50 dark:bg-black/70 backdrop-blur-[2px] cursor-default"
              aria-label="إغلاق القائمة"
            />
            <aside className="relative drawer-enter w-[82%] max-w-xs h-full bg-white dark:bg-[#0D202E] border-l border-slate-200 dark:border-[#1D3A4F] flex flex-col pt-safe pb-safe">
              {/* Drawer Brand Header */}
              <div className="p-5 border-b border-slate-200 dark:border-[#1D3A4F] flex items-start justify-between gap-3">
                <div className="space-y-3 min-w-0">
                  <BrandMark size="md" />
                  <div className="min-w-0">
                    <div className="text-base font-bold text-[#062F4A] dark:text-slate-100 truncate">
                      بوابة شركاء 4B
                    </div>
                    <div className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                      {user.display_name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {ROLE_LABELS[user.role]}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMenuDrawerOpen(false)}
                  className="min-w-[44px] min-h-[44px] -m-2 inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-[#132C3E]"
                  aria-label="إغلاق القائمة"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Main Navigation Links */}
              <nav className="flex-1 overflow-y-auto p-3 space-y-1" aria-label="أقسام التطبيق">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeNavId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('select');
                        if (isPartner) setPartnerTab(item.id as PartnerTab);
                        else setAdminTab(item.id as AdminTab);
                        setMenuDrawerOpen(false);
                      }}
                      className={`w-full min-h-[48px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors ${
                        active
                          ? 'bg-[#062F4A] dark:bg-[#07558B] text-white'
                          : 'text-[#062F4A] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#132C3E]'
                      }`}
                    >
                      <Icon className="w-5 h-5 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              {/* Utility Actions */}
              <div className="p-3 border-t border-slate-200 dark:border-[#1D3A4F] space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setMenuDrawerOpen(false);
                    setAccountSheetOpen(true);
                  }}
                  className="w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium text-[#062F4A] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#132C3E] transition-colors"
                >
                  <KeyRound className="w-4.5 h-4.5 text-[#07558B] dark:text-[#60A5FA]" />
                  <span>تغيير كلمة المرور</span>
                </button>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium text-[#062F4A] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#132C3E] transition-colors"
                >
                  {isDark ? (
                    <Sun className="w-4.5 h-4.5 text-[#D9A441]" />
                  ) : (
                    <Moon className="w-4.5 h-4.5 text-[#07558B]" />
                  )}
                  <span>{isDark ? 'الوضع الفاتح' : 'الوضع الداكن'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold text-[#B71919] dark:text-[#FCA5A5] hover:bg-[#B71919]/10 transition-colors"
                >
                  <LogOut className="w-4.5 h-4.5" />
                  <span>تسجيل الخروج</span>
                </button>
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* Account & Password sheet */}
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
