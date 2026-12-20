import { createContext, useContext } from 'react';
import type {
  AdminReviewStatus,
  CouponCampaignStatus,
  InspectionCheckItem,
  InspectionPhotoItem,
  InspectionVerdict,
  Partner,
  PartnerCategory,
  PartnerStatus,
  PartnerTier,
  UserRole,
  VehicleCategory,
} from '../types/portal.ts';
import type { ActivityActionType, ActivityCategory } from './activityLog.ts';

export type PortalLang = 'ar' | 'en';

export interface I18nContextValue {
  lang: PortalLang;
  isRtl: boolean;
  setLang: (lang: PortalLang) => void;
}

export const I18nContext = createContext<I18nContextValue>({
  lang: 'ar',
  isRtl: true,
  setLang: () => {},
});

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}

export function getInitialLang(): PortalLang {
  try {
    const saved = localStorage.getItem('4b-portal-lang');
    if (saved === 'en' || saved === 'ar') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'ar';
}

export function applyPortalLang(lang: PortalLang): void {
  const root = document.documentElement;
  root.lang = lang;
  root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  try {
    localStorage.setItem('4b-portal-lang', lang);
  } catch {
    // Ignore storage errors
  }
}

export function formatPortalDate(iso: string | null | undefined, lang: PortalLang): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(d);
}

export function formatPortalDateTime(iso: string | null | undefined, lang: PortalLang): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(d);
}

export function getPartnerDisplayName(
  partner: Pick<Partner, 'name_ar' | 'name_en'> | null | undefined,
  lang: PortalLang,
  fallback = ''
): string {
  if (!partner) return fallback;
  if (lang === 'en' && partner.name_en?.trim()) return partner.name_en.trim();
  return partner.name_ar || fallback;
}

const ROLE_TEXT: Record<PortalLang, Record<UserRole, string>> = {
  ar: {
    super_admin: 'المسؤول العام',
    staff_reviewer: 'موظف متابعة',
    field_partner: 'شريك ميداني',
  },
  en: {
    super_admin: 'Super Admin',
    staff_reviewer: 'Reviewer',
    field_partner: 'Field Partner',
  },
};

export function getRoleLabel(role: UserRole, lang: PortalLang): string {
  return ROLE_TEXT[lang][role] || role;
}

const VERDICT_TEXT: Record<PortalLang, Record<InspectionVerdict, string>> = {
  ar: {
    fit: 'لائقة للتشغيل',
    conditional: 'لائقة بشروط',
    unfit: 'غير لائقة',
  },
  en: {
    fit: 'Fit for Operation',
    conditional: 'Conditional',
    unfit: 'Unfit',
  },
};

export function getVerdictLabel(verdict: InspectionVerdict, lang: PortalLang): string {
  return VERDICT_TEXT[lang][verdict] || verdict;
}

const REVIEW_STATUS_TEXT: Record<PortalLang, Record<AdminReviewStatus, string>> = {
  ar: {
    pending: 'بانتظار المراجعة',
    approved: 'معتمدة لتطبيق 4B',
    rejected: 'مرفوضة',
  },
  en: {
    pending: 'Pending Review',
    approved: 'Approved for 4B',
    rejected: 'Rejected',
  },
};

export function getReviewStatusLabel(status: AdminReviewStatus, lang: PortalLang): string {
  return REVIEW_STATUS_TEXT[lang][status] || status;
}

const PARTNER_CATEGORY_TEXT: Record<PartnerCategory, string> = {
  'مغاسل وورش': 'Car Wash & Workshops',
  'مراكز صيانة': 'Service Centers',
  'علامات تجارية': 'Brands',
  'مؤسسات وأساطيل': 'Fleets & Enterprises',
};

export function getPartnerCategoryLabel(category: PartnerCategory, lang: PortalLang): string {
  return lang === 'en' ? PARTNER_CATEGORY_TEXT[category] || category : category;
}

const PARTNER_TIER_TEXT: Record<PartnerTier, string> = {
  قياسي: 'Standard',
  فضي: 'Silver',
  ذهبي: 'Gold',
  بلاتيني: 'Platinum',
};

