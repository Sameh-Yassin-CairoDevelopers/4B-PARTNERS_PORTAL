import {
  Building2,
  CheckCircle2,
  ClipboardCheck,
  ClipboardPlus,
  FileSignature,
  FileText,
  History,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  UserCircle2,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AdminAccountsTab } from './components/admin/AdminAccountsTab.tsx';
import { AdminActivityLogTab } from './components/admin/AdminActivityLogTab.tsx';
import { AdminInspectionsTab } from './components/admin/AdminInspectionsTab.tsx';
import { AdminPartnersTab } from './components/admin/AdminPartnersTab.tsx';
import { AdminAgreementsTab } from './components/admin/agreements/AdminAgreementsTab.tsx';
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
import { resolvePermissions } from './lib/permissions.ts';
import { portalService } from './lib/portalService.ts';
import { initTelegramMiniApp, triggerHaptic } from './lib/telegram.ts';
import {
  ROLE_LABELS,
  type AdminReviewStatus,
  type AdvertisingPartner,
  type AgreementFollowup,
  type AgreementUsageReport,
  type Partner,
  type PartnerAgreement,
  type PartnerBranch,
  type PartnerStaff,
  type PortalUser,
  type VehicleInspection,
} from './types/portal.ts';

type PartnerTab = 'new' | 'profile' | 'list';
type AdminTab = 'inspections' | 'partners' | 'agreements' | 'activity' | 'accounts';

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
  const [agreements, setAgreements] = useState<PartnerAgreement[]>([]);
  const [usageReports, setUsageReports] = useState<AgreementUsageReport[]>([]);
  const [followups, setFollowups] = useState<AgreementFollowup[]>([]);

  const [accountSheetOpen, setAccountSheetOpen] = useState(false);
  const [partnerMenuOpen, setPartnerMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('4b-sidebar-collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const toggleSidebar = useCallback(() => {
    triggerHaptic('select');
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('4b-sidebar-collapsed', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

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
          setAgreements([]);
          setUsageReports([]);
          setFollowups([]);
        } else {
          const activePerms = resolvePermissions(activeUser);
          const isAdmin = activeUser.role === 'super_admin';
          const canManageUsers = isAdmin || activePerms.can_manage_accounts;
          const canViewActivity = isAdmin || activePerms.can_view_activity;
          const canAnyAgreement =
            isAdmin ||
            activePerms.can_view_agreements ||
            activePerms.can_create_agreements ||
            activePerms.can_edit_agreements ||
            activePerms.can_change_agreement_status ||
            activePerms.can_delete_agreements ||
            activePerms.can_view_usage_reports ||
            activePerms.can_add_usage_reports ||
            activePerms.can_delete_last_report ||
            activePerms.can_view_contract_followups ||
            activePerms.can_edit_contract_followups;
          const canLoadReports =
            isAdmin ||
            activePerms.can_view_usage_reports ||
            activePerms.can_add_usage_reports ||
            activePerms.can_delete_last_report;
          const canLoadFollowups =
            isAdmin ||
            activePerms.can_view_contract_followups ||
            activePerms.can_edit_contract_followups;

          const [pRows, bRows, sRows, iRows, adRows, uRows, , agrRows, repRows, fuRows] =
            await Promise.all([
              portalService.listPartners(),
              portalService.listBranches(),
              portalService.listStaff(),
              portalService.listInspections(),
              isAdmin || activePerms.can_manage_partners || canAnyAgreement
                ? portalService.listAdPartners()
                : Promise.resolve([]),
              canManageUsers ? portalService.listUsers() : Promise.resolve([]),
              canViewActivity && portalService.isRemote
                ? portalService.listActivityLogs()
                : Promise.resolve([]),
              canAnyAgreement ? portalService.listAgreements() : Promise.resolve([]),
              canLoadReports ? portalService.listUsageReports() : Promise.resolve([]),
              canLoadFollowups ? portalService.listFollowups() : Promise.resolve([]),
            ]);
          setPartners(pRows);
          setBranches(bRows);
          setStaff(sRows);
          setInspections(iRows);
          setAdPartners(adRows);
          setUsers(uRows);
          setAgreements(agrRows);
          setUsageReports(repRows);
          setFollowups(fuRows);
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
    setLogoutConfirmOpen(false);
    if (user && !portalService.isRemote) {
      logActivity({
        category: 'accounts',
        action: 'logout',
        actor_name: user.display_name,
        actor_role: user.role,
        summary: `تسجيل خروج ${user.display_name}`,
      });
    }
    void portalService.logout();
    setUser(null);
    setPartners([]);
    setBranches([]);
    setStaff([]);
    setInspections([]);
    setUsers([]);
    setAdPartners([]);
    setAgreements([]);
    setUsageReports([]);
    setFollowups([]);
    setAccountSheetOpen(false);
    setPartnerMenuOpen(false);
    setSelectedBranchId('');
    setPartnerTab('new');
    setAdminTab('inspections');
  }, [user]);

  const requestLogout = useCallback(() => {
    triggerHaptic('select');
    setLogoutConfirmOpen(true);
  }, []);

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

  const handlePreliminaryPass = useCallback(
    async (inspectionId: string, note: string) => {
      if (!user) return;
      const updated = await portalService.passPreliminaryInspection(
        inspectionId,
        note,
        user.display_name
      );
      setInspections((prev) => prev.map((row) => (row.id === inspectionId ? updated : row)));
      logActivity({
        category: 'reviews',
        action: 'inspection_passed',
        actor_name: user.display_name,
        actor_role: user.role,
        summary: `تمرير الكشف ${updated.inspection_code} للاعتماد النهائي`,
        details: note.trim() || undefined,
        inspection_code: updated.inspection_code,
        plate_number: updated.plate_number,
        captain_name: updated.captain_name,
        captain_phone: updated.captain_phone,
      });
      triggerHaptic('success');
      notify(
        'success',
        isEn
          ? 'Inspection forwarded for final approval'
          : 'تم تمرير الكشف للاعتماد النهائي بنجاح'
      );
    },
    [user, notify, isEn]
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
            onLogout={requestLogout}
          />
          <Toast toast={toast} onDismiss={() => setToast(null)} />
        </>
      );
    }

    const isPartner = user.role === 'field_partner';
    const isSuperAdmin = user.role === 'super_admin';
    const perms = resolvePermissions(user);

    const navItems: NavTabItem[] = isPartner
      ? [
          ...(perms.can_submit_inspections
            ? [
                {
                  id: 'new' as PartnerTab,
                  label: isEn ? 'New' : 'فحص جديد',
                  pageTitle: isEn ? 'New Inspection' : 'فحص جديد',
                  icon: ClipboardPlus,
                },
              ]
            : []),
          {
            id: 'profile' as PartnerTab,
            label: isEn ? 'Profile' : 'بياناتي',
            pageTitle: isEn ? 'Profile' : 'بياناتي',
            icon: UserCircle2,
          },
          ...(perms.can_view_own_inspections
            ? [
                {
                  id: 'list' as PartnerTab,
                  label: isEn ? 'Inspections' : 'كشوفاتي',
                  pageTitle: isEn ? 'My Inspections' : 'كشوفاتي',
                  icon: FileText,
                },
              ]
            : []),
        ]
      : [
          ...(isSuperAdmin || perms.can_view_inspections
            ? [
                {
                  id: 'inspections' as AdminTab,
                  label: isEn ? 'Inspections' : 'الكشوفات',
                  pageTitle: isEn ? 'Inspections' : 'الكشوفات',
                  icon: ClipboardCheck,
                },
              ]
            : []),
          ...(isSuperAdmin || perms.can_manage_partners
            ? [
                {
                  id: 'partners' as AdminTab,
                  label: isEn ? 'Partners' : 'الشركاء',
                  pageTitle: isEn ? 'Partners & Branches' : 'الشركاء والفروع',
                  icon: Building2,
                },
              ]
            : []),
          ...(isSuperAdmin ||
          perms.can_view_agreements ||
          perms.can_create_agreements ||
          perms.can_edit_agreements ||
          perms.can_change_agreement_status ||
          perms.can_delete_agreements ||
          perms.can_view_usage_reports ||
          perms.can_add_usage_reports ||
          perms.can_delete_last_report ||
          perms.can_view_contract_followups ||
          perms.can_edit_contract_followups
            ? [
                {
                  id: 'agreements' as AdminTab,
                  label: isEn ? 'Agreements' : 'الاتفاقات',
                  pageTitle: isEn ? 'Partner Agreements' : 'اتفاقات الشركاء',
                  icon: FileSignature,
                },
              ]
            : []),
          ...(isSuperAdmin || perms.can_view_activity
            ? [
                {
                  id: 'activity' as AdminTab,
                  label: isEn ? 'Activity' : 'السجل',
                  pageTitle: isEn ? 'Activity Log' : 'سجل الأحداث',
                  icon: History,
                },
              ]
            : []),
          ...(isSuperAdmin || perms.can_manage_accounts
            ? [
                {
                  id: 'accounts' as AdminTab,
                  label: isEn ? 'Accounts' : 'الحسابات',
                  pageTitle: isEn ? 'Accounts' : 'الحسابات',
                  icon: Users,
                },
              ]
            : []),
        ];

    const effectivePartnerTab: PartnerTab = navItems.some((n) => n.id === partnerTab)
      ? partnerTab
      : ((navItems[0]?.id as PartnerTab) || 'profile');
    const effectiveAdminTab: AdminTab | null = navItems.some((n) => n.id === adminTab)
      ? adminTab
      : ((navItems[0]?.id as AdminTab) || null);

    const activeNavId = isPartner ? effectivePartnerTab : effectiveAdminTab || 'inspections';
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
        <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'var(--app-primary)' }} />
        <span className="text-sm">{isEn ? 'Loading...' : 'جارٍ التحميل...'}</span>
      </div>
    ) : dataError ? (
      <div className="bg-white dark:bg-[#0D202E] border border-[#B71919]/40 rounded-2xl p-6 text-center space-y-3">
        <p className="text-sm text-[#B71919] dark:text-[#FCA5A5]">{dataError}</p>
        <button
          type="button"
          onClick={() => void loadWorkspaceData(user)}
          className="min-h-[44px] px-5 rounded-xl text-sm font-semibold active:scale-[0.97] transition-transform"
          style={{
            backgroundColor: 'var(--app-primary)',
            color: 'var(--app-text-on-accent)',
          }}
        >
          {isEn ? 'Retry' : 'إعادة المحاولة'}
        </button>
      </div>
    ) : isPartner ? (
      <>
        {effectivePartnerTab === 'new' && perms.can_submit_inspections && (
          <NewInspectionTab
            user={user}
            branches={branches}
            selectedBranchId={selectedBranchId}
            canUploadPhotos={perms.can_upload_photos}
            canRecordServices={perms.can_record_center_services}
            onCreated={handleInspectionCreated}
            onNotify={notify}
          />
        )}
        {effectivePartnerTab === 'list' && perms.can_view_own_inspections && (
          <MyInspectionsTab
            inspections={inspections}
            branches={branches}
            partnerName={getPartnerDisplayName(currentPartner, lang, user.display_name)}
          />
        )}
        {effectivePartnerTab === 'profile' && (
          <PartnerProfileTab
            user={user}
            partner={currentPartner}
            branches={branches}
            selectedBranchId={selectedBranchId}
            canViewProfile={perms.can_view_partner_profile}
            canSwitchBranch={perms.can_switch_branch}
            onSelectBranch={handleSelectBranch}
            theme={theme}
            onChangeTheme={handleChangeTheme}
            onLogout={requestLogout}
            onNotify={notify}
          />
        )}
      </>
    ) : (
      <>
        {effectiveAdminTab === 'inspections' && (isSuperAdmin || perms.can_view_inspections) && (
          <AdminInspectionsTab
            inspections={inspections}
            partners={partners}
            branches={branches}
            canPassPreliminary={isSuperAdmin || perms.can_pass_preliminary}
            canFinalApprove={isSuperAdmin || perms.can_final_approve}
            canReject={isSuperAdmin || perms.can_reject_inspections}
            onPreliminaryPass={handlePreliminaryPass}
            onReviewDecision={handleReviewDecision}
          />
        )}
        {effectiveAdminTab === 'partners' && (isSuperAdmin || perms.can_manage_partners) && (
          <AdminPartnersTab
            actorName={user.display_name}
            actorRole={user.role}
            partners={partners}
            branches={branches}
            staff={staff}
            adPartners={adPartners}
            onDataChanged={() => loadWorkspaceData(user)}
            onNotify={notify}
          />
        )}
        {effectiveAdminTab === 'agreements' && (
          <AdminAgreementsTab
            actorId={user.id}
            actorName={user.display_name}
            actorRole={user.role}
            perms={perms}
            isSuperAdmin={isSuperAdmin}
            adPartners={adPartners}
            agreements={agreements}
            reports={usageReports}
            followups={followups}
            onDataChanged={() => loadWorkspaceData(user)}
            onNotify={notify}
          />
        )}
        {effectiveAdminTab === 'activity' && (isSuperAdmin || perms.can_view_activity) && (
          <AdminActivityLogTab inspections={inspections} partners={partners} />
        )}
        {effectiveAdminTab === 'accounts' && (isSuperAdmin || perms.can_manage_accounts) && (
          <AdminAccountsTab
            currentUser={user}
            users={users}
            partners={partners}
            onDataChanged={() => loadWorkspaceData(user)}
            onNotify={notify}
          />
        )}
        {!effectiveAdminTab && (
          <div className="bg-white dark:bg-[#0D202E] border-[1.5px] border-[#D9A441]/55 rounded-2xl p-8 text-center space-y-2">
            <p className="text-sm font-bold text-[#062F4A] dark:text-slate-100">
              {isEn
                ? 'No workspace sections are enabled for your account.'
                : 'لا توجد أقسام مفعلة لهذا الحساب حالياً.'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isEn
                ? 'Contact the system administrator to enable permissions.'
                : 'يرجى التواصل مع المسؤول العام لتفعيل الصلاحيات المطلوبة.'}
            </p>
          </div>
        )}
      </>
    );

    if (!isPartner) {
      return (
        <div
          className="min-h-dvh flex"
          style={{ backgroundColor: 'var(--app-bg)', color: 'var(--app-text)' }}
        >
          <OfflineIndicator />

          {/* Desktop Sidebar (Collapsible) */}
          <aside
            className={`hidden lg:flex lg:flex-col lg:shrink-0 border-e sticky top-0 h-dvh transition-[width] duration-200 ease-out ${
              sidebarCollapsed ? 'lg:w-[78px]' : 'lg:w-64'
            }`}
            style={{
              backgroundColor: 'var(--sidebar-bg)',
              color: 'var(--sidebar-text)',
              borderColor: 'var(--sidebar-border)',
            }}
          >
            {/* Sidebar Brand Header */}
            <div
              className="border-b shrink-0"
              style={{
                backgroundColor: 'var(--topbar-bg)',
                borderColor: 'var(--topbar-border)',
              }}
            >
              {sidebarCollapsed ? (
                <button
                  type="button"
                  onClick={toggleSidebar}
                  title={isEn ? 'Expand sidebar' : 'توسيع القائمة الجانبية'}
                  aria-label={isEn ? 'Expand sidebar' : 'توسيع القائمة الجانبية'}
                  className="w-full h-20 flex items-center justify-center hover:opacity-90 transition-opacity"
                >
                  <BrandMark size="header" />
                </button>
              ) : (
                <div className="px-4 h-20 flex items-center justify-between gap-2">
                  <div dir="ltr" className="flex items-center gap-2.5 min-w-0">
                    <BrandMark size="header" />
                    <div
                      className="text-base font-bold truncate"
                      style={{ color: 'var(--topbar-text)' }}
                    >
                      4B Partner
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={toggleSidebar}
                    title={isEn ? 'Collapse sidebar' : 'طي القائمة الجانبية'}
                    aria-label={isEn ? 'Collapse sidebar' : 'طي القائمة الجانبية'}
                    className="min-w-[34px] min-h-[34px] rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center justify-center transition-all shrink-0"
                    style={{ color: 'var(--topbar-text)' }}
                  >
                    {isEn ? (
                      <PanelLeftClose className="w-4 h-4" />
                    ) : (
                      <PanelRightClose className="w-4 h-4" />
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Sidebar Nav */}
            <nav
              aria-label={isEn ? 'Sidebar Navigation' : 'القائمة الجانبية'}
              className={`flex-1 py-5 space-y-1.5 overflow-y-auto ${
                sidebarCollapsed ? 'px-2.5' : 'px-3'
              }`}
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeNavId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    title={sidebarCollapsed ? item.pageTitle : undefined}
                    aria-label={item.pageTitle}
                    className={`relative w-full min-h-[46px] rounded-xl flex items-center transition-all text-sm font-semibold ${
                      sidebarCollapsed
                        ? 'justify-center px-0'
                        : 'justify-between gap-2 px-3.5'
                    } ${active ? '' : 'hover:bg-[var(--sidebar-hover)]'}`}
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--sidebar-active-bg)',
                            color: 'var(--sidebar-active-text)',
                            boxShadow: 'var(--sidebar-active-shadow)',
                          }
                        : {
                            color: 'var(--sidebar-muted)',
                          }
                    }
                  >
                    <span
                      className={`inline-flex items-center min-w-0 ${
                        sidebarCollapsed ? 'justify-center' : 'gap-3'
                      }`}
                    >
                      <Icon
                        className="w-5 h-5 shrink-0"
                        strokeWidth={active ? 2.2 : 1.85}
                        style={active ? undefined : { color: 'var(--sidebar-text)' }}
                      />
                      {!sidebarCollapsed && (
                        <span
                          className="truncate"
                          style={active ? undefined : { color: 'var(--sidebar-text)' }}
                        >
                          {item.pageTitle}
                        </span>
                      )}
                    </span>

                    {item.id === 'inspections' && pendingCount > 0 && (
                      sidebarCollapsed ? (
                        <span
                          className="absolute top-1.5 end-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold tabular-nums flex items-center justify-center"
                          style={
                            active
                              ? {
                                  backgroundColor: 'rgba(255,255,255,0.28)',
                                  color: 'var(--sidebar-active-text)',
                                }
                              : {
                                  backgroundColor: 'var(--app-gold)',
                                  color: '#062F4A',
                                }
                          }
                        >
                          {pendingCount}
                        </span>
                      ) : (
                        <span
                          className="text-xs font-bold tabular-nums px-2 py-0.5 rounded-md"
                          style={
                            active
                              ? {
                                  backgroundColor: 'rgba(255,255,255,0.22)',
                                  color: 'var(--sidebar-active-text)',
                                }
                              : {
                                  backgroundColor: 'rgba(217,164,65,0.20)',
                                  color: 'var(--app-gold)',
                                }
                          }
                        >
                          {pendingCount}
                        </span>
                      )
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Sidebar Footer */}
            <div
              className={`border-t space-y-2.5 ${sidebarCollapsed ? 'p-2.5' : 'p-3'}`}
              style={{ borderColor: 'var(--sidebar-border)' }}
            >
              <PWAInstallButton
                variant="compact"
                surface="sidebar"
                iconOnly={sidebarCollapsed}
              />

              {sidebarCollapsed ? (
                <div className="flex flex-col items-center gap-2">
                  <LanguageToggle variant="compact" surface="sidebar" />
                  <ThemeSwitcher
                    theme={theme}
                    onChange={handleChangeTheme}
                    variant="icon"
                    surface="sidebar"
                    iconOnly
                  />
                  <button
                    type="button"
                    onClick={() => setAccountSheetOpen(true)}
                    title={isEn ? 'Account & Settings' : 'الحساب والإعدادات'}
                    aria-label={isEn ? 'Account & Settings' : 'الحساب والإعدادات'}
                    className="w-full h-10 rounded-xl bg-transparent border border-transparent hover:bg-[var(--sidebar-hover)] text-xs font-semibold inline-flex items-center justify-center transition-all active:scale-[0.94]"
                    style={{
                      color: 'var(--sidebar-account-color)',
                    }}
                  >
                    <UserCircle2 className="w-[18px] h-[18px] shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={requestLogout}
                    title={isEn ? 'Sign Out' : 'تسجيل الخروج'}
                    aria-label={isEn ? 'Sign Out' : 'تسجيل الخروج'}
                    className="w-full h-10 rounded-xl bg-transparent border border-transparent hover:bg-[#DC2626]/12 text-xs font-semibold inline-flex items-center justify-center transition-all active:scale-[0.94]"
                    style={{
                      color: 'var(--sidebar-logout-text)',
                    }}
                  >
                    <LogOut className="w-[18px] h-[18px] shrink-0" />
                  </button>
                </div>
              ) : (
                <>
                  <div className="px-1 py-0.5 min-w-0">
                    <div
                      className="text-sm font-bold truncate"
                      style={{ color: 'var(--sidebar-text)' }}
                    >
                      {user.display_name}
                    </div>
                    <div
                      className="text-xs truncate"
                      style={{ color: 'var(--sidebar-muted)' }}
                    >
                      {getRoleLabel(user.role, lang)}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <LanguageToggle variant="compact" surface="sidebar" />
                    <ThemeSwitcher
                      theme={theme}
                      onChange={handleChangeTheme}
                      variant="icon"
                      surface="sidebar"
                      iconOnly
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAccountSheetOpen(true)}
                      className="h-10 px-2.5 rounded-xl bg-transparent border border-transparent hover:bg-[var(--sidebar-hover)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.96]"
                      style={{
                        color: 'var(--sidebar-account-color)',
                      }}
                    >
                      <UserCircle2 className="w-4 h-4 shrink-0" />
                      <span className="truncate">{isEn ? 'Account' : 'الحساب'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={requestLogout}
                      className="h-10 px-2.5 rounded-xl bg-transparent border border-transparent hover:bg-[#DC2626]/12 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.96]"
                      style={{
                        color: 'var(--sidebar-logout-text)',
                      }}
                    >
                      <LogOut className="w-4 h-4 shrink-0" />
                      <span className="truncate">{isEn ? 'Sign Out' : 'خروج'}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </aside>

          {/* Main Workspace */}
          <div
            className="flex-1 min-w-0 h-dvh overflow-hidden lg:h-auto lg:min-h-dvh lg:overflow-visible flex flex-col"
            style={{ backgroundColor: 'var(--app-bg)' }}
          >
            {/* Mobile Header (<lg) — Elevated Colored App Bar */}
            <header
              className="lg:hidden shrink-0 z-30 border-b pt-safe"
              style={{
                backgroundColor: 'var(--topbar-bg)',
                color: 'var(--topbar-text)',
                borderColor: 'var(--topbar-border)',
                boxShadow: 'var(--topbar-shadow)',
              }}
            >
              <div className="px-3.5 h-14 flex items-center justify-between gap-2" dir="ltr">
                <div className="inline-flex items-center gap-2.5 min-w-0">
                  <BrandMark size="sm" />
                  <span
                    className="text-[17px] font-bold whitespace-nowrap tracking-tight"
                    style={{ color: 'var(--topbar-text)' }}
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
                    className="min-w-[38px] min-h-[38px] rounded-xl bg-white/12 hover:bg-white/20 active:scale-[0.94] inline-flex items-center justify-center transition-all border border-white/15 disabled:opacity-50"
                    style={{ color: 'var(--topbar-text)' }}
                    aria-label={isEn ? 'Refresh data' : 'تحديث البيانات'}
                  >
                    <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
                  </button>
                  <LanguageToggle variant="header" />
                  <button
                    type="button"
                    onClick={() => setAccountSheetOpen(true)}
                    className="min-w-[38px] min-h-[38px] rounded-xl bg-white/12 hover:bg-white/20 active:scale-[0.94] inline-flex items-center justify-center transition-all border border-white/15"
                    style={{ color: 'var(--topbar-text)' }}
                    aria-label={isEn ? 'Account' : 'حسابي'}
                  >
                    <UserCircle2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </header>

            {/* Desktop Top Bar (lg+) — Elevated Distinct Header */}
            <header
              className="hidden lg:block sticky top-0 z-20 border-b"
              style={{
                backgroundColor: 'var(--topbar-bg)',
                color: 'var(--topbar-text)',
                borderColor: 'var(--topbar-border)',
                boxShadow: 'var(--topbar-shadow)',
              }}
            >
              <div className="flex items-center justify-between gap-4 px-7 h-20">
                <div className="flex items-center gap-3.5 min-w-0">
                  <button
                    type="button"
                    onClick={toggleSidebar}
                    title={
                      sidebarCollapsed
                        ? isEn
                          ? 'Expand sidebar'
                          : 'توسيع القائمة الجانبية'
                        : isEn
                          ? 'Collapse sidebar'
                          : 'طي القائمة الجانبية'
                    }
                    aria-label={
                      sidebarCollapsed
                        ? isEn
                          ? 'Expand sidebar'
                          : 'توسيع القائمة الجانبية'
                        : isEn
                          ? 'Collapse sidebar'
                          : 'طي القائمة الجانبية'
                    }
                    className="min-w-[38px] min-h-[38px] rounded-xl bg-white/10 hover:bg-white/20 active:scale-[0.95] border border-white/15 inline-flex items-center justify-center transition-all shrink-0"
                    style={{ color: 'var(--topbar-text)' }}
                  >
                    {sidebarCollapsed ? (
                      isEn ? (
                        <PanelLeftOpen className="w-4.5 h-4.5" />
                      ) : (
                        <PanelRightOpen className="w-4.5 h-4.5" />
                      )
                    ) : isEn ? (
                      <PanelLeftClose className="w-4.5 h-4.5" />
                    ) : (
                      <PanelRightClose className="w-4.5 h-4.5" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <h1
                      className="text-xl font-bold truncate"
                      style={{ color: 'var(--topbar-text)' }}
                    >
                      {currentTabMeta?.pageTitle}
                    </h1>
                    <p
                      className="text-xs mt-0.5 truncate"
                      style={{ color: 'var(--topbar-muted)' }}
                    >
                      {getRoleLabel(user.role, lang)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={loadingData}
                  onClick={() => {
                    triggerHaptic('select');
                    void loadWorkspaceData(user);
                  }}
                  className="btn-neon-turquoise min-h-[42px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 shrink-0 disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--topbar-btn-bg)',
                    color: 'var(--topbar-btn-text)',
                  }}
                >
                  <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
                  <span>{isEn ? 'Refresh' : 'تحديث البيانات'}</span>
                </button>
              </div>
              <div className="app-palette-ribbon" aria-hidden="true" />
            </header>

            {/* Main Scrollable Content */}
            <main className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain lg:overflow-visible px-4 py-3.5 lg:pb-8 lg:px-7 lg:py-6">
              <div className="max-w-lg mx-auto lg:max-w-7xl">
                <div className="lg:hidden mb-3 min-w-0">
                  <h1
                    className="text-lg font-bold truncate"
                    style={{ color: 'var(--app-heading)' }}
                  >
                    {currentTabMeta?.pageTitle}
                  </h1>
                  <p
                    className="text-[11px] truncate mt-0.5"
                    style={{ color: 'var(--app-muted)' }}
                  >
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
                <div className="text-xs font-semibold" style={{ color: 'var(--app-muted)' }}>
                  {isEn ? 'Language' : 'لغة التطبيق'}
                </div>
                <LanguageToggle variant="segmented" />
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold" style={{ color: 'var(--app-muted)' }}>
                  {isEn ? 'Theme' : 'المظهر'}
                </div>
                <ThemeSwitcher theme={theme} onChange={handleChangeTheme} />
              </div>

              <div className="lg:hidden">
                <PWAInstallButton variant="compact" />
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-bold" style={{ color: 'var(--app-heading)' }}>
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

              <div className="pt-4 border-t" style={{ borderColor: 'var(--app-border)' }}>
                <button
                  type="button"
                  onClick={requestLogout}
                  className="w-full min-h-[46px] px-4 rounded-xl border text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors hover:opacity-90"
                  style={{
                    borderColor: 'var(--app-danger-border)',
                    backgroundColor: 'var(--app-danger-soft)',
                    color: 'var(--app-danger-text)',
                  }}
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
        className="h-dvh overflow-hidden flex justify-center"
        style={{ backgroundColor: 'var(--app-shell-bg)', color: 'var(--app-text)' }}
      >
        <OfflineIndicator />
        <div
          className="w-full max-w-lg h-dvh overflow-hidden sm:border-x relative flex flex-col"
          style={{ backgroundColor: 'var(--app-bg)', borderColor: 'var(--app-border)' }}
        >
          {/* App Top Bar: Always LTR lockup [Logo + 4B Partner] on Left, [Refresh + Lang + Menu] on Right */}
          <header
            className="shrink-0 z-30 border-b pt-safe"
            style={{
              backgroundColor: 'var(--topbar-bg)',
              borderColor: 'var(--topbar-border)',
              boxShadow: 'var(--topbar-shadow)',
            }}
          >
            <div dir="ltr" className="px-3.5 h-14 flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2.5 min-w-0">
                <BrandMark size="sm" />
                <span
                  className="text-[17px] font-bold whitespace-nowrap tracking-tight"
                  style={{ color: 'var(--topbar-text)' }}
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
                  style={{ color: 'var(--topbar-text)' }}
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
                  style={{ color: 'var(--topbar-text)' }}
                >
                  <Menu className="w-4.5 h-4.5" />
                </button>
              </div>
            </div>
            <div className="app-palette-ribbon" aria-hidden="true" />
          </header>

          {/* Main scrollable content — terminates strictly above the bottom nav bar */}
          <main className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain px-3.5 py-3">
            <div className="mb-2.5 flex items-baseline justify-between gap-2 min-w-0">
              <h1
                className="text-base font-bold truncate"
                style={{ color: 'var(--app-heading)' }}
              >
                {currentTabMeta?.pageTitle}
              </h1>
              <span
                className="text-[11px] truncate"
                style={{ color: 'var(--app-muted)' }}
              >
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
          maxWidthClass="max-w-lg"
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
                    className="w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-bold transition-colors hover:opacity-95"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--app-primary)',
                            color: 'var(--app-text-on-accent)',
                          }
                        : {
                            backgroundColor: 'var(--app-surface-2)',
                            color: 'var(--app-heading)',
                          }
                    }
                  >
                    <Icon className="w-4.5 h-4.5 shrink-0" />
                    <span>{item.pageTitle}</span>
                  </button>
                );
              })}
            </div>

            {/* Quick active branch switcher */}
            {perms.can_switch_branch && branches.some((b) => b.is_active) && (
              <div
                className="space-y-2 pt-3 border-t"
                style={{ borderColor: 'var(--app-border)' }}
              >
                <div className="text-xs font-semibold" style={{ color: 'var(--app-muted)' }}>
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
                          className={`w-full min-h-[44px] px-3 rounded-xl border text-start flex items-center justify-between gap-2 text-xs font-bold transition-colors ${
                            active ? 'card-completed' : 'hover:bg-black/5 dark:hover:bg-white/5'
                          }`}
                          style={
                            active
                              ? { color: 'var(--app-success-text)' }
                              : {
                                  borderColor: 'var(--app-border)',
                                  backgroundColor: 'var(--app-input-bg)',
                                  color: 'var(--app-heading)',
                                }
                          }
                        >
                          <span className="inline-flex items-center gap-2 min-w-0">
                            <MapPin
                              className="w-3.5 h-3.5 shrink-0"
                              style={{
                                color: active ? 'var(--app-success)' : 'var(--app-primary)',
                              }}
                            />
                            <span className="truncate">{b.branch_name}</span>
                          </span>
                          {active && (
                            <CheckCircle2
                              className="w-4 h-4 shrink-0"
                              style={{ color: 'var(--app-success)' }}
                            />
                          )}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            {/* Theme switcher */}
            <div
              className="space-y-2 pt-3 border-t"
              style={{ borderColor: 'var(--app-border)' }}
            >
              <div className="text-xs font-semibold" style={{ color: 'var(--app-muted)' }}>
                {isEn ? 'Theme' : 'المظهر'}
              </div>
              <ThemeSwitcher theme={theme} onChange={handleChangeTheme} />
            </div>

            {/* Refresh & Sign out */}
            <div
              className="grid grid-cols-2 gap-2.5 pt-3 border-t"
              style={{ borderColor: 'var(--app-border)' }}
            >
              <button
                type="button"
                disabled={loadingData}
                onClick={() => {
                  triggerHaptic('select');
                  void loadWorkspaceData(user);
                  setPartnerMenuOpen(false);
                }}
                className="min-h-[44px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                style={{
                  borderColor: 'var(--app-border-strong)',
                  backgroundColor: 'var(--app-surface-2)',
                  color: 'var(--app-heading)',
                }}
              >
                <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
                <span>{isEn ? 'Refresh' : 'تحديث'}</span>
              </button>
              <button
                type="button"
                onClick={requestLogout}
                className="min-h-[44px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-opacity hover:opacity-90"
                style={{
                  borderColor: 'var(--app-danger-border)',
                  backgroundColor: 'var(--app-danger-soft)',
                  color: 'var(--app-danger-text)',
                }}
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

      <BottomSheet
        open={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        title={isEn ? 'Confirm Sign Out' : 'تأكيد تسجيل الخروج'}
        maxWidthClass="sm:max-w-sm"
        zIndexClass="z-[90]"
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setLogoutConfirmOpen(false)}
              className="min-h-[44px] px-4 rounded-xl border text-sm font-semibold transition-colors hover:bg-black/5 dark:hover:bg-white/5"
              style={{
                borderColor: 'var(--app-border-strong)',
                color: 'var(--app-heading)',
              }}
            >
              {isEn ? 'Cancel' : 'إلغاء'}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="btn-neon-crimson min-h-[44px] px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Sign Out' : 'خروج'}</span>
            </button>
          </div>
        }
      >
        <p className="text-sm font-medium leading-relaxed" style={{ color: 'var(--app-text)' }}>
          {isEn ? 'Are you sure you want to sign out?' : 'هل أنت متأكد من الخروج؟'}
        </p>
      </BottomSheet>
    </I18nContext.Provider>
  );
}
