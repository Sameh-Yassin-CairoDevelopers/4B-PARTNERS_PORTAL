-- =============================================================================
-- بوابة شركاء 4B — قاعدة بيانات مستقلة ومؤمّنة بالكامل (Supabase / PostgreSQL)
-- الجهة: شركة مشاوير للمنصات الرقمية — تطبيق 4B (القاهرة)
--
-- تحذير: هذا الملف يبني القاعدة من الصفر (يهدم الجداول القديمة ثم يعيد إنشاءها
-- بنظام جلسات وحماية صلاحيات فعلي على مستوى الخادم).
-- يحتفظ فقط ببيانات الشركاء التجريبية كأمثلة بدون أي حسابات أو كلمات مرور ثابتة.
-- عند أول تشغيل للتطبيق بعد تنفيذ هذا الملف، ستظهر شاشة "إعداد المسؤول العام
-- لأول مرة" لتسجيل أول حساب مسؤول بكلمة مرور يختارها المالك وتُقفل تلقائياً بعدها.
-- =============================================================================

-- 0) تفعيل الإضافة المطلوبة للتشفير وتوليد الرموز العشوائية
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1) هدم البنية القديمة بالكامل
DROP VIEW IF EXISTS public.portal_users_public CASCADE;

DROP FUNCTION IF EXISTS public.verify_portal_login(text, text) CASCADE;
DROP FUNCTION IF EXISTS public.set_portal_user_password(uuid, text, text, boolean) CASCADE;
DROP FUNCTION IF EXISTS public.create_portal_user(text, text, text, text, text, text, uuid, text, boolean) CASCADE;
DROP FUNCTION IF EXISTS public.create_portal_user(text, text, text, text, text, text, uuid, text, boolean, jsonb) CASCADE;
DROP FUNCTION IF EXISTS public.update_portal_user_meta(uuid, text, text, text, boolean, uuid, text) CASCADE;
DROP FUNCTION IF EXISTS public.update_portal_user_meta(uuid, text, text, text, boolean, uuid, text, jsonb) CASCADE;
DROP FUNCTION IF EXISTS public.is_portal_initialized() CASCADE;
DROP FUNCTION IF EXISTS public.bootstrap_portal_admin(text, text, text, text, text) CASCADE;
DROP FUNCTION IF EXISTS public.portal_login(text, text) CASCADE;
DROP FUNCTION IF EXISTS public.portal_logout() CASCADE;
DROP FUNCTION IF EXISTS public.change_own_password(text, text) CASCADE;
DROP FUNCTION IF EXISTS public.admin_reset_user_password(uuid, text, boolean) CASCADE;
DROP FUNCTION IF EXISTS public.list_portal_users() CASCADE;
DROP FUNCTION IF EXISTS public.log_portal_activity(text, text, text, text, text, text, text, text) CASCADE;
DROP FUNCTION IF EXISTS public.generate_inspection_code() CASCADE;
DROP FUNCTION IF EXISTS public.current_portal_token() CASCADE;
DROP FUNCTION IF EXISTS public.current_portal_user() CASCADE;
DROP FUNCTION IF EXISTS public.portal_has_perm(text) CASCADE;
DROP FUNCTION IF EXISTS public.is_portal_staff() CASCADE;
DROP FUNCTION IF EXISTS public.sync_partner_inspections_count() CASCADE;
DROP FUNCTION IF EXISTS public.enforce_inspection_insert_auth() CASCADE;
DROP FUNCTION IF EXISTS public.enforce_inspection_update_auth() CASCADE;
DROP FUNCTION IF EXISTS public.handle_updated_at() CASCADE;

DROP TABLE IF EXISTS public.coupon_campaigns CASCADE;
DROP TABLE IF EXISTS public.portal_activity_log CASCADE;
DROP TABLE IF EXISTS public.portal_sessions CASCADE;
DROP TABLE IF EXISTS public.vehicle_inspections CASCADE;
DROP TABLE IF EXISTS public.portal_users CASCADE;
DROP TABLE IF EXISTS public.partner_staff CASCADE;
DROP TABLE IF EXISTS public.partner_branches CASCADE;
DROP TABLE IF EXISTS public.advertising_partners CASCADE;
DROP TABLE IF EXISTS public.partners CASCADE;

-- =============================================================================
-- 2) الدوال المساعدة الأساسية
-- =============================================================================
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- =============================================================================
-- 3) الجداول (7 جداول تشغيلية + جدول جلسات داخلي محجوب تماماً)
-- =============================================================================

-- 1. جدول الشركاء الميدانيين (partners)
CREATE TABLE public.partners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_code text NOT NULL UNIQUE,
  name_ar text NOT NULL,
  name_en text,
  category text NOT NULL CHECK (
    category IN ('مغاسل وورش', 'مراكز صيانة', 'علامات تجارية', 'مؤسسات وأساطيل')
  ),
  tier text NOT NULL DEFAULT 'قياسي' CHECK (
    tier IN ('قياسي', 'فضي', 'ذهبي', 'بلاتيني')
  ),
  status text NOT NULL DEFAULT 'نشط' CHECK (
    status IN ('نشط', 'معلق', 'منتهي')
  ),
  contract_start_date date,
  contract_end_date date,
  agreement_summary text,
  owner_name text,
  owner_phone text,
  owner_email text,
  ops_contact_name text,
  ops_contact_phone text,
  finance_contact_name text,
  finance_contact_phone text,
  commercial_registration text,
  tax_card_number text,
  services_offered text,
  working_hours text,
  internal_account_manager text,
  inspections_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. جدول فروع الشركاء (partner_branches)
CREATE TABLE public.partner_branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  branch_code text NOT NULL,
  branch_name text NOT NULL,
  governorate text NOT NULL DEFAULT 'القاهرة',
  area text,
  address text,
  working_hours text,
  manager_name text,
  phone text,
  daily_capacity integer DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (partner_id, branch_code)
);

-- 3. جدول موظفي الشريك (partner_staff)
CREATE TABLE public.partner_staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.partner_branches(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  job_title text,
  phone text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. جدول مستخدمي البوابة (portal_users) — محجوب تماماً عن القراءة/الكتابة المباشرة
CREATE TABLE public.portal_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text NOT NULL UNIQUE CHECK (length(trim(username)) >= 3),
  display_name text NOT NULL CHECK (length(trim(display_name)) >= 2),
  role text NOT NULL CHECK (
    role IN ('super_admin', 'staff_reviewer', 'field_partner')
  ),
  password_hash text NOT NULL,
  phone text,
  email text,
  linked_partner_id uuid REFERENCES public.partners(id) ON DELETE SET NULL,
  linked_partner_code text,
  is_active boolean NOT NULL DEFAULT true,
  must_change_password boolean NOT NULL DEFAULT true,
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  failed_login_attempts integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT field_partner_requires_link CHECK (
    role <> 'field_partner' OR linked_partner_id IS NOT NULL
  )
);

