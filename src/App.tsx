import {
  Building2,
  ClipboardCheck,
  ClipboardPlus,
  FileText,
  History,
  Loader2,
  LogOut,
  RefreshCw,
  UserCircle2,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AdminAccountsTab } from './components/admin/AdminAccountsTab.tsx';
import { AdminActivityLogTab } from './components/admin/AdminActivityLogTab.tsx';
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
import { CurvedBottomNav } from './components/ui/CurvedBottomNav.tsx';
import { OfflineIndicator } from './components/ui/OfflineIndicator.tsx';
import { PWAInstallButton } from './components/ui/PWAInstallButton.tsx';
import {
  applyPortalTheme,
  ThemeSwitcher,
  type PortalTheme,
} from './components/ui/ThemeSwitcher.tsx';
import { Toast, type ToastMessage } from './components/ui/Toast.tsx';
import { logActivity } from './lib/activityLog.ts';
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
type AdminTab = 'inspections' | 'partners' | 'activity' | 'accounts';

interface NavTabItem {
  id: PartnerTab | AdminTab;
  label: string;
  pageTitle: string;
  icon: typeof ClipboardPlus;
}

export default function App() {
  const [theme, setTheme] = useState<PortalTheme>(() => {
    try {
      const saved = localStorage.getItem('4b-portal-theme');
      if (saved === 'sand') return 'pharaonic';
      if (saved === 'light' || saved === 'dark' || saved === 'pharaonic' || saved === 'crest_dark' || saved === 'crest_cream' || saved === 'nile_emerald') {
        return saved;
      }
      return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    } catch {
      return 'light';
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
    applyPortalTheme(theme);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChangeTheme = useCallback((nextTheme: PortalTheme) => {
    setTheme(nextTheme);
    applyPortalTheme(nextTheme);
    triggerHaptic('select');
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
    if (user) {
      logActivity({
        category: 'accounts',
        action: 'logout',
        actor_name: user.display_name,
        actor_role: user.role,
        summary: `تسجيل خروج ${user.display_name}`,
      });
    }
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
  }, [user]);

  const handleLoginSuccess = useCallback((loggedIn: PortalUser) => {
    logActivity({
      category: 'accounts',
      action: 'login',
      actor_name: loggedIn.display_name,
      actor_role: loggedIn.role,
      summary: `تسجيل دخول ${loggedIn.display_name} (${ROLE_LABELS[loggedIn.role]})`,
    });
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
      logActivity({
        category: 'inspections',
        action: 'inspection_created',
        actor_name: created.submitted_by_name || user?.display_name || 'شريك',
        actor_role: user?.role || 'field_partner',
        summary: `إنشاء وإرسال كشف ${created.inspection_code} للمركبة ${created.vehicle_make} ${created.vehicle_model}`,
        details: `مرفق ${created.photos.length} صور · الكابتن: ${created.captain_name} (${created.captain_phone})`,
        inspection_code: created.inspection_code,
        plate_number: created.plate_number,
        captain_name: created.captain_name,
        captain_phone: created.captain_phone,
      });
      setPartnerTab('list');
    },
    [user]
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
      logActivity({
        category: 'reviews',
        action: status === 'approved' ? 'inspection_approved' : 'inspection_rejected',
        actor_name: user.display_name,
        actor_role: user.role,
        summary:
          status === 'approved'
            ? `اعتماد الكشف ${updated.inspection_code} لتطبيق 4B`
            : `رفض الكشف ${updated.inspection_code}`,
        details: note.trim() || undefined,
        inspection_code: updated.inspection_code,
        plate_number: updated.plate_number,
        captain_name: updated.captain_name,
        captain_phone: updated.captain_phone,
      });
      triggerHaptic('success');
      notify(
        'success',
        status === 'approved' ? 'تم اعتماد الكشف لتطبيق 4B بنجاح' : 'تم رفض الكشف وتسجيل الملاحظة'
      );
    },
    [user, notify]
  );

  if (!user) {
    return (
      <>
        <LoginView
          onSuccess={handleLoginSuccess}
          theme={theme}
          onChangeTheme={handleChangeTheme}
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
            logActivity({
              category: 'accounts',
              action: 'password_changed',
              actor_name: updated.display_name,
              actor_role: updated.role,
              summary: `تم تغيير كلمة المرور الإلزامية لحساب ${updated.display_name}`,
            });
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

  // In RTL: index 0 renders on the RIGHT, last index on the LEFT
  const navItems: NavTabItem[] = isPartner
    ? [
        { id: 'new', label: 'فحص جديد', pageTitle: 'فحص جديد', icon: ClipboardPlus },
        { id: 'profile', label: 'بياناتي', pageTitle: 'بياناتي', icon: UserCircle2 },
        { id: 'list', label: 'كشوفاتي', pageTitle: 'كشوفاتي', icon: FileText },
      ]
    : isSuperAdmin
      ? [
          { id: 'inspections', label: 'الكشوفات', pageTitle: 'الكشوفات', icon: ClipboardCheck },
          { id: 'partners', label: 'الشركاء', pageTitle: 'الشركاء والفروع', icon: Building2 },
          { id: 'activity', label: 'السجل', pageTitle: 'سجل الأحداث', icon: History },
          { id: 'accounts', label: 'الحسابات', pageTitle: 'الحسابات', icon: Users },
        ]
      : [
          { id: 'inspections', label: 'الكشوفات', pageTitle: 'الكشوفات', icon: ClipboardCheck },
          { id: 'partners', label: 'الشركاء', pageTitle: 'الشركاء والفروع', icon: Building2 },
          { id: 'activity', label: 'السجل', pageTitle: 'سجل الأحداث', icon: History },
        ];

  const activeNavId = isPartner ? partnerTab : adminTab;
  const currentTabMeta = navItems.find((n) => n.id === activeNavId);
  const currentPartner = isPartner ? partners[0] || null : null;

  const selectTab = (id: PartnerTab | AdminTab) => {
    triggerHaptic('select');
    if (isPartner) setPartnerTab(id as PartnerTab);
    else setAdminTab(id as AdminTab);
  };

  const pendingCount = isPartner
    ? 0
    : inspections.filter((row) => row.admin_review_status === 'pending').length;

  // Shared content renderer so both partner mobile shell and admin desktop/mobile shell stay DRY
  const workspaceContent = loadingData ? (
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
          theme={theme}
          onChangeTheme={handleChangeTheme}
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
          actorName={user.display_name}
          partners={partners}
          branches={branches}
          staff={staff}
          adPartners={adPartners}
          onDataChanged={() => loadWorkspaceData(user)}
          onNotify={notify}
        />
      )}
      {adminTab === 'activity' && (
        <AdminActivityLogTab
          inspections={inspections}
          partners={partners}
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
  );

  // Admin & Reviewer: Professional Desktop Sidebar Dashboard (lg+) + Mobile App Shell (<lg)
  if (!isPartner) {
    return (
      <div className="min-h-dvh bg-[#F1F5F9] dark:bg-[#07131C] text-[#062F4A] dark:text-slate-100 flex">
        <OfflineIndicator />

        {/* Desktop RTL Sidebar */}
        <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white dark:bg-[#0D202E] border-e border-slate-200 dark:border-[#1D3A4F] sticky top-0 h-dvh">
          {/* Sidebar Brand */}
          <div className="px-5 h-20 flex items-center gap-3 border-b border-slate-200/80 dark:border-[#1D3A4F]">
            <BrandMark size="header" />
            <div className="min-w-0">
              <div className="text-base font-bold text-[#062F4A] dark:text-slate-100 truncate">
                بوابة شركاء 4B
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                لوحة الإدارة والمتابعة
              </div>
            </div>
          </div>

          {/* Sidebar Nav */}
          <nav aria-label="القائمة الجانبية" className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeNavId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`w-full min-h-[46px] px-3.5 rounded-xl flex items-center justify-between gap-2 text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-[#062F4A] dark:bg-[#07558B] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#132C3E]'
                  }`}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <Icon className="w-5 h-5 shrink-0" strokeWidth={active ? 2.2 : 1.85} />
                    <span className="truncate">{item.pageTitle}</span>
                  </span>
                  {item.id === 'inspections' && pendingCount > 0 && (
                    <span
                      className={`text-xs font-bold tabular-nums px-2 py-0.5 rounded-md ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-[#D9A441]/15 text-[#9A6B12] dark:text-[#D9A441]'
                      }`}
                    >
                      {pendingCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Sidebar Footer: Install, Account & Controls */}
          <div className="p-3 border-t border-slate-200/80 dark:border-[#1D3A4F] space-y-2.5">
            <PWAInstallButton variant="compact" />

            <div className="px-2 py-1.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#0E1A2B] dark:text-slate-100 truncate">
                  {user.display_name}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {ROLE_LABELS[user.role]}
                </div>
              </div>
              <ThemeSwitcher theme={theme} onChange={handleChangeTheme} variant="icon" />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAccountSheetOpen(true)}
                className="min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-[#244861] text-xs font-semibold text-[#0E1A2B] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#132C3E] inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <UserCircle2 className="w-4 h-4 shrink-0" />
                <span>الحساب</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="min-h-[40px] px-2.5 rounded-xl border border-[#B5302F]/30 text-xs font-semibold text-[#B5302F] dark:text-[#FCA5A5] hover:bg-[#B5302F]/8 inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>خروج</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Main Workspace (Responsive Desktop + Mobile) */}
        <div className="flex-1 min-w-0 flex flex-col bg-[#F7F9FC] dark:bg-[#0B1623]">
          {/* Mobile Header (<lg) */}
          <header className="lg:hidden sticky top-0 z-30 bg-white/95 dark:bg-[#122336]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-[#233E5C] pt-safe">
            <div className="px-4 h-16 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <div className="flex items-center justify-start">
                <BrandMark size="header" />
              </div>
              <span className="text-[17px] font-bold text-[#0E1A2B] dark:text-slate-100 whitespace-nowrap tracking-tight text-center">
                بوابة شركاء 4B
              </span>
              <div className="flex items-center justify-end gap-1">
                <ThemeSwitcher theme={theme} onChange={handleChangeTheme} variant="icon" />
                <button
                  type="button"
                  onClick={() => setAccountSheetOpen(true)}
                  className="min-w-[44px] min-h-[44px] rounded-2xl bg-slate-100/90 dark:bg-[#1A314A] text-[#0E1A2B] dark:text-slate-200 active:scale-[0.94] inline-flex items-center justify-center transition-transform"
                  aria-label="حسابي"
                >
                  <UserCircle2 className="w-5 h-5" />
                </button>
              </div>
            </div>
          </header>

          {/* Desktop Top Bar (lg+) */}
          <header className="hidden lg:flex items-center justify-between gap-4 px-8 h-20 sticky top-0 z-20 bg-white/95 dark:bg-[#0D202E]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-[#1D3A4F]">
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-[#062F4A] dark:text-slate-100 truncate">
                {currentTabMeta?.pageTitle}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                شركة مشاوير للمنصات الرقمية · {ROLE_LABELS[user.role]}
              </p>
            </div>
            <button
              type="button"
              disabled={loadingData}
              onClick={() => {
                triggerHaptic('select');
                void loadWorkspaceData(user);
              }}
              className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-[#1D3A4F] bg-white dark:bg-[#132C3E] hover:bg-slate-50 dark:hover:bg-[#1B3A52] text-[#062F4A] dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-2 shrink-0 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
              <span>تحديث البيانات</span>
            </button>
          </header>

          {/* Main Scrollable Content */}
          <main className="flex-1 px-4 py-4 bottom-nav-clearance lg:pb-8 lg:px-8 lg:py-6">
            <div className="max-w-lg mx-auto lg:max-w-6xl">
              {/* Mobile page heading (<lg) */}
              <div className="lg:hidden mb-4 flex items-center justify-between gap-3">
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

              {workspaceContent}
            </div>
          </main>

          {/* Mobile Animated Curved Floating Bottom Navigation (<lg) */}
          <CurvedBottomNav
            className="lg:hidden"
            activeId={activeNavId}
            onSelect={(id) => selectTab(id as AdminTab)}
            items={navItems.map((item) => ({
              id: item.id,
              label: item.label,
              icon: item.icon,
              badgeCount: item.id === 'inspections' ? pendingCount : undefined,
            }))}
          />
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
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                مظهر التطبيق (6 ثيمات فاخرة)
              </div>
              <ThemeSwitcher theme={theme} onChange={handleChangeTheme} />
            </div>

            <div className="lg:hidden">
              <PWAInstallButton variant="compact" />
            </div>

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

  // Field Partner: Pure Mobile-App Shell (designed for APK / PWA / Telegram Mini App)
  return (
    <div className="min-h-dvh bg-[#EBF0F5] dark:bg-[#040B11] text-[#062F4A] dark:text-slate-100 flex justify-center">
      <OfflineIndicator />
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

            {/* Left slot (end in RTL): 3-mode Theme Toggle */}
            <div className="flex items-center justify-end gap-1">
              <ThemeSwitcher theme={theme} onChange={handleChangeTheme} variant="icon" />
            </div>
          </div>
        </header>

        {/* Main scrollable content */}
        <main className="flex-1 px-4 py-4 bottom-nav-clearance">
          {/* Clean mobile screen title row */}
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-[#0E1A2B] dark:text-slate-100 truncate">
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
              className="min-w-[44px] min-h-[44px] rounded-2xl border border-slate-200 dark:border-[#233E5C] bg-white dark:bg-[#122336] text-slate-600 dark:text-slate-300 active:scale-[0.94] inline-flex items-center justify-center shrink-0 transition-transform disabled:opacity-50"
              aria-label="تحديث البيانات"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-4.5 h-4.5 ${loadingData ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {workspaceContent}
        </main>

        {/* Animated Curved Floating Bottom Navigation Bar */}
        <CurvedBottomNav
          activeId={activeNavId}
          onSelect={(id) => selectTab(id as PartnerTab)}
          items={navItems.map((item) => ({
            id: item.id,
            label: item.label,
            icon: item.icon,
          }))}
        />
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
