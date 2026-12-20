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
  },
  {
    key: 'can_pass_preliminary',
    labelAr: 'تمرير مبدئي للاعتماد النهائي',
    labelEn: 'Preliminary Pass / Forward',
    descAr: 'فحص الكشف وتمريره إلى المسؤول المختص بالاعتماد النهائي',
    descEn: 'Review and forward inspection for final sign-off',
    shortAr: 'تمرير مبدئي',
    shortEn: 'Prelim Pass',
  },
  {
    key: 'can_final_approve',
    labelAr: 'الاعتماد النهائي لتطبيق 4B',
    labelEn: 'Final Approval for 4B',
    descAr: 'إصدار قرار الاعتماد النهائي لتفعيل المركبة على التطبيق',
    descEn: 'Issue final approval activating the vehicle on 4B',
    shortAr: 'اعتماد نهائي',
    shortEn: 'Final Approve',
  },
  {
    key: 'can_reject_inspections',
    labelAr: 'رفض الكشوفات',
    labelEn: 'Reject Inspections',
    descAr: 'رفض الكشف مع تسجيل سبب الرفض الإلزامي',
    descEn: 'Reject inspections with mandatory reason note',
    shortAr: 'رفض الكشف',
    shortEn: 'Reject',
  },
  {
    key: 'can_manage_partners',
    labelAr: 'إدارة الشركاء والفروع',
    labelEn: 'Partners & Branches',
    descAr: 'عرض وتعديل الشركاء الميدانيين والفروع والموظفين والترويج',
    descEn: 'Manage field partners, branches, staff, and promos',
    shortAr: 'الشركاء والفروع',
    shortEn: 'Partners',
  },
  {
    key: 'can_view_activity',
    labelAr: 'عرض سجل الأحداث',
    labelEn: 'View Activity Log',
    descAr: 'متابعة سجل الحركات والاعتمادات والرفض',
    descEn: 'Inspect audit log and lifecycle timeline',
    shortAr: 'سجل الأحداث',
    shortEn: 'Activity Log',
  },
  {
    key: 'can_manage_accounts',
    labelAr: 'إدارة الحسابات والصلاحيات',
    labelEn: 'Accounts & Permissions',
    descAr: 'إنشاء حسابات وتعديل صلاحيات المستخدمين وإعادة كلمات المرور',
    descEn: 'Create accounts and manage user permissions',
    shortAr: 'إدارة الحسابات',
    shortEn: 'Accounts',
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