-- جدول داخلي للجلسات (يخزّن بصمة SHA-256 فقط وليس رمز الجلسة الأصلي)
CREATE TABLE public.portal_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES public.portal_users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 5. جدول كشوفات فحص المركبات (vehicle_inspections)
CREATE TABLE public.vehicle_inspections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspection_code text NOT NULL UNIQUE,
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.partner_branches(id) ON DELETE SET NULL,
  submitted_by_user_id uuid REFERENCES public.portal_users(id) ON DELETE SET NULL,
  submitted_by_name text,
  captain_name text NOT NULL,
  captain_phone text NOT NULL,
  captain_national_id text,
  plate_number text NOT NULL,
  vehicle_make text NOT NULL,
  vehicle_model text NOT NULL,
  vehicle_year integer NOT NULL,
  vehicle_color text NOT NULL,
  odometer_km integer NOT NULL DEFAULT 0,
  vehicle_category text NOT NULL CHECK (
    vehicle_category IN (
      'سيدان اقتصادي',
      'سيدان مميز VIP',
      'فان 7 مقاعد',
      'SUV عائلي',
      'نقل سياحي / ميكروباص'
    )
  ),
  checks jsonb NOT NULL DEFAULT '[]'::jsonb,
  photos jsonb NOT NULL DEFAULT '[]'::jsonb,
  verdict text NOT NULL CHECK (verdict IN ('fit', 'conditional', 'unfit')),
  technician_notes text,
  center_work jsonb,
  preliminary_status text NOT NULL DEFAULT 'none' CHECK (
    preliminary_status IN ('none', 'passed')
  ),
  preliminary_by text,
  preliminary_at timestamptz,
  preliminary_note text,
  admin_review_status text NOT NULL DEFAULT 'pending' CHECK (
    admin_review_status IN ('pending', 'approved', 'rejected')
  ),
  admin_review_note text,
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6. جدول شركاء الإعلان والترويج المشترك (advertising_partners)
CREATE TABLE public.advertising_partners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name_ar text NOT NULL,
  product_or_scale text,
  channel_type text,
  proposal_summary text,
  status_label text NOT NULL DEFAULT 'قيد الدراسة'
);

-- 7. جدول سجل الأحداث المركزي (append-only — غير قابل للتعديل أو الحذف من المتصفح)
CREATE TABLE public.portal_activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  category text NOT NULL CHECK (category IN ('inspections', 'reviews', 'partners', 'accounts')),
  action text NOT NULL,
  actor_user_id uuid REFERENCES public.portal_users(id) ON DELETE SET NULL,
  actor_name text NOT NULL,
  actor_role text CHECK (actor_role IN ('super_admin', 'staff_reviewer', 'field_partner')),
  summary text NOT NULL,
  details text,
  inspection_code text,
  plate_number text,
  captain_name text,
  captain_phone text
);

-- =============================================================================
-- 4) الفهارس
-- =============================================================================
CREATE INDEX idx_partner_branches_partner_id ON public.partner_branches(partner_id);
CREATE INDEX idx_partner_staff_partner_id ON public.partner_staff(partner_id);
CREATE INDEX idx_portal_users_partner_id ON public.portal_users(linked_partner_id);
CREATE INDEX idx_portal_sessions_user_id ON public.portal_sessions(user_id);
CREATE INDEX idx_portal_sessions_expires_at ON public.portal_sessions(expires_at);
CREATE INDEX idx_vehicle_inspections_partner_id ON public.vehicle_inspections(partner_id);
CREATE INDEX idx_vehicle_inspections_status ON public.vehicle_inspections(admin_review_status);
CREATE INDEX idx_vehicle_inspections_preliminary ON public.vehicle_inspections(preliminary_status);
CREATE INDEX idx_vehicle_inspections_created_at ON public.vehicle_inspections(created_at DESC);
CREATE INDEX idx_portal_activity_log_created_at ON public.portal_activity_log(created_at DESC);
CREATE INDEX idx_portal_activity_log_category ON public.portal_activity_log(category);

-- =============================================================================
-- 5) دوال التحقق من الجلسة والصلاحيات على مستوى الخادم
-- =============================================================================
CREATE OR REPLACE FUNCTION public.current_portal_token()
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_headers jsonb;
BEGIN
  BEGIN
    v_headers := current_setting('request.headers', true)::jsonb;
  EXCEPTION WHEN OTHERS THEN
    RETURN NULL;
  END;
  RETURN NULLIF(trim(coalesce(v_headers ->> 'x-portal-token', '')), '');
END;
$$;

CREATE OR REPLACE FUNCTION public.current_portal_user()
RETURNS public.portal_users
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_token text;
  v_hash text;
  v_user public.portal_users%ROWTYPE;
BEGIN
  v_token := public.current_portal_token();
  IF v_token IS NULL OR length(v_token) < 32 THEN
    RETURN NULL;
  END IF;

  v_hash := encode(digest(v_token, 'sha256'), 'hex');

  SELECT u.*
    INTO v_user
    FROM public.portal_sessions s
    JOIN public.portal_users u ON u.id = s.user_id
   WHERE s.token_hash = v_hash
     AND s.revoked_at IS NULL
     AND s.expires_at > now()
     AND u.is_active = true
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  RETURN v_user;
END;
$$;

CREATE OR REPLACE FUNCTION public.portal_has_perm(p_perm text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users%ROWTYPE;
BEGIN
  v_user := public.current_portal_user();
  IF v_user.id IS NULL THEN
    RETURN false;
  END IF;
  IF v_user.role = 'super_admin' THEN
    RETURN true;
  END IF;
  RETURN COALESCE((v_user.permissions ->> p_perm)::boolean, false);
END;
$$;

CREATE OR REPLACE FUNCTION public.is_portal_staff()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users%ROWTYPE;
BEGIN
  v_user := public.current_portal_user();
  IF v_user.id IS NULL THEN
    RETURN false;
  END IF;
  RETURN v_user.role IN ('super_admin', 'staff_reviewer');
END;
$$;

-- =============================================================================
-- 6) المحفزات (Triggers) لتحديث التواريخ والعدادات وحماية تعديلات الكشوفات
-- =============================================================================
CREATE TRIGGER trg_partners_updated_at
  BEFORE UPDATE ON public.partners
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trg_partner_branches_updated_at
  BEFORE UPDATE ON public.partner_branches
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trg_partner_staff_updated_at
  BEFORE UPDATE ON public.partner_staff
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trg_portal_users_updated_at
  BEFORE UPDATE ON public.portal_users
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trg_vehicle_inspections_updated_at
  BEFORE UPDATE ON public.vehicle_inspections
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE OR REPLACE FUNCTION public.sync_partner_inspections_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.partners
      SET inspections_count = (
        SELECT count(*) FROM public.vehicle_inspections WHERE partner_id = NEW.partner_id
      )
      WHERE id = NEW.partner_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.partners
      SET inspections_count = (
        SELECT count(*) FROM public.vehicle_inspections WHERE partner_id = OLD.partner_id
      )
      WHERE id = OLD.partner_id;
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' AND OLD.partner_id IS DISTINCT FROM NEW.partner_id THEN
    UPDATE public.partners
      SET inspections_count = (
        SELECT count(*) FROM public.vehicle_inspections WHERE partner_id = OLD.partner_id
      )
      WHERE id = OLD.partner_id;
    UPDATE public.partners
      SET inspections_count = (
        SELECT count(*) FROM public.vehicle_inspections WHERE partner_id = NEW.partner_id
      )
      WHERE id = NEW.partner_id;
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_sync_inspections_count
  AFTER INSERT OR DELETE OR UPDATE OF partner_id ON public.vehicle_inspections
  FOR EACH ROW EXECUTE FUNCTION public.sync_partner_inspections_count();