export function getPartnerTierLabel(tier: PartnerTier, lang: PortalLang): string {
  return lang === 'en' ? PARTNER_TIER_TEXT[tier] || tier : tier;
}

const PARTNER_STATUS_TEXT: Record<PartnerStatus, string> = {
  نشط: 'Active',
  معلق: 'Suspended',
  منتهي: 'Expired',
};

export function getPartnerStatusLabel(status: PartnerStatus, lang: PortalLang): string {
  return lang === 'en' ? PARTNER_STATUS_TEXT[status] || status : status;
}

const CAMPAIGN_STATUS_TEXT: Record<PortalLang, Record<CouponCampaignStatus, string>> = {
  ar: {
    active: 'نشطة',
    completed: 'مكتملة',
    paused: 'متوقفة مؤقتاً',
    draft: 'مسودة',
  },
  en: {
    active: 'Active',
    completed: 'Completed',
    paused: 'Paused',
    draft: 'Draft',
  },
};

export function getCouponCampaignStatusLabel(
  status: CouponCampaignStatus,
  lang: PortalLang
): string {
  return CAMPAIGN_STATUS_TEXT[lang][status] || status;
}

const VEHICLE_CATEGORY_TEXT: Record<VehicleCategory, string> = {
  'سيدان اقتصادي': 'Economy Sedan',
  'سيدان مميز VIP': 'VIP Sedan',
  'فان 7 مقاعد': '7-Seater Van',
  'SUV عائلي': 'Family SUV',
  'نقل سياحي / ميكروباص': 'Tourist Minibus',
};

export function getVehicleCategoryLabel(category: VehicleCategory, lang: PortalLang): string {
  return lang === 'en' ? VEHICLE_CATEGORY_TEXT[category] || category : category;
}

const CHECK_ITEM_EN: Record<InspectionCheckItem['key'], string> = {
  engine: 'Engine',
  cooling: 'Cooling System',
  brakes: 'Brakes & Suspension',
  tires: 'Tires',
  ac: 'Air Conditioning',
  electric_lights: 'Electrical & Lighting',
  body: 'Exterior Body',
  cleanliness: 'General Cleanliness',
  safety_kit: 'Fire Extinguisher, Triangle & Spare',
  // Legacy keys
  ac_electric: 'A/C, Electrical & Lighting',
  body_clean: 'Exterior Body & Cleanliness',
};

export function getCheckItemLabel(
  item: Pick<InspectionCheckItem, 'key' | 'label'>,
  lang: PortalLang
): string {
  return lang === 'en' ? CHECK_ITEM_EN[item.key] || item.label : item.label;
}

const PHOTO_SLOT_EN: Record<InspectionPhotoItem['slot'], string> = {
  front_plate: 'Front & Plate',
  side: 'Vehicle Side',
  rear_lights: 'Rear & Lights',
  cabin_odometer: 'Cabin & Odometer',
};

export function getPhotoSlotLabel(
  slot: InspectionPhotoItem['slot'],
  fallback: string,
  lang: PortalLang
): string {
  return lang === 'en' ? PHOTO_SLOT_EN[slot] || fallback : fallback;
}

const ACTIVITY_ACTION_EN: Record<ActivityActionType, string> = {
  login: 'Sign In',
  logout: 'Sign Out',
  password_changed: 'Password Changed',
  photo_added: 'Photo Added',
  photo_removed: 'Photo Removed',
  inspection_created: 'Inspection Created',
  inspection_passed: 'Forwarded for Final Approval',
  inspection_approved: 'Inspection Approved',
  inspection_rejected: 'Inspection Rejected',
  partner_saved: 'Partner Saved',
  branch_saved: 'Branch Saved',
  branch_deleted: 'Branch Deleted',
  staff_saved: 'Staff Saved',
  staff_deleted: 'Staff Deleted',
  user_created: 'Account Created',
  user_updated: 'Account Updated',
  ad_partner_saved: 'Promo Partner Saved',
  ad_partner_deleted: 'Promo Partner Deleted',
  coupon_campaign_saved: 'Coupon Campaign Saved',
  coupon_campaign_renewed: 'Campaign Round Renewed',
  coupon_campaign_deleted: 'Coupon Campaign Deleted',
};

