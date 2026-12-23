export type UserRole = 'super_admin' | 'staff_reviewer' | 'field_partner';

export interface StaffPermissions {
  can_view_inspections: boolean;
  can_pass_preliminary: boolean;
  can_final_approve: boolean;
  can_reject_inspections: boolean;
  can_manage_partners: boolean;
  can_view_activity: boolean;
  can_manage_accounts: boolean;
  // Granular partner agreements, usage reports & follow-ups permissions
  can_view_agreements: boolean;
  can_create_agreements: boolean;
  can_edit_agreements: boolean;
  can_change_agreement_status: boolean;
  can_delete_agreements: boolean;
  can_view_usage_reports: boolean;
  can_add_usage_reports: boolean;
  can_delete_last_report: boolean;
  can_view_contract_followups: boolean;
  can_edit_contract_followups: boolean;
}

export interface PartnerPermissions {
  can_submit_inspections: boolean;
  can_view_own_inspections: boolean;
  can_upload_photos: boolean;
  can_record_center_services: boolean;
  can_switch_branch: boolean;
  can_view_partner_profile: boolean;
}

export type UserPermissions = StaffPermissions & PartnerPermissions;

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
  | 'cooling'
  | 'brakes'
  | 'tires'
  | 'ac'
  | 'electric_lights'
  | 'body'
  | 'cleanliness'
  | 'safety_kit'
  // Legacy keys preserved for reading older saved records
  | 'ac_electric'
  | 'body_clean';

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
  permissions?: UserPermissions;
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
  score?: number;
  selected_notes?: string[];
}

export interface InspectionPhotoItem {
  slot: 'front_plate' | 'side' | 'rear_lights' | 'cabin_odometer';
  label: string;
  url: string;
  path?: string;
  size_kb?: number;
}

export interface CenterWorkReport {
  services_done: string[];
  custom_service?: string;
  invoice_issued: boolean;
  invoice_number?: string;
  invoice_amount?: number | null;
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
  center_work?: CenterWorkReport | null;
  admin_review_status: AdminReviewStatus;
  admin_review_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  preliminary_status?: 'none' | 'passed';
  preliminary_by?: string | null;
  preliminary_at?: string | null;
  preliminary_note?: string | null;
  created_at: string;
  updated_at: string;
}

export type AdPartnerType =
  | 'rider_acquisition'
  | 'captain_services'
  | 'vehicles'
  | 'venues'
  | 'corporate'
  | 'payments'
  | 'technology'
  | 'community';

export type AgreementKind = 'coupons' | 'barcode' | 'general';

export type AgreementStatus = 'draft' | 'active' | 'closed';

export interface AdvertisingPartner {
  id: string;
  name_ar: string;
  partner_type: AdPartnerType;
  product_or_scale: string | null;
  channel_type: string | null;
  proposal_summary: string | null;
  status_label: string;
}

export interface PartnerAgreement {
  id: string;
  agreement_code: string;
  ad_partner_id: string;
  kind: AgreementKind;
  title: string;
  status: AgreementStatus;
  signed_on: string | null;
  paid_amount: number | null;
  operating_fee: number | null;
  coupon_value: number | null;
  coupons_total: number | null;
  terms_notes: string | null;
  created_by: string | null;
  created_by_name: string;
  created_at: string;
  updated_at: string;
}

export interface AgreementUsageReport {
  id: string;
  agreement_id: string;
  reported_on: string;
  used_count: number;
  note: string | null;
  created_by: string | null;
  created_by_name: string;
  created_at: string;
}

export interface AgreementFollowup {
  agreement_id: string;
  next_followup_on: string | null;
  private_note: string | null;
  updated_at: string;
}

export const AD_PARTNER_TYPES: AdPartnerType[] = [
  'rider_acquisition',
  'captain_services',
  'vehicles',
  'venues',
  'corporate',
  'payments',
  'technology',
  'community',
];

export const AD_PARTNER_TYPE_LABELS: Record<AdPartnerType, { ar: string; en: string }> = {
  rider_acquisition: { ar: 'استقطاب ركاب', en: 'Rider Acquisition' },
  captain_services: { ar: 'خدمات الكباتن', en: 'Captain Services' },
  vehicles: { ar: 'مركبات', en: 'Vehicles' },
  venues: { ar: 'أماكن وفعاليات', en: 'Venues & Events' },
  corporate: { ar: 'شركات B2B', en: 'Corporate B2B' },
  payments: { ar: 'مدفوعات', en: 'Payments' },
  technology: { ar: 'تكامل تقني', en: 'Technology' },
  community: { ar: 'مجتمع', en: 'Community' },
};

export const AGREEMENT_KINDS: AgreementKind[] = ['coupons', 'barcode', 'general'];

export const AGREEMENT_KIND_LABELS: Record<AgreementKind, { ar: string; en: string }> = {
  coupons: { ar: 'كوبونات مدفوعة مسبقاً', en: 'Prepaid Coupons' },
  barcode: { ar: 'باركود فرع', en: 'Branch Barcode' },
  general: { ar: 'اتفاق عام', en: 'General Agreement' },
};

export const AGREEMENT_STATUSES: AgreementStatus[] = ['draft', 'active', 'closed'];

export const AGREEMENT_STATUS_LABELS: Record<AgreementStatus, { ar: string; en: string }> = {
  draft: { ar: 'مسودة', en: 'Draft' },
  active: { ar: 'نشط', en: 'Active' },
  closed: { ar: 'مغلق', en: 'Closed' },
};

export const FOUR_WINNERS_TEMPLATE_AR = `قالب الأربعة رابحون:
- ما تأخذه 4B:
- ما يأخذه الشريك:
- ما يأخذه الكابتن:
- ما يأخذه الراكب:`;

export const FOUR_WINNERS_TEMPLATE_EN = `Four-Winners Template:
- What 4B gets:
- What Partner gets:
- What Captain gets:
- What Rider gets:`;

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
  { key: 'engine', label: 'المحرك', status: 'pass', score: 90, selected_notes: [], note: '' },
  { key: 'cooling', label: 'دورة التبريد', status: 'pass', score: 90, selected_notes: [], note: '' },
  { key: 'brakes', label: 'المكابح والعفشة', status: 'pass', score: 90, selected_notes: [], note: '' },
  { key: 'tires', label: 'الإطارات', status: 'pass', score: 90, selected_notes: [], note: '' },
  { key: 'ac', label: 'التكييف', status: 'pass', score: 90, selected_notes: [], note: '' },
  { key: 'electric_lights', label: 'الكهرباء والإضاءة', status: 'pass', score: 90, selected_notes: [], note: '' },
  { key: 'body', label: 'الهيكل الخارجي', status: 'pass', score: 90, selected_notes: [], note: '' },
  { key: 'cleanliness', label: 'النظافة العامة', status: 'pass', score: 90, selected_notes: [], note: '' },
  { key: 'safety_kit', label: 'طفاية الحريق والمثلث والإستبن', status: 'pass', score: 100, selected_notes: [], note: '' },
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