-- التحقق الصارم عند إنشاء كشف فحص: فرض الحالة المبدئية pending/none وهوية المرسل وتطابق الفرع مع الشريك
CREATE OR REPLACE FUNCTION public.enforce_inspection_insert_auth()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users%ROWTYPE;
  v_branch_partner_id uuid;
BEGIN
  v_user := public.current_portal_user();
  IF v_user.id IS NULL THEN
    RAISE EXCEPTION 'غير مصرح بإنشاء كشف فحص';
  END IF;

  NEW.submitted_by_user_id := v_user.id;
  NEW.submitted_by_name := v_user.display_name;

  IF NEW.branch_id IS NOT NULL THEN
    SELECT b.partner_id
      INTO v_branch_partner_id
      FROM public.partner_branches b
     WHERE b.id = NEW.branch_id;

    IF v_branch_partner_id IS NULL OR v_branch_partner_id IS DISTINCT FROM NEW.partner_id THEN
      RAISE EXCEPTION 'الفرع المحدد لا يتبع هذا الشريك';
    END IF;
  END IF;

  NEW.preliminary_status := 'none';
  NEW.preliminary_by := NULL;
  NEW.preliminary_at := NULL;
  NEW.preliminary_note := NULL;
  NEW.admin_review_status := 'pending';
  NEW.admin_review_note := NULL;
  NEW.reviewed_by := NULL;
  NEW.reviewed_at := NULL;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_enforce_inspection_insert_auth
  BEFORE INSERT ON public.vehicle_inspections
  FOR EACH ROW EXECUTE FUNCTION public.enforce_inspection_insert_auth();

-- التحقق الصارم من صلاحية كل قرار عند تحديث كشف الفحص ومنع تزوير اسم المراجع
CREATE OR REPLACE FUNCTION public.enforce_inspection_update_auth()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users%ROWTYPE;
BEGIN
  v_user := public.current_portal_user();
  IF v_user.id IS NULL THEN
    RAISE EXCEPTION 'غير مصرح بتنفيذ هذا الإجراء';
  END IF;

  -- غير المسؤول العام لا يغيّر بيانات المركبة أو الكابتن أو الصور أو المرسل بعد الإرسال
  IF v_user.role <> 'super_admin' THEN
    IF NEW.inspection_code IS DISTINCT FROM OLD.inspection_code
       OR NEW.partner_id IS DISTINCT FROM OLD.partner_id
       OR NEW.branch_id IS DISTINCT FROM OLD.branch_id
       OR NEW.submitted_by_user_id IS DISTINCT FROM OLD.submitted_by_user_id
       OR NEW.submitted_by_name IS DISTINCT FROM OLD.submitted_by_name
       OR NEW.captain_name IS DISTINCT FROM OLD.captain_name
       OR NEW.captain_phone IS DISTINCT FROM OLD.captain_phone
       OR NEW.plate_number IS DISTINCT FROM OLD.plate_number
       OR NEW.vehicle_make IS DISTINCT FROM OLD.vehicle_make
       OR NEW.vehicle_model IS DISTINCT FROM OLD.vehicle_model
       OR NEW.vehicle_year IS DISTINCT FROM OLD.vehicle_year
       OR NEW.photos IS DISTINCT FROM OLD.photos
       OR NEW.checks IS DISTINCT FROM OLD.checks THEN
      RAISE EXCEPTION 'لا تملك صلاحية تعديل بيانات المركبة بعد الإرسال';
    END IF;
  END IF;

  -- فحص التمرير المبدئي
  IF NEW.preliminary_status IS DISTINCT FROM OLD.preliminary_status
     OR NEW.preliminary_note IS DISTINCT FROM OLD.preliminary_note THEN
    IF NOT public.portal_has_perm('can_pass_preliminary') THEN
      RAISE EXCEPTION 'لا تملك صلاحية التمرير المبدئي';
    END IF;
    NEW.preliminary_by := v_user.display_name;
    NEW.preliminary_at := now();
  END IF;

  -- فحص الاعتماد النهائي أو الرفض
  IF NEW.admin_review_status IS DISTINCT FROM OLD.admin_review_status
     OR NEW.admin_review_note IS DISTINCT FROM OLD.admin_review_note THEN
    IF NEW.admin_review_status = 'pending' AND v_user.role <> 'super_admin' THEN
      RAISE EXCEPTION 'لا تملك صلاحية إعادة فتح الكشف';
    END IF;
    IF NEW.admin_review_status = 'approved' AND NOT public.portal_has_perm('can_final_approve') THEN
      RAISE EXCEPTION 'لا تملك صلاحية الاعتماد النهائي';
    END IF;
    IF NEW.admin_review_status = 'rejected' AND NOT public.portal_has_perm('can_reject_inspections') THEN
      RAISE EXCEPTION 'لا تملك صلاحية رفض الكشوفات';
    END IF;
    IF NEW.admin_review_status IN ('approved', 'rejected') THEN
      NEW.reviewed_by := v_user.display_name;
      NEW.reviewed_at := now();
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_enforce_inspection_update_auth
  BEFORE UPDATE ON public.vehicle_inspections
  FOR EACH ROW EXECUTE FUNCTION public.enforce_inspection_update_auth();

-- =============================================================================
-- 7) دوال RPC للمصادقة وإدارة الحسابات والسجل
-- =============================================================================

-- أ) التحقق مما إذا كان هناك أي حساب مسجّل بالنظام (لإتاحة الإعداد الأول مرة واحدة فقط)
CREATE OR REPLACE FUNCTION public.is_portal_initialized()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.portal_users);
$$;

