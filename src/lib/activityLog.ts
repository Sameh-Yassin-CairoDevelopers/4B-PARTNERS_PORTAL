import type { UserRole, VehicleInspection } from '../types/portal.ts';

export type ActivityCategory = 'inspections' | 'reviews' | 'partners' | 'accounts';

export type ActivityActionType =
  | 'login'
  | 'logout'
  | 'password_changed'
  | 'photo_added'
  | 'photo_removed'
  | 'inspection_created'
  | 'inspection_passed'
  | 'inspection_approved'
  | 'inspection_rejected'
  | 'partner_saved'
  | 'branch_saved'
  | 'branch_deleted'
  | 'staff_saved'
  | 'staff_deleted'
  | 'user_created'
  | 'user_updated'
  | 'ad_partner_saved'
  | 'ad_partner_deleted'
  | 'agreement_saved'
  | 'agreement_deleted'
  | 'agreement_report_added'
  | 'agreement_report_deleted'
  | 'agreement_followup_saved';

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  category: ActivityCategory;
  action: ActivityActionType;
  actor_name: string;
  actor_role?: UserRole;
  summary: string;
  details?: string;
  inspection_code?: string;
  plate_number?: string;
  captain_name?: string;
  captain_phone?: string;
}

export const ACTIVITY_ACTION_LABELS: Record<ActivityActionType, string> = {
  login: 'تسجيل دخول',
  logout: 'تسجيل خروج',
  password_changed: 'تغيير كلمة المرور',
  photo_added: 'رفع صورة',
  photo_removed: 'حذف صورة',
  inspection_created: 'إنشاء كشف فحص',
  inspection_passed: 'تمرير للاعتماد النهائي',
  inspection_approved: 'اعتماد كشف',
  inspection_rejected: 'رفض كشف',
  partner_saved: 'حفظ بيانات شريك',
  branch_saved: 'حفظ فرع',
  branch_deleted: 'حذف فرع',
  staff_saved: 'حفظ موظف شريك',
  staff_deleted: 'حذف موظف شريك',
  user_created: 'إنشاء حساب',
  user_updated: 'تحديث حساب',
  ad_partner_saved: 'حفظ شريك ترويج',
  ad_partner_deleted: 'حذف شريك ترويج',
  agreement_saved: 'حفظ اتفاق شراكة',
  agreement_deleted: 'حذف مسودة اتفاق',
  agreement_report_added: 'تسجيل تقرير استهلاك',
  agreement_report_deleted: 'حذف آخر تقرير استهلاك',
  agreement_followup_saved: 'تحديث متابعة اتفاق',
};

export const ACTIVITY_CATEGORY_LABELS: Record<'all' | ActivityCategory, string> = {
  all: 'جميع الأحداث',
  inspections: 'الكشوفات والصور',
  reviews: 'الاعتماد والرفض',
  partners: 'الشركاء والفروع',
  accounts: 'الحسابات والدخول',
};

const STORAGE_KEY = '4b_partners_activity_log_v1';
const MAX_LOGS = 500;

type RemoteActivitySink = (
  entry: Omit<ActivityLogEntry, 'id' | 'timestamp'>
) => Promise<void> | void;

let remoteActivitySink: RemoteActivitySink | null = null;
let remoteActivityCache: ActivityLogEntry[] | null = null;

export function configureRemoteActivitySink(sink: RemoteActivitySink | null): void {
  remoteActivitySink = sink;
  if (!sink) {
    remoteActivityCache = null;
  }
}

export function setRemoteActivityLogs(rows: ActivityLogEntry[]): void {
  remoteActivityCache = rows;
  window.dispatchEvent(new CustomEvent('4b-activity-updated'));
}

export function normalizePlate(plate: string | null | undefined): string {
  if (!plate) return '';
  return plate
    .toLowerCase()
    .replace(/[\s\-_\/\\\.]+/g, '')
    .trim();
}

