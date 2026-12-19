import { isSupabaseConfigured, STORAGE_BUCKET, supabase } from './supabase.ts';
import {
  createInitialLocalStore,
  digestPassword,
  type LocalPreviewStore,
  type LocalUserRecord,
} from './seedData.ts';
import type {
  AdminReviewStatus,
  AdvertisingPartner,
  CenterWorkReport,
  InspectionCheckItem,
  InspectionPhotoItem,
  InspectionVerdict,
  Partner,
  PartnerBranch,
  PartnerStaff,
  PortalUser,
  UserRole,
  VehicleCategory,
  VehicleInspection,
} from '../types/portal.ts';

const CENTER_WORK_META_KEY = '__center_work';

interface PersistedCenterWorkEnvelope {
  key: typeof CENTER_WORK_META_KEY;
  label: string;
  status: 'pass';
  note: string;
  center_work: CenterWorkReport;
}

function serializeChecksPayload(
  checks: InspectionCheckItem[],
  centerWork?: CenterWorkReport | null
): Array<InspectionCheckItem | PersistedCenterWorkEnvelope> {
  const cleanChecks = checks.filter((c) => (c.key as string) !== CENTER_WORK_META_KEY);
  if (!centerWork) return cleanChecks;
  return [
    ...cleanChecks,
    {
      key: CENTER_WORK_META_KEY,
      label: 'خدمات المركز والفاتورة',
      status: 'pass',
      note: '',
      center_work: centerWork,
    },
  ];
}

function hydrateInspection(raw: VehicleInspection): VehicleInspection {
  const rawChecks = Array.isArray(raw.checks) ? raw.checks : [];
  let extractedCenterWork: CenterWorkReport | null = raw.center_work ?? null;
  const cleanChecks: InspectionCheckItem[] = [];

  for (const item of rawChecks) {
    if ((item.key as string) === CENTER_WORK_META_KEY) {
      const maybeEnvelope = item as unknown as Partial<PersistedCenterWorkEnvelope>;
      if (!extractedCenterWork && maybeEnvelope.center_work) {
        extractedCenterWork = maybeEnvelope.center_work;
      }
      continue;
    }
    cleanChecks.push(item);
  }

  return {
    ...raw,
    checks: cleanChecks,
    center_work: extractedCenterWork,
  };
}

const LOCAL_STORE_KEY = '4b_partners_portal_preview_v1';

let storePromise: Promise<LocalPreviewStore> | null = null;

function stripDigest(record: LocalUserRecord): PortalUser {
  const { password_digest: _omit, ...publicUser } = record;
  return publicUser;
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

export const portalService = {
  isRemote: isSupabaseConfigured,

  // ---------- AUTH ----------
  async login(username: string, password: string): Promise<PortalUser | null> {
    const cleanUser = username.trim();
    if (!cleanUser || !password) return null;

    if (supabase) {
      const { data, error } = await supabase.rpc('verify_portal_login', {
        p_username: cleanUser,
        p_password: password,
      });
      if (error) {
        throw new Error('تعذر الاتصال بخدمة تسجيل الدخول');
      }
      const row = Array.isArray(data) ? data[0] : data;
      return row ? (row as PortalUser) : null;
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

  async changePassword(
    userId: string,
    newPassword: string,
    options?: { currentPassword?: string; mustChangeAfter?: boolean }
  ): Promise<boolean> {
    if (newPassword.trim().length < 6) {
      throw new Error('كلمة المرور يجب أن لا تقل عن 6 أحرف');
    }

    if (supabase) {
      const { data, error } = await supabase.rpc('set_portal_user_password', {
        p_user_id: userId,
        p_new_password: newPassword,
        p_current_password: options?.currentPassword ?? null,
        p_must_change: options?.mustChangeAfter ?? false,
      });
      if (error) {
        throw new Error('تعذر تحديث كلمة المرور');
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

  // ---------- USERS (Super Admin) ----------
  async listUsers(): Promise<PortalUser[]> {
    if (supabase) {
      const { data, error } = await supabase
        .from('portal_users_public')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw new Error('تعذر تحميل قائمة الحسابات');
      return (data ?? []) as PortalUser[];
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
  }): Promise<PortalUser> {
    if (supabase) {
      const { data, error } = await supabase.rpc('create_portal_user', {
        p_username: input.username,
        p_display_name: input.display_name,
        p_role: input.role,
        p_password: input.password,
        p_phone: input.phone || null,
        p_email: input.email || null,
        p_linked_partner_id: input.linked_partner_id || null,
        p_linked_partner_code: input.linked_partner_code || null,
        p_must_change: input.must_change_password ?? true,
      });
      if (error) {
        if (error.message?.includes('duplicate') || error.code === '23505') {
          throw new Error('اسم المستخدم مستخدم بالفعل');
        }
        throw new Error('تعذر إنشاء الحساب');
      }
      const row = Array.isArray(data) ? data[0] : data;
      return row as PortalUser;
    }

    const store = await getLocalStore();
    const uname = input.username.trim().toLowerCase();
    if (store.users.some((u) => u.username.toLowerCase() === uname)) {
      throw new Error('اسم المستخدم مستخدم بالفعل');
    }
    const now = new Date().toISOString();
    const newUser: LocalUserRecord = {
      id: makeUuid(),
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
    }>
  ): Promise<PortalUser> {
    if (supabase) {
      const { data, error } = await supabase.rpc('update_portal_user_meta', {
        p_user_id: userId,
        p_display_name: patch.display_name ?? null,
        p_phone: patch.phone ?? null,
        p_email: patch.email ?? null,
        p_is_active: patch.is_active ?? null,
        p_linked_partner_id: patch.linked_partner_id ?? null,
        p_linked_partner_code: patch.linked_partner_code ?? null,
      });
      if (error) throw new Error('تعذر تحديث بيانات الحساب');
      const row = Array.isArray(data) ? data[0] : data;
      return row as PortalUser;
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
        const { data: urlData } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
        uploadedPhotos.push({
          slot: draft.slot,
          label: draft.label,
          url: urlData.publicUrl,
          path,
          size_kb: draft.sizeKb,
        });
      }

      const { data, error } = await supabase
        .from('vehicle_inspections')
        .insert({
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
          checks: serializeChecksPayload(input.checks, input.center_work),
          photos: uploadedPhotos,
          verdict: input.verdict,
          technician_notes: input.technician_notes?.trim() || null,
          admin_review_status: 'pending',
        })
        .select('*')
        .single();

      if (error) throw new Error('تعذر إرسال كشف الفحص');
      return hydrateInspection(data as VehicleInspection);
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
      if (error) throw new Error('تعذر حذف السجل');
      return;
    }
    const store = await getLocalStore();
    store.advertisingPartners = store.advertisingPartners.filter((a) => a.id !== id);
    saveLocalStore(store);
  },
};