-- ب) إنشاء أول حساب مسؤول عام (يقفل نفسه تلقائياً فور إنشاء أول مستخدم)
CREATE OR REPLACE FUNCTION public.bootstrap_portal_admin(
  p_username text,
  p_display_name text,
  p_password text,
  p_phone text DEFAULT NULL,
  p_email text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users%ROWTYPE;
  v_token text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('4b_portal_bootstrap_lock'));

  IF EXISTS (SELECT 1 FROM public.portal_users) THEN
    RAISE EXCEPTION 'تم إعداد حساب المسؤول العام بالفعل';
  END IF;

  IF length(trim(coalesce(p_username, ''))) < 3 THEN
    RAISE EXCEPTION 'اسم المستخدم يجب أن لا يقل عن 3 أحرف';
  END IF;

  IF length(trim(coalesce(p_display_name, ''))) < 2 THEN
    RAISE EXCEPTION 'أدخل الاسم الكامل';
  END IF;

  IF length(trim(coalesce(p_password, ''))) < 8 THEN
    RAISE EXCEPTION 'كلمة المرور يجب أن لا تقل عن 8 أحرف';
  END IF;

  INSERT INTO public.portal_users (
    username,
    display_name,
    role,
    password_hash,
    phone,
    email,
    is_active,
    must_change_password,
    permissions,
    last_login_at
  )
  VALUES (
    lower(trim(p_username)),
    trim(p_display_name),
    'super_admin',
    crypt(p_password, gen_salt('bf', 10)),
    NULLIF(trim(coalesce(p_phone, '')), ''),
    NULLIF(trim(coalesce(p_email, '')), ''),
    true,
    false,
    '{}'::jsonb,
    now()
  )
  RETURNING * INTO v_user;

  v_token := encode(gen_random_bytes(32), 'hex');
  INSERT INTO public.portal_sessions (token_hash, user_id, expires_at)
  VALUES (encode(digest(v_token, 'sha256'), 'hex'), v_user.id, now() + interval '12 hours');

  INSERT INTO public.portal_activity_log (
    category, action, actor_user_id, actor_name, actor_role, summary
  )
  VALUES (
    'accounts', 'user_created', v_user.id, v_user.display_name, v_user.role,
    'تهيئة حساب المسؤول العام الأول: ' || v_user.display_name
  );

  RETURN jsonb_build_object(
    'session_token', v_token,
    'user', jsonb_build_object(
      'id', v_user.id,
      'username', v_user.username,
      'display_name', v_user.display_name,
      'role', v_user.role,
      'phone', v_user.phone,
      'email', v_user.email,
      'linked_partner_id', v_user.linked_partner_id,
      'linked_partner_code', v_user.linked_partner_code,
      'is_active', v_user.is_active,
      'must_change_password', v_user.must_change_password,
      'last_login_at', v_user.last_login_at,
      'created_at', v_user.created_at,
      'updated_at', v_user.updated_at,
      'permissions', v_user.permissions
    )
  );
END;
$$;

-- ج) تسجيل الدخول وإصدار جلسة محمية (مع قفل مؤقت بعد 5 محاولات خاطئة لمدة 15 دقيقة)
CREATE OR REPLACE FUNCTION public.portal_login(
  p_username text,
  p_password text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users%ROWTYPE;
  v_token text;
  v_dummy_hash constant text := '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';
  v_max_attempts constant integer := 5;
  v_lock_duration constant interval := interval '15 minutes';
  v_next_attempts integer;
BEGIN
  SELECT *
    INTO v_user
    FROM public.portal_users u
   WHERE lower(u.username) = lower(trim(coalesce(p_username, '')))
   FOR UPDATE;

  IF NOT FOUND OR NOT v_user.is_active THEN
    PERFORM crypt(coalesce(p_password, ''), v_dummy_hash);
    RETURN NULL;
  END IF;

  -- فحص حالة القفل المؤقت (إرجاع NULL موحّد يمنع كشف وجود الحساب ويضمن تثبيت التعديلات)
  IF v_user.locked_until IS NOT NULL AND v_user.locked_until > now() THEN
    RETURN NULL;
  END IF;

  IF v_user.password_hash <> crypt(coalesce(p_password, ''), v_user.password_hash) THEN
    v_next_attempts := CASE
      WHEN v_user.locked_until IS NOT NULL AND v_user.locked_until <= now() THEN 1
      ELSE v_user.failed_login_attempts + 1
    END;

    IF v_next_attempts >= v_max_attempts THEN
      UPDATE public.portal_users
         SET failed_login_attempts = 0,
             locked_until = now() + v_lock_duration,
             updated_at = now()
       WHERE id = v_user.id;

      INSERT INTO public.portal_activity_log (
        category, action, actor_user_id, actor_name, actor_role, summary
      )
      VALUES (
        'accounts', 'login_locked', v_user.id, v_user.display_name, v_user.role,
        'قفل مؤقت للحساب بعد ' || v_max_attempts || ' محاولات دخول خاطئة: ' || v_user.display_name
      );

      -- لا نستخدم RAISE EXCEPTION حتى لا يُلغى تحديث القفل وسجل النشاط (rollback)
      RETURN NULL;
    ELSE
      UPDATE public.portal_users
         SET failed_login_attempts = v_next_attempts,
             locked_until = NULL,
             updated_at = now()
       WHERE id = v_user.id;
    END IF;

    RETURN NULL;
  END IF;

  -- تنظيف الجلسات المنتهية بشكل دوري خفيف
  DELETE FROM public.portal_sessions WHERE expires_at < now() - interval '1 day';

  UPDATE public.portal_users
     SET last_login_at = now(),
         failed_login_attempts = 0,
         locked_until = NULL
   WHERE id = v_user.id
   RETURNING * INTO v_user;

  v_token := encode(gen_random_bytes(32), 'hex');
  INSERT INTO public.portal_sessions (token_hash, user_id, expires_at)
  VALUES (encode(digest(v_token, 'sha256'), 'hex'), v_user.id, now() + interval '12 hours');

  INSERT INTO public.portal_activity_log (
    category, action, actor_user_id, actor_name, actor_role, summary
  )
  VALUES (
    'accounts', 'login', v_user.id, v_user.display_name, v_user.role,
    'تسجيل دخول ' || v_user.display_name
  );

  RETURN jsonb_build_object(
    'session_token', v_token,
    'user', jsonb_build_object(
      'id', v_user.id,
      'username', v_user.username,
      'display_name', v_user.display_name,
      'role', v_user.role,
      'phone', v_user.phone,
      'email', v_user.email,
      'linked_partner_id', v_user.linked_partner_id,
      'linked_partner_code', v_user.linked_partner_code,
      'is_active', v_user.is_active,
      'must_change_password', v_user.must_change_password,
      'last_login_at', v_user.last_login_at,
      'created_at', v_user.created_at,
      'updated_at', v_user.updated_at,
      'permissions', v_user.permissions
    )
  );
END;
$$;

-- د) تسجيل الخروج وإلغاء الجلسة الحالية على الخادم
CREATE OR REPLACE FUNCTION public.portal_logout()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_token text;
  v_hash text;
  v_user public.portal_users%ROWTYPE;
