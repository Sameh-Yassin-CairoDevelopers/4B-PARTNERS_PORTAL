import {
  Building2,
  Edit3,
  Loader2,
  MapPin,
  Megaphone,
  Plus,
  RotateCcw,
  Ticket,
  Trash2,
  Users,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { BottomSheet } from '../ui/BottomSheet.tsx';
import { CurvedTabBar } from '../ui/CurvedTabBar.tsx';
import { logActivity } from '../../lib/activityLog.ts';
import {
  getCouponCampaignStatusLabel,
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
  type CouponCampaignUpsertInput,
  type PartnerUpsertInput,
  type StaffUpsertInput,
} from '../../lib/portalService.ts';
import {
  COUPON_CAMPAIGN_STATUSES,
  PARTNER_CATEGORIES,
  PARTNER_STATUSES,
  PARTNER_TIERS,
  type AdvertisingPartner,
  type CouponCampaign,
  type CouponCampaignStatus,
  type Partner,
  type PartnerBranch,
  type PartnerCategory,
  type PartnerStaff,
  type PartnerStatus,
  type PartnerTier,
} from '../../types/portal.ts';

interface AdminPartnersTabProps {
  actorName?: string;
  partners: Partner[];
  branches: PartnerBranch[];
  staff: PartnerStaff[];
  adPartners: AdvertisingPartner[];
  couponCampaigns: CouponCampaign[];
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
  product_or_scale: '',
  channel_type: '',
  proposal_summary: '',
  status_label: 'قيد الدراسة',
};

const EMPTY_CAMPAIGN_FORM: CouponCampaignUpsertInput = {
  campaign_code: '',
  sponsor_name: '',
  sponsor_name_en: '',
  brand_product: '',
  campaign_round: 1,
  total_deposit: 100000,
  fee_percent: 10,
  total_coupons: 1000,
  redeemed_coupons: 0,
  status: 'active',
  start_date: '',
  end_date: '',
  notes: '',
};

export function AdminPartnersTab({
  actorName = 'الإدارة',
  partners,
  branches,
  staff,
  adPartners,
  couponCampaigns,
  onDataChanged,
  onNotify,
}: AdminPartnersTabProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const [subView, setSubView] = useState<'field' | 'ads' | 'campaigns'>('field');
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

  // Coupon campaigns sheet
  const [campaignSheetOpen, setCampaignSheetOpen] = useState(false);
  const [campaignRenewMode, setCampaignRenewMode] = useState(false);
  const [campaignForm, setCampaignForm] = useState<CouponCampaignUpsertInput>(EMPTY_CAMPAIGN_FORM);
  const [savingCampaign, setSavingCampaign] = useState(false);
  const [redeemingId, setRedeemingId] = useState<string | null>(null);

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

  const filteredCampaigns = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return couponCampaigns;
    return couponCampaigns.filter((c) =>
      [c.sponsor_name, c.sponsor_name_en, c.brand_product, c.campaign_code]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [couponCampaigns, query]);

  const campaignCalcPreview = useMemo(() => {
    const deposit = Math.max(0, Number(campaignForm.total_deposit) || 0);
    const feePercent = Math.min(100, Math.max(0, Number(campaignForm.fee_percent) || 0));
    const totalCoupons = Math.max(0, Math.round(Number(campaignForm.total_coupons) || 0));
    const feeAmount = Math.round(deposit * (feePercent / 100) * 100) / 100;
    const netPool = Math.round((deposit - feeAmount) * 100) / 100;
    const couponValue = totalCoupons > 0 ? Math.round((netPool / totalCoupons) * 100) / 100 : 0;
    return { deposit, feePercent, totalCoupons, feeAmount, netPool, couponValue };
  }, [campaignForm.total_deposit, campaignForm.fee_percent, campaignForm.total_coupons]);

  const fmtMoney = (n: number) =>
    n.toLocaleString(isEn ? 'en-US' : 'ar-EG', { maximumFractionDigits: 2 });
  const fmtInt = (n: number) => n.toLocaleString(isEn ? 'en-US' : 'ar-EG');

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
        actor_role: 'super_admin',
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
        actor_role: 'super_admin',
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
        actor_role: 'super_admin',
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
        actor_role: 'super_admin',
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
        actor_role: 'super_admin',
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
        actor_role: 'super_admin',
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
        actor_role: 'super_admin',
        summary: `حذف شريك الترويج "${target?.name_ar || id}"`,
      });
      onNotify('success', isEn ? 'Record deleted' : 'تم حذف السجل');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر الحذف';
      onNotify('error', translateServerError(msg, lang));
    }
  };

  const openNewCampaign = () => {
    setCampaignRenewMode(false);
    const yr = new Date().getFullYear();
    setCampaignForm({
      ...EMPTY_CAMPAIGN_FORM,
      campaign_code: `CPN-${yr}-${String(couponCampaigns.length + 1).padStart(3, '0')}`,
      start_date: new Date().toISOString().slice(0, 10),
    });
    setCampaignSheetOpen(true);
  };

  const openEditCampaign = (c: CouponCampaign) => {
    setCampaignRenewMode(false);
    setCampaignForm({
      id: c.id,
      campaign_code: c.campaign_code,
      sponsor_name: c.sponsor_name,
      sponsor_name_en: c.sponsor_name_en || '',
      brand_product: c.brand_product || '',
      campaign_round: c.campaign_round,
      total_deposit: c.total_deposit,
      fee_percent: c.fee_percent,
      total_coupons: c.total_coupons,
      redeemed_coupons: c.redeemed_coupons,
      status: c.status,
      start_date: c.start_date || '',
      end_date: c.end_date || '',
      notes: c.notes || '',
    });
    setCampaignSheetOpen(true);
  };

  const openRenewCampaign = (c: CouponCampaign) => {
    setCampaignRenewMode(true);
    const nextRound = c.campaign_round + 1;
    const baseCode = c.campaign_code.replace(/-R\d+$/i, '');
    setCampaignForm({
      campaign_code: `${baseCode}-R${nextRound}`,
      sponsor_name: c.sponsor_name,
      sponsor_name_en: c.sponsor_name_en || '',
      brand_product: c.brand_product || '',
      campaign_round: nextRound,
      total_deposit: c.total_deposit,
      fee_percent: c.fee_percent,
      total_coupons: c.total_coupons,
      redeemed_coupons: 0,
      status: 'active',
      start_date: new Date().toISOString().slice(0, 10),
      end_date: '',
      notes: c.notes || '',
    });
    setCampaignSheetOpen(true);
  };

  const handleSaveCampaign = async (e: FormEvent) => {
    e.preventDefault();
    if (!campaignForm.sponsor_name.trim() || !campaignForm.campaign_code.trim()) {
      onNotify(
        'error',
        isEn ? 'Enter sponsor name and campaign code' : 'أدخل اسم الشركة الراعية وكود الحملة'
      );
      return;
    }
    if ((Number(campaignForm.total_deposit) || 0) <= 0 || (Number(campaignForm.total_coupons) || 0) < 1) {
      onNotify(
        'error',
        isEn ? 'Deposit and coupons count must be positive' : 'يجب أن يكون مبلغ الإيداع وعدد الكوبونات أكبر من صفر'
      );
      return;
    }
    setSavingCampaign(true);
    try {
      await portalService.saveCouponCampaign({
        ...campaignForm,
        campaign_code: campaignForm.campaign_code.trim().toUpperCase(),
        sponsor_name: campaignForm.sponsor_name.trim(),
        sponsor_name_en: campaignForm.sponsor_name_en?.trim() || null,
        brand_product: campaignForm.brand_product?.trim() || '',
        campaign_round: Math.max(1, Math.round(Number(campaignForm.campaign_round) || 1)),
        total_deposit: Math.max(0, Number(campaignForm.total_deposit) || 0),
        fee_percent: Math.min(100, Math.max(0, Number(campaignForm.fee_percent) || 0)),
        total_coupons: Math.max(1, Math.round(Number(campaignForm.total_coupons) || 1)),
        redeemed_coupons: Math.max(0, Math.round(Number(campaignForm.redeemed_coupons) || 0)),
        start_date: campaignForm.start_date || null,
        end_date: campaignForm.end_date || null,
        notes: campaignForm.notes?.trim() || null,
      });
      await onDataChanged();
      logActivity({
        category: 'partners',
        action: campaignRenewMode ? 'coupon_campaign_renewed' : 'coupon_campaign_saved',
        actor_name: actorName,
        actor_role: 'super_admin',
        summary: campaignRenewMode
          ? `تجديد دورة جديدة (#${campaignForm.campaign_round}) لحملة "${campaignForm.sponsor_name.trim()}"`
          : campaignForm.id
            ? `تحديث حملة كوبونات "${campaignForm.sponsor_name.trim()}"`
            : `إنشاء حملة كوبونات جديدة "${campaignForm.sponsor_name.trim()}"`,
        details: `كود الحملة: ${campaignForm.campaign_code.trim().toUpperCase()} · الإيداع: ${fmtMoney(campaignCalcPreview.deposit)} ج.م`,
      });
      setCampaignSheetOpen(false);
      setCampaignRenewMode(false);
      onNotify(
        'success',
        campaignRenewMode
          ? isEn
            ? 'New campaign round created'
            : 'تم تجديد دورة الحملة بنجاح'
          : isEn
            ? 'Coupon campaign saved'
            : 'تم حفظ حملة الكوبونات بنجاح'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر حفظ الحملة';
      onNotify('error', translateServerError(msg, lang));
    } finally {
      setSavingCampaign(false);
    }
  };

  const handleQuickRedeem = async (c: CouponCampaign, delta: number) => {
    const nextRedeemed = Math.min(c.total_coupons, c.redeemed_coupons + delta);
    if (nextRedeemed === c.redeemed_coupons) return;
    setRedeemingId(c.id);
    try {
      await portalService.saveCouponCampaign({
        id: c.id,
        campaign_code: c.campaign_code,
        sponsor_name: c.sponsor_name,
        sponsor_name_en: c.sponsor_name_en,
        brand_product: c.brand_product,
        campaign_round: c.campaign_round,
        total_deposit: c.total_deposit,
        fee_percent: c.fee_percent,
        total_coupons: c.total_coupons,
        redeemed_coupons: nextRedeemed,
        status: c.status,
        start_date: c.start_date,
        end_date: c.end_date,
        notes: c.notes,
      });
      await onDataChanged();
      logActivity({
        category: 'partners',
        action: 'coupon_campaign_saved',
        actor_name: actorName,
        actor_role: 'super_admin',
        summary: `تخريج ${nextRedeemed - c.redeemed_coupons} كوبون في حملة "${c.sponsor_name}"`,
        details: `المستخدم: ${nextRedeemed} / ${c.total_coupons}`,
      });
      onNotify(
        'success',
        isEn
          ? `Redeemed +${nextRedeemed - c.redeemed_coupons} coupon(s)`
          : `تم احتساب +${nextRedeemed - c.redeemed_coupons} كوبون`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تحديث الكوبونات';
      onNotify('error', translateServerError(msg, lang));
    } finally {
      setRedeemingId(null);
    }
  };

  const handleDeleteCampaign = async (c: CouponCampaign) => {
    try {
      await portalService.deleteCouponCampaign(c.id);
      await onDataChanged();
      logActivity({
        category: 'partners',
        action: 'coupon_campaign_deleted',
        actor_name: actorName,
        actor_role: 'super_admin',
        summary: `حذف حملة الكوبونات "${c.sponsor_name}" (${c.campaign_code})`,
      });
      onNotify('success', isEn ? 'Campaign deleted' : 'تم حذف الحملة');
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
            : subView === 'ads'
              ? isEn
                ? `Promo & Ads Partners (${adPartners.length})`
                : `شركاء الإعلان والترويج (${adPartners.length})`
              : isEn
                ? `Coupon Campaigns (${couponCampaigns.length})`
                : `حملات الكوبونات (${couponCampaigns.length})`}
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
        ) : subView === 'ads' ? (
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
        ) : (
          <button
            type="button"
            onClick={openNewCampaign}
            className="btn-glow min-h-[42px] px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            style={{
              backgroundColor: 'var(--app-primary)',
              color: 'var(--app-text-on-accent)',
            }}
          >
            <Plus className="w-4 h-4" />
            {isEn ? 'Add Coupon Campaign' : 'إضافة حملة كوبونات'}
          </button>
        )}
      </div>

      {/* Full-width Sub-view Curved Tab Bar with Embedded Search */}
      <CurvedTabBar
        ariaLabel={isEn ? 'Partner types' : 'تصنيفات الشركاء'}
        activeId={subView}
        onSelect={(id) => setSubView(id as 'field' | 'ads' | 'campaigns')}
        search={{
          value: query,
          onChange: setQuery,
          placeholder:
            subView === 'field'
              ? isEn
                ? 'Search partner, code, owner...'
                : 'ابحث بالشريك أو الكود أو المالك...'
              : subView === 'ads'
                ? isEn
                  ? 'Search promo partner or channel...'
                  : 'ابحث بشريك الترويج أو القناة...'
                : isEn
                  ? 'Search sponsor, product, code...'
                  : 'ابحث بالراعي أو المنتج أو الكود...',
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
          {
            id: 'campaigns',
            label: isEn ? 'Coupons' : 'الكوبونات',
            icon: Ticket,
            count: couponCampaigns.length,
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
      ) : subView === 'ads' ? (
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
      ) : (
        <div className="space-y-3">
          {filteredCampaigns.length === 0 ? (
            <div className="bg-white dark:bg-[#0D202E] border-[1.5px] border-slate-200 dark:border-[#1D3A4F] rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {isEn ? 'No coupon campaigns found' : 'لا توجد حملات كوبونات مطابقة'}
            </div>
          ) : (
            filteredCampaigns.map((c) => {
              const remaining = Math.max(0, c.total_coupons - c.redeemed_coupons);
              const pct =
                c.total_coupons > 0
                  ? Math.min(100, Math.round((c.redeemed_coupons / c.total_coupons) * 100))
                  : 0;
              const sponsorTitle = isEn && c.sponsor_name_en ? c.sponsor_name_en : c.sponsor_name;
              const statusTone =
                c.status === 'active'
                  ? 'border-[#10B981]/55 dark:border-[#10B981]/45'
                  : c.status === 'completed'
                    ? 'border-[#0E64B5]/50 dark:border-[#38BDF8]/40'
                    : c.status === 'paused'
                      ? 'border-[#D9A441]/60 dark:border-[#D9A441]/45'
                      : 'border-slate-300 dark:border-[#1D3A4F]';
              const statusBadgeClass =
                c.status === 'active'
                  ? 'bg-[#08734A]/14 text-[#08734A] dark:text-[#34D399]'
                  : c.status === 'completed'
                    ? 'bg-[#0E64B5]/14 text-[#0A4E91] dark:text-[#7DD3FC]'
                    : c.status === 'paused'
                      ? 'bg-[#D9A441]/18 text-[#9A6B12] dark:text-[#FBBF24]'
                      : 'bg-slate-200/80 dark:bg-[#132C3E] text-slate-600 dark:text-slate-300';

              return (
                <article
                  key={c.id}
                  className={`row-card-interactive bg-white dark:bg-[#0D202E] border-[1.5px] rounded-2xl p-4 lg:px-5 space-y-3.5 ${statusTone}`}
                >
                  {/* Header row */}
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className="font-bold text-[#0E64B5] dark:text-[#60A5FA] tabular-nums"
                          dir="ltr"
                        >
                          {c.campaign_code}
                        </span>
                        <span className="px-2 py-0.5 rounded-md font-semibold bg-[#D9A441]/16 text-[#9A6B12] dark:text-[#FBBF24] tabular-nums">
                          {isEn ? `Round ${c.campaign_round}` : `دورة ${c.campaign_round}`}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md font-semibold ${statusBadgeClass}`}>
                          {getCouponCampaignStatusLabel(c.status, lang)}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-[#062F4A] dark:text-slate-100 truncate">
                        {sponsorTitle}
                      </h3>
                      {c.brand_product && (
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {c.brand_product}
                        </p>
                      )}
                    </div>

                    {/* Action buttons */}
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {c.status === 'active' && remaining > 0 && (
                        <>
                          <button
                            type="button"
                            disabled={redeemingId === c.id}
                            onClick={() => handleQuickRedeem(c, 1)}
                            className="min-h-[38px] px-2.5 rounded-xl bg-[#08734A]/14 hover:bg-[#08734A] text-[#08734A] dark:text-[#34D399] hover:text-white border border-[#08734A]/35 text-xs font-bold tabular-nums transition-colors disabled:opacity-50"
                          >
                            +1
                          </button>
                          {remaining >= 10 && (
                            <button
                              type="button"
                              disabled={redeemingId === c.id}
                              onClick={() => handleQuickRedeem(c, 10)}
                              className="min-h-[38px] px-2.5 rounded-xl bg-[#08734A]/14 hover:bg-[#08734A] text-[#08734A] dark:text-[#34D399] hover:text-white border border-[#08734A]/35 text-xs font-bold tabular-nums transition-colors disabled:opacity-50"
                            >
                              +10
                            </button>
                          )}
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => openRenewCampaign(c)}
                        className="min-h-[38px] px-3 rounded-xl bg-[#D9A441]/16 hover:bg-[#D9A441] text-[#9A6B12] dark:text-[#FBBF24] hover:text-[#062F4A] border border-[#D9A441]/45 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Renew Round' : 'تجديد دورة'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditCampaign(c)}
                        className="min-w-[38px] min-h-[38px] rounded-xl bg-[#0E64B5]/12 hover:bg-[#0E64B5] text-[#0A4E91] dark:bg-[#0EA5E9]/18 dark:text-[#7DD3FC] hover:text-white border border-[#0E64B5]/30 inline-flex items-center justify-center transition-colors"
                        aria-label={isEn ? `Edit ${sponsorTitle}` : `تعديل ${sponsorTitle}`}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCampaign(c)}
                        className="min-w-[38px] min-h-[38px] rounded-xl bg-[#DC2626]/12 hover:bg-[#DC2626] text-[#B71919] dark:text-[#FCA5A5] hover:text-white border border-[#DC2626]/35 inline-flex items-center justify-center transition-colors"
                        aria-label={isEn ? `Delete ${sponsorTitle}` : `حذف ${sponsorTitle}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Financial summary grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="rounded-xl p-2.5 bg-slate-50 dark:bg-[#081520] border border-slate-200/80 dark:border-[#1D3A4F]">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isEn ? 'Total Deposit' : 'الإيداع الكلي'}
                      </div>
                      <div className="mt-0.5 text-sm font-bold text-[#062F4A] dark:text-slate-100 tabular-nums">
                        {fmtMoney(c.total_deposit)} {isEn ? 'EGP' : 'ج.م'}
                      </div>
                    </div>
                    <div className="rounded-xl p-2.5 bg-slate-50 dark:bg-[#081520] border border-slate-200/80 dark:border-[#1D3A4F]">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {isEn ? `4B Fee (${c.fee_percent}%)` : `عمولة 4B (${c.fee_percent}%)`}
                      </div>
                      <div className="mt-0.5 text-sm font-bold text-[#9A6B12] dark:text-[#FBBF24] tabular-nums">
                        {fmtMoney(c.fee_amount)} {isEn ? 'EGP' : 'ج.م'}
                      </div>
                    </div>
                    <div className="rounded-xl p-2.5 bg-slate-50 dark:bg-[#081520] border border-slate-200/80 dark:border-[#1D3A4F]">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isEn ? 'Net Coupon Pool' : 'صافي رصيد الكوبونات'}
                      </div>
                      <div className="mt-0.5 text-sm font-bold text-[#08734A] dark:text-[#34D399] tabular-nums">
                        {fmtMoney(c.net_pool)} {isEn ? 'EGP' : 'ج.م'}
                      </div>
                    </div>
                    <div className="rounded-xl p-2.5 bg-slate-50 dark:bg-[#081520] border border-slate-200/80 dark:border-[#1D3A4F]">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isEn ? 'Coupon Value' : 'قيمة الكوبون'}
                      </div>
                      <div className="mt-0.5 text-sm font-bold text-[#0E64B5] dark:text-[#60A5FA] tabular-nums">
                        {fmtMoney(c.coupon_value)} {isEn ? 'EGP' : 'ج.م'}
                      </div>
                    </div>
                  </div>

                  {/* Redemption progress bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="font-semibold text-[#062F4A] dark:text-slate-200">
                        {isEn
                          ? `Redeemed: ${fmtInt(c.redeemed_coupons)} / ${fmtInt(c.total_coupons)} (${pct}%)`
                          : `المستهلك: ${fmtInt(c.redeemed_coupons)} من ${fmtInt(c.total_coupons)} (${pct}%)`}
                      </span>
                      <span className="font-semibold text-slate-500 dark:text-slate-400">
                        {isEn ? `Remaining: ${fmtInt(remaining)}` : `المتبقي: ${fmtInt(remaining)}`}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-[#081520] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor:
                            pct >= 100
                              ? 'var(--app-success)'
                              : 'var(--app-primary)',
                        }}
                      />
                    </div>
                    {c.notes && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 pt-0.5">
                        {c.notes}
                      </p>
                    )}
                  </div>
                </article>
              );
            })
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

      {/* Coupon Campaign Add / Edit / Renew Round Sheet */}
      <BottomSheet
        open={campaignSheetOpen}
        onClose={() => {
          setCampaignSheetOpen(false);
          setCampaignRenewMode(false);
        }}
        title={
          campaignRenewMode
            ? isEn
              ? 'Renew Campaign Round'
              : 'تجديد دورة حملة الكوبونات'
            : campaignForm.id
              ? isEn
                ? 'Edit Coupon Campaign'
                : 'تعديل حملة الكوبونات'
              : isEn
                ? 'Add Coupon Campaign'
                : 'إضافة حملة كوبونات جديدة'
        }
        maxWidthClass="sm:max-w-lg"
        footer={
          <button
            type="submit"
            form="coupon-campaign-form"
            disabled={savingCampaign}
            className="btn-glow w-full min-h-[48px] px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
            style={{
              backgroundColor: 'var(--app-primary)',
              color: 'var(--app-text-on-accent)',
            }}
          >
            {savingCampaign && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {campaignRenewMode
                ? isEn
                  ? 'Start New Round'
                  : 'اعتماد الدورة الجديدة'
                : isEn
                  ? 'Save Campaign'
                  : 'حفظ الحملة'}
            </span>
          </button>
        }
      >
        <form id="coupon-campaign-form" onSubmit={handleSaveCampaign} className="space-y-3.5">
          {/* Live Financial Calculator Preview */}
          <div className="rounded-2xl p-3.5 border border-[#0D9488]/35 bg-[#0D9488]/[0.06] dark:bg-[#0D9488]/[0.12] grid grid-cols-3 gap-2.5 text-center">
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {isEn ? '4B Handling Fee' : 'عمولة التشغيل'}
              </div>
              <div className="mt-0.5 text-sm font-bold text-[#9A6B12] dark:text-[#FBBF24] tabular-nums">
                {fmtMoney(campaignCalcPreview.feeAmount)} {isEn ? 'EGP' : 'ج.م'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {isEn ? 'Net Coupon Pool' : 'صافي الكوبونات'}
              </div>
              <div className="mt-0.5 text-sm font-bold text-[#08734A] dark:text-[#34D399] tabular-nums">
                {fmtMoney(campaignCalcPreview.netPool)} {isEn ? 'EGP' : 'ج.م'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {isEn ? 'Value / Coupon' : 'قيمة الكوبون'}
              </div>
              <div className="mt-0.5 text-sm font-bold text-[#0E64B5] dark:text-[#60A5FA] tabular-nums">
                {fmtMoney(campaignCalcPreview.couponValue)} {isEn ? 'EGP' : 'ج.م'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Sponsor Name (AR) *' : 'الشركة الراعية (عربي) *'}
              </label>
              <input
                type="text"
                value={campaignForm.sponsor_name}
                onChange={(e) => setCampaignForm({ ...campaignForm, sponsor_name: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Sponsor Name (EN)' : 'الشركة الراعية (إنجليزي)'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={campaignForm.sponsor_name_en || ''}
                onChange={(e) => setCampaignForm({ ...campaignForm, sponsor_name_en: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-start"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Product / Brand' : 'المنتج أو العلامة التجارية'}
              </label>
              <input
                type="text"
                value={campaignForm.brand_product || ''}
                onChange={(e) => setCampaignForm({ ...campaignForm, brand_product: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Campaign Code *' : 'كود الحملة *'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={campaignForm.campaign_code}
                onChange={(e) => setCampaignForm({ ...campaignForm, campaign_code: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-start tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Total Deposit (EGP) *' : 'مبلغ الإيداع (ج.م) *'}
              </label>
              <input
                type="number"
                min={0}
                step="any"
                dir="ltr"
                value={campaignForm.total_deposit}
                onChange={(e) =>
                  setCampaignForm({ ...campaignForm, total_deposit: Number(e.target.value) || 0 })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-start tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? '4B Handling Fee (%)' : 'نسبة عمولة 4B (%)'}
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                dir="ltr"
                value={campaignForm.fee_percent}
                onChange={(e) =>
                  setCampaignForm({ ...campaignForm, fee_percent: Number(e.target.value) || 0 })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-start tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Total Coupons *' : 'عدد الكوبونات *'}
              </label>
              <input
                type="number"
                min={1}
                step={1}
                dir="ltr"
                value={campaignForm.total_coupons}
                onChange={(e) =>
                  setCampaignForm({ ...campaignForm, total_coupons: Number(e.target.value) || 1 })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-start tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Redeemed Coupons' : 'الكوبونات المستخدمة'}
              </label>
              <input
                type="number"
                min={0}
                step={1}
                dir="ltr"
                value={campaignForm.redeemed_coupons}
                onChange={(e) =>
                  setCampaignForm({ ...campaignForm, redeemed_coupons: Number(e.target.value) || 0 })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-start tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Campaign Round' : 'رقم الدورة'}
              </label>
              <input
                type="number"
                min={1}
                step={1}
                dir="ltr"
                value={campaignForm.campaign_round}
                onChange={(e) =>
                  setCampaignForm({ ...campaignForm, campaign_round: Number(e.target.value) || 1 })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] text-start tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Status' : 'الحالة'}
              </label>
              <select
                value={campaignForm.status}
                onChange={(e) =>
                  setCampaignForm({ ...campaignForm, status: e.target.value as CouponCampaignStatus })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520]"
              >
                {COUPON_CAMPAIGN_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {getCouponCampaignStatusLabel(st, lang)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'Start Date' : 'تاريخ البدء'}
              </label>
              <input
                type="date"
                value={campaignForm.start_date || ''}
                onChange={(e) => setCampaignForm({ ...campaignForm, start_date: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isEn ? 'End Date' : 'تاريخ الانتهاء'}
              </label>
              <input
                type="date"
                value={campaignForm.end_date || ''}
                onChange={(e) => setCampaignForm({ ...campaignForm, end_date: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520] tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              {isEn ? 'Notes' : 'ملاحظات'}
            </label>
            <textarea
              rows={2}
              value={campaignForm.notes || ''}
              onChange={(e) => setCampaignForm({ ...campaignForm, notes: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#244861] bg-[#F8FAFC] dark:bg-[#081520]"
            />
          </div>
        </form>
      </BottomSheet>
    </div>
  );
}
