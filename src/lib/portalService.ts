import {
  isSupabaseConfigured,
  setPortalSessionToken,
  STORAGE_BUCKET,
  supabase,
} from './supabase.ts';
import {
  configureRemoteActivitySink,
  setRemoteActivityLogs,
  type ActivityActionType,
  type ActivityCategory,
  type ActivityLogEntry,
} from './activityLog.ts';
import {
  resolvePermissions,
  saveStoredPermissionsForUser,
} from './permissions.ts';
import {
  createInitialLocalStore,
  digestPassword,
  type LocalPreviewStore,
  type LocalUserRecord,
} from './seedData.ts';
import type {
  AdminReviewStatus,
  AdvertisingPartner,
  AdPartnerType,
  AgreementFollowup,
  AgreementKind,
  AgreementStatus,
  AgreementUsageReport,
  CenterWorkReport,
  InspectionCheckItem,
  InspectionPhotoItem,
  InspectionVerdict,
  Partner,
  PartnerAgreement,
  PartnerBranch,
  PartnerStaff,
  PortalUser,
  UserPermissions,
  UserRole,
  VehicleCategory,
  VehicleInspection,
} from '../types/portal.ts';

const CENTER_WORK_META_KEY = '__center_work';
const PRELIMINARY_META_KEY = '__preliminary_review';

interface PersistedCenterWorkEnvelope {
  key: typeof CENTER_WORK_META_KEY;
  label: string;
  status: 'pass';
  note: string;
  center_work: CenterWorkReport;
}

interface PersistedPreliminaryEnvelope {
  key: typeof PRELIMINARY_META_KEY;
  label: string;
  status: 'pass';
  note: string;
  preliminary_status: 'none' | 'passed';
  preliminary_by: string | null;
  preliminary_at: string | null;
  preliminary_note: string | null;
}

function serializeChecksPayload(
  checks: InspectionCheckItem[],
  centerWork?: CenterWorkReport | null,
  preliminary?: {
    preliminary_status: 'none' | 'passed';
    preliminary_by: string | null;
    preliminary_at: string | null;
    preliminary_note: string | null;
  } | null
): Array<InspectionCheckItem | PersistedCenterWorkEnvelope | PersistedPreliminaryEnvelope> {
  const cleanChecks = checks.filter(
    (c) =>
      (c.key as string) !== CENTER_WORK_META_KEY &&
      (c.key as string) !== PRELIMINARY_META_KEY
  );
  const out: Array<
    InspectionCheckItem | PersistedCenterWorkEnvelope | PersistedPreliminaryEnvelope
  > = [...cleanChecks];
  if (centerWork) {
    out.push({
      key: CENTER_WORK_META_KEY,
      label: 'خدمات المركز والفاتورة',
      status: 'pass',
      note: '',
      center_work: centerWork,
    });
  }
  if (preliminary && preliminary.preliminary_status === 'passed') {
    out.push({
      key: PRELIMINARY_META_KEY,
      label: 'التمرير المبدئي',
      status: 'pass',
      note: preliminary.preliminary_note || '',
      preliminary_status: preliminary.preliminary_status,
      preliminary_by: preliminary.preliminary_by,
      preliminary_at: preliminary.preliminary_at,
      preliminary_note: preliminary.preliminary_note,
    });
  }
  return out;
}

function isMissingColumnError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    Boolean(error.message && /column .* does not exist|could not find the .* column/i.test(error.message))
  );
}

function isRpcSignatureError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return (
    error.code === '42883' ||
    error.code === 'PGRST202' ||
    Boolean(error.message && /could not find the function|function .* does not exist/i.test(error.message))
  );
}

function hydrateInspection(raw: VehicleInspection): VehicleInspection {
  const rawChecks = Array.isArray(raw.checks) ? raw.checks : [];
  let extractedCenterWork: CenterWorkReport | null = raw.center_work ?? null;
  let preliminaryStatus: 'none' | 'passed' = raw.preliminary_status === 'passed' ? 'passed' : 'none';
  let preliminaryBy: string | null = raw.preliminary_by ?? null;
  let preliminaryAt: string | null = raw.preliminary_at ?? null;
  let preliminaryNote: string | null = raw.preliminary_note ?? null;
  const cleanChecks: InspectionCheckItem[] = [];

  for (const item of rawChecks) {
    if ((item.key as string) === CENTER_WORK_META_KEY) {
      const maybeEnvelope = item as unknown as Partial<PersistedCenterWorkEnvelope>;
      if (!extractedCenterWork && maybeEnvelope.center_work) {
        extractedCenterWork = maybeEnvelope.center_work;
      }
      continue;
    }
    if ((item.key as string) === PRELIMINARY_META_KEY) {
      const maybePrelim = item as unknown as Partial<PersistedPreliminaryEnvelope>;
      if (preliminaryStatus !== 'passed' && maybePrelim.preliminary_status === 'passed') {
        preliminaryStatus = 'passed';
        preliminaryBy = maybePrelim.preliminary_by ?? null;
        preliminaryAt = maybePrelim.preliminary_at ?? null;
        preliminaryNote = maybePrelim.preliminary_note ?? null;
      }
      continue;
    }
    cleanChecks.push(item);
  }

  return {
    ...raw,
    checks: cleanChecks,
    center_work: extractedCenterWork,
    preliminary_status: preliminaryStatus,
    preliminary_by: preliminaryBy,
    preliminary_at: preliminaryAt,
    preliminary_note: preliminaryNote,
  };
}

const LOCAL_STORE_KEY = '4b_partners_portal_preview_v1';

let storePromise: Promise<LocalPreviewStore> | null = null;

function hydrateUser(user: PortalUser): PortalUser {
  return {
    ...user,
    permissions: resolvePermissions(user),
  };
}

function stripDigest(record: LocalUserRecord): PortalUser {
  const { password_digest: _omit, ...publicUser } = record;
  return hydrateUser(publicUser);
}

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