BEGIN
  v_token := public.current_portal_token();
  IF v_token IS NULL THEN
    RETURN;
  END IF;
  v_user := public.current_portal_user();
  v_hash := encode(digest(v_token, 'sha256'), 'hex');

  UPDATE public.portal_sessions
     SET revoked_at = now()
   WHERE token_hash = v_hash
     AND revoked_at IS NULL;

  IF v_user.id IS NOT NULL THEN
    INSERT INTO public.portal_activity_log (
      category, action, actor_user_id, actor_name, actor_role, summary
    )
    VALUES (
      'accounts', 'logout', v_user.id, v_user.display_name, v_user.role,
      'تسجيل خروج ' || v_user.display_name
    );
  END IF;
END;
$$;

-- هـ) تغيير كلمة المرور الخاصة بالمستخدم الحالي
CREATE OR REPLACE FUNCTION public.change_own_password(
  p_new_password text,
  p_current_password text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users%ROWTYPE;
  v_current_hash text;
BEGIN
  v_user := public.current_portal_user();
  IF v_user.id IS NULL THEN
    RAISE EXCEPTION 'يرجى تسجيل الدخول أولاً';
  END IF;

  IF p_new_password IS NULL OR length(trim(p_new_password)) < 6 THEN
    RAISE EXCEPTION 'كلمة المرور يجب أن لا تقل عن 6 أحرف';
  END IF;

  -- إذا لم يكن تغييراً إلزامياً بعد التعيين المؤقت، يجب التحقق من كلمة المرور الحالية
  IF NOT v_user.must_change_password THEN
    IF p_current_password IS NULL
       OR v_user.password_hash <> crypt(p_current_password, v_user.password_hash) THEN
      RETURN false;
    END IF;
  END IF;

  UPDATE public.portal_users
     SET password_hash = crypt(p_new_password, gen_salt('bf', 10)),
         must_change_password = false,
         updated_at = now()
   WHERE id = v_user.id;

  -- إبطال بقية الجلسات الأخرى لنفس المستخدم
  v_current_hash := encode(digest(public.current_portal_token(), 'sha256'), 'hex');
  UPDATE public.portal_sessions
     SET revoked_at = now()
   WHERE user_id = v_user.id
     AND token_hash <> v_current_hash
     AND revoked_at IS NULL;

  INSERT INTO public.portal_activity_log (
    category, action, actor_user_id, actor_name, actor_role, summary
  )
  VALUES (
    'accounts', 'password_changed', v_user.id, v_user.display_name, v_user.role,
    'تغيير كلمة المرور لحساب ' || v_user.display_name
  );

  RETURN true;
END;
$$;

-- و) إعادة تعيين كلمة مرور مستخدم آخر (للمسؤول العام أو مخوّل إدارة الحسابات)
CREATE OR REPLACE FUNCTION public.admin_reset_user_password(
  p_user_id uuid,
  p_new_password text,
  p_must_change boolean DEFAULT true
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_actor public.portal_users%ROWTYPE;
  v_target public.portal_users%ROWTYPE;
BEGIN
  v_actor := public.current_portal_user();
  IF v_actor.id IS NULL OR NOT public.portal_has_perm('can_manage_accounts') THEN
    RAISE EXCEPTION 'غير مصرح بإدارة الحسابات';
  END IF;

  IF p_new_password IS NULL OR length(trim(p_new_password)) < 6 THEN
    RAISE EXCEPTION 'كلمة المرور يجب أن لا تقل عن 6 أحرف';
  END IF;

  SELECT * INTO v_target FROM public.portal_users WHERE id = p_user_id;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF v_target.role = 'super_admin' AND v_actor.role <> 'super_admin' THEN
    RAISE EXCEPTION 'لا يمكن إعادة تعيين كلمة مرور المسؤول العام';
  END IF;

  UPDATE public.portal_users
     SET password_hash = crypt(p_new_password, gen_salt('bf', 10)),
         must_change_password = p_must_change,
         failed_login_attempts = 0,
         locked_until = NULL,
         updated_at = now()
   WHERE id = p_user_id;

  UPDATE public.portal_sessions
     SET revoked_at = now()
   WHERE user_id = p_user_id
     AND revoked_at IS NULL;

  INSERT INTO public.portal_activity_log (
    category, action, actor_user_id, actor_name, actor_role, summary
  )
  VALUES (
    'accounts', 'password_changed', v_actor.id, v_actor.display_name, v_actor.role,
    'إعادة تعيين كلمة مرور الحساب: ' || v_target.display_name
  );

  RETURN true;
END;
$$;

-- ز) عرض قائمة الحسابات بدون password_hash (يتطلب صلاحية إدارة الحسابات)
CREATE OR REPLACE FUNCTION public.list_portal_users()
RETURNS TABLE (
  id uuid,
  username text,
  display_name text,
  role text,
  phone text,
  email text,
  linked_partner_id uuid,
  linked_partner_code text,
  is_active boolean,
  must_change_password boolean,
  last_login_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  permissions jsonb
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NOT public.portal_has_perm('can_manage_accounts') THEN
    RAISE EXCEPTION 'غير مصرح بعرض الحسابات';
  END IF;

  RETURN QUERY
  SELECT
    u.id,
    u.username,
    u.display_name,
    u.role,
    u.phone,
    u.email,
    u.linked_partner_id,
    u.linked_partner_code,
    u.is_active,
    u.must_change_password,
    u.last_login_at,
    u.created_at,
    u.updated_at,
    u.permissions
  FROM public.portal_users u
  ORDER BY u.created_at DESC;
END;
$$;

-- ح) إنشاء حساب مستخدم جديد (يتطلب صلاحية إدارة الحسابات)
CREATE OR REPLACE FUNCTION public.create_portal_user(
  p_username text,
  p_display_name text,
  p_role text,
  p_password text,
  p_phone text DEFAULT NULL,
  p_email text DEFAULT NULL,
  p_linked_partner_id uuid DEFAULT NULL,
  p_linked_partner_code text DEFAULT NULL,
  p_must_change boolean DEFAULT true,
  p_permissions jsonb DEFAULT '{}'::jsonb
)
RETURNS TABLE (
  id uuid,
  username text,
  display_name text,
  role text,
  phone text,
  email text,
  linked_partner_id uuid,
  linked_partner_code text,
  is_active boolean,
  must_change_password boolean,
  last_login_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  permissions jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_actor public.portal_users%ROWTYPE;
  v_new public.portal_users%ROWTYPE;
  v_perms jsonb;
BEGIN
  v_actor := public.current_portal_user();
  IF v_actor.id IS NULL OR NOT public.portal_has_perm('can_manage_accounts') THEN
    RAISE EXCEPTION 'غير مصرح بإنشاء الحسابات';
  END IF;

  IF p_role = 'super_admin' AND v_actor.role <> 'super_admin' THEN
    RAISE EXCEPTION 'لا يمكن إنشاء حساب مسؤول عام إلا بواسطة المسؤول العام';
  END IF;

  IF length(trim(coalesce(p_password, ''))) < 6 THEN
    RAISE EXCEPTION 'كلمة المرور يجب أن لا تقل عن 6 أحرف';
  END IF;

  v_perms := COALESCE(p_permissions, '{}'::jsonb);
  IF v_actor.role <> 'super_admin' THEN
    v_perms := jsonb_set(v_perms, '{can_manage_accounts}', 'false'::jsonb, true);
  END IF;

  INSERT INTO public.portal_users (
    username,
    display_name,
    role,
    password_hash,
    phone,
    email,
    linked_partner_id,
    linked_partner_code,
    is_active,
    must_change_password,
    permissions
  )
  VALUES (
    lower(trim(p_username)),
    trim(p_display_name),
    p_role,
    crypt(p_password, gen_salt('bf', 10)),
    NULLIF(trim(coalesce(p_phone, '')), ''),
    NULLIF(trim(coalesce(p_email, '')), ''),
    p_linked_partner_id,
    NULLIF(trim(coalesce(p_linked_partner_code, '')), ''),
    true,
    p_must_change,
    v_perms
  )
  RETURNING * INTO v_new;

  INSERT INTO public.portal_activity_log (
    category, action, actor_user_id, actor_name, actor_role, summary
  )
  VALUES (
    'accounts', 'user_created', v_actor.id, v_actor.display_name, v_actor.role,
    'إنشاء حساب "' || v_new.display_name || '" (' || v_new.username || ')'
  );

  RETURN QUERY
  SELECT
    v_new.id,
    v_new.username,
    v_new.display_name,
    v_new.role,
    v_new.phone,
    v_new.email,
    v_new.linked_partner_id,
    v_new.linked_partner_code,
    v_new.is_active,
    v_new.must_change_password,
    v_new.last_login_at,
    v_new.created_at,
    v_new.updated_at,
    v_new.permissions;
END;
$$;

-- ط) تحديث بيانات الحساب وصلاحياته بأمان
CREATE OR REPLACE FUNCTION public.update_portal_user_meta(
  p_user_id uuid,
  p_display_name text DEFAULT NULL,
  p_phone text DEFAULT NULL,
  p_email text DEFAULT NULL,
  p_is_active boolean DEFAULT NULL,
  p_linked_partner_id uuid DEFAULT NULL,
  p_linked_partner_code text DEFAULT NULL,
  p_permissions jsonb DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  username text,
  display_name text,
  role text,
  phone text,
  email text,
  linked_partner_id uuid,
  linked_partner_code text,
  is_active boolean,
  must_change_password boolean,
  last_login_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  permissions jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_actor public.portal_users%ROWTYPE;
  v_target public.portal_users%ROWTYPE;
  v_user public.portal_users%ROWTYPE;
  v_perms jsonb;
BEGIN
  v_actor := public.current_portal_user();
  IF v_actor.id IS NULL OR NOT public.portal_has_perm('can_manage_accounts') THEN
    RAISE EXCEPTION 'غير مصرح بتعديل الحسابات';
  END IF;

  SELECT * INTO v_target FROM public.portal_users WHERE public.portal_users.id = p_user_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_target.role = 'super_admin' AND v_actor.role <> 'super_admin' THEN
    RAISE EXCEPTION 'لا يمكن تعديل حساب المسؤول العام';
  END IF;

  IF p_user_id = v_actor.id AND p_is_active IS FALSE THEN
    RAISE EXCEPTION 'لا يمكن تعطيل حسابك الحالي';
  END IF;

  v_perms := p_permissions;
  IF v_perms IS NOT NULL AND v_actor.role <> 'super_admin' THEN
    v_perms := jsonb_set(v_perms, '{can_manage_accounts}', 'false'::jsonb, true);
  END IF;

  UPDATE public.portal_users
     SET display_name = COALESCE(NULLIF(trim(p_display_name), ''), display_name),
         phone = CASE
           WHEN p_phone IS NULL THEN phone
           ELSE NULLIF(trim(p_phone), '')
         END,
         email = CASE
           WHEN p_email IS NULL THEN email
           ELSE NULLIF(trim(p_email), '')
         END,
         is_active = COALESCE(p_is_active, is_active),
         linked_partner_id = COALESCE(p_linked_partner_id, linked_partner_id),
         linked_partner_code = COALESCE(NULLIF(trim(p_linked_partner_code), ''), linked_partner_code),
         permissions = COALESCE(v_perms, permissions),
         updated_at = now()
   WHERE public.portal_users.id = p_user_id
   RETURNING * INTO v_user;

  IF p_is_active IS FALSE THEN
    UPDATE public.portal_sessions
       SET revoked_at = now()
     WHERE user_id = p_user_id
       AND revoked_at IS NULL;
  END IF;

  INSERT INTO public.portal_activity_log (
    category, action, actor_user_id, actor_name, actor_role, summary
  )
  VALUES (
    'accounts', 'user_updated', v_actor.id, v_actor.display_name, v_actor.role,
    'تحديث بيانات الحساب: ' || v_user.display_name
  );

  RETURN QUERY
  SELECT
    v_user.id,
    v_user.username,
    v_user.display_name,
    v_user.role,
    v_user.phone,
    v_user.email,
    v_user.linked_partner_id,
    v_user.linked_partner_code,
    v_user.is_active,
    v_user.must_change_password,
    v_user.last_login_at,
    v_user.created_at,
    v_user.updated_at,
    v_user.permissions;
END;
$$;

-- ي) توليد كود كشف فحص بصيغة INSP-YYYYMM-XXXX مع قفل لمنع التصادم المتزامن
CREATE OR REPLACE FUNCTION public.generate_inspection_code()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users%ROWTYPE;
  v_prefix text := 'INSP-' || to_char(now(), 'YYYYMM') || '-';
  v_seq integer;
