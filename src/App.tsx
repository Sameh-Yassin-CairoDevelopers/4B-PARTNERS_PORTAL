import {
  Building2,
  ClipboardCheck,
  ClipboardPlus,
  FileText,
  Loader2,
  LogOut,
  Moon,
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
    <div className="min-h-dvh bg-[#F8FAFC] dark:bg-[#07131C] text-[#062F4A] dark:text-slate-100">
      {/* Compact Top Header (<=56px) */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0D202E]/95 backdrop-blur-md border-b border-slate-200 dark:border-[#1D3A4F] pt-safe">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-6">
          <div className="flex items-center gap-2.5 min-w-0 shrink-0">
            <BrandMark size="sm" />
            <span className="text-base font-bold text-[#062F4A] dark:text-slate-100 whitespace-nowrap shrink-0">
              بوابة شركاء 4B
            </span>
          </div>

          {/* Desktop navigation */}
          <nav className="hidden md:flex items-center gap-1" aria-label="التنقل الرئيسي">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeNavId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (isPartner) setPartnerTab(item.id as PartnerTab);
                    else setAdminTab(item.id as AdminTab);
                  }}
                  className={`min-h-[40px] px-3.5 rounded-lg text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[#062F4A]/8 dark:bg-[#07558B]/30 text-[#062F4A] dark:text-white font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#132C3E]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Compact right action */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="min-w-[44px] min-h-[44px] rounded-xl inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#132C3E] transition-colors"
              aria-label={isDark ? 'الوضع الفاتح' : 'الوضع الداكن'}
            >
              {isDark ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4.5 h-4.5" />}
            </button>
            <button
              type="button"
              onClick={() => setAccountSheetOpen(true)}
              className="min-w-[44px] min-h-[44px] rounded-xl inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#132C3E] transition-colors"
              aria-label="حسابي"
            >
              <UserCircle2 className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main content container */}
      <main className="max-w-5xl mx-auto px-4 py-4 sm:py-6 bottom-nav-clearance md:pb-10">
        {/* Quiet page heading */}
        <div className="mb-4 flex items-baseline justify-between gap-2">
          <h1 className="text-lg sm:text-xl font-bold text-[#062F4A] dark:text-slate-100">
            {navItems.find((n) => n.id === activeNavId)?.label}
          </h1>
          <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {user.display_name}
          </span>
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

      {/* Fixed Mobile Bottom Navigation (3 tabs max, Telegram Mini App safe-area) */}
      <nav
        aria-label="التنقل السفلي"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#0D202E]/95 backdrop-blur-md border-t border-slate-200 dark:border-[#1D3A4F] pb-safe"
      >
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
                className={`min-h-[58px] px-2 py-2 flex flex-col items-center justify-center gap-1 transition-colors ${
                  active
                    ? 'text-[#062F4A] dark:text-[#60A5FA]'
                    : 'text-slate-500 dark:text-slate-400'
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
      </nav>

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