async function getLocalStore(): Promise<LocalPreviewStore> {
  if (!storePromise) {
    storePromise = (async () => {
      try {
        const raw = localStorage.getItem(LOCAL_STORE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as LocalPreviewStore;
          if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.partners)) {
            parsed.advertisingPartners = (parsed.advertisingPartners ?? []).map((a) => ({
              ...a,
              partner_type: (a.partner_type || 'rider_acquisition') as AdPartnerType,
            }));
            parsed.partnerAgreements = Array.isArray(parsed.partnerAgreements)
              ? parsed.partnerAgreements
              : [];
            parsed.agreementUsageReports = Array.isArray(parsed.agreementUsageReports)
              ? parsed.agreementUsageReports
              : [];
            parsed.agreementFollowups = Array.isArray(parsed.agreementFollowups)
              ? parsed.agreementFollowups
              : [];
            return parsed;
          }
        }
      } catch {
        // Fallback to fresh store
      }
      const fresh = await createInitialLocalStore();
      saveLocalStore(fresh);
      return fresh;
    })();
  }
  return storePromise;
}

function saveLocalStore(store: LocalPreviewStore): void {
  try {
    localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(store));
  } catch {
    // Storage quota exceeded — ignore gracefully
  }
}

function generateLocalInspectionCode(existing: VehicleInspection[]): string {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
  const prefix = `INSP-${ym}-`;
  let maxSeq = 0;
  for (const row of existing) {
    if (row.inspection_code.startsWith(prefix)) {
      const n = parseInt(row.inspection_code.slice(prefix.length), 10);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

export interface UploadedDraftPhoto {
  slot: InspectionPhotoItem['slot'];
  label: string;
  blob: Blob;
  dataUrl: string;
  sizeKb: number;
}

export interface CreateInspectionInput {
  partner_id: string;
  branch_id: string | null;
  submitted_by_user_id: string;
  submitted_by_name: string;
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
  verdict: InspectionVerdict;
  technician_notes: string | null;
  center_work?: CenterWorkReport | null;
  photos: UploadedDraftPhoto[];
}

export type PartnerUpsertInput = Omit<Partner, 'id' | 'inspections_count' | 'created_at' | 'updated_at'> & {
  id?: string;
};

export type BranchUpsertInput = Omit<PartnerBranch, 'id' | 'created_at' | 'updated_at'> & {
  id?: string;
};

export type StaffUpsertInput = Omit<PartnerStaff, 'id' | 'created_at' | 'updated_at'> & {
  id?: string;
};

export type AdPartnerUpsertInput = Omit<AdvertisingPartner, 'id'> & { id?: string };

export interface AgreementUpsertInput {
  id?: string;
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
}

export interface UsageReportCreateInput {
  agreement_id: string;
  reported_on: string;
  used_count: number;
  note: string | null;
}

export interface FollowupUpsertInput {
  agreement_id: string;
  next_followup_on: string | null;
  private_note: string | null;
}

function getCairoTodayIso(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function generateLocalAgreementCode(existing: PartnerAgreement[]): string {
  const year = getCairoTodayIso().slice(0, 4);
  const prefix = `AGR-${year}-`;
  let maxSeq = 0;
  for (const row of existing) {
    if (row.agreement_code.startsWith(prefix)) {
      const n = parseInt(row.agreement_code.slice(prefix.length), 10);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

function hydrateAgreement(row: Record<string, unknown>): PartnerAgreement {
  return {
    id: String(row.id),
    agreement_code: String(row.agreement_code),
    ad_partner_id: String(row.ad_partner_id),
    kind: row.kind as AgreementKind,
    title: String(row.title),
    status: row.status as AgreementStatus,
    signed_on: row.signed_on ? String(row.signed_on) : null,
    paid_amount: row.paid_amount != null ? Number(row.paid_amount) : null,
    operating_fee: row.operating_fee != null ? Number(row.operating_fee) : null,
    coupon_value: row.coupon_value != null ? Number(row.coupon_value) : null,
    coupons_total: row.coupons_total != null ? Number(row.coupons_total) : null,
    terms_notes: row.terms_notes != null ? String(row.terms_notes) : null,
    created_by: row.created_by ? String(row.created_by) : null,
    created_by_name: row.created_by_name ? String(row.created_by_name) : 'الإدارة',
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

if (supabase) {
  configureRemoteActivitySink(async (entry) => {
    if (!supabase) return;
    await supabase.rpc('log_portal_activity', {
      p_category: entry.category,
      p_action: entry.action,
      p_summary: entry.summary,
      p_details: entry.details ?? null,
      p_inspection_code: entry.inspection_code ?? null,
      p_plate_number: entry.plate_number ?? null,
      p_captain_name: entry.captain_name ?? null,
      p_captain_phone: entry.captain_phone ?? null,
    });
  });
}

interface RemoteAuthPayload {
  session_token: string;
  user: PortalUser;
}

interface RemoteActivityRow {
  id: string;
  created_at: string;
  category: ActivityCategory;
  action: ActivityActionType;
  actor_name: string;
  actor_role?: UserRole | null;
  summary: string;
  details?: string | null;
  inspection_code?: string | null;
  plate_number?: string | null;
  captain_name?: string | null;
  captain_phone?: string | null;
}

export const portalService = {
  isRemote: isSupabaseConfigured,

  // ---------- FIRST-RUN SETUP ----------
  async isInitialized(): Promise<boolean> {
    if (!supabase) return true;
    const { data, error } = await supabase.rpc('is_portal_initialized');
    if (error) {
      throw new Error('تعذر التحقق من حالة النظام');
    }
    return Boolean(data);
  },

  async bootstrapAdmin(input: {
    username: string;
    display_name: string;
    password: string;
    phone?: string;
    email?: string;
  }): Promise<PortalUser> {
    if (!supabase) {
      throw new Error('متاح فقط عند الربط بقاعدة البيانات');
    }
    const { data, error } = await supabase.rpc('bootstrap_portal_admin', {
      p_username: input.username.trim().toLowerCase(),
      p_display_name: input.display_name.trim(),
      p_password: input.password,
      p_phone: input.phone?.trim() || null,
      p_email: input.email?.trim() || null,
    });
    if (error) {
      throw new Error(error.message || 'تعذر إنشاء حساب المسؤول العام');
    }
    const payload = data as RemoteAuthPayload | null;
    if (!payload?.session_token || !payload.user) {
      throw new Error('تعذر بدء الجلسة');
    }
    setPortalSessionToken(payload.session_token);
    return hydrateUser(payload.user);
  },

  // ---------- AUTH ----------
  async login(username: string, password: string): Promise<PortalUser | null> {
    const cleanUser = username.trim();
    if (!cleanUser || !password) return null;

    if (supabase) {
      const { data, error } = await supabase.rpc('portal_login', {
        p_username: cleanUser,
        p_password: password,
      });
      if (error) {
        throw new Error('تعذر الاتصال بخدمة تسجيل الدخول');
      }
      if (!data) return null;
      const payload = data as RemoteAuthPayload;
      if (!payload.session_token || !payload.user) return null;
      setPortalSessionToken(payload.session_token);
      return hydrateUser(payload.user);
    }

    const store = await getLocalStore();
    const user = store.users.find((u) => u.username.toLowerCase() === cleanUser.toLowerCase());
    if (!user || !user.is_active) return null;
    const digest = await digestPassword(password, user.username);
    if (digest !== user.password_digest) return null;
    user.last_login_at = new Date().toISOString();
    user.updated_at = user.last_login_at;
    saveLocalStore(store);
    return stripDigest(user);
  },

  async logout(): Promise<void> {
    if (supabase) {
      try {
        await supabase.rpc('portal_logout');
      } catch {
        // Always clear client session token even if network call fails
      }
      setPortalSessionToken(null);
      setRemoteActivityLogs([]);
    }
  },

  async changePassword(
    userId: string,
    newPassword: string,
    options?: { currentPassword?: string; mustChangeAfter?: boolean }
  ): Promise<boolean> {
    if (newPassword.trim().length < 6) {
      throw new Error('كلمة المرور يجب أن لا تقل عن 6 أحرف');
    }

    if (supabase) {
      if (options?.mustChangeAfter === true) {
        const { data, error } = await supabase.rpc('admin_reset_user_password', {
          p_user_id: userId,
          p_new_password: newPassword,
          p_must_change: true,
        });
        if (error) {
          throw new Error(error.message || 'تعذر إعادة تعيين كلمة المرور');
        }
        return Boolean(data);
      }

      const { data, error } = await supabase.rpc('change_own_password', {
        p_new_password: newPassword,
        p_current_password: options?.currentPassword ?? null,
      });
      if (error) {
        throw new Error(error.message || 'تعذر تحديث كلمة المرور');
      }
      return Boolean(data);
    }

    const store = await getLocalStore();
    const user = store.users.find((u) => u.id === userId);
    if (!user) return false;
    if (options?.currentPassword !== undefined) {
      const currentDigest = await digestPassword(options.currentPassword, user.username);
      if (currentDigest !== user.password_digest) return false;
    }
    user.password_digest = await digestPassword(newPassword, user.username);
    user.must_change_password = options?.mustChangeAfter ?? false;
    user.updated_at = new Date().toISOString();
    saveLocalStore(store);
    return true;
  },

  // ---------- ACTIVITY LOG (CENTRALIZED IN SUPABASE) ----------
  async listActivityLogs(): Promise<ActivityLogEntry[]> {
    if (!supabase) return [];
    const { data, error } = await supabase
      .from('portal_activity_log')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(300);
    if (error) {
      return [];
    }
    const mapped: ActivityLogEntry[] = ((data ?? []) as RemoteActivityRow[]).map((row) => ({
      id: row.id,
      timestamp: row.created_at,
      category: row.category,
      action: row.action,
      actor_name: row.actor_name,
      actor_role: row.actor_role ?? undefined,
      summary: row.summary,
      details: row.details ?? undefined,
      inspection_code: row.inspection_code ?? undefined,
      plate_number: row.plate_number ?? undefined,
      captain_name: row.captain_name ?? undefined,
      captain_phone: row.captain_phone ?? undefined,
    }));
    setRemoteActivityLogs(mapped);
    return mapped;
  },

  // ---------- USERS (Super Admin / Authorized Accounts Manager) ----------
  async listUsers(): Promise<PortalUser[]> {
    if (supabase) {
      const { data, error } = await supabase.rpc('list_portal_users');
      if (error) throw new Error(error.message || 'تعذر تحميل قائمة الحسابات');
      return ((data ?? []) as PortalUser[]).map(hydrateUser);
    }
    const store = await getLocalStore();
    return [...store.users]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map(stripDigest);
  },

  async createUser(input: {
    username: string;
    display_name: string;
    role: UserRole;
    password: string;
    phone?: string;
    email?: string;
    linked_partner_id?: string | null;
    linked_partner_code?: string | null;
    must_change_password?: boolean;
    permissions?: UserPermissions;
  }): Promise<PortalUser> {
    if (supabase) {
      const basePayload = {
        p_username: input.username,
        p_display_name: input.display_name,
        p_role: input.role,
        p_password: input.password,
        p_phone: input.phone || null,
        p_email: input.email || null,
        p_linked_partner_id: input.linked_partner_id || null,
        p_linked_partner_code: input.linked_partner_code || null,
        p_must_change: input.must_change_password ?? true,
      };
      let { data, error } = await supabase.rpc('create_portal_user', {
        ...basePayload,
        p_permissions: input.permissions ?? {},
      });
      if (isRpcSignatureError(error)) {
        const retry = await supabase.rpc('create_portal_user', basePayload);
        data = retry.data;
        error = retry.error;
      }
      if (error) {
        if (error.message?.includes('duplicate') || error.code === '23505') {
          throw new Error('اسم المستخدم مستخدم بالفعل');
        }
        throw new Error('تعذر إنشاء الحساب');
      }
      const row = (Array.isArray(data) ? data[0] : data) as PortalUser;
      if (row && input.permissions) {
        saveStoredPermissionsForUser(row.id, input.permissions);
        if (!row.permissions || Object.keys(row.permissions).length === 0) {
          row.permissions = input.permissions;
        }
      }
      return hydrateUser(row);
    }

    const store = await getLocalStore();
    const uname = input.username.trim().toLowerCase();
    if (store.users.some((u) => u.username.toLowerCase() === uname)) {
      throw new Error('اسم المستخدم مستخدم بالفعل');
    }
    const now = new Date().toISOString();
    const id = makeUuid();
    if (input.permissions) {
      saveStoredPermissionsForUser(id, input.permissions);
    }
    const newUser: LocalUserRecord = {
      id,
      username: uname,
      display_name: input.display_name.trim(),
      role: input.role,
      password_digest: await digestPassword(input.password, uname),
      phone: input.phone?.trim() || null,
      email: input.email?.trim() || null,
      linked_partner_id: input.linked_partner_id || null,
      linked_partner_code: input.linked_partner_code || null,
      is_active: true,
      must_change_password: input.must_change_password ?? true,
      permissions: input.permissions,
      last_login_at: null,
      created_at: now,
      updated_at: now,
    };
    store.users.unshift(newUser);
    saveLocalStore(store);
    return stripDigest(newUser);
  },

  async updateUserMeta(
    userId: string,
    patch: Partial<{
      display_name: string;
      phone: string | null;
      email: string | null;
      is_active: boolean;
      linked_partner_id: string | null;
      linked_partner_code: string | null;
      permissions: UserPermissions;
    }>
  ): Promise<PortalUser> {
    if (patch.permissions) {
      saveStoredPermissionsForUser(userId, patch.permissions);
    }

    if (supabase) {
      const basePayload = {
        p_user_id: userId,
        p_display_name: patch.display_name ?? null,
        p_phone: 'phone' in patch ? (patch.phone ?? '') : null,
        p_email: 'email' in patch ? (patch.email ?? '') : null,
        p_is_active: patch.is_active ?? null,
        p_linked_partner_id: patch.linked_partner_id ?? null,
        p_linked_partner_code: patch.linked_partner_code ?? null,
      };
      let { data, error } = await supabase.rpc('update_portal_user_meta', {
        ...basePayload,
        p_permissions: patch.permissions ?? null,
      });
      if (isRpcSignatureError(error)) {
        const retry = await supabase.rpc('update_portal_user_meta', {
          ...basePayload,
          p_phone: patch.phone ?? null,
          p_email: patch.email ?? null,
        });
        data = retry.data;
        error = retry.error;
      }
      if (error) throw new Error('تعذر تحديث بيانات الحساب');
      const row = (Array.isArray(data) ? data[0] : data) as PortalUser;
      if (row && patch.permissions && (!row.permissions || Object.keys(row.permissions).length === 0)) {
        row.permissions = patch.permissions;
      }
      return hydrateUser(row);
    }

    const store = await getLocalStore();
    const user = store.users.find((u) => u.id === userId);
    if (!user) throw new Error('الحساب غير موجود');
    if (patch.display_name !== undefined) user.display_name = patch.display_name;
    if (patch.phone !== undefined) user.phone = patch.phone;
    if (patch.email !== undefined) user.email = patch.email;
    if (patch.is_active !== undefined) user.is_active = patch.is_active;
    if (patch.linked_partner_id !== undefined) user.linked_partner_id = patch.linked_partner_id;
    if (patch.linked_partner_code !== undefined) user.linked_partner_code = patch.linked_partner_code;
    if (patch.permissions !== undefined) user.permissions = patch.permissions;
    user.updated_at = new Date().toISOString();
    saveLocalStore(store);
    return stripDigest(user);
  },

  // ---------- PARTNERS ----------
  async listPartners(partnerIdFilter?: string | null): Promise<Partner[]> {
    if (supabase) {
      let query = supabase.from('partners').select('*').order('created_at', { ascending: false });
      if (partnerIdFilter) {
        query = query.eq('id', partnerIdFilter);
      }
      const { data, error } = await query;
      if (error) throw new Error('تعذر تحميل بيانات الشركاء');
      return (data ?? []) as Partner[];
    }
    const store = await getLocalStore();
    const list = partnerIdFilter
      ? store.partners.filter((p) => p.id === partnerIdFilter)
      : store.partners;
    return [...list].sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  async savePartner(input: PartnerUpsertInput): Promise<Partner> {
    if (supabase) {
      const payload = { ...input };
      delete payload.id;
      if (input.id) {
        const { data, error } = await supabase
          .from('partners')
          .update(payload)
          .eq('id', input.id)
          .select('*')
          .single();
        if (error) throw new Error('تعذر تحديث بيانات الشريك');
        return data as Partner;
      }
      const { data, error } = await supabase
        .from('partners')
        .insert(payload)
        .select('*')
        .single();
      if (error) {
        if (error.code === '23505') throw new Error('كود الشريك مسجل مسبقاً');
        throw new Error('تعذر إضافة الشريك');
      }
      return data as Partner;
    }

    const store = await getLocalStore();
    const now = new Date().toISOString();
    if (input.id) {
      const idx = store.partners.findIndex((p) => p.id === input.id);
      if (idx === -1) throw new Error('الشريك غير موجود');
      store.partners[idx] = {
        ...store.partners[idx],
        ...input,
        id: input.id,
        updated_at: now,
      };
      saveLocalStore(store);
      return store.partners[idx];
    }
    if (store.partners.some((p) => p.partner_code.toLowerCase() === input.partner_code.toLowerCase())) {
      throw new Error('كود الشريك مسجل مسبقاً');
    }
    const created: Partner = {
      ...input,
      id: makeUuid(),
      inspections_count: 0,
      created_at: now,
      updated_at: now,
    };
    store.partners.unshift(created);
    saveLocalStore(store);
    return created;
  },

  // ---------- BRANCHES ----------
  async listBranches(partnerIdFilter?: string | null): Promise<PartnerBranch[]> {
    if (supabase) {
      let query = supabase
        .from('partner_branches')
        .select('*')
        .order('created_at', { ascending: true });
      if (partnerIdFilter) query = query.eq('partner_id', partnerIdFilter);
      const { data, error } = await query;
      if (error) throw new Error('تعذر تحميل الفروع');
      return (data ?? []) as PartnerBranch[];
    }
    const store = await getLocalStore();
    return partnerIdFilter
      ? store.branches.filter((b) => b.partner_id === partnerIdFilter)
      : [...store.branches];
  },

  async saveBranch(input: BranchUpsertInput): Promise<PartnerBranch> {
    if (supabase) {
      const payload = { ...input };
      delete payload.id;
      if (input.id) {
        const { data, error } = await supabase
          .from('partner_branches')
          .update(payload)
          .eq('id', input.id)
          .select('*')
          .single();
        if (error) throw new Error('تعذر تحديث بيانات الفرع');
        return data as PartnerBranch;
      }
      const { data, error } = await supabase
        .from('partner_branches')
        .insert(payload)
        .select('*')
        .single();
      if (error) {
        if (error.code === '23505') throw new Error('كود الفرع مستخدم لدى هذا الشريك');
        throw new Error('تعذر إضافة الفرع');
      }
      return data as PartnerBranch;
    }

    const store = await getLocalStore();
    const now = new Date().toISOString();
    if (input.id) {
      const idx = store.branches.findIndex((b) => b.id === input.id);
      if (idx === -1) throw new Error('الفرع غير موجود');
      store.branches[idx] = { ...store.branches[idx], ...input, id: input.id, updated_at: now };
      saveLocalStore(store);
      return store.branches[idx];
    }
    const created: PartnerBranch = { ...input, id: makeUuid(), created_at: now, updated_at: now };
    store.branches.push(created);
    saveLocalStore(store);
    return created;
  },

  async deleteBranch(branchId: string): Promise<void> {
    if (supabase) {
      const { error } = await supabase.from('partner_branches').delete().eq('id', branchId);
      if (error) throw new Error('تعذر حذف الفرع');
      return;
    }
    const store = await getLocalStore();
    store.branches = store.branches.filter((b) => b.id !== branchId);
    saveLocalStore(store);
  },

  // ---------- PARTNER STAFF ----------
  async listStaff(partnerIdFilter?: string | null): Promise<PartnerStaff[]> {
    if (supabase) {
      let query = supabase
        .from('partner_staff')
        .select('*')
        .order('created_at', { ascending: true });
      if (partnerIdFilter) query = query.eq('partner_id', partnerIdFilter);
      const { data, error } = await query;
      if (error) throw new Error('تعذر تحميل قائمة موظفي الشريك');
      return (data ?? []) as PartnerStaff[];
    }
    const store = await getLocalStore();
    return partnerIdFilter
      ? store.staff.filter((s) => s.partner_id === partnerIdFilter)
      : [...store.staff];
  },

  async saveStaff(input: StaffUpsertInput): Promise<PartnerStaff> {
    if (supabase) {
      const payload = { ...input };
      delete payload.id;
      if (input.id) {
        const { data, error } = await supabase
          .from('partner_staff')
          .update(payload)
          .eq('id', input.id)
          .select('*')
          .single();
        if (error) throw new Error('تعذر تحديث بيانات الموظف');
        return data as PartnerStaff;
      }
      const { data, error } = await supabase
        .from('partner_staff')
        .insert(payload)
        .select('*')
        .single();
      if (error) throw new Error('تعذر إضافة الموظف');
      return data as PartnerStaff;
    }

    const store = await getLocalStore();
    const now = new Date().toISOString();
    if (input.id) {
      const idx = store.staff.findIndex((s) => s.id === input.id);
      if (idx === -1) throw new Error('الموظف غير موجود');
      store.staff[idx] = { ...store.staff[idx], ...input, id: input.id, updated_at: now };
      saveLocalStore(store);
      return store.staff[idx];
    }
    const created: PartnerStaff = { ...input, id: makeUuid(), created_at: now, updated_at: now };
    store.staff.push(created);
    saveLocalStore(store);
    return created;
  },

  async deleteStaff(staffId: string): Promise<void> {
    if (supabase) {
      const { error } = await supabase.from('partner_staff').delete().eq('id', staffId);
      if (error) throw new Error('تعذر حذف الموظف');
      return;
    }
    const store = await getLocalStore();
    store.staff = store.staff.filter((s) => s.id !== staffId);
    saveLocalStore(store);
  },

  // ---------- INSPECTIONS ----------
  async listInspections(partnerIdFilter?: string | null): Promise<VehicleInspection[]> {
    if (supabase) {
      let query = supabase
        .from('vehicle_inspections')
        .select('*')
        .order('created_at', { ascending: false });
      if (partnerIdFilter) query = query.eq('partner_id', partnerIdFilter);
      const { data, error } = await query;
      if (error) throw new Error('تعذر تحميل كشوفات الفحص');
      return ((data ?? []) as VehicleInspection[]).map(hydrateInspection);
    }
    const store = await getLocalStore();
    const rows = partnerIdFilter
      ? store.inspections.filter((i) => i.partner_id === partnerIdFilter)
      : store.inspections;
    return [...rows]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map(hydrateInspection);
  },

  async submitInspection(input: CreateInspectionInput): Promise<VehicleInspection> {
    if (supabase) {
      const { data: codeData, error: codeError } = await supabase.rpc('generate_inspection_code');
      const now = new Date();
      const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
      const randomSeq = String(Math.floor(1000 + Math.random() * 9000));
      const inspectionCode =
        !codeError && typeof codeData === 'string' && codeData
          ? codeData
          : `INSP-${ym}-${randomSeq}`;

      const uploadedPhotos: InspectionPhotoItem[] = [];
      const uploadedPaths: string[] = [];
      const cleanupUploadedPhotos = async () => {
        if (!supabase || uploadedPaths.length === 0) return;
        try {
          await supabase.storage.from(STORAGE_BUCKET).remove(uploadedPaths);
        } catch {
          // Best-effort cleanup only
        }
      };

      try {
        for (const draft of input.photos) {
          const path = `${input.partner_id}/${inspectionCode}/${draft.slot}-${Date.now()}.jpg`;
          const { error: uploadError } = await supabase.storage
            .from(STORAGE_BUCKET)
            .upload(path, draft.blob, {
              contentType: 'image/jpeg',
              upsert: false,
            });
          if (uploadError) {
            throw new Error(`تعذر رفع صورة "${draft.label}"`);
          }
          uploadedPaths.push(path);
          const { data: urlData } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
          uploadedPhotos.push({
            slot: draft.slot,
            label: draft.label,
            url: urlData.publicUrl,
            path,
            size_kb: draft.sizeKb,
          });
        }

        const baseRow = {
          inspection_code: inspectionCode,
          partner_id: input.partner_id,
          branch_id: input.branch_id,
          submitted_by_user_id: input.submitted_by_user_id,
          submitted_by_name: input.submitted_by_name,
          captain_name: input.captain_name.trim(),
          captain_phone: input.captain_phone.trim(),
          captain_national_id: input.captain_national_id?.trim() || null,
          plate_number: input.plate_number.trim(),
          vehicle_make: input.vehicle_make.trim(),
          vehicle_model: input.vehicle_model.trim(),
          vehicle_year: input.vehicle_year,
          vehicle_color: input.vehicle_color.trim(),
          odometer_km: input.odometer_km,
          vehicle_category: input.vehicle_category,
          photos: uploadedPhotos,
          verdict: input.verdict,
          technician_notes: input.technician_notes?.trim() || null,
          admin_review_status: 'pending' as const,
        };

        let { data, error } = await supabase
          .from('vehicle_inspections')
          .insert({
            ...baseRow,
            checks: serializeChecksPayload(input.checks),
            center_work: input.center_work ?? null,
          })
          .select('*')
          .single();

        if (isMissingColumnError(error)) {
          const retry = await supabase
            .from('vehicle_inspections')
            .insert({
              ...baseRow,
              checks: serializeChecksPayload(input.checks, input.center_work),
            })
            .select('*')
            .single();
          data = retry.data;
          error = retry.error;
        }

        if (error) {
          throw new Error('تعذر إرسال كشف الفحص');
        }
        return hydrateInspection(data as VehicleInspection);
      } catch (err) {
        await cleanupUploadedPhotos();
        throw err instanceof Error ? err : new Error('تعذر إرسال كشف الفحص');
      }
    }

    const store = await getLocalStore();
    const now = new Date().toISOString();
    const inspectionCode = generateLocalInspectionCode(store.inspections);
    const photos: InspectionPhotoItem[] = input.photos.map((p) => ({
      slot: p.slot,
      label: p.label,
      url: p.dataUrl,
      size_kb: p.sizeKb,
    }));

    const created: VehicleInspection = {
      id: makeUuid(),
      inspection_code: inspectionCode,
      partner_id: input.partner_id,
      branch_id: input.branch_id,
      submitted_by_user_id: input.submitted_by_user_id,
      submitted_by_name: input.submitted_by_name,
      captain_name: input.captain_name.trim(),
      captain_phone: input.captain_phone.trim(),
      captain_national_id: input.captain_national_id?.trim() || null,
      plate_number: input.plate_number.trim(),
      vehicle_make: input.vehicle_make.trim(),
      vehicle_model: input.vehicle_model.trim(),
      vehicle_year: input.vehicle_year,
      vehicle_color: input.vehicle_color.trim(),
      odometer_km: input.odometer_km,
      vehicle_category: input.vehicle_category,
      checks: [...input.checks],
      photos,
      verdict: input.verdict,
      technician_notes: input.technician_notes?.trim() || null,
      center_work: input.center_work ?? null,
      admin_review_status: 'pending',
      admin_review_note: null,
      reviewed_by: null,
      reviewed_at: null,
      created_at: now,
      updated_at: now,
    };

    store.inspections.unshift(created);
    const partner = store.partners.find((p) => p.id === input.partner_id);
    if (partner) {
      partner.inspections_count = store.inspections.filter((i) => i.partner_id === partner.id).length;
    }
    saveLocalStore(store);
    return hydrateInspection(created);
  },

  async passPreliminaryInspection(
    inspectionId: string,
    note: string,
    reviewerName: string
  ): Promise<VehicleInspection> {
    const cleanNote = note.trim();
    const now = new Date().toISOString();

    if (supabase) {
      let { data, error } = await supabase
        .from('vehicle_inspections')
        .update({
          preliminary_status: 'passed',
          preliminary_by: reviewerName,
          preliminary_at: now,
          preliminary_note: cleanNote || null,
          updated_at: now,
        })
        .eq('id', inspectionId)
        .select('*')
        .single();

      if (isMissingColumnError(error)) {
        const { data: existing, error: fetchError } = await supabase
          .from('vehicle_inspections')
          .select('*')
          .eq('id', inspectionId)
          .single();
        if (fetchError || !existing) throw new Error('الكشف غير موجود');

        const hydrated = hydrateInspection(existing as VehicleInspection);
        const nextChecks = serializeChecksPayload(hydrated.checks, hydrated.center_work, {
          preliminary_status: 'passed',
          preliminary_by: reviewerName,
          preliminary_at: now,
          preliminary_note: cleanNote || null,
        });

        const retry = await supabase
          .from('vehicle_inspections')
          .update({
            checks: nextChecks,
            updated_at: now,
          })
          .eq('id', inspectionId)
          .select('*')
          .single();
        data = retry.data;
        error = retry.error;
      }

      if (error || !data) throw new Error('تعذر حفظ قرار التمرير المبدئي');
      return hydrateInspection(data as VehicleInspection);
    }

    const store = await getLocalStore();
    const row = store.inspections.find((i) => i.id === inspectionId);
    if (!row) throw new Error('الكشف غير موجود');
    row.preliminary_status = 'passed';
    row.preliminary_by = reviewerName;
    row.preliminary_at = now;
    row.preliminary_note = cleanNote || null;
    row.updated_at = now;
    saveLocalStore(store);
    return hydrateInspection(row);
  },

  async reviewInspection(
    inspectionId: string,
    status: Exclude<AdminReviewStatus, 'pending'>,
    note: string,
    reviewerName: string
  ): Promise<VehicleInspection> {
    const cleanNote = note.trim();
    const now = new Date().toISOString();

    if (supabase) {
      const { data, error } = await supabase
        .from('vehicle_inspections')
        .update({
          admin_review_status: status,
          admin_review_note: cleanNote || null,
          reviewed_by: reviewerName,
          reviewed_at: now,
        })
        .eq('id', inspectionId)
        .select('*')
        .single();
      if (error) throw new Error('تعذر حفظ قرار المراجعة');
      return hydrateInspection(data as VehicleInspection);
    }

    const store = await getLocalStore();
    const row = store.inspections.find((i) => i.id === inspectionId);
    if (!row) throw new Error('الكشف غير موجود');
    row.admin_review_status = status;
    row.admin_review_note = cleanNote || null;
    row.reviewed_by = reviewerName;
    row.reviewed_at = now;
    row.updated_at = now;
    saveLocalStore(store);
    return hydrateInspection(row);
  },

  // ---------- ADVERTISING PARTNERS ----------
  async listAdPartners(): Promise<AdvertisingPartner[]> {
    if (supabase) {
      const { data, error } = await supabase.from('advertising_partners').select('*');
      if (error) throw new Error('تعذر تحميل شركاء الإعلان والترويج');
      return (data ?? []) as AdvertisingPartner[];
    }
    const store = await getLocalStore();
    return [...store.advertisingPartners];
  },

  async saveAdPartner(input: AdPartnerUpsertInput): Promise<AdvertisingPartner> {
    if (supabase) {
      const payload = { ...input };
      delete payload.id;
      if (input.id) {
        const { data, error } = await supabase
          .from('advertising_partners')
          .update(payload)
          .eq('id', input.id)
          .select('*')
          .single();
        if (error) throw new Error('تعذر تحديث بيانات شريك الترويج');
        return data as AdvertisingPartner;
      }
      const { data, error } = await supabase
        .from('advertising_partners')
        .insert(payload)
        .select('*')
        .single();
      if (error) throw new Error('تعذر إضافة شريك الترويج');
      return data as AdvertisingPartner;
    }

    const store = await getLocalStore();
    if (input.id) {
      const idx = store.advertisingPartners.findIndex((a) => a.id === input.id);
      if (idx === -1) throw new Error('السجل غير موجود');
      store.advertisingPartners[idx] = { ...input, id: input.id };
      saveLocalStore(store);
      return store.advertisingPartners[idx];
    }
    const created: AdvertisingPartner = { ...input, id: makeUuid() };
    store.advertisingPartners.push(created);
    saveLocalStore(store);
    return created;
  },

  async deleteAdPartner(id: string): Promise<void> {
    if (supabase) {
      const { error } = await supabase.from('advertising_partners').delete().eq('id', id);
      if (error) throw new Error('تعذر حذف السجل — ربما يوجد اتفاقات مرتبطة بهذا الشريك');
      return;
    }
    const store = await getLocalStore();
    if (store.partnerAgreements.some((a) => a.ad_partner_id === id)) {
      throw new Error('تعذر حذف السجل — يوجد اتفاقات مرتبطة بهذا الشريك');
    }
    store.advertisingPartners = store.advertisingPartners.filter((a) => a.id !== id);
    saveLocalStore(store);
  },

  // ---------- PARTNER AGREEMENTS ----------
  async listAgreements(): Promise<PartnerAgreement[]> {
    if (supabase) {
      const { data, error } = await supabase
        .from('partner_agreements')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message || 'تعذر تحميل اتفاقات الشركاء');
      return (data ?? []).map((row) => hydrateAgreement(row as Record<string, unknown>));
    }
    const store = await getLocalStore();
    return [...store.partnerAgreements].sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  async saveAgreement(
    input: AgreementUpsertInput,
    actor?: { id: string; name: string }
  ): Promise<PartnerAgreement> {
    const cleanTitle = input.title.trim();
    if (!cleanTitle) throw new Error('عنوان الاتفاق مطلوب');
    if (input.status !== 'draft' && !input.signed_on) {
      throw new Error('تاريخ التوقيع إلزامي عند تفعيل الاتفاق أو إغلاقه');
    }

    const isCoupons = input.kind === 'coupons';
    const payload = {
      ad_partner_id: input.ad_partner_id,
      kind: input.kind,
      title: cleanTitle,
      status: input.status,
      signed_on: input.signed_on || null,
      paid_amount: isCoupons ? input.paid_amount : null,
      operating_fee: isCoupons ? input.operating_fee : null,
      coupon_value: isCoupons ? input.coupon_value : null,
      coupons_total: isCoupons ? input.coupons_total : null,
      terms_notes: input.terms_notes?.trim() || null,
    };

    if (isCoupons) {
      if (
        payload.paid_amount == null ||
        payload.paid_amount <= 0 ||
        payload.operating_fee == null ||
        payload.operating_fee < 0 ||
        payload.operating_fee > payload.paid_amount ||
        payload.coupon_value == null ||
        payload.coupon_value <= 0 ||
        payload.coupons_total == null ||
        payload.coupons_total <= 0
      ) {
        throw new Error('تحقق من الحقول المالية للكوبونات (المدفوع > 0، الرسم <= المدفوع، القيمة والعدد > 0)');
      }
    }

    if (supabase) {
      if (input.id) {
        const { data, error } = await supabase
          .from('partner_agreements')
          .update(payload)
          .eq('id', input.id)
          .select('*')
          .single();
        if (error) throw new Error(error.message || 'تعذر تحديث الاتفاق');
        return hydrateAgreement(data as Record<string, unknown>);
      }
      const { data, error } = await supabase
        .from('partner_agreements')
        .insert({
          ...payload,
          agreement_code: 'PENDING',
          created_by_name: actor?.name || 'الإدارة',
        })
        .select('*')
        .single();
      if (error) throw new Error(error.message || 'تعذر إنشاء الاتفاق');
      return hydrateAgreement(data as Record<string, unknown>);
    }

    const store = await getLocalStore();
    const now = new Date().toISOString();
    if (input.id) {
      const idx = store.partnerAgreements.findIndex((a) => a.id === input.id);
      if (idx === -1) throw new Error('الاتفاق غير موجود');
      const existing = store.partnerAgreements[idx];
      const hasReports = store.agreementUsageReports.some((r) => r.agreement_id === existing.id);
      if (
        hasReports &&
        (payload.kind !== existing.kind ||
          payload.ad_partner_id !== existing.ad_partner_id ||
          payload.coupon_value !== existing.coupon_value ||
          payload.coupons_total !== existing.coupons_total)
      ) {
        throw new Error('لا يمكن تعديل نوع الاتفاق أو الشريك أو قيمة وعدد الكوبونات بعد تسجيل تقارير استهلاك');
      }
      const updated: PartnerAgreement = {
        ...existing,
        ...payload,
        updated_at: now,
      };
      store.partnerAgreements[idx] = updated;
      saveLocalStore(store);
      return updated;
    }

    const created: PartnerAgreement = {
      id: makeUuid(),
      agreement_code: generateLocalAgreementCode(store.partnerAgreements),
      ...payload,
      created_by: actor?.id ?? null,
      created_by_name: actor?.name || 'الإدارة',
      created_at: now,
      updated_at: now,
    };
    store.partnerAgreements.unshift(created);
    saveLocalStore(store);
    return created;
  },

  async updateAgreementStatus(
    id: string,
    status: AgreementStatus,
    signedOn: string | null
  ): Promise<PartnerAgreement> {
    if (status !== 'draft' && !signedOn) {
      throw new Error('تاريخ التوقيع إلزامي عند تفعيل الاتفاق أو إغلاقه');
    }
    if (supabase) {
      const { data, error } = await supabase
        .from('partner_agreements')
        .update({ status, signed_on: signedOn || null })
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw new Error(error.message || 'تعذر تحديث حالة الاتفاق');
      return hydrateAgreement(data as Record<string, unknown>);
    }
    const store = await getLocalStore();
    const row = store.partnerAgreements.find((a) => a.id === id);
    if (!row) throw new Error('الاتفاق غير موجود');
    row.status = status;
    row.signed_on = signedOn || row.signed_on;
    row.updated_at = new Date().toISOString();
    saveLocalStore(store);
    return { ...row };
  },

  async deleteAgreement(id: string): Promise<void> {
    if (supabase) {
      const { error } = await supabase.from('partner_agreements').delete().eq('id', id);
      if (error) throw new Error(error.message || 'تعذر حذف الاتفاق');
      return;
    }
    const store = await getLocalStore();
    const row = store.partnerAgreements.find((a) => a.id === id);
    if (!row) return;
    if (row.status !== 'draft') {
      throw new Error('لا يمكن حذف إلا الاتفاقات في حالة مسودة فقط');
    }
    if (store.agreementUsageReports.some((r) => r.agreement_id === id)) {
      throw new Error('لا يمكن حذف اتفاق مرتبط بتقارير استهلاك');
    }
    store.partnerAgreements = store.partnerAgreements.filter((a) => a.id !== id);
    store.agreementFollowups = store.agreementFollowups.filter((f) => f.agreement_id !== id);
    saveLocalStore(store);
  },

  // ---------- AGREEMENT USAGE REPORTS ----------
  async listUsageReports(): Promise<AgreementUsageReport[]> {
    if (supabase) {
      const { data, error } = await supabase
        .from('agreement_usage_reports')
        .select('*')
        .order('reported_on', { ascending: false });
      if (error) throw new Error(error.message || 'تعذر تحميل تقارير الاستهلاك');
      return (data ?? []) as AgreementUsageReport[];
    }
    const store = await getLocalStore();
    return [...store.agreementUsageReports].sort((a, b) =>
      b.reported_on.localeCompare(a.reported_on)
    );
  },

  async addUsageReport(
    input: UsageReportCreateInput,
    actor?: { id: string; name: string }
  ): Promise<AgreementUsageReport> {
    if (supabase) {
      const { data, error } = await supabase
        .from('agreement_usage_reports')
        .insert({
          agreement_id: input.agreement_id,
          reported_on: input.reported_on,
          used_count: input.used_count,
          note: input.note?.trim() || null,
          created_by_name: actor?.name || 'الإدارة',
        })
        .select('*')
        .single();
      if (error) throw new Error(error.message || 'تعذر تسجيل التقرير');
      return data as AgreementUsageReport;
    }

    const store = await getLocalStore();
    const agr = store.partnerAgreements.find((a) => a.id === input.agreement_id);
    if (!agr) throw new Error('الاتفاق المحدد غير موجود');
    if (agr.kind === 'general') throw new Error('الاتفاقات العامة لا تقبل تقارير استهلاك رقمية');
    if (agr.status !== 'active') throw new Error('لا يمكن تسجيل تقرير إلا لاتفاق نشط');
    if (input.reported_on > getCairoTodayIso()) {
      throw new Error('تاريخ التقرير لا يمكن أن يكون في المستقبل');
    }
    const reports = store.agreementUsageReports
      .filter((r) => r.agreement_id === input.agreement_id)
      .sort((a, b) => b.reported_on.localeCompare(a.reported_on));
    if (reports.length > 0) {
      const latest = reports[0];
      if (input.reported_on <= latest.reported_on) {
        throw new Error(`يجب أن يكون تاريخ التقرير أحدث من آخر تقرير مسجّل (${latest.reported_on})`);
      }
      if (input.used_count < latest.used_count) {
        throw new Error(`العدد التراكمي لا يمكن أن يقل عن التقرير السابق (${latest.used_count})`);
      }
    }
    if (agr.kind === 'coupons' && agr.coupons_total != null && input.used_count > agr.coupons_total) {
      throw new Error(`العدد المستخدم يتجاوز إجمالي الكوبونات المتفق عليها (${agr.coupons_total})`);
    }
    const created: AgreementUsageReport = {
      id: makeUuid(),
      agreement_id: input.agreement_id,
      reported_on: input.reported_on,
      used_count: input.used_count,
      note: input.note?.trim() || null,
      created_by: actor?.id ?? null,
      created_by_name: actor?.name || 'الإدارة',
      created_at: new Date().toISOString(),
    };
    store.agreementUsageReports.push(created);
    saveLocalStore(store);
    return created;
  },

  async deleteLastUsageReport(reportId: string, agreementId: string): Promise<void> {
    if (supabase) {
      const { error } = await supabase
        .from('agreement_usage_reports')
        .delete()
        .eq('id', reportId);
      if (error) throw new Error(error.message || 'تعذر حذف التقرير');
      return;
    }
    const store = await getLocalStore();
    const reports = store.agreementUsageReports
      .filter((r) => r.agreement_id === agreementId)
      .sort((a, b) => b.reported_on.localeCompare(a.reported_on));
    if (reports.length === 0 || reports[0].id !== reportId) {
      throw new Error('مسموح بحذف آخر تقرير استهلاك فقط لتصحيح الخطأ');
    }
    store.agreementUsageReports = store.agreementUsageReports.filter((r) => r.id !== reportId);
    saveLocalStore(store);
  },

  // ---------- AGREEMENT FOLLOWUPS (PRIVATE) ----------
  async listFollowups(): Promise<AgreementFollowup[]> {
    if (supabase) {
      const { data, error } = await supabase.from('agreement_followups').select('*');
      if (error) throw new Error(error.message || 'تعذر تحميل مواعيد المتابعة');
      return (data ?? []) as AgreementFollowup[];
    }
    const store = await getLocalStore();
    return [...store.agreementFollowups];
  },

  async saveFollowup(input: FollowupUpsertInput): Promise<AgreementFollowup> {
    const cleanNote = input.private_note?.trim() || null;
    const cleanDate = input.next_followup_on || null;
    if (supabase) {
      const { data, error } = await supabase
        .from('agreement_followups')
        .upsert(
          {
            agreement_id: input.agreement_id,
            next_followup_on: cleanDate,
            private_note: cleanNote,
          },
          { onConflict: 'agreement_id' }
        )
        .select('*')
        .single();
      if (error) throw new Error(error.message || 'تعذر حفظ المتابعة');
      return data as AgreementFollowup;
    }
    const store = await getLocalStore();
    const now = new Date().toISOString();
    const idx = store.agreementFollowups.findIndex((f) => f.agreement_id === input.agreement_id);
    const updated: AgreementFollowup = {
      agreement_id: input.agreement_id,
      next_followup_on: cleanDate,
      private_note: cleanNote,
      updated_at: now,
    };
    if (idx === -1) store.agreementFollowups.push(updated);
    else store.agreementFollowups[idx] = updated;
    saveLocalStore(store);
    return updated;
  },
};