BEGIN
  v_user := public.current_portal_user();
  IF v_user.id IS NULL OR NOT public.portal_has_perm('can_submit_inspections') THEN
    RAISE EXCEPTION 'غير مصرح بإنشاء كشف فحص';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(v_prefix));

  SELECT COALESCE(MAX(substring(inspection_code from 13)::integer), 0) + 1
    INTO v_seq
    FROM public.vehicle_inspections
   WHERE inspection_code ~ ('^' || v_prefix || '[0-9]+$');

  RETURN v_prefix || lpad(v_seq::text, 4, '0');
END;
$$;

-- ك) تسجيل حدث في السجل المركزي (يُستمد اسم ودور الفاعل من جلسة الخادم مباشرةً)
CREATE OR REPLACE FUNCTION public.log_portal_activity(
  p_category text,
  p_action text,
  p_summary text,
  p_details text DEFAULT NULL,
  p_inspection_code text DEFAULT NULL,
  p_plate_number text DEFAULT NULL,
  p_captain_name text DEFAULT NULL,
  p_captain_phone text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users%ROWTYPE;
  v_id uuid;
BEGIN
  v_user := public.current_portal_user();
  IF v_user.id IS NULL THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.portal_activity_log (
    category, action, actor_user_id, actor_name, actor_role,
    summary, details, inspection_code, plate_number, captain_name, captain_phone
  )
  VALUES (
    p_category,
    left(trim(p_action), 64),
    v_user.id,
    v_user.display_name,
    v_user.role,
    left(trim(p_summary), 400),
    NULLIF(left(trim(coalesce(p_details, '')), 1000), ''),
    NULLIF(trim(coalesce(p_inspection_code, '')), ''),
    NULLIF(trim(coalesce(p_plate_number, '')), ''),
    NULLIF(trim(coalesce(p_captain_name, '')), ''),
    NULLIF(trim(coalesce(p_captain_phone, '')), '')
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

-- =============================================================================
-- 8) تفعيل سياسات RLS الصارمة (بدون أي سياسة مفتوحة USING (true) للجداول)
-- =============================================================================
ALTER TABLE public.portal_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicle_inspections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advertising_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_activity_log ENABLE ROW LEVEL SECURITY;

-- حجب كامل لجدولَي المستخدمين والجلسات
REVOKE ALL ON public.portal_users FROM anon, authenticated;
REVOKE ALL ON public.portal_sessions FROM anon, authenticated;

-- صلاحيات الجداول التشغيلية (محكومة فعلياً بسياسات RLS أدناه)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.partners TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.partner_branches TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.partner_staff TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vehicle_inspections TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.advertising_partners TO anon, authenticated;
GRANT SELECT ON public.portal_activity_log TO anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.portal_activity_log FROM anon, authenticated;

-- سياسات partners
CREATE POLICY "partners_select_policy" ON public.partners
  FOR SELECT TO anon, authenticated
  USING (
    public.is_portal_staff()
    OR id = (SELECT u.linked_partner_id FROM public.current_portal_user() u)
  );
CREATE POLICY "partners_write_policy" ON public.partners
  FOR ALL TO anon, authenticated
  USING (public.portal_has_perm('can_manage_partners'))
  WITH CHECK (public.portal_has_perm('can_manage_partners'));

-- سياسات partner_branches
CREATE POLICY "partner_branches_select_policy" ON public.partner_branches
  FOR SELECT TO anon, authenticated
  USING (
    public.is_portal_staff()
    OR partner_id = (SELECT u.linked_partner_id FROM public.current_portal_user() u)
  );
CREATE POLICY "partner_branches_write_policy" ON public.partner_branches
  FOR ALL TO anon, authenticated
  USING (public.portal_has_perm('can_manage_partners'))
  WITH CHECK (public.portal_has_perm('can_manage_partners'));

-- سياسات partner_staff
CREATE POLICY "partner_staff_select_policy" ON public.partner_staff
  FOR SELECT TO anon, authenticated
  USING (
    public.is_portal_staff()
    OR partner_id = (SELECT u.linked_partner_id FROM public.current_portal_user() u)
  );
CREATE POLICY "partner_staff_write_policy" ON public.partner_staff
  FOR ALL TO anon, authenticated
  USING (public.portal_has_perm('can_manage_partners'))
  WITH CHECK (public.portal_has_perm('can_manage_partners'));

-- سياسات advertising_partners
CREATE POLICY "advertising_partners_access_policy" ON public.advertising_partners
  FOR ALL TO anon, authenticated
  USING (public.portal_has_perm('can_manage_partners'))
  WITH CHECK (public.portal_has_perm('can_manage_partners'));

-- سياسات vehicle_inspections
CREATE POLICY "vehicle_inspections_select_policy" ON public.vehicle_inspections
  FOR SELECT TO anon, authenticated
  USING (
    public.portal_has_perm('can_view_inspections')
    OR (
      public.portal_has_perm('can_view_own_inspections')
      AND partner_id = (SELECT u.linked_partner_id FROM public.current_portal_user() u)
    )
  );
CREATE POLICY "vehicle_inspections_insert_policy" ON public.vehicle_inspections
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    (SELECT u.role FROM public.current_portal_user() u) = 'super_admin'
    OR (
      public.portal_has_perm('can_submit_inspections')
      AND partner_id = (SELECT u.linked_partner_id FROM public.current_portal_user() u)
    )
  );