export function normalizePhone(phone: string | null | undefined): string {
  if (!phone) return '';
  return phone.replace(/\D+/g, '').trim();
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `evt-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

export function readActivityLogs(): ActivityLogEntry[] {
  if (remoteActivityCache !== null) {
    return remoteActivityCache;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ActivityLogEntry[]) : [];
  } catch {
    return [];
  }
}

export function logActivity(
  entry: Omit<ActivityLogEntry, 'id' | 'timestamp'> & { timestamp?: string }
): ActivityLogEntry {
  const full: ActivityLogEntry = {
    ...entry,
    id: makeId(),
    timestamp: entry.timestamp ?? new Date().toISOString(),
  };

  if (remoteActivitySink) {
    // When connected to Supabase, account lifecycle events (login/logout/user_created/
    // user_updated/password_changed) are recorded directly inside PostgreSQL RPCs.
    const serverAutoLogged: ActivityActionType[] = [
      'login',
      'logout',
      'user_created',
      'user_updated',
      'password_changed',
    ];
    if (!serverAutoLogged.includes(entry.action)) {
      void Promise.resolve(remoteActivitySink(entry)).catch(() => {
        // Ignore transient logging errors so user actions still complete
      });
    }
    if (remoteActivityCache !== null && !serverAutoLogged.includes(entry.action)) {
      remoteActivityCache = [full, ...remoteActivityCache].slice(0, MAX_LOGS);
      window.dispatchEvent(new CustomEvent('4b-activity-updated'));
    }
    return full;
  }

  try {
    const existing = readActivityLogs();
    const updated = [full, ...existing].slice(0, MAX_LOGS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('4b-activity-updated'));
  } catch {
    // Ignore storage quota errors gracefully
  }

  return full;
}

/**
 * Merges live local audit logs with derived lifecycle entries from the loaded
 * vehicle inspections (creation + review decisions) so admins always have a
 * complete historical trail even across page reloads or remote Supabase records.
 */
export function buildMergedTimeline(
  localLogs: ActivityLogEntry[],
  inspections: VehicleInspection[],
  partnerMap: Map<string, string>
): ActivityLogEntry[] {
  const existingKeys = new Set<string>();
  for (const e of localLogs) {
    if (e.inspection_code) {
      existingKeys.add(`${e.action}:${e.inspection_code}`);
    }
  }

  const derived: ActivityLogEntry[] = [];
  for (const insp of inspections) {
    const pName = partnerMap.get(insp.partner_id) || 'شريك';
    const createdKey = `inspection_created:${insp.inspection_code}`;
    if (!existingKeys.has(createdKey)) {
      derived.push({
        id: `derived-create-${insp.id}`,
        timestamp: insp.created_at,
        category: 'inspections',
        action: 'inspection_created',
        actor_name: insp.submitted_by_name || pName,
        actor_role: 'field_partner',
        summary: `إنشاء كشف ${insp.inspection_code} للمركبة ${insp.vehicle_make} ${insp.vehicle_model}`,
        details: `بواسطة ${insp.submitted_by_name || pName} · مرفق ${insp.photos.length} صور · الكابتن: ${insp.captain_name}`,
        inspection_code: insp.inspection_code,
        plate_number: insp.plate_number,
        captain_name: insp.captain_name,
        captain_phone: insp.captain_phone,
      });
    }

    if (insp.admin_review_status === 'approved' || insp.admin_review_status === 'rejected') {
      const action: ActivityActionType =
        insp.admin_review_status === 'approved' ? 'inspection_approved' : 'inspection_rejected';
      const reviewKey = `${action}:${insp.inspection_code}`;
      if (!existingKeys.has(reviewKey)) {
        derived.push({
          id: `derived-review-${insp.id}`,
          timestamp: insp.reviewed_at || insp.updated_at,
          category: 'reviews',
          action,
          actor_name: insp.reviewed_by || 'الإدارة',
          actor_role: 'staff_reviewer',
          summary:
            action === 'inspection_approved'
              ? `تم اعتماد الكشف ${insp.inspection_code} لتطبيق 4B`
              : `تم رفض الكشف ${insp.inspection_code}`,
          details: insp.admin_review_note || undefined,
          inspection_code: insp.inspection_code,
          plate_number: insp.plate_number,
          captain_name: insp.captain_name,
          captain_phone: insp.captain_phone,
        });
      }
    }
  }

  return [...localLogs, ...derived].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

/**
 * Finds all inspections matching the same normalized plate number or captain phone
 * (sorted newest first) to display full vehicle & captain lifecycle history.
 */
export function findVehicleHistory(
  target: VehicleInspection,
  allInspections: VehicleInspection[]
): VehicleInspection[] {
  const plateKey = normalizePlate(target.plate_number);
  const phoneKey = normalizePhone(target.captain_phone);
  return allInspections
    .filter((row) => {
      const samePlate = plateKey.length >= 2 && normalizePlate(row.plate_number) === plateKey;
      const samePhone = phoneKey.length >= 8 && normalizePhone(row.captain_phone) === phoneKey;
      return samePlate || samePhone;
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}
