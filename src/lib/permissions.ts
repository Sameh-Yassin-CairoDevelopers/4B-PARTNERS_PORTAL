import type { PortalUser, UserPermissions, UserRole } from '../types/portal.ts';
import type { PortalLang } from './i18n.ts';

const PERMISSIONS_STORAGE_KEY = '4b_user_permissions_v1';

export const ALL_PERMISSIONS: UserPermissions = {
  can_view_inspections: true,
  can_pass_preliminary: true,
  can_final_approve: true,
  can_reject_inspections: true,
  can_manage_partners: true,
  can_view_activity: true,
  can_manage_accounts: true,
  can_view_agreements: true,
  can_create_agreements: true,
  can_edit_agreements: true,
  can_change_agreement_status: true,
  can_delete_agreements: true,
  can_view_usage_reports: true,
  can_add_usage_reports: true,
  can_delete_last_report: true,
  can_view_contract_followups: true,
  can_edit_contract_followups: true,
  can_submit_inspections: true,
  can_view_own_inspections: true,
  can_upload_photos: true,
  can_record_center_services: true,
  can_switch_branch: true,
  can_view_partner_profile: true,
};

export function getDefaultPermissions(role: UserRole): UserPermissions {
  if (role === 'super_admin') {
    return { ...ALL_PERMISSIONS };
  }
  if (role === 'staff_reviewer') {
    return {
      can_view_inspections: true,
      can_pass_preliminary: true,
      can_final_approve: true,
      can_reject_inspections: true,
      can_manage_partners: true,
      can_view_activity: true,
      can_manage_accounts: false,
      can_view_agreements: false,
      can_create_agreements: false,
      can_edit_agreements: false,
      can_change_agreement_status: false,
      can_delete_agreements: false,
      can_view_usage_reports: false,
      can_add_usage_reports: false,
      can_delete_last_report: false,
      can_view_contract_followups: false,
      can_edit_contract_followups: false,
      can_submit_inspections: false,
      can_view_own_inspections: false,
      can_upload_photos: false,
      can_record_center_services: false,
      can_switch_branch: false,
      can_view_partner_profile: false,
    };
  }
  return {
    can_view_inspections: false,
    can_pass_preliminary: false,
    can_final_approve: false,
    can_reject_inspections: false,
    can_manage_partners: false,
    can_view_activity: false,
    can_manage_accounts: false,
    can_view_agreements: false,
    can_create_agreements: false,
    can_edit_agreements: false,
    can_change_agreement_status: false,
    can_delete_agreements: false,
    can_view_usage_reports: false,
    can_add_usage_reports: false,
    can_delete_last_report: false,
    can_view_contract_followups: false,
    can_edit_contract_followups: false,
    can_submit_inspections: true,
    can_view_own_inspections: true,
    can_upload_photos: true,
    can_record_center_services: true,
    can_switch_branch: true,
    can_view_partner_profile: true,
  };
}