CREATE POLICY "vehicle_inspections_update_policy" ON public.vehicle_inspections
  FOR UPDATE TO anon, authenticated
  USING (
    public.portal_has_perm('can_pass_preliminary')
    OR public.portal_has_perm('can_final_approve')
    OR public.portal_has_perm('can_reject_inspections')
  )
  WITH CHECK (
    public.portal_has_perm('can_pass_preliminary')
    OR public.portal_has_perm('can_final_approve')
    OR public.portal_has_perm('can_reject_inspections')
  );
CREATE POLICY "vehicle_inspections_delete_policy" ON public.vehicle_inspections
  FOR DELETE TO anon, authenticated
  USING ((SELECT u.role FROM public.current_portal_user() u) = 'super_admin');

-- سياسات portal_activity_log (قراءة فقط لمخوّلي السجل — الكتابة عبر RPC فقط)
CREATE POLICY "activity_log_select_policy" ON public.portal_activity_log
  FOR SELECT TO anon, authenticated
  USING (public.portal_has_perm('can_view_activity'));

-- منع الوصول المباشر لجدولَي المستخدمين والجلسات
CREATE POLICY "portal_users_deny_all" ON public.portal_users
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY "portal_sessions_deny_all" ON public.portal_sessions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- منح تنفيذ دوال RPC المطلوبة فقط
GRANT EXECUTE ON FUNCTION public.is_portal_initialized() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bootstrap_portal_admin(text, text, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_login(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_logout() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.change_own_password(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_reset_user_password(uuid, text, boolean) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_portal_users() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_portal_user(text, text, text, text, text, text, uuid, text, boolean, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_portal_user_meta(uuid, text, text, text, boolean, uuid, text, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.generate_inspection_code() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.log_portal_activity(text, text, text, text, text, text, text, text) TO anon, authenticated;

-- =============================================================================
-- 9) تخزين الصور (Supabase Storage bucket: inspection-photos)
-- =============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'inspection-photos',
  'inspection-photos',
  true,
  3145728,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "inspection_photos_public_read" ON storage.objects;
CREATE POLICY "inspection_photos_public_read"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'inspection-photos');

DROP POLICY IF EXISTS "inspection_photos_upload" ON storage.objects;
CREATE POLICY "inspection_photos_upload"
  ON storage.objects FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    bucket_id = 'inspection-photos'
    AND (
      (SELECT u.role FROM public.current_portal_user() u) = 'super_admin'
      OR (
        public.portal_has_perm('can_submit_inspections')
        AND public.portal_has_perm('can_upload_photos')
        AND (storage.foldername(name))[1] = (SELECT u.linked_partner_id::text FROM public.current_portal_user() u)
      )
    )
  );

DROP POLICY IF EXISTS "inspection_photos_delete" ON storage.objects;
CREATE POLICY "inspection_photos_delete"
  ON storage.objects FOR DELETE
  TO anon, authenticated
  USING (
    bucket_id = 'inspection-photos'
    AND (
      (SELECT u.role FROM public.current_portal_user() u) = 'super_admin'
      OR (storage.foldername(name))[1] = (SELECT u.linked_partner_id::text FROM public.current_portal_user() u)
    )
  );

-- =============================================================================
-- 10) بيانات الشركاء التجريبية كأمثلة فقط (بدون أي حسابات أو كلمات مرور!)
-- =============================================================================
INSERT INTO public.partners (
  id, partner_code, name_ar, name_en, category, tier, status,
  contract_start_date, contract_end_date, agreement_summary,
  owner_name, owner_phone, owner_email,
  ops_contact_name, ops_contact_phone,
  finance_contact_name, finance_contact_phone,
  commercial_registration, tax_card_number,
  services_offered, working_hours, internal_account_manager
)
VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    'PRT-CAI-001',
    'ورشة المقطم لصيانة السيارات',
    'Al-Mokattam Auto Service',
    'مراكز صيانة',
    'ذهبي',
    'نشط',
    '2026-01-15',
    '2027-01-14',
    'فحص فني شامل لسيارات كباتن 4B قبل التفعيل + خصم 15% على الصيانة الدورية للكباتن المعتمدين.',
    'م. طارق الشناوي',
    '01012345678',
    'tariq@mokattam-auto.example',
    'أحمد فتحي',
    '01098765432',
    'محمد عبد العزيز',
    '01234567890',
    '482910',
    '512-849-203',
    'فحص ميكانيكا وعفشة، تغيير زيت وفلاتر، فحص إطارات ومكابح، كهرباء وتكييف',
    'يومياً 9:00 ص – 9:00 م',
    'إدارة الشركاء'
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'PRT-CAI-002',
    'مغسلة بيرفكت',
    'Perfect Car Wash',
    'مغاسل وورش',
    'فضي',
    'نشط',
    '2026-03-01',
    '2027-02-28',
    'فحص نظافة الصالون والهيكل الخارجي ومستلزمات السلامة + باقات غسيل شهرية لكباتن 4B.',
    'كريم المنشاوي',
    '01123456789',
    'karim@perfectwash.example',
    'محمود صابر',
    '01187654321',
    'نهى إبراهيم',
    '01512345678',
    '591204',
    '604-312-998',
    'غسيل بخار وتلميع داخلي، تعقيم صالون، فحص مبدئي للهيكل والنظافة العامة',
    'يومياً 10:00 ص – 11:00 م',
    'إدارة الشركاء'
  )
