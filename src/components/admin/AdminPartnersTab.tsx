import {
  Building2,
  Edit3,
  Loader2,
  MapPin,
  Megaphone,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { BottomSheet } from '../ui/BottomSheet.tsx';
import { CurvedTabBar } from '../ui/CurvedTabBar.tsx';
import { logActivity } from '../../lib/activityLog.ts';
import {
  getPartnerCategoryLabel,
  getPartnerDisplayName,
  getPartnerStatusLabel,
  getPartnerTierLabel,
  translateServerError,
  useI18n,
} from '../../lib/i18n.ts';
import {
  portalService,
  type AdPartnerUpsertInput,
  type BranchUpsertInput,
  type PartnerUpsertInput,
  type StaffUpsertInput,
} from '../../lib/portalService.ts';
import {
  AD_PARTNER_TYPES,
  AD_PARTNER_TYPE_LABELS,
  PARTNER_CATEGORIES,
  PARTNER_STATUSES,
  PARTNER_TIERS,
  type AdPartnerType,
  type AdvertisingPartner,
  type Partner,
  type PartnerBranch,
  type PartnerCategory,
  type PartnerStaff,
  type PartnerStatus,
  type PartnerTier,
  type UserRole,
} from '../../types/portal.ts';

interface AdminPartnersTabProps {
  actorName?: string;
  actorRole?: UserRole;
  partners: Partner[];
  branches: PartnerBranch[];
  staff: PartnerStaff[];
  adPartners: AdvertisingPartner[];
  onDataChanged: () => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const EMPTY_PARTNER_FORM: PartnerUpsertInput = {
  partner_code: '',
  name_ar: '',
  name_en: '',
  category: 'مراكز صيانة',
  tier: 'قياسي',
  status: 'نشط',
  contract_start_date: '',
  contract_end_date: '',
  agreement_summary: '',
  owner_name: '',
  owner_phone: '',
  owner_email: '',
  ops_contact_name: '',
  ops_contact_phone: '',
  finance_contact_name: '',
  finance_contact_phone: '',
  commercial_registration: '',
  tax_card_number: '',
  services_offered: '',
  working_hours: '',
  internal_account_manager: '',
};

const EMPTY_AD_FORM: AdPartnerUpsertInput = {
  name_ar: '',
  partner_type: 'rider_acquisition',
  product_or_scale: '',
  channel_type: '',
  proposal_summary: '',
  status_label: 'قيد الدراسة',
};

export function AdminPartnersTab({
  actorName = 'الإدارة',
  actorRole = 'super_admin',
  partners,
  branches,
  staff,
  adPartners,
  onDataChanged,
  onNotify,
}: AdminPartnersTabProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const [subView, setSubView] = useState<'field' | 'ads'>('field');
  const [query, setQuery] = useState('');

  // Partner form sheet
  const [partnerSheetOpen, setPartnerSheetOpen] = useState(false);
  const [partnerForm, setPartnerForm] = useState<PartnerUpsertInput>(EMPTY_PARTNER_FORM);
  const [savingPartner, setSavingPartner] = useState(false);

  // Branch & staff sheet for a selected partner
  const [activePartner, setActivePartner] = useState<Partner | null>(null);
  const [branchForm, setBranchForm] = useState<BranchUpsertInput | null>(null);
  const [staffForm, setStaffForm] = useState<StaffUpsertInput | null>(null);
  const [busyDetail, setBusyDetail] = useState(false);

  // Advertising partner sheet
  const [adSheetOpen, setAdSheetOpen] = useState(false);
  const [adForm, setAdForm] = useState<AdPartnerUpsertInput>(EMPTY_AD_FORM);
  const [savingAd, setSavingAd] = useState(false);

  const filteredPartners = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return partners;
    return partners.filter((p) =>
      [p.name_ar, p.name_en, p.partner_code, p.category, p.owner_name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [partners, query]);

  const filteredAdPartners = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return adPartners;
    return adPartners.filter((ad) =>
      [ad.name_ar, ad.product_or_scale, ad.channel_type, ad.proposal_summary, ad.status_label]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [adPartners, query]);

  const branchCountByPartner = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of branches) {
      map.set(b.partner_id, (map.get(b.partner_id) || 0) + 1);
    }
    return map;
  }, [branches]);

  const staffCountByPartner = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of staff) {
      map.set(s.partner_id, (map.get(s.partner_id) || 0) + 1);
    }
    return map;
  }, [staff]);

  const openNewPartner = () => {
    setPartnerForm({
      ...EMPTY_PARTNER_FORM,
      partner_code: `PRT-CAI-${String(partners.length + 1).padStart(3, '0')}`,
    });
    setPartnerSheetOpen(true);
  };

  const openEditPartner = (p: Partner) => {
    setPartnerForm({
      id: p.id,
      partner_code: p.partner_code,
      name_ar: p.name_ar,
      name_en: p.name_en || '',
      category: p.category,
      tier: p.tier,
      status: p.status,
      contract_start_date: p.contract_start_date || '',
      contract_end_date: p.contract_end_date || '',
      agreement_summary: p.agreement_summary || '',
      owner_name: p.owner_name || '',
      owner_phone: p.owner_phone || '',
      owner_email: p.owner_email || '',
      ops_contact_name: p.ops_contact_name || '',
      ops_contact_phone: p.ops_contact_phone || '',
      finance_contact_name: p.finance_contact_name || '',
      finance_contact_phone: p.finance_contact_phone || '',
      commercial_registration: p.commercial_registration || '',
      tax_card_number: p.tax_card_number || '',
      services_offered: p.services_offered || '',
      working_hours: p.working_hours || '',
      internal_account_manager: p.internal_account_manager || '',
    });
    setPartnerSheetOpen(true);
  };

  const handleSavePartner = async (e: FormEvent) => {
    e.preventDefault();
    if (!partnerForm.name_ar.trim() || !partnerForm.partner_code.trim()) {
      onNotify('error', isEn ? 'Enter partner name and code' : 'أدخل اسم الشريك وكود الشريك');
      return;
    }
    setSavingPartner(true);
    try {
      await portalService.savePartner({
        ...partnerForm,
        partner_code: partnerForm.partner_code.trim().toUpperCase(),
        name_ar: partnerForm.name_ar.trim(),
        name_en: partnerForm.name_en?.trim() || null,
        contract_start_date: partnerForm.contract_start_date || null,
        contract_end_date: partnerForm.contract_end_date || null,
        agreement_summary: partnerForm.agreement_summary?.trim() || null,
        owner_name: partnerForm.owner_name?.trim() || null,
        owner_phone: partnerForm.owner_phone?.trim() || null,
        owner_email: partnerForm.owner_email?.trim() || null,
        ops_contact_name: partnerForm.ops_contact_name?.trim() || null,
        ops_contact_phone: partnerForm.ops_contact_phone?.trim() || null,
        finance_contact_name: partnerForm.finance_contact_name?.trim() || null,
        finance_contact_phone: partnerForm.finance_contact_phone?.trim() || null,
        commercial_registration: partnerForm.commercial_registration?.trim() || null,
        tax_card_number: partnerForm.tax_card_number?.trim() || null,
        services_offered: partnerForm.services_offered?.trim() || null,
        working_hours: partnerForm.working_hours?.trim() || null,
        internal_account_manager: partnerForm.internal_account_manager?.trim() || null,
      });
      await onDataChanged();
      logActivity({
        category: 'partners',
        action: 'partner_saved',
        actor_name: actorName,
        actor_role: actorRole,
        summary: partnerForm.id
          ? `تحديث بيانات الشريك "${partnerForm.name_ar.trim()}"`
          : `إضافة شريك جديد "${partnerForm.name_ar.trim()}"`,
        details: `كود الشريك: ${partnerForm.partner_code.trim().toUpperCase()}`,
      });
      setPartnerSheetOpen(false);
      onNotify(
        'success',
        partnerForm.id
          ? isEn
            ? 'Partner updated'
            : 'تم تحديث بيانات الشريك'
          : isEn
            ? 'Partner added'
            : 'تمت إضافة الشريك بنجاح'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر حفظ الشريك';
      onNotify('error', translateServerError(msg, lang));
    } finally {
      setSavingPartner(false);
    }
  };

  const partnerBranches = useMemo(
    () => (activePartner ? branches.filter((b) => b.partner_id === activePartner.id) : []),
    [activePartner, branches]
  );

  const partnerStaffList = useMemo(
    () => (activePartner ? staff.filter((s) => s.partner_id === activePartner.id) : []),
    [activePartner, staff]
  );

  const handleSaveBranch = async (e: FormEvent) => {
    e.preventDefault();
    if (!branchForm || !branchForm.branch_name.trim() || !branchForm.branch_code.trim()) {
      onNotify('error', isEn ? 'Enter branch name and code' : 'أدخل اسم الفرع وكود الفرع');
      return;
    }
    setBusyDetail(true);
    try {
      await portalService.saveBranch({
        ...branchForm,
        branch_code: branchForm.branch_code.trim().toUpperCase(),
        branch_name: branchForm.branch_name.trim(),
        governorate: branchForm.governorate.trim() || (isEn ? 'Cairo' : 'القاهرة'),
        area: branchForm.area?.trim() || null,
        address: branchForm.address?.trim() || null,
        working_hours: branchForm.working_hours?.trim() || null,
        manager_name: branchForm.manager_name?.trim() || null,
        phone: branchForm.phone?.trim() || null,
        daily_capacity: Number(branchForm.daily_capacity) || 0,
      });
      await onDataChanged();
      logActivity({
        category: 'partners',
        action: 'branch_saved',
        actor_name: actorName,
        actor_role: actorRole,
        summary: branchForm.id
          ? `تعديل فرع "${branchForm.branch_name.trim()}"`
          : `إضافة فرع "${branchForm.branch_name.trim()}"`,
        details: activePartner ? `تابع لشريك: ${activePartner.name_ar}` : undefined,
      });
      setBranchForm(null);
      onNotify('success', isEn ? 'Branch saved' : 'تم حفظ بيانات الفرع');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر حفظ الفرع';
      onNotify('error', translateServerError(msg, lang));
    } finally {
      setBusyDetail(false);
    }
  };

  const handleDeleteBranch = async (branchId: string) => {
    const target = branches.find((b) => b.id === branchId);
    setBusyDetail(true);
    try {
      await portalService.deleteBranch(branchId);
      await onDataChanged();
      logActivity({
        category: 'partners',
        action: 'branch_deleted',
        actor_name: actorName,
        actor_role: actorRole,
        summary: `حذف فرع "${target?.branch_name || branchId}"`,
        details: activePartner ? `من شريك: ${activePartner.name_ar}` : undefined,
      });
      onNotify('success', isEn ? 'Branch deleted' : 'تم حذف الفرع');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر حذف الفرع';
      onNotify('error', translateServerError(msg, lang));
    } finally {
      setBusyDetail(false);
    }
  };

  const handleSaveStaff = async (e: FormEvent) => {
    e.preventDefault();
    if (!staffForm || !staffForm.full_name.trim()) {
      onNotify('error', isEn ? 'Enter staff member name' : 'أدخل اسم الموظف');
      return;
    }
    setBusyDetail(true);
    try {
      await portalService.saveStaff({
        ...staffForm,
        full_name: staffForm.full_name.trim(),
        job_title: staffForm.job_title?.trim() || null,
        phone: staffForm.phone?.trim() || null,
        branch_id: staffForm.branch_id || null,
      });
      await onDataChanged();
      logActivity({
        category: 'partners',
        action: 'staff_saved',
        actor_name: actorName,
        actor_role: actorRole,
        summary: staffForm.id
          ? `تعديل موظف الشريك "${staffForm.full_name.trim()}"`
          : `إضافة موظف الشريك "${staffForm.full_name.trim()}"`,
        details: activePartner ? `شريك: ${activePartner.name_ar}` : undefined,
      });
      setStaffForm(null);
      onNotify('success', isEn ? 'Staff member saved' : 'تم حفظ بيانات الموظف');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر حفظ الموظف';
      onNotify('error', translateServerError(msg, lang));
    } finally {
      setBusyDetail(false);
    }
  };

  const handleDeleteStaff = async (staffId: string) => {
    const target = staff.find((s) => s.id === staffId);
    setBusyDetail(true);
    try {
      await portalService.deleteStaff(staffId);
      await onDataChanged();
      logActivity({
        category: 'partners',
        action: 'staff_deleted',
        actor_name: actorName,
        actor_role: actorRole,
        summary: `حذف موظف الشريك "${target?.full_name || staffId}"`,
        details: activePartner ? `شريك: ${activePartner.name_ar}` : undefined,
      });
      onNotify('success', isEn ? 'Staff member removed' : 'تم حذف الموظف');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر حذف الموظف';
      onNotify('error', translateServerError(msg, lang));
    } finally {
      setBusyDetail(false);
    }
  };

  const handleSaveAdPartner = async (e: FormEvent) => {
    e.preventDefault();
    if (!adForm.name_ar.trim()) {
      onNotify('error', isEn ? 'Enter promo partner name' : 'أدخل اسم شريك الإعلان أو الترويج');
      return;
    }
    setSavingAd(true);
    try {
      await portalService.saveAdPartner({
        ...adForm,
        name_ar: adForm.name_ar.trim(),
        product_or_scale: adForm.product_or_scale?.trim() || null,
        channel_type: adForm.channel_type?.trim() || null,
        proposal_summary: adForm.proposal_summary?.trim() || null,
        status_label: adForm.status_label.trim() || (isEn ? 'Under Review' : 'قيد الدراسة'),
      });
      await onDataChanged();
      logActivity({
        category: 'partners',
        action: 'ad_partner_saved',
        actor_name: actorName,
        actor_role: actorRole,
        summary: adForm.id
          ? `تعديل شريك الترويج "${adForm.name_ar.trim()}"`
          : `إضافة شريك ترويج "${adForm.name_ar.trim()}"`,
      });
      setAdSheetOpen(false);
      onNotify('success', isEn ? 'Promo partner saved' : 'تم حفظ سجل الترويج المشترك');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر الحفظ';
      onNotify('error', translateServerError(msg, lang));
    } finally {
      setSavingAd(false);
    }
  };

  const handleDeleteAdPartner = async (id: string) => {
    const target = adPartners.find((a) => a.id === id);
    try {
      await portalService.deleteAdPartner(id);
      await onDataChanged();
      logActivity({
        category: 'partners',
        action: 'ad_partner_deleted',
        actor_name: actorName,
        actor_role: actorRole,
        summary: `حذف شريك الترويج "${target?.name_ar || id}"`,
      });
      onNotify('success', isEn ? 'Record deleted' : 'تم حذف السجل');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر الحذف';
      onNotify('error', translateServerError(msg, lang));
    }
  };

  return (
    <div className="space-y-4">
      {/* Header row + Primary Add CTA */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-[#062F4A] dark:text-slate-100 truncate">
          {subView === 'field'
            ? isEn
              ? `Field Partners (${partners.length})`
              : `الشركاء الميدانيون (${partners.length})`
            : isEn
              ? `Promo & Ads Partners (${adPartners.length})`
              : `شركاء الإعلان والترويج (${adPartners.length})`}
        </h2>

        {subView === 'field' ? (
          <button
            type="button"
            onClick={openNewPartner}
            className="btn-glow min-h-[42px] px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            style={{
              backgroundColor: 'var(--app-primary)',
              color: 'var(--app-text-on-accent)',
            }}
          >
            <Plus className="w-4 h-4" />
            {isEn ? 'Add Partner' : 'إضافة شريك'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setAdForm(EMPTY_AD_FORM);
              setAdSheetOpen(true);
            }}
            className="btn-glow min-h-[42px] px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            style={{
              backgroundColor: 'var(--app-primary)',
              color: 'var(--app-text-on-accent)',
            }}
          >
            <Plus className="w-4 h-4" />
            {isEn ? 'Add Promo Partner' : 'إضافة شريك ترويج'}
          </button>
        )}
      </div>

      {/* Full-width Sub-view Curved Tab Bar with Embedded Search */}
      <CurvedTabBar
        ariaLabel={isEn ? 'Partner types' : 'تصنيفات الشركاء'}
        activeId={subView}
        onSelect={(id) => setSubView(id as 'field' | 'ads')}
        search={{
          value: query,
          onChange: setQuery,
          placeholder:
            subView === 'field'
              ? isEn
                ? 'Search partner, code, owner...'
                : 'ابحث بالشريك أو الكود أو المالك...'
              : isEn
                ? 'Search promo partner or channel...'
                : 'ابحث بشريك الترويج أو القناة...',
        }}
        items={[
          {
            id: 'field',
            label: isEn ? 'Field' : 'الميدانيون',
            icon: Building2,
            count: partners.length,
          },
          {
            id: 'ads',
            label: isEn ? 'Promo & Ads' : 'الترويج',
            icon: Megaphone,
            count: adPartners.length,
          },
        ]}
      />

      {subView === 'field' ? (
        <>

          {filteredPartners.length === 0 ? (
            <div className="bg-white dark:bg-[#0D202E] border-[1.5px] border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {isEn ? 'No matching partners' : 'لا يوجد شركاء مطابقون'}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredPartners.map((partner) => {
                const bCount = branchCountByPartner.get(partner.id) || 0;
                const sCount = staffCountByPartner.get(partner.id) || 0;
                const displayName = getPartnerDisplayName(partner, lang, partner.name_ar);
                const borderTone =
                  partner.status === 'نشط'
                    ? 'border-[#10B981]/55 dark:border-[#10B981]/45'
                    : partner.status === 'معلق'
                      ? 'border-[#D9A441]/60 dark:border-[#D9A441]/45'
                      : 'border-[#EF4444]/50 dark:border-[#EF4444]/40';
                return (
                  <article
                    key={partner.id}
                    className={`row-card-interactive bg-white dark:bg-[#0D202E] border-[1.5px] rounded-2xl p-4 lg:px-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 ${borderTone}`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-bold text-[#0E64B5] dark:text-[#60A5FA] tabular-nums" dir="ltr">
                          {partner.partner_code}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{getPartnerCategoryLabel(partner.category, lang)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{getPartnerTierLabel(partner.tier, lang)}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            partner.status === 'نشط'
                              ? 'text-[#08734A] dark:text-[#34D399] font-semibold'
                              : partner.status === 'معلق'
                                ? 'text-[#9A6B12] dark:text-[#D9A441] font-semibold'
                                : 'text-[#B71919] dark:text-[#F87171] font-semibold'
                          }
                        >
                          {getPartnerStatusLabel(partner.status, lang)}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-[#062F4A] dark:text-slate-100 truncate">
                        {displayName}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                        <span>
                          {bCount} {isEn ? 'branches' : 'فروع'}
                        </span>
                        <span>
                          {sCount} {isEn ? 'staff' : 'موظفين'}
                        </span>
                        <span>
                          {partner.inspections_count} {isEn ? 'inspections' : 'كشوفات'}
                        </span>
                        {partner.owner_phone && <span dir="ltr">{partner.owner_phone}</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100 dark:border-[#1D3A4F]">
                      <button
                        type="button"
                        onClick={() => {
                          setActivePartner(partner);
                          setBranchForm(null);
                          setStaffForm(null);
                        }}
                        className="btn-neon-turquoise min-h-[42px] px-3.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                      >
                        <Building2 className="w-4 h-4" />
                        {isEn ? 'Branches & Staff' : 'الفروع والموظفون'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditPartner(partner)}
                        className="min-h-[42px] px-3 rounded-xl bg-[#0E64B5]/14 hover:bg-[#0E64B5] text-[#0A4E91] dark:bg-[#0EA5E9]/18 dark:text-[#7DD3FC] dark:hover:bg-[#0EA5E9] hover:text-white border border-[#0E64B5]/35 inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors"
                        aria-label={isEn ? `Edit ${displayName}` : `تعديل ${displayName}`}
                      >
                        <Edit3 className="w-4 h-4" />
                        <span>{isEn ? 'Edit' : 'تعديل'}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-3">
          {filteredAdPartners.length === 0 ? (
            <div className="bg-white dark:bg-[#0D202E] border-[1.5px] border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {query.trim()
                ? isEn
                  ? 'No matching promo records'
                  : 'لا توجد سجلات ترويج مطابقة'
                : isEn
                  ? 'No promo records yet'
                  : 'لا توجد سجلات ترويج مشترك حالياً'}
            </div>
          ) : (
            filteredAdPartners.map((ad) => (
              <article
                key={ad.id}
                className="row-card-interactive bg-white dark:bg-[#0D202E] border-[1.5px] border-[#0D9488]/40 dark:border-[#1D3A4F] rounded-2xl p-4 lg:px-5 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-[#062F4A] dark:text-slate-100">
                      {ad.name_ar}
                    </h3>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-[#0D9488]/12 text-[#0F766E] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4]">
                      {AD_PARTNER_TYPE_LABELS[ad.partner_type]?.[lang] ?? ad.partner_type}
                    </span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-[#0E64B5]/12 text-[#0A4E91] dark:bg-[#0EA5E9]/18 dark:text-[#7DD3FC]">
                      {ad.status_label}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {[ad.product_or_scale, ad.channel_type].filter(Boolean).join(' · ') || '—'}
                  </p>
                  {ad.proposal_summary && (
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {ad.proposal_summary}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setAdForm(ad);
                      setAdSheetOpen(true);
                    }}
                    className="min-w-[40px] min-h-[40px] rounded-xl bg-[#0E64B5]/12 hover:bg-[#0E64B5] text-[#0A4E91] dark:bg-[#0EA5E9]/18 dark:text-[#7DD3FC] hover:text-white border border-[#0E64B5]/30 inline-flex items-center justify-center transition-colors"
                    aria-label={isEn ? `Edit ${ad.name_ar}` : `تعديل ${ad.name_ar}`}
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteAdPartner(ad.id)}
                    className="min-w-[40px] min-h-[40px] rounded-xl bg-[#DC2626]/12 hover:bg-[#DC2626] text-[#B71919] dark:text-[#FCA5A5] hover:text-white border border-[#DC2626]/35 inline-flex items-center justify-center transition-colors"
                    aria-label={isEn ? `Delete ${ad.name_ar}` : `حذف ${ad.name_ar}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* Partner Add/Edit Sheet */}
      <BottomSheet
        open={partnerSheetOpen}
        onClose={() => setPartnerSheetOpen(false)}
        title={
          partnerForm.id
            ? isEn
              ? 'Edit Partner'
              : 'تعديل بيانات الشريك'
            : isEn
              ? 'Add New Partner'
              : 'إضافة شريك جديد'
        }
        footer={
          <button
            type="submit"
            form="partner-form"
            disabled={savingPartner}
            className="w-full min-h-[48px] px-4 rounded-xl bg-[#062F4A] hover:bg-[#07558B] dark:bg-[#07558B] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {savingPartner && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{isEn ? 'Save Partner' : 'حفظ بيانات الشريك'}</span>
          </button>
        }
      >
        <form id="partner-form" onSubmit={handleSavePartner} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Arabic Name *' : 'الاسم بالعربية *'}
              </label>
              <input
                type="text"
                value={partnerForm.name_ar}
                onChange={(e) => setPartnerForm({ ...partnerForm, name_ar: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'English Name' : 'الاسم بالإنجليزية'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={partnerForm.name_en || ''}
                onChange={(e) => setPartnerForm({ ...partnerForm, name_en: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 text-start"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Partner Code *' : 'كود الشريك *'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={partnerForm.partner_code}
                onChange={(e) => setPartnerForm({ ...partnerForm, partner_code: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 text-start tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Category' : 'التصنيف'}
              </label>
              <select
                value={partnerForm.category}
                onChange={(e) =>
                  setPartnerForm({ ...partnerForm, category: e.target.value as PartnerCategory })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100"
              >
                {PARTNER_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {getPartnerCategoryLabel(c, lang)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Tier' : 'الفئة'}
              </label>
              <select
                value={partnerForm.tier}
                onChange={(e) =>
                  setPartnerForm({ ...partnerForm, tier: e.target.value as PartnerTier })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100"
              >
                {PARTNER_TIERS.map((t) => (
                  <option key={t} value={t}>
                    {getPartnerTierLabel(t, lang)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Status' : 'الحالة'}
              </label>
              <select
                value={partnerForm.status}
                onChange={(e) =>
                  setPartnerForm({ ...partnerForm, status: e.target.value as PartnerStatus })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100"
              >
                {PARTNER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {getPartnerStatusLabel(s, lang)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Contract Start' : 'بداية العقد'}
              </label>
              <input
                type="date"
                value={partnerForm.contract_start_date || ''}
                onChange={(e) =>
                  setPartnerForm({ ...partnerForm, contract_start_date: e.target.value })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Contract End' : 'نهاية العقد'}
              </label>
              <input
                type="date"
                value={partnerForm.contract_end_date || ''}
                onChange={(e) =>
                  setPartnerForm({ ...partnerForm, contract_end_date: e.target.value })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              {isEn ? 'Agreement Summary' : 'ملخص الاتفاقية'}
            </label>
            <textarea
              rows={2}
              value={partnerForm.agreement_summary || ''}
              onChange={(e) =>
                setPartnerForm({ ...partnerForm, agreement_summary: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-[#1D3A4F] grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Owner Name' : 'اسم المالك'}
              </label>
              <input
                type="text"
                value={partnerForm.owner_name || ''}
                onChange={(e) => setPartnerForm({ ...partnerForm, owner_name: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Owner Phone' : 'هاتف المالك'}
              </label>
              <input
                type="tel"
                dir="ltr"
                value={partnerForm.owner_phone || ''}
                onChange={(e) => setPartnerForm({ ...partnerForm, owner_phone: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 text-start tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Owner Email' : 'البريد الإلكتروني للمالك'}
              </label>
              <input
                type="email"
                dir="ltr"
                value={partnerForm.owner_email || ''}
                onChange={(e) => setPartnerForm({ ...partnerForm, owner_email: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 text-start"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Internal Account Manager' : 'مسؤول الحساب الداخلي'}
              </label>
              <input
                type="text"
                value={partnerForm.internal_account_manager || ''}
                onChange={(e) =>
                  setPartnerForm({ ...partnerForm, internal_account_manager: e.target.value })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Operations Contact' : 'مسؤول التشغيل'}
              </label>
              <input
                type="text"
                value={partnerForm.ops_contact_name || ''}
                onChange={(e) =>
                  setPartnerForm({ ...partnerForm, ops_contact_name: e.target.value })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Operations Phone' : 'هاتف التشغيل'}
              </label>
              <input
                type="tel"
                dir="ltr"
                value={partnerForm.ops_contact_phone || ''}
                onChange={(e) =>
                  setPartnerForm({ ...partnerForm, ops_contact_phone: e.target.value })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 text-start tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Finance Contact' : 'مسؤول المالية'}
              </label>
              <input
                type="text"
                value={partnerForm.finance_contact_name || ''}
                onChange={(e) =>
                  setPartnerForm({ ...partnerForm, finance_contact_name: e.target.value })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Finance Phone' : 'هاتف المالية'}
              </label>
              <input
                type="tel"
                dir="ltr"
                value={partnerForm.finance_contact_phone || ''}
                onChange={(e) =>
                  setPartnerForm({ ...partnerForm, finance_contact_phone: e.target.value })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 text-start tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Commercial Registration' : 'السجل التجاري'}
              </label>
              <input
                type="text"
                value={partnerForm.commercial_registration || ''}
                onChange={(e) =>
                  setPartnerForm({ ...partnerForm, commercial_registration: e.target.value })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Tax Card' : 'البطاقة الضريبية'}
              </label>
              <input
                type="text"
                value={partnerForm.tax_card_number || ''}
                onChange={(e) =>
                  setPartnerForm({ ...partnerForm, tax_card_number: e.target.value })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100 tabular-nums"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Working Hours' : 'مواعيد العمل'}
              </label>
              <input
                type="text"
                value={partnerForm.working_hours || ''}
                onChange={(e) =>
                  setPartnerForm({ ...partnerForm, working_hours: e.target.value })
                }
                placeholder={isEn ? 'Daily 9:00 AM – 9:00 PM' : 'يومياً 9:00 ص – 9:00 م'}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Services Offered' : 'الخدمات المقدمة'}
              </label>
              <textarea
                rows={2}
                value={partnerForm.services_offered || ''}
                onChange={(e) =>
                  setPartnerForm({ ...partnerForm, services_offered: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-[#062F4A] dark:text-slate-100"
              />
            </div>
          </div>
        </form>
      </BottomSheet>

      {/* Branches & Staff Management Sheet */}
      <BottomSheet
        open={Boolean(activePartner)}
        onClose={() => setActivePartner(null)}
        title={activePartner ? getPartnerDisplayName(activePartner, lang, activePartner.name_ar) : ''}
        subtitle={
          activePartner
            ? `${isEn ? 'Branches & Staff' : 'الفروع والموظفون'} · ${activePartner.partner_code}`
            : undefined
        }
      >
        {activePartner && (
          <div className="space-y-6">
            {/* Branches section */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#062F4A] dark:text-slate-100 inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#07558B]" />
                  {isEn ? `Branches (${partnerBranches.length})` : `الفروع (${partnerBranches.length})`}
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setBranchForm({
                      partner_id: activePartner.id,
                      branch_code: `BR-${String(partnerBranches.length + 1).padStart(2, '0')}`,
                      branch_name: '',
                      governorate: isEn ? 'Cairo' : 'القاهرة',
                      area: '',
                      address: '',
                      working_hours: activePartner.working_hours || '',
                      manager_name: '',
                      phone: '',
                      daily_capacity: 20,
                      is_active: true,
                    })
                  }
                  className="min-h-[40px] px-3 rounded-lg bg-[#07558B] text-white text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {isEn ? 'Add Branch' : 'إضافة فرع'}
                </button>
              </div>

              {branchForm && (
                <form
                  onSubmit={handleSaveBranch}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#081520] border border-slate-200 dark:border-[#244861] space-y-2.5"
                >
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      placeholder={isEn ? 'Branch Name *' : 'اسم الفرع *'}
                      value={branchForm.branch_name}
                      onChange={(e) => setBranchForm({ ...branchForm, branch_name: e.target.value })}
                      className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-[#244861] bg-white dark:bg-[#0D202E] text-sm"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      placeholder={isEn ? 'Code *' : 'الكود *'}
                      value={branchForm.branch_code}
                      onChange={(e) => setBranchForm({ ...branchForm, branch_code: e.target.value })}
                      className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-[#244861] bg-white dark:bg-[#0D202E] text-sm text-start"
                    />
                    <input
                      type="text"
                      placeholder={isEn ? 'Governorate' : 'المحافظة'}
                      value={branchForm.governorate}
                      onChange={(e) => setBranchForm({ ...branchForm, governorate: e.target.value })}
                      className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-[#244861] bg-white dark:bg-[#0D202E] text-sm"
                    />
                    <input
                      type="text"
                      placeholder={isEn ? 'Area' : 'المنطقة'}
                      value={branchForm.area || ''}
                      onChange={(e) => setBranchForm({ ...branchForm, area: e.target.value })}
                      className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-[#244861] bg-white dark:bg-[#0D202E] text-sm"
                    />
                    <input
                      type="text"
                      placeholder={isEn ? 'Address' : 'العنوان'}
                      value={branchForm.address || ''}
                      onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })}
                      className="col-span-2 min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-[#244861] bg-white dark:bg-[#0D202E] text-sm"
                    />
                    <input
                      type="text"
                      placeholder={isEn ? 'Manager Name' : 'مدير الفرع'}
                      value={branchForm.manager_name || ''}
                      onChange={(e) =>
                        setBranchForm({ ...branchForm, manager_name: e.target.value })
                      }
                      className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-[#244861] bg-white dark:bg-[#0D202E] text-sm"
                    />
                    <input
                      type="tel"
                      dir="ltr"
                      placeholder={isEn ? 'Phone' : 'الهاتف'}
                      value={branchForm.phone || ''}
                      onChange={(e) => setBranchForm({ ...branchForm, phone: e.target.value })}
                      className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-[#244861] bg-white dark:bg-[#0D202E] text-sm text-start"
                    />
                    <input
                      type="text"
                      placeholder={isEn ? 'Working Hours' : 'مواعيد العمل'}
                      value={branchForm.working_hours || ''}
                      onChange={(e) =>
                        setBranchForm({ ...branchForm, working_hours: e.target.value })
                      }
                      className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-[#244861] bg-white dark:bg-[#0D202E] text-sm"
                    />
                    <input
                      type="number"
                      placeholder={isEn ? 'Daily Capacity' : 'السعة اليومية'}
                      value={branchForm.daily_capacity || 0}
                      onChange={(e) =>
                        setBranchForm({
                          ...branchForm,
                          daily_capacity: parseInt(e.target.value, 10) || 0,
                        })
                      }
                      className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-[#244861] bg-white dark:bg-[#0D202E] text-sm tabular-nums"
                    />
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={busyDetail}
                      className="min-h-[40px] px-4 rounded-lg bg-[#08734A] text-white text-xs font-semibold"
                    >
                      {isEn ? 'Save Branch' : 'حفظ الفرع'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setBranchForm(null)}
                      className="min-h-[40px] px-3 rounded-lg text-slate-600 dark:text-slate-300 text-xs font-medium"
                    >
                      {isEn ? 'Cancel' : 'إلغاء'}
                    </button>
                  </div>
                </form>
              )}

              <ul className="divide-y divide-slate-200 dark:divide-[#1D3A4F]">
                {partnerBranches.map((b) => (
                  <li key={b.id} className="py-2.5 flex items-start justify-between gap-3">
                    <div className="min-w-0 text-sm">
                      <div className="font-semibold text-[#062F4A] dark:text-slate-100">
                        {b.branch_name}{' '}
                        <span className="text-xs font-normal text-slate-500 tabular-nums" dir="ltr">
                          ({b.branch_code})
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {b.governorate} {b.area ? `· ${b.area}` : ''} {b.address ? `· ${b.address}` : ''}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {b.manager_name
                          ? `${isEn ? 'Manager:' : 'المدير:'} ${b.manager_name} · `
                          : ''}
                        {b.phone ? `${b.phone} · ` : ''}
                        {isEn ? `Capacity: ${b.daily_capacity}/day` : `السعة: ${b.daily_capacity}/يوم`}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setBranchForm({ ...b })}
                        className="min-w-[40px] min-h-[40px] rounded-lg hover:bg-slate-100 dark:hover:bg-[#132C3E] inline-flex items-center justify-center text-slate-500"
                        aria-label={isEn ? `Edit ${b.branch_name}` : `تعديل ${b.branch_name}`}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={busyDetail}
                        onClick={() => handleDeleteBranch(b.id)}
                        className="min-w-[40px] min-h-[40px] rounded-lg hover:bg-[#B71919]/10 inline-flex items-center justify-center text-[#B71919]"
                        aria-label={isEn ? `Delete ${b.branch_name}` : `حذف ${b.branch_name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                ))}
                {partnerBranches.length === 0 && (
                  <li className="py-3 text-xs text-slate-500 dark:text-slate-400">
                    {isEn ? 'No branches added yet' : 'لا توجد فروع مضافة بعد'}
                  </li>
                )}
              </ul>
            </section>

            {/* Partner staff section */}
            <section className="pt-4 border-t border-slate-200 dark:border-[#1D3A4F] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#062F4A] dark:text-slate-100 inline-flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#07558B]" />
                  {isEn ? `Staff (${partnerStaffList.length})` : `موظفو الشريك (${partnerStaffList.length})`}
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setStaffForm({
                      partner_id: activePartner.id,
                      branch_id: partnerBranches[0]?.id || null,
                      full_name: '',
                      job_title: '',
                      phone: '',
                      is_active: true,
                    })
                  }
                  className="min-h-[40px] px-3 rounded-lg bg-[#07558B] text-white text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {isEn ? 'Add Staff' : 'إضافة موظف'}
                </button>
              </div>

              {staffForm && (
                <form
                  onSubmit={handleSaveStaff}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#081520] border border-slate-200 dark:border-[#244861] space-y-2.5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      placeholder={isEn ? 'Staff Name *' : 'اسم الموظف *'}
                      value={staffForm.full_name}
                      onChange={(e) => setStaffForm({ ...staffForm, full_name: e.target.value })}
                      className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-[#244861] bg-white dark:bg-[#0D202E] text-sm"
                    />
                    <input
                      type="text"
                      placeholder={isEn ? 'Job Title' : 'المسمى الوظيفي'}
                      value={staffForm.job_title || ''}
                      onChange={(e) => setStaffForm({ ...staffForm, job_title: e.target.value })}
                      className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-[#244861] bg-white dark:bg-[#0D202E] text-sm"
                    />
                    <input
                      type="tel"
                      dir="ltr"
                      placeholder={isEn ? 'Phone' : 'الهاتف'}
                      value={staffForm.phone || ''}
                      onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                      className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-[#244861] bg-white dark:bg-[#0D202E] text-sm text-start"
                    />
                    <select
                      value={staffForm.branch_id || ''}
                      onChange={(e) =>
                        setStaffForm({ ...staffForm, branch_id: e.target.value || null })
                      }
                      className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-[#244861] bg-white dark:bg-[#0D202E] text-sm"
                    >
                      <option value="">{isEn ? 'No specific branch' : 'بدون تحديد فرع'}</option>
                      {partnerBranches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.branch_name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={busyDetail}
                      className="min-h-[40px] px-4 rounded-lg bg-[#08734A] text-white text-xs font-semibold"
                    >
                      {isEn ? 'Save Staff' : 'حفظ الموظف'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setStaffForm(null)}
                      className="min-h-[40px] px-3 rounded-lg text-slate-600 dark:text-slate-300 text-xs font-medium"
                    >
                      {isEn ? 'Cancel' : 'إلغاء'}
                    </button>
                  </div>
                </form>
              )}

              <ul className="divide-y divide-slate-200 dark:divide-[#1D3A4F]">
                {partnerStaffList.map((s) => (
                  <li key={s.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0 text-sm">
                      <div className="font-medium text-[#062F4A] dark:text-slate-100">
                        {s.full_name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {[s.job_title, s.phone].filter(Boolean).join(' · ') || '—'}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyDetail}
                      onClick={() => handleDeleteStaff(s.id)}
                      className="min-w-[40px] min-h-[40px] rounded-lg hover:bg-[#B71919]/10 inline-flex items-center justify-center text-[#B71919]"
                      aria-label={isEn ? `Delete ${s.full_name}` : `حذف ${s.full_name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
                {partnerStaffList.length === 0 && (
                  <li className="py-3 text-xs text-slate-500 dark:text-slate-400">
                    {isEn ? 'No staff added yet' : 'لا يوجد موظفون مضافون بعد'}
                  </li>
                )}
              </ul>
            </section>
          </div>
        )}
      </BottomSheet>

      {/* Advertising Partner Sheet */}
      <BottomSheet
        open={adSheetOpen}
        onClose={() => setAdSheetOpen(false)}
        title={
          adForm.id
            ? isEn
              ? 'Edit Promo Partner'
              : 'تعديل شريك الترويج'
            : isEn
              ? 'Add Promo Partner'
              : 'إضافة شريك إعلان وترويج'
        }
        maxWidthClass="sm:max-w-lg"
        footer={
          <button
            type="submit"
            form="ad-partner-form"
            disabled={savingAd}
            className="w-full min-h-[48px] px-4 rounded-xl bg-[#062F4A] hover:bg-[#07558B] dark:bg-[#07558B] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {savingAd && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{isEn ? 'Save' : 'حفظ'}</span>
          </button>
        }
      >
        <form id="ad-partner-form" onSubmit={handleSaveAdPartner} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              {isEn ? 'Name *' : 'الاسم *'}
            </label>
            <input
              type="text"
              value={adForm.name_ar}
              onChange={(e) => setAdForm({ ...adForm, name_ar: e.target.value })}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              {isEn ? 'Partner Type *' : 'نوع الشريك *'}
            </label>
            <select
              value={adForm.partner_type}
              onChange={(e) =>
                setAdForm({ ...adForm, partner_type: e.target.value as AdPartnerType })
              }
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520]"
            >
              {AD_PARTNER_TYPES.map((t) => (
                <option key={t} value={t}>
                  {AD_PARTNER_TYPE_LABELS[t][lang]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              {isEn ? 'Product or Scope' : 'المنتج أو النطاق'}
            </label>
            <input
              type="text"
              value={adForm.product_or_scale || ''}
              onChange={(e) => setAdForm({ ...adForm, product_or_scale: e.target.value })}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Channel' : 'القناة'}
              </label>
              <input
                type="text"
                value={adForm.channel_type || ''}
                onChange={(e) => setAdForm({ ...adForm, channel_type: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Status' : 'الحالة'}
              </label>
              <input
                type="text"
                value={adForm.status_label}
                onChange={(e) => setAdForm({ ...adForm, status_label: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              {isEn ? 'Proposal Summary' : 'ملخص المقترح'}
            </label>
            <textarea
              rows={3}
              value={adForm.proposal_summary || ''}
              onChange={(e) => setAdForm({ ...adForm, proposal_summary: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520]"
            />
          </div>
        </form>
      </BottomSheet>
    </div>
  );
}
