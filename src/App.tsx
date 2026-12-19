import {
  Building2,
  CheckCircle2,
  ClipboardCheck,
  ClipboardPlus,
  FileText,
  History,
  Loader2,
  LogOut,
  MapPin,
  Menu,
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
import { LanguageToggle } from './components/ui/LanguageToggle.tsx';
import { OfflineIndicator } from './components/ui/OfflineIndicator.tsx';
import { PWAInstallButton } from './components/ui/PWAInstallButton.tsx';
import {
  applyPortalTheme,
  ThemeSwitcher,
  type PortalTheme,
} from './components/ui/ThemeSwitcher.tsx';
import { Toast, type ToastMessage } from './components/ui/Toast.tsx';
import { logActivity } from './lib/activityLog.ts';
import {
  applyPortalLang,
  getInitialLang,
  getPartnerDisplayName,
  getRoleLabel,
  I18nContext,
  translateServerError,
  type PortalLang,
} from './lib/i18n.ts';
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
  const [lang, setLang] = useState<PortalLang>(() => getInitialLang());
  const isEn = lang === 'en';

  const [theme, setTheme] = useState<PortalTheme>(() => {
    try {
      const saved = localStorage.getItem('4b-portal-theme');
      if (saved === 'sand') return 'pharaonic';
      if (
        saved === 'light' ||
        saved === 'dark' ||
        saved === 'pharaonic' ||
        saved === 'crest_dark' ||
        saved === 'crest_cream' ||
        saved === 'nile_emerald'
      ) {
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
  const [partnerMenuOpen, setPartnerMenuOpen] = useState(false);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    initTelegramMiniApp();
    applyPortalTheme(theme);
    applyPortalLang(lang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChangeLang = useCallback((nextLang: PortalLang) => {
    setLang(nextLang);
    applyPortalLang(nextLang);
    triggerHaptic('select');
  }, []);

  const handleChangeTheme = useCallback((nextTheme: PortalTheme) => {
    setTheme(nextTheme);
    applyPortalTheme(nextTheme);
    triggerHaptic('select');
  }, []);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), type, text });
  }, []);

  const loadWorkspaceData = useCallback(
    async (activeUser: PortalUser) => {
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
        const msg = err instanceof Error ? err.message : 'تعذر تحميل البيانات';
        setDataError(translateServerError(msg, lang));
      } finally {
        setLoadingData(false);
      }
    },
    [lang]
  );

  useEffect(() => {
    if (user && !user.must_change_password) {
      void loadWorkspaceData(user);
    }
  }, [user, loadWorkspaceData]);

  useEffect(() => {
    if (!user || user.role !== 'field_partner') return;
    const active = branches.filter((b) => b.is_active);
    if (active.length === 0) {
      setSelectedBranchId('');
      return;
    }
    try {
      const saved = localStorage.getItem(`4b-partner-branch-${user.id}`);
      if (saved && active.some((b) => b.id === saved)) {
        setSelectedBranchId(saved);
        return;
      }
    } catch {
      // Ignore storage errors
    }
    setSelectedBranchId((prev) =>
      prev && active.some((b) => b.id === prev) ? prev : active[0].id
    );
  }, [user, branches]);

  const handleSelectBranch = useCallback(
    (branchId: string) => {
      setSelectedBranchId(branchId);
      triggerHaptic('select');
      if (user) {
        try {
          localStorage.setItem(`4b-partner-branch-${user.id}`, branchId);
        } catch {
          // Ignore storage errors
        }
      }
      const chosen = branches.find((b) => b.id === branchId);
      if (chosen) {
        notify(
          'success',
          isEn
            ? `Active branch set to ${chosen.branch_name}`
            : `تم تحديد فرع العمل: ${chosen.branch_name}`
        );
      }
    },
    [user, branches, notify, isEn]
  );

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
    setPartnerMenuOpen(false);
    setSelectedBranchId('');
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
        status === 'approved'
          ? isEn
            ? 'Inspection approved for 4B'
            : 'تم اعتماد الكشف لتطبيق 4B بنجاح'
          : isEn
            ? 'Inspection rejected'
            : 'تم رفض الكشف وتسجيل الملاحظة'
      );
    },
    [user, notify, isEn]
  );

  const renderScreen = () => {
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
              notify('success', isEn ? 'Password saved' : 'تم تعيين كلمة المرور بنجاح');
            }}
            onLogout={handleLogout}
          />
          <Toast toast={toast} onDismiss={() => setToast(null)} />
        </>
      );
    }

    const isPartner = user.role === 'field_partner';
    const isSuperAdmin = user.role === 'super_admin';

    const navItems: NavTabItem[] = isPartner
      ? [
          {
            id: 'new',
            label: isEn ? 'New' : 'فحص جديد',
            pageTitle: isEn ? 'New Inspection' : 'فحص جديد',
            icon: ClipboardPlus,
          },
          {
            id: 'profile',
            label: isEn ? 'Profile' : 'بياناتي',
            pageTitle: isEn ? 'Profile' : 'بياناتي',
            icon: UserCircle2,
          },
          {
            id: 'list',
            label: isEn ? 'Inspections' : 'كشوفاتي',
            pageTitle: isEn ? 'My Inspections' : 'كشوفاتي',
            icon: FileText,
          },
        ]
      : isSuperAdmin
        ? [
            {
              id: 'inspections',
              label: isEn ? 'Inspections' : 'الكشوفات',
              pageTitle: isEn ? 'Inspections' : 'الكشوفات',
              icon: ClipboardCheck,
            },
            {
              id: 'partners',
              label: isEn ? 'Partners' : 'الشركاء',
              pageTitle: isEn ? 'Partners & Branches' : 'الشركاء والفروع',
              icon: Building2,
            },
            {
              id: 'activity',
              label: isEn ? 'Activity' : 'السجل',
              pageTitle: isEn ? 'Activity Log' : 'سجل الأحداث',
              icon: History,
            },
            {
              id: 'accounts',
              label: isEn ? 'Accounts' : 'الحسابات',
              pageTitle: isEn ? 'Accounts' : 'الحسابات',
              icon: Users,
            },
          ]
        : [
            {
              id: 'inspections',
              label: isEn ? 'Inspections' : 'الكشوفات',
              pageTitle: isEn ? 'Inspections' : 'الكشوفات',
              icon: ClipboardCheck,
            },
            {
              id: 'partners',
              label: isEn ? 'Partners' : 'الشركاء',
              pageTitle: isEn ? 'Partners & Branches' : 'الشركاء والفروع',
              icon: Building2,
            },
            {
              id: 'activity',
              label: isEn ? 'Activity' : 'السجل',
              pageTitle: isEn ? 'Activity Log' : 'سجل الأحداث',
              icon: History,
            },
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

    const workspaceContent = loadingData ? (
      <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin text-[#07558B]" />
        <span className="text-sm">{isEn ? 'Loading...' : 'جارٍ التحميل...'}</span>
      </div>
    ) : dataError ? (
      <div className="bg-white dark:bg-[#0D202E] border border-[#B71919]/40 rounded-2xl p-6 text-center space-y-3">
        <p className="text-sm text-[#B71919] dark:text-[#FCA5A5]">{dataError}</p>
        <button
          type="button"
          onClick={() => void loadWorkspaceData(user)}
          className="min-h-[44px] px-5 rounded-xl bg-[#062F4A] text-white text-sm font-semibold active:scale-[0.97] transition-transform"
        >
          {isEn ? 'Retry' : 'إعادة المحاولة'}
        </button>
      </div>
    ) : isPartner ? (
      <>
        {partnerTab === 'new' && (
          <NewInspectionTab
            user={user}
            branches={branches}
            selectedBranchId={selectedBranchId}
            onCreated={handleInspectionCreated}
            onNotify={notify}
          />
        )}
        {partnerTab === 'list' && (
          <MyInspectionsTab
            inspections={inspections}
            branches={branches}
            partnerName={getPartnerDisplayName(currentPartner, lang, user.display_name)}
          />
        )}
        {partnerTab === 'profile' && (
          <PartnerProfileTab
            user={user}
            partner={currentPartner}
            branches={branches}
            selectedBranchId={selectedBranchId}
            onSelectBranch={handleSelectBranch}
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
          <AdminActivityLogTab inspections={inspections} partners={partners} />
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

    if (!isPartner) {
      return (
        <div className="min-h-dvh bg-[#F1F5F9] dark:bg-[#07131C] text-[#062F4A] dark:text-slate-100 flex">
          <OfflineIndicator />

          {/* Desktop Sidebar */}
          <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white dark:bg-[#0D202E] border-e border-slate-200 dark:border-[#1D3A4F] sticky top-0 h-dvh">
            {/* Sidebar Brand: Logo on Left + 4B Partner */}
            <div
              dir="ltr"
              className="px-5 h-20 flex items-center gap-3 border-b border-slate-200/80 dark:border-[#1D3A4F]"
            >
              <BrandMark size="header" />
              <div className="text-base font-bold text-[#062F4A] dark:text-slate-100 truncate">
                4B Partner
              </div>
            </div>

            {/* Sidebar Nav */}
            <nav
              aria-label={isEn ? 'Sidebar Navigation' : 'القائمة الجانبية'}
              className="flex-1 px-3 py-5 space-y-1 overflow-y-auto"
            >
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

            {/* Sidebar Footer */}
            <div className="p-3 border-t border-slate-200/80 dark:border-[#1D3A4F] space-y-2.5">
              <PWAInstallButton variant="compact" />

              <div className="px-2 py-1.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#0E1A2B] dark:text-slate-100 truncate">
                    {user.display_name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {getRoleLabel(user.role, lang)}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <LanguageToggle variant="compact" />
                  <ThemeSwitcher theme={theme} onChange={handleChangeTheme} variant="icon" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAccountSheetOpen(true)}
                  className="min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-[#244861] text-xs font-semibold text-[#0E1A2B] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#132C3E] inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <UserCircle2 className="w-4 h-4 shrink-0" />
                  <span>{isEn ? 'Account' : 'الحساب'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="min-h-[40px] px-2.5 rounded-xl border border-[#B5302F]/30 text-xs font-semibold text-[#B5302F] dark:text-[#FCA5A5] hover:bg-[#B5302F]/8 inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>{isEn ? 'Sign Out' : 'خروج'}</span>
                </button>
              </div>
            </div>
          </aside>

          {/* Main Workspace */}
          <div className="flex-1 min-w-0 h-dvh overflow-hidden lg:h-auto lg:min-h-dvh lg:overflow-visible flex flex-col bg-[#F7F9FC] dark:bg-[#0B1623]">
            {/* Mobile Header (<lg) — App Bar: Logo Left + Refresh + Lang + Account */}
            <header className="lg:hidden shrink-0 z-30 bg-white/95 dark:bg-[#122336]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-[#233E5C] pt-safe">
              <div className="px-3.5 h-14 flex items-center justify-between gap-2" dir="ltr">
                <div className="inline-flex items-center gap-2.5 min-w-0">
                  <BrandMark size="sm" />
                  <span className="text-[17px] font-bold text-[#0E1A2B] dark:text-slate-100 whitespace-nowrap tracking-tight">
                    4B Partner
                  </span>
                </div>
                <div className="inline-flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={loadingData}
                    onClick={() => {
                      triggerHaptic('select');
                      void loadWorkspaceData(user);
                    }}
                    className="min-w-[38px] min-h-[38px] rounded-xl bg-slate-100/90 dark:bg-[#1A314A] text-[#0E1A2B] dark:text-slate-200 active:scale-[0.94] inline-flex items-center justify-center transition-transform disabled:opacity-50"
                    aria-label={isEn ? 'Refresh data' : 'تحديث البيانات'}
                  >
                    <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
                  </button>
                  <LanguageToggle variant="compact" />
                  <button
                    type="button"
                    onClick={() => setAccountSheetOpen(true)}
                    className="min-w-[38px] min-h-[38px] rounded-xl bg-slate-100/90 dark:bg-[#1A314A] text-[#0E1A2B] dark:text-slate-200 active:scale-[0.94] inline-flex items-center justify-center transition-transform"
                    aria-label={isEn ? 'Account' : 'حسابي'}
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
                  {getRoleLabel(user.role, lang)}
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
                <span>{isEn ? 'Refresh' : 'تحديث البيانات'}</span>
              </button>
            </header>

            {/* Main Scrollable Content */}
            <main className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain lg:overflow-visible px-4 py-3.5 lg:pb-8 lg:px-8 lg:py-6">
              <div className="max-w-lg mx-auto lg:max-w-6xl">
                <div className="lg:hidden mb-3 min-w-0">
                  <h1 className="text-lg font-bold text-[#062F4A] dark:text-slate-100 truncate">
                    {currentTabMeta?.pageTitle}
                  </h1>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {user.display_name}
                  </p>
                </div>

                {workspaceContent}
              </div>
            </main>

            <CurvedBottomNav
              className="lg:hidden"
              docked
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

          {/* Admin / Reviewer Account Sheet (Language + Themes + Password + Logout) */}
          <BottomSheet
            open={accountSheetOpen}
            onClose={() => setAccountSheetOpen(false)}
            title={user.display_name}
            subtitle={`${getRoleLabel(user.role, lang)} · ${user.username}`}
            maxWidthClass="sm:max-w-md"
          >
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {isEn ? 'Language' : 'لغة التطبيق'}
                </div>
                <LanguageToggle variant="segmented" />
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {isEn ? 'Theme' : 'المظهر'}
                </div>
                <ThemeSwitcher theme={theme} onChange={handleChangeTheme} />
              </div>

              <div className="lg:hidden">
                <PWAInstallButton variant="compact" />
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#062F4A] dark:text-slate-100">
                  {isEn ? 'Change Password' : 'تغيير كلمة المرور'}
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
                  <span>{isEn ? 'Sign Out' : 'تسجيل الخروج'}</span>
                </button>
              </div>
            </div>
          </BottomSheet>

          <Toast toast={toast} onDismiss={() => setToast(null)} />
        </div>
      );
    }

    // Field Partner: Pure Mobile-App Shell — Left Logo+4B Partner | Right Refresh + Lang + Hamburger
    return (
      <div
        className="h-dvh overflow-hidden text-[#062F4A] dark:text-slate-100 flex justify-center"
        style={{ backgroundColor: 'var(--app-shell-bg)' }}
      >
        <OfflineIndicator />
        <div
          className="w-full max-w-lg h-dvh overflow-hidden sm:border-x sm:border-slate-200 dark:sm:border-[#1D3A4F] relative flex flex-col"
          style={{ backgroundColor: 'var(--app-bg)' }}
        >
          {/* App Top Bar: Always LTR lockup [Logo + 4B Partner] on Left, [Refresh + Lang + Menu] on Right */}
          <header
            className="shrink-0 z-30 border-b pt-safe shadow-xs"
            style={{
              backgroundColor: 'var(--nav-bar-bg)',
              borderColor: 'var(--nav-bar-border)',
            }}
          >
            <div dir="ltr" className="px-3.5 h-14 flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2.5 min-w-0">
                <BrandMark size="sm" />
                <span
                  className="text-[17px] font-bold whitespace-nowrap tracking-tight"
                  style={{ color: 'var(--nav-label-active)' }}
                >
                  4B Partner
                </span>
              </div>

              <div className="inline-flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={loadingData}
                  onClick={() => {
                    triggerHaptic('select');
                    void loadWorkspaceData(user);
                  }}
                  aria-label={isEn ? 'Refresh data' : 'تحديث البيانات'}
                  title={isEn ? 'Refresh data' : 'تحديث البيانات'}
                  className="min-w-[38px] min-h-[38px] rounded-xl bg-white/12 hover:bg-white/20 active:scale-[0.94] inline-flex items-center justify-center transition-all border border-white/15 disabled:opacity-50"
                  style={{ color: 'var(--nav-label-active)' }}
                >
                  <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
                </button>
                <LanguageToggle variant="header" />
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('select');
                    setPartnerMenuOpen(true);
                  }}
                  aria-label={isEn ? 'Menu' : 'القائمة'}
                  className="min-w-[38px] min-h-[38px] rounded-xl bg-white/12 hover:bg-white/20 active:scale-[0.94] inline-flex items-center justify-center transition-all border border-white/15"
                  style={{ color: 'var(--nav-label-active)' }}
                >
                  <Menu className="w-4.5 h-4.5" />
                </button>
              </div>
            </div>
          </header>

          {/* Main scrollable content — terminates strictly above the bottom nav bar */}
          <main className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain px-3.5 py-3">
            <div className="mb-2.5 flex items-baseline justify-between gap-2 min-w-0">
              <h1 className="text-base font-bold text-[#0E1A2B] dark:text-slate-100 truncate">
                {currentTabMeta?.pageTitle}
              </h1>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {getPartnerDisplayName(currentPartner, lang, user.display_name)}
              </span>
            </div>

            {workspaceContent}
          </main>

          <CurvedBottomNav
            docked
            activeId={activeNavId}
            onSelect={(id) => selectTab(id as PartnerTab)}
            items={navItems.map((item) => ({
              id: item.id,
              label: item.label,
              icon: item.icon,
            }))}
          />
        </div>

        {/* Partner Hamburger Menu Sheet */}
        <BottomSheet
          open={partnerMenuOpen}
          onClose={() => setPartnerMenuOpen(false)}
          title={getPartnerDisplayName(currentPartner, lang, user.display_name)}
          subtitle={currentPartner?.partner_code || user.linked_partner_code || undefined}
          maxWidthClass="sm:max-w-md"
        >
          <div className="space-y-4">
            {/* Quick navigation */}
            <div className="space-y-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeNavId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      selectTab(item.id);
                      setPartnerMenuOpen(false);
                    }}
                    className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-[#30649C] text-white'
                        : 'bg-slate-100/80 dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-[#132C3E]'
                    }`}
                  >
                    <Icon className="w-4.5 h-4.5 shrink-0" />
                    <span>{item.pageTitle}</span>
                  </button>
                );
              })}
            </div>

            {/* Quick active branch switcher */}
            {branches.some((b) => b.is_active) && (
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#1D3A4F]">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {isEn ? 'Active Working Branch' : 'فرع العمل النشط'}
                </div>
                <div className="space-y-1.5">
                  {branches
                    .filter((b) => b.is_active)
                    .map((b) => {
                      const active = b.id === selectedBranchId;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => {
                            handleSelectBranch(b.id);
                            setPartnerMenuOpen(false);
                          }}
                          className={`w-full min-h-[42px] px-3 rounded-xl border text-start flex items-center justify-between gap-2 text-xs font-semibold transition-colors ${
                            active
                              ? 'card-completed text-[#08734A] dark:text-[#34D399]'
                              : 'border-slate-200 dark:border-[#1D3A4F] text-[#062F4A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#132C3E]'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2 min-w-0">
                            <MapPin className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{b.branch_name}</span>
                          </span>
                          {active && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            {/* Theme switcher */}
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#1D3A4F]">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {isEn ? 'Theme' : 'المظهر'}
              </div>
              <ThemeSwitcher theme={theme} onChange={handleChangeTheme} />
            </div>

            {/* Refresh & Sign out */}
            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-200 dark:border-[#1D3A4F]">
              <button
                type="button"
                disabled={loadingData}
                onClick={() => {
                  triggerHaptic('select');
                  void loadWorkspaceData(user);
                  setPartnerMenuOpen(false);
                }}
                className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-[#244861] text-xs font-semibold text-[#062F4A] dark:text-slate-100 inline-flex items-center justify-center gap-1.5"
              >
                <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
                <span>{isEn ? 'Refresh' : 'تحديث'}</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="min-h-[44px] px-3 rounded-xl border border-[#B71919]/40 text-xs font-semibold text-[#B71919] dark:text-[#FCA5A5] inline-flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-4 h-4" />
                <span>{isEn ? 'Sign Out' : 'خروج'}</span>
              </button>
            </div>
          </div>
        </BottomSheet>

        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </div>
    );
  };

  return (
    <I18nContext.Provider
      value={{
        lang,
        isRtl: lang === 'ar',
        setLang: handleChangeLang,
      }}
    >
      {renderScreen()}
    </I18nContext.Provider>
  );
}