ON CONFLICT (partner_code) DO NOTHING;

INSERT INTO public.partner_branches (
  id, partner_id, branch_code, branch_name, governorate, area, address,
  working_hours, manager_name, phone, daily_capacity, is_active
)
VALUES
  (
    '22222222-2222-4222-8222-222222222201',
    '11111111-1111-4111-8111-111111111101',
    'BR-MKT-01',
    'فرع الهضبة الوسطى',
    'القاهرة',
    'المقطم',
    'شارع الجامعة الحديثة، قطعة 42، الهضبة الوسطى',
    '9:00 ص – 9:00 م',
    'أحمد فتحي',
    '01098765432',
    25,
    true
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    '11111111-1111-4111-8111-111111111101',
    'BR-MKT-02',
    'فرع مدينة نصر',
    'القاهرة',
    'مدينة نصر',
    'شارع مصطفى النحاس، بجوار محطة بنزين شل',
    '10:00 ص – 10:00 م',
    'ياسر كمال',
    '01044556677',
    18,
    true
  ),
  (
    '22222222-2222-4222-8222-222222222203',
    '11111111-1111-4111-8111-111111111102',
    'BR-PRF-01',
    'فرع المعادي',
    'القاهرة',
    'المعادي',
    'شارع النصر، المعادي الجديدة، أمام كارفور سيتي سنتر',
    '10:00 ص – 11:00 م',
    'محمود صابر',
    '01187654321',
    30,
    true
  )
ON CONFLICT (partner_id, branch_code) DO NOTHING;

INSERT INTO public.partner_staff (id, partner_id, branch_id, full_name, job_title, phone, is_active)
VALUES
  ('55555555-5555-4555-8555-555555555501', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 'حسن السيد', 'فني فحص ميكانيكا', '01033445566', true),
  ('55555555-5555-4555-8555-555555555502', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222202', 'رامي توفيق', 'مهندس استقبال', '01055667788', true),
  ('55555555-5555-4555-8555-555555555503', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222203', 'وليد رمضان', 'مشرف جودة ونظافة', '01144332211', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.advertising_partners (id, name_ar, product_or_scale, channel_type, proposal_summary, status_label)
VALUES
  (
    '66666666-6666-4666-8666-666666666601',
    'شركة النيل للإطارات',
    'باقات خصم 20% على الإطارات',
    'عروض داخل تطبيق الكابتن',
    'كود خصم شهري للكباتن النشطين مقابل ظهور العلامة داخل قسم الشركاء.',
    'نشط'
  ),
  (
    '66666666-6666-4666-8666-666666666602',
    'مجموعة القاهرة لتأمين السيارات',
    'تغطية تأمينية مخفضة للأساطيل',
    'ترويج مشترك / SMS',
    'باقة تأمين سنوي مخصصة لمركبات 4B المعتمدة.',
    'قيد الدراسة'
  )
ON CONFLICT (id) DO NOTHING;