function readPermissionsMap(): Record<string, Partial<UserPermissions>> {
  try {
    const raw = localStorage.getItem(PERMISSIONS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function getStoredPermissionsForUser(userId: string): Partial<UserPermissions> | undefined {
  return readPermissionsMap()[userId];
}

export function saveStoredPermissionsForUser(
  userId: string,
  permissions: Partial<UserPermissions>
): void {
  try {
    const map = readPermissionsMap();
    map[userId] = permissions;
    localStorage.setItem(PERMISSIONS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota errors
  }
}

export function resolvePermissions(user: PortalUser | null | undefined): UserPermissions {
  if (!user) return getDefaultPermissions('field_partner');
  if (user.role === 'super_admin') return { ...ALL_PERMISSIONS };
  const defaults = getDefaultPermissions(user.role);
  const stored = getStoredPermissionsForUser(user.id);
  const remote =
    user.permissions && typeof user.permissions === 'object' ? user.permissions : undefined;
  const hasRemote = Boolean(remote && Object.keys(remote).length > 0);
  return {
    ...defaults,
    ...(hasRemote ? remote : (stored ?? {})),
  };
}

export interface PermissionMeta {
  key: keyof UserPermissions;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
  shortAr: string;
  shortEn: string;
  group?: 'core' | 'agreements' | 'reports' | 'followups';
}

export const STAFF_PERMISSION_ITEMS: PermissionMeta[] = [
  {
    key: 'can_view_inspections',
    labelAr: 'عرض الكشوفات والتفاصيل',
    labelEn: 'View Inspections & Details',
    descAr: 'الاطلاع على جدول الكشوفات والصور وبيانات المركبات',
    descEn: 'Browse submitted inspections, photos, and reports',
    shortAr: 'عرض الكشوفات',
    shortEn: 'View Inspections',
    group: 'core',
  },
  {
    key: 'can_pass_preliminary',
    labelAr: 'تمرير مبدئي للاعتماد النهائي',
    labelEn: 'Preliminary Pass / Forward',
    descAr: 'فحص الكشف وتمريره إلى المسؤول المختص بالاعتماد النهائي',
    descEn: 'Review and forward inspection for final sign-off',
    shortAr: 'تمرير مبدئي',
    shortEn: 'Prelim Pass',
    group: 'core',
  },
  {
    key: 'can_final_approve',
    labelAr: 'الاعتماد النهائي لتطبيق 4B',
    labelEn: 'Final Approval for 4B',
    descAr: 'إصدار قرار الاعتماد النهائي لتفعيل المركبة على التطبيق',
    descEn: 'Issue final approval activating the vehicle on 4B',
    shortAr: 'اعتماد نهائي',
    shortEn: 'Final Approve',
    group: 'core',
  },
  {
    key: 'can_reject_inspections',
    labelAr: 'رفض الكشوفات',
    labelEn: 'Reject Inspections',
    descAr: 'رفض الكشف مع تسجيل سبب الرفض الإلزامي',
    descEn: 'Reject inspections with mandatory reason note',
    shortAr: 'رفض الكشف',
    shortEn: 'Reject',
    group: 'core',
  },
  {
    key: 'can_manage_partners',
    labelAr: 'إدارة الشركاء والفروع',
    labelEn: 'Partners & Branches',
    descAr: 'عرض وتعديل الشركاء الميدانيين والفروع والموظفين والترويج',
    descEn: 'Manage field partners, branches, staff, and promos',
    shortAr: 'الشركاء والفروع',
    shortEn: 'Partners',
    group: 'core',
  },
  {
    key: 'can_view_activity',
    labelAr: 'عرض سجل الأحداث',
    labelEn: 'View Activity Log',
    descAr: 'متابعة سجل الحركات والاعتمادات والرفض',
    descEn: 'Inspect audit log and lifecycle timeline',
    shortAr: 'سجل الأحداث',
    shortEn: 'Activity Log',
    group: 'core',
  },
  {
    key: 'can_manage_accounts',
    labelAr: 'إدارة الحسابات والصلاحيات',
    labelEn: 'Accounts & Permissions',
    descAr: 'إنشاء حسابات وتعديل صلاحيات المستخدمين وإعادة كلمات المرور',
    descEn: 'Create accounts and manage user permissions',
    shortAr: 'إدارة الحسابات',
    shortEn: 'Accounts',
    group: 'core',
  },
  // Granular Agreements Permissions
  {
    key: 'can_view_agreements',
    labelAr: 'عرض الاتفاقات والشراكات',
    labelEn: 'View Agreements',
    descAr: 'استعراض قائمة الاتفاقات وتفاصيلها المالية وشروطها',
    descEn: 'Browse partner agreements and terms',
    shortAr: 'عرض الاتفاقات',
    shortEn: 'View Deals',
    group: 'agreements',
  },
  {
    key: 'can_create_agreements',
    labelAr: 'إنشاء اتفاق جديد',
    labelEn: 'Create Agreements',
    descAr: 'إضافة مسودة اتفاق جديدة (كوبونات / باركود / عام)',
    descEn: 'Create new draft agreements',
    shortAr: 'إنشاء اتفاق',
    shortEn: 'Create Deal',
    group: 'agreements',
  },
  {
    key: 'can_edit_agreements',
    labelAr: 'تعديل بيانات الاتفاق',
    labelEn: 'Edit Agreement Details',
    descAr: 'تعديل العنوان والشروط والمبالغ (تُجمَّد الحقول الحساسة بعد أول تقرير)',
    descEn: 'Edit title, terms, and amounts before first report freeze',
    shortAr: 'تعديل اتفاق',
    shortEn: 'Edit Deal',
    group: 'agreements',
  },
  {
    key: 'can_change_agreement_status',
    labelAr: 'تغيير حالة الاتفاق',
    labelEn: 'Change Agreement Status',
    descAr: 'التحويل بين مسودة / نشط / مغلق بشكل منفصل عن تعديل البيانات',
    descEn: 'Switch status between draft, active, and closed',
    shortAr: 'تغيير حالة الاتفاق',
    shortEn: 'Deal Status',
    group: 'agreements',
  },
  {
    key: 'can_delete_agreements',
    labelAr: 'حذف مسودات الاتفاقات',
    labelEn: 'Delete Draft Agreements',
    descAr: 'حذف الاتفاقات في حالة مسودة فقط وبدون أي تقارير',
    descEn: 'Delete draft agreements with no reports',
    shortAr: 'حذف مسودة',
    shortEn: 'Delete Draft',
    group: 'agreements',
  },
  // Granular Usage Reports Permissions
  {
    key: 'can_view_usage_reports',
    labelAr: 'عرض تقارير الاستهلاك',
    labelEn: 'View Usage Reports',
    descAr: 'استعراض الخط الزمني لتقارير استهلاك الكوبونات والباركود',
    descEn: 'View cumulative usage report timelines',
    shortAr: 'عرض تقارير الاستهلاك',
    shortEn: 'View Reports',
    group: 'reports',
  },
  {
    key: 'can_add_usage_reports',
    labelAr: 'تسجيل تقرير استهلاك',
    labelEn: 'Add Usage Report',
    descAr: 'إدخال أرقام الاستهلاك التراكمي الدورية للاتفاقات النشطة',
    descEn: 'Record periodic cumulative usage counts',
    shortAr: 'إضافة تقرير استهلاك',
    shortEn: 'Add Report',
    group: 'reports',
  },
  {
    key: 'can_delete_last_report',
    labelAr: 'حذف آخر تقرير (تصحيح)',
    labelEn: 'Delete Last Report',
    descAr: 'حذف أحدث تقرير استهلاك فقط لتصحيح خطأ إدخال',
    descEn: 'Delete only the latest report to fix entry mistakes',
    shortAr: 'حذف آخر تقرير',
    shortEn: 'Undo Report',
    group: 'reports',
  },
  // Granular Private Follow-ups Permissions
  {
    key: 'can_view_contract_followups',
    labelAr: 'عرض المتابعات والملاحظات الخاصة',
    labelEn: 'View Private Follow-ups',
    descAr: 'مشاهدة شريط «محتاج مكالمة» ومواعيد وملاحظات المتابعة الخاصة',
    descEn: 'See overdue call banner, dates, and private notes',
    shortAr: 'عرض المتابعة',
    shortEn: 'View Follow-ups',
    group: 'followups',
  },
  {
    key: 'can_edit_contract_followups',
    labelAr: 'تعديل مواعيد وملاحظات المتابعة',
    labelEn: 'Edit Private Follow-ups',
    descAr: 'تحديد مواعيد المكالمات القادمة وكتابة الملاحظات الخاصة',
    descEn: 'Update next call dates and private notes',
    shortAr: 'تعديل المتابعة',
    shortEn: 'Edit Follow-ups',
    group: 'followups',
  },
];

export const PARTNER_PERMISSION_ITEMS: PermissionMeta[] = [
  {
    key: 'can_submit_inspections',
    labelAr: 'إنشاء وإرسال كشف جديد',
    labelEn: 'Submit New Inspections',
    descAr: 'إمكانية تعبئة نموذج فحص مركبة وإرساله للمراجعة',
    descEn: 'Create and submit new vehicle inspections',
    shortAr: 'إرسال كشوفات',
    shortEn: 'Submit',
  },
  {
    key: 'can_view_own_inspections',
    labelAr: 'عرض سجل كشوفات المركز',
    labelEn: 'View Center Inspections',
    descAr: 'استعراض قائمة الكشوفات السابقة التي أرسلها المركز',
    descEn: 'View previously submitted center inspections',
    shortAr: 'عرض كشوفاتي',
    shortEn: 'History',
  },
  {
    key: 'can_upload_photos',
    labelAr: 'إرفاق صور المركبة',
    labelEn: 'Upload Vehicle Photos',
    descAr: 'تفعيل قسم تصوير وإرفاق صور المركبة الأربعة',
    descEn: 'Attach vehicle photos in the inspection form',
    shortAr: 'رفع الصور',
    shortEn: 'Photos',
  },
  {
    key: 'can_record_center_services',
    labelAr: 'تسجيل الخدمات والفاتورة',
    labelEn: 'Services & Invoice',
    descAr: 'إدخال الخدمات المنفذة داخل المركز ورقم الفاتورة',
    descEn: 'Record maintenance services and invoice details',
    shortAr: 'الخدمات والفاتورة',
    shortEn: 'Services',
  },
  {
    key: 'can_switch_branch',
    labelAr: 'التبديل بين الفروع',
    labelEn: 'Switch Branches',
    descAr: 'السماح بتغيير فرع العمل من صفحة البيانات',
    descEn: 'Allow switching between active branches',
    shortAr: 'تبديل الفروع',
    shortEn: 'Switch Branch',
  },
  {
    key: 'can_view_partner_profile',
    labelAr: 'عرض بيانات المركز والتعاقد',
    labelEn: 'View Partner Contract Info',
    descAr: 'إظهار تفاصيل المركز والفئة وإجمالي الكشوفات في بياناتي',
    descEn: 'Show full partner details and stats in profile',
    shortAr: 'بيانات المركز',
    shortEn: 'Profile Details',
  },
];

export interface PermissionPreset {
  id: string;
  labelAr: string;
  labelEn: string;
  permissions: Partial<UserPermissions>;
}

export const STAFF_PRESETS: PermissionPreset[] = [
  {
    id: 'preliminary',
    labelAr: 'مراجع مبدئي (تمرير فقط)',
    labelEn: 'Preliminary Reviewer (Pass Only)',
    permissions: {
      can_view_inspections: true,
      can_pass_preliminary: true,
      can_final_approve: false,
      can_reject_inspections: false,
      can_manage_partners: true,
      can_view_activity: true,
      can_manage_accounts: false,
    },
  },
  {
    id: 'final_approver',
    labelAr: 'معتمد نهائي',
    labelEn: 'Final Approver',
    permissions: {
      can_view_inspections: true,
      can_pass_preliminary: true,
      can_final_approve: true,
      can_reject_inspections: true,
      can_manage_partners: true,
      can_view_activity: true,
      can_manage_accounts: false,
    },
  },
  {
    id: 'observer',
    labelAr: 'عرض فقط',
    labelEn: 'View Only',
    permissions: {
      can_view_inspections: true,
      can_pass_preliminary: false,
      can_final_approve: false,
      can_reject_inspections: false,
      can_manage_partners: false,
      can_view_activity: true,
      can_manage_accounts: false,
      can_view_agreements: true,
      can_create_agreements: false,
      can_edit_agreements: false,
      can_change_agreement_status: false,
      can_delete_agreements: false,
      can_view_usage_reports: true,
      can_add_usage_reports: false,
      can_delete_last_report: false,
      can_view_contract_followups: false,
      can_edit_contract_followups: false,
    },
  },
  {
    id: 'contracts_manager',
    labelAr: 'مدير شراكات واتفاقات',
    labelEn: 'Agreements Manager',
    permissions: {
      can_view_agreements: true,
      can_create_agreements: true,
      can_edit_agreements: true,
      can_change_agreement_status: true,
      can_delete_agreements: true,
      can_view_usage_reports: true,
      can_add_usage_reports: true,
      can_delete_last_report: true,
      can_view_contract_followups: true,
      can_edit_contract_followups: true,
    },
  },
  {
    id: 'reports_entry',
    labelAr: 'إدخال تقارير استهلاك فقط',
    labelEn: 'Usage Reports Entry',
    permissions: {
      can_view_agreements: true,
      can_create_agreements: false,
      can_edit_agreements: false,
      can_change_agreement_status: false,
      can_delete_agreements: false,
      can_view_usage_reports: true,
      can_add_usage_reports: true,
      can_delete_last_report: false,
      can_view_contract_followups: false,
      can_edit_contract_followups: false,
    },
  },
  {
    id: 'followup_coordinator',
    labelAr: 'منسق متابعة ومكالمات',
    labelEn: 'Follow-up Coordinator',
    permissions: {
      can_view_agreements: true,
      can_create_agreements: false,
      can_edit_agreements: false,
      can_change_agreement_status: false,
      can_delete_agreements: false,
      can_view_usage_reports: true,
      can_add_usage_reports: false,
      can_delete_last_report: false,
      can_view_contract_followups: true,
      can_edit_contract_followups: true,
    },
  },
];

export const PARTNER_PRESETS: PermissionPreset[] = [
  {
    id: 'full_partner',
    labelAr: 'صلاحيات شريك كاملة',
    labelEn: 'Full Partner Access',
    permissions: {
      can_submit_inspections: true,
      can_view_own_inspections: true,
      can_upload_photos: true,
      can_record_center_services: true,
      can_switch_branch: true,
      can_view_partner_profile: true,
    },
  },
  {
    id: 'inspector_only',
    labelAr: 'فني فحص ميداني',
    labelEn: 'Field Inspector Only',
    permissions: {
      can_submit_inspections: true,
      can_view_own_inspections: true,
      can_upload_photos: true,
      can_record_center_services: true,
      can_switch_branch: false,
      can_view_partner_profile: false,
    },
  },
];

export function summarizeUserPermissions(user: PortalUser, lang: PortalLang): string[] {
  const perms = resolvePermissions(user);
  if (user.role === 'super_admin') {
    return [lang === 'en' ? 'Full System Access' : 'كامل صلاحيات النظام'];
  }
  const items = user.role === 'staff_reviewer' ? STAFF_PERMISSION_ITEMS : PARTNER_PERMISSION_ITEMS;
  return items
    .filter((item) => perms[item.key])
    .map((item) => (lang === 'en' ? item.shortEn : item.shortAr));
}