export function getActivityActionLabel(
  action: ActivityActionType,
  arFallback: string,
  lang: PortalLang
): string {
  return lang === 'en' ? ACTIVITY_ACTION_EN[action] || arFallback : arFallback;
}

const ACTIVITY_CATEGORY_TEXT: Record<PortalLang, Record<'all' | ActivityCategory, string>> = {
  ar: {
    all: 'جميع الأحداث',
    inspections: 'الكشوفات والصور',
    reviews: 'الاعتماد والرفض',
    partners: 'الشركاء والفروع',
    accounts: 'الحسابات والدخول',
  },
  en: {
    all: 'All Events',
    inspections: 'Inspections & Photos',
    reviews: 'Approvals & Rejections',
    partners: 'Partners & Branches',
    accounts: 'Accounts & Auth',
  },
};

export function getActivityCategoryLabel(
  category: 'all' | ActivityCategory,
  lang: PortalLang
): string {
  return ACTIVITY_CATEGORY_TEXT[lang][category];
}

export function translateServerError(msg: string, lang: PortalLang): string {
  if (lang === 'ar') return msg;
  const map: Record<string, string> = {
    'تعذر الاتصال بخدمة تسجيل الدخول': 'Unable to connect to login service',
    'كلمة المرور يجب أن لا تقل عن 6 أحرف': 'Password must be at least 6 characters',
    'تعذر تحديث كلمة المرور': 'Failed to update password',
    'تعذر تحميل قائمة الحسابات': 'Failed to load accounts',
    'اسم المستخدم مستخدم بالفعل': 'Username already exists',
    'تعذر إنشاء الحساب': 'Failed to create account',
    'تعذر تحديث بيانات الحساب': 'Failed to update account',
    'الحساب غير موجود': 'Account not found',
    'تعذر تحميل بيانات الشركاء': 'Failed to load partners',
    'تعذر تحديث بيانات الشريك': 'Failed to update partner',
    'كود الشريك مسجل مسبقاً': 'Partner code already exists',
    'تعذر إضافة الشريك': 'Failed to add partner',
    'الشريك غير موجود': 'Partner not found',
    'تعذر تحميل الفروع': 'Failed to load branches',
    'تعذر تحديث بيانات الفرع': 'Failed to update branch',
    'كود الفرع مستخدم لدى هذا الشريك': 'Branch code already exists for this partner',
    'تعذر إضافة الفرع': 'Failed to add branch',
    'الفرع غير موجود': 'Branch not found',
    'تعذر حذف الفرع': 'Failed to delete branch',
    'تعذر تحميل قائمة موظفي الشريك': 'Failed to load partner staff',
    'تعذر تحديث بيانات الموظف': 'Failed to update staff member',
    'تعذر إضافة الموظف': 'Failed to add staff member',
    'الموظف غير موجود': 'Staff member not found',
    'تعذر حذف الموظف': 'Failed to delete staff member',
    'تعذر تحميل كشوفات الفحص': 'Failed to load inspections',
    'تعذر إرسال كشف الفحص': 'Failed to submit inspection',
    'تعذر حفظ قرار المراجعة': 'Failed to save review decision',
    'الكشف غير موجود': 'Inspection not found',
    'تعذر تحميل شركاء الإعلان والترويج': 'Failed to load promo partners',
    'تعذر تحديث بيانات شريك الترويج': 'Failed to update promo partner',
    'تعذر إضافة شريك الترويج': 'Failed to add promo partner',
    'السجل غير موجود': 'Record not found',
    'تعذر حذف السجل': 'Failed to delete record',
    'تعذر تحميل حملات الكوبونات': 'Failed to load coupon campaigns',
    'تعذر تحديث حملة الكوبونات': 'Failed to update coupon campaign',
    'تعذر إضافة حملة الكوبونات': 'Failed to add coupon campaign',
    'الحملة غير موجودة': 'Campaign not found',
    'تعذر حذف الحملة': 'Failed to delete campaign',
  };
  if (map[msg]) return map[msg];
  if (msg.startsWith('تعذر رفع صورة')) return 'Failed to upload photo';
  return msg;
}
