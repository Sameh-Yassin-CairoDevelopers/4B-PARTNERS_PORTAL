export type UserRole = 'super_admin' | 'staff_reviewer' | 'field_partner';

export type PartnerCategory =
  | 'مغاسل وورش'
  | 'مراكز صيانة'
  | 'علامات تجارية'
  | 'مؤسسات وأساطيل';

export type PartnerTier = 'قياسي' | 'فضي' | 'ذهبي' | 'بلاتيني';

export type PartnerStatus = 'نشط' | 'معلق' | 'منتهي';

export type VehicleCategory =
  | 'سيدان اقتصادي'
  | 'سيدان مميز VIP'
  | 'فان 7 مقاعد'
  | 'SUV عائلي'
  | 'نقل سياحي / ميكروباص';

export type InspectionCheckKey =
  | 'engine'
  | 'brakes'
  | 'ac_electric'
  | 'body_clean'
  | 'safety_kit';

export type InspectionCheckStatus = 'pass' | 'note';

export type InspectionVerdict = 'fit' | 'conditional' | 'unfit';

export type AdminReviewStatus = 'pending' | 'approved' | 'rejected';

export interface PortalUser {
  id: string;
  username: string;
  display_name: string;
  role: UserRole;
  phone: string | null;
  email: string | null;
  linked_partner_id: string | null;
  linked_partner_code: string | null;
  is_active: boolean;
  must_change_password: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Partner {
  id: string;
  partner_code: string;
  name_ar: string;
  name_en: string | null;
  category: PartnerCategory;
  tier: PartnerTier;
  status: PartnerStatus;
  contract_start_date: string | null;
  contract_end_date: string | null;
  agreement_summary: string | null;
  owner_name: string | null;
  owner_phone: string | null;
  owner_email: string | null;
  ops_contact_name: string | null;
  ops_contact_phone: string | null;
  finance_contact_name: string | null;
  finance_contact_phone: string | null;
  commercial_registration: string | null;
  tax_card_number: string | null;
  services_offered: string | null;
  working_hours: string | null;
  internal_account_manager: string | null;
  inspections_count: number;
  created_at: string;
  updated_at: string;
}

export interface PartnerBranch {
  id: string;
  partner_id: string;
  branch_code: string;
  branch_name: string;
  governorate: string;
  area: string | null;
  address: string | null;
  working_hours: string | null;
  manager_name: string | null;
  phone: string | null;
  daily_capacity: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PartnerStaff {
  id: string;
  partner_id: string;
  branch_id: string | null;
  full_name: string;
  job_title: string | null;
  phone: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface InspectionCheckItem {
  key: InspectionCheckKey;
  label: string;
  status: InspectionCheckStatus;
  note: string;
}

export interface InspectionPhotoItem {
  slot: 'front_plate' | 'side' | 'rear_lights' | 'cabin_odometer';
  label: string;
  url: string;
  path?: string;
  size_kb?: number;
}

export interface VehicleInspection {
  id: string;
  inspection_code: string;
  partner_id: string;
  branch_id: string | null;
  submitted_by_user_id: string | null;
  submitted_by_name: string | null;
  captain_name: string;
  captain_phone: string;
  captain_national_id: string | null;
  plate_number: string;
  vehicle_make: string;
  vehicle_model: string;
  vehicle_year: number;
  vehicle_color: string;
  odometer_km: number;
  vehicle_category: VehicleCategory;
  checks: InspectionCheckItem[];
  photos: InspectionPhotoItem[];
  verdict: InspectionVerdict;
  technician_notes: string | null;
  admin_review_status: AdminReviewStatus;
  admin_review_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdvertisingPartner {
  id: string;
  name_ar: string;
  product_or_scale: string | null;
  channel_type: string | null;
  proposal_summary: string | null;
  status_label: string;
}

export const PARTNER_CATEGORIES: PartnerCategory[] = [
  'مغاسل وورش',
  'مراكز صيانة',
  'علامات تجارية',
  'مؤسسات وأساطيل',
];

export const PARTNER_TIERS: PartnerTier[] = ['قياسي', 'فضي', 'ذهبي', 'بلاتيني'];

export const PARTNER_STATUSES: PartnerStatus[] = ['نشط', 'معلق', 'منتهي'];

export const VEHICLE_CATEGORIES: VehicleCategory[] = [
  'سيدان اقتصادي',
  'سيدان مميز VIP',
  'فان 7 مقاعد',
  'SUV عائلي',
  'نقل سياحي / ميكروباص',
];

export const DEFAULT_INSPECTION_CHECKS: InspectionCheckItem[] = [
  { key: 'engine', label: 'المحرك ودورة التبريد', status: 'pass', note: '' },
  { key: 'brakes', label: 'المكابح والإطارات والعفشة', status: 'pass', note: '' },
  { key: 'ac_electric', label: 'التكييف والكهرباء والإضاءة', status: 'pass', note: '' },
  { key: 'body_clean', label: 'الهيكل والنظافة العامة', status: 'pass', note: '' },
  { key: 'safety_kit', label: 'طفاية الحريق والمثلث والإستبن', status: 'pass', note: '' },
];

export const PHOTO_SLOTS: {
  slot: InspectionPhotoItem['slot'];
  label: string;
}[] = [
  { slot: 'front_plate', label: 'واجهة أمامية ولوحة' },
  { slot: 'side', label: 'جانب المركبة' },
  { slot: 'rear_lights', label: 'الخلفية والمصابيح' },
  { slot: 'cabin_odometer', label: 'الصالون والعداد' },
];

export const VERDICT_LABELS: Record<InspectionVerdict, string> = {
  fit: 'لائقة للتشغيل',
  conditional: 'لائقة بشروط',
  unfit: 'غير لائقة',
};

export const REVIEW_STATUS_LABELS: Record<AdminReviewStatus, string> = {
  pending: 'بانتظار المراجعة',
  approved: 'معتمدة لتطبيق 4B',
  rejected: 'مرفوضة',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'المسؤول العام',
  staff_reviewer: 'موظف متابعة',
  field_partner: 'شريك ميداني',
};

export function formatArabicDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(d);
}

export function formatArabicDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(d);
}

export function isSafeUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  if (url.startsWith('data:image/jpeg;base64,') || url.startsWith('data:image/png;base64,') || url.startsWith('data:image/webp;base64,')) {
    return true;
  }
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
