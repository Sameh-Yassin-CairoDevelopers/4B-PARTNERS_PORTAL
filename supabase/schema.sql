-- =============================================================================
-- بوابة شركاء 4B — قاعدة بيانات مستقلة (Supabase / PostgreSQL)
-- الجهة: شركة مشاوير للمنصات الرقمية — تطبيق 4B (القاهرة)
-- معزولة بالكامل عن أي نظام داخلي (CRM) — تحتوي على 7 جداول تشغيلية.
-- =============================================================================

-- 1) الإضافات المطلوبة
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- دالة مساعدة لتحديث updated_at تلقائياً
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- =============================================================================
-- الجداول السبعة الأساسية
-- =============================================================================

-- 1. جدول الشركاء الميدانيين (partners)
CREATE TABLE IF NOT EXISTS public.partners (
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
CREATE TABLE IF NOT EXISTS public.partner_branches (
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
CREATE TABLE IF NOT EXISTS public.partner_staff (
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

-- 4. جدول مستخدمي البوابة (portal_users)
CREATE TABLE IF NOT EXISTS public.portal_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text NOT NULL UNIQUE,
  display_name text NOT NULL,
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
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT field_partner_requires_link CHECK (
    role <> 'field_partner' OR linked_partner_id IS NOT NULL
  )
);

-- 5. جدول كشوفات فحص المركبات (vehicle_inspections)
CREATE TABLE IF NOT EXISTS public.vehicle_inspections (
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
CREATE TABLE IF NOT EXISTS public.advertising_partners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name_ar text NOT NULL,
  product_or_scale text,
  channel_type text,
  proposal_summary text,
  status_label text NOT NULL DEFAULT 'قيد الدراسة'
);

-- 7. جدول حملات الكوبونات والرحلات المدفوعة مسبقاً (coupon_campaigns)
CREATE TABLE IF NOT EXISTS public.coupon_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_code text NOT NULL,
  sponsor_name text NOT NULL,
  sponsor_name_en text,
  brand_product text NOT NULL,
  campaign_round integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'active' CHECK (
    status IN ('draft', 'active', 'paused', 'completed')
  ),
  total_deposit numeric(12,2) NOT NULL DEFAULT 0,
  fee_percent numeric(5,2) NOT NULL DEFAULT 10,
  fee_amount numeric(12,2) NOT NULL DEFAULT 0,
  net_pool numeric(12,2) NOT NULL DEFAULT 0,
  total_coupons integer NOT NULL DEFAULT 0,
  coupon_value numeric(10,2) NOT NULL DEFAULT 0,
  redeemed_coupons integer NOT NULL DEFAULT 0,
  start_date date,
  end_date date,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- =============================================================================
-- الفهارس لتحسين السرعة على الموبايل
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_partner_branches_partner_id ON public.partner_branches(partner_id);
CREATE INDEX IF NOT EXISTS idx_partner_staff_partner_id ON public.partner_staff(partner_id);
CREATE INDEX IF NOT EXISTS idx_portal_users_partner_id ON public.portal_users(linked_partner_id);
CREATE INDEX IF NOT EXISTS idx_vehicle_inspections_partner_id ON public.vehicle_inspections(partner_id);
CREATE INDEX IF NOT EXISTS idx_vehicle_inspections_status ON public.vehicle_inspections(admin_review_status);
CREATE INDEX IF NOT EXISTS idx_vehicle_inspections_created_at ON public.vehicle_inspections(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_coupon_campaigns_status ON public.coupon_campaigns(status);
CREATE INDEX IF NOT EXISTS idx_coupon_campaigns_created_at ON public.coupon_campaigns(created_at DESC);

-- =============================================================================
-- المحفزات (Triggers) لتحديث updated_at و inspections_count
-- =============================================================================
DROP TRIGGER IF EXISTS trg_partners_updated_at ON public.partners;
CREATE TRIGGER trg_partners_updated_at
  BEFORE UPDATE ON public.partners
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_partner_branches_updated_at ON public.partner_branches;
CREATE TRIGGER trg_partner_branches_updated_at
  BEFORE UPDATE ON public.partner_branches
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_partner_staff_updated_at ON public.partner_staff;
CREATE TRIGGER trg_partner_staff_updated_at
  BEFORE UPDATE ON public.partner_staff
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_portal_users_updated_at ON public.portal_users;
CREATE TRIGGER trg_portal_users_updated_at
  BEFORE UPDATE ON public.portal_users
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_vehicle_inspections_updated_at ON public.vehicle_inspections;
CREATE TRIGGER trg_vehicle_inspections_updated_at
  BEFORE UPDATE ON public.vehicle_inspections
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_coupon_campaigns_updated_at ON public.coupon_campaigns;
CREATE TRIGGER trg_coupon_campaigns_updated_at
  BEFORE UPDATE ON public.coupon_campaigns
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- تحديث عداد الكشوفات inspections_count في جدول partners تلقائياً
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

DROP TRIGGER IF EXISTS trg_sync_inspections_count ON public.vehicle_inspections;
CREATE TRIGGER trg_sync_inspections_count
  AFTER INSERT OR DELETE OR UPDATE OF partner_id ON public.vehicle_inspections
  FOR EACH ROW EXECUTE FUNCTION public.sync_partner_inspections_count();

-- =============================================================================
-- View آمن بدون password_hash
-- =============================================================================
CREATE OR REPLACE VIEW public.portal_users_public AS
SELECT
  id,
  username,
  display_name,
  role,
  phone,
  email,
  linked_partner_id,
  linked_partner_code,
  is_active,
  must_change_password,
  last_login_at,
  created_at,
  updated_at
FROM public.portal_users;

-- =============================================================================
-- دوال RPC الآمنة لتشفير والتحقق من كلمات المرور عبر pgcrypto (bcrypt)
-- لا يتم إرسال password_hash للمتصفح إطلاقاً
-- =============================================================================

-- 1) التحقق من تسجيل الدخول
CREATE OR REPLACE FUNCTION public.verify_portal_login(
  p_username text,
  p_password text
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
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users%ROWTYPE;
BEGIN
  SELECT *
    INTO v_user
    FROM public.portal_users u
   WHERE lower(u.username) = lower(trim(p_username))
   LIMIT 1;

  IF NOT FOUND OR NOT v_user.is_active THEN
    RETURN;
  END IF;

  IF v_user.password_hash = crypt(p_password, v_user.password_hash) THEN
    UPDATE public.portal_users
       SET last_login_at = now()
     WHERE public.portal_users.id = v_user.id
     RETURNING * INTO v_user;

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
      v_user.updated_at;
  END IF;
END;
$$;

-- 2) تعيين أو إعادة تعيين كلمة المرور (تشفير bcrypt عبر pgcrypto)
CREATE OR REPLACE FUNCTION public.set_portal_user_password(
  p_user_id uuid,
  p_new_password text,
  p_current_password text DEFAULT NULL,
  p_must_change boolean DEFAULT false
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users%ROWTYPE;
BEGIN
  IF p_new_password IS NULL OR length(trim(p_new_password)) < 6 THEN
    RAISE EXCEPTION 'كلمة المرور يجب أن لا تقل عن 6 أحرف';
  END IF;

  SELECT *
    INTO v_user
    FROM public.portal_users
   WHERE id = p_user_id;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  -- عند التغيير الذاتي مع تمرير كلمة المرور الحالية، نتحقق منها أولاً
  IF p_current_password IS NOT NULL THEN
    IF v_user.password_hash <> crypt(p_current_password, v_user.password_hash) THEN
      RETURN false;
    END IF;
  END IF;

  UPDATE public.portal_users
     SET password_hash = crypt(p_new_password, gen_salt('bf', 10)),
         must_change_password = p_must_change,
         updated_at = now()
   WHERE id = p_user_id;

  RETURN true;
END;
$$;

-- 3) إنشاء حساب مستخدم جديد (بدون إرجاع password_hash)
CREATE OR REPLACE FUNCTION public.create_portal_user(
  p_username text,
  p_display_name text,
  p_role text,
  p_password text,
  p_phone text DEFAULT NULL,
  p_email text DEFAULT NULL,
  p_linked_partner_id uuid DEFAULT NULL,
  p_linked_partner_code text DEFAULT NULL,
  p_must_change boolean DEFAULT true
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
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_new public.portal_users%ROWTYPE;
BEGIN
  IF length(trim(coalesce(p_password, ''))) < 6 THEN
    RAISE EXCEPTION 'كلمة المرور يجب أن لا تقل عن 6 أحرف';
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
    must_change_password
  )
  VALUES (
    lower(trim(p_username)),
    trim(p_display_name),
    p_role,
    crypt(p_password, gen_salt('bf', 10)),
    p_phone,
    p_email,
    p_linked_partner_id,
    p_linked_partner_code,
    true,
    p_must_change
  )
  RETURNING * INTO v_new;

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
    v_new.updated_at;
END;
$$;

-- 4) توليد كود كشف فحص بصيغة INSP-YYYYMM-XXXX
CREATE OR REPLACE FUNCTION public.generate_inspection_code()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prefix text := 'INSP-' || to_char(now(), 'YYYYMM') || '-';
  v_seq integer;
BEGIN
  SELECT COALESCE(MAX(NULLIF(substring(inspection_code from 13), '')::integer), 0) + 1
    INTO v_seq
    FROM public.vehicle_inspections
   WHERE inspection_code LIKE v_prefix || '%';

  RETURN v_prefix || lpad(v_seq::text, 4, '0');
END;
$$;

-- =============================================================================
-- تفعيل RLS وأمان البيانات
-- =============================================================================
ALTER TABLE public.portal_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicle_inspections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advertising_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_campaigns ENABLE ROW LEVEL SECURITY;

-- حجب كامل لجدول portal_users لمنع كشف password_hash عبر API مباشرة
REVOKE ALL ON public.portal_users FROM anon, authenticated;

-- السماح بالوصول إلى View الآمن فقط (بدون password_hash)
GRANT SELECT ON public.portal_users_public TO anon, authenticated;
GRANT UPDATE (display_name, phone, email, is_active, linked_partner_id, linked_partner_code, must_change_password) ON public.portal_users TO authenticated;

-- صلاحيات الجداول التشغيلية
GRANT SELECT, INSERT, UPDATE, DELETE ON public.partners TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.partner_branches TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.partner_staff TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vehicle_inspections TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.advertising_partners TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.coupon_campaigns TO anon, authenticated;

-- سياسات RLS
-- ملاحظة أمنية: يتم التحقق من كلمات المرور داخل دوال SECURITY DEFINER فقط ولا يغادر password_hash قاعدة البيانات.
-- للإنتاج عالي الحساسية: يُنصح بتمرير طلبات الإدارة عبر Supabase Edge Function للتحقق من JWT الخاص بالجلسة.
DROP POLICY IF EXISTS "partners_portal_access" ON public.partners;
CREATE POLICY "partners_portal_access" ON public.partners FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "partner_branches_portal_access" ON public.partner_branches;
CREATE POLICY "partner_branches_portal_access" ON public.partner_branches FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "partner_staff_portal_access" ON public.partner_staff;
CREATE POLICY "partner_staff_portal_access" ON public.partner_staff FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "vehicle_inspections_portal_access" ON public.vehicle_inspections;
CREATE POLICY "vehicle_inspections_portal_access" ON public.vehicle_inspections FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "advertising_partners_portal_access" ON public.advertising_partners;
CREATE POLICY "advertising_partners_portal_access" ON public.advertising_partners FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "coupon_campaigns_portal_access" ON public.coupon_campaigns;
CREATE POLICY "coupon_campaigns_portal_access" ON public.coupon_campaigns FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- السماح بتحديث حالة المستخدم (عدا password_hash) من لوحة المسؤول العام
CREATE POLICY "portal_users_no_direct_select" ON public.portal_users FOR SELECT TO anon, authenticated USING (false);
CREATE POLICY "portal_users_no_direct_insert" ON public.portal_users FOR INSERT TO anon, authenticated WITH CHECK (false);

-- منح تنفيذ الدوال الآمنة
GRANT EXECUTE ON FUNCTION public.verify_portal_login(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_portal_user_password(uuid, text, text, boolean) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_portal_user(text, text, text, text, text, text, uuid, text, boolean) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.generate_inspection_code() TO anon, authenticated;

-- دالة مساعدة لتفعيل/تعطيل حساب أو تحديث بياناته الأساسية بأمان
CREATE OR REPLACE FUNCTION public.update_portal_user_meta(
  p_user_id uuid,
  p_display_name text DEFAULT NULL,
  p_phone text DEFAULT NULL,
  p_email text DEFAULT NULL,
  p_is_active boolean DEFAULT NULL,
  p_linked_partner_id uuid DEFAULT NULL,
  p_linked_partner_code text DEFAULT NULL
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
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user public.portal_users%ROWTYPE;
BEGIN
  UPDATE public.portal_users
     SET display_name = COALESCE(p_display_name, display_name),
         phone = COALESCE(p_phone, phone),
         email = COALESCE(p_email, email),
         is_active = COALESCE(p_is_active, is_active),
         linked_partner_id = COALESCE(p_linked_partner_id, linked_partner_id),
         linked_partner_code = COALESCE(p_linked_partner_code, linked_partner_code),
         updated_at = now()
   WHERE public.portal_users.id = p_user_id
   RETURNING * INTO v_user;

  IF NOT FOUND THEN
    RETURN;
  END IF;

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
    v_user.updated_at;
END;
$$;
GRANT EXECUTE ON FUNCTION public.update_portal_user_meta(uuid, text, text, text, boolean, uuid, text) TO anon, authenticated;

-- =============================================================================
-- تخزين الصور (Supabase Storage bucket: inspection-photos)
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
  WITH CHECK (bucket_id = 'inspection-photos');

DROP POLICY IF EXISTS "inspection_photos_delete" ON storage.objects;
CREATE POLICY "inspection_photos_delete"
  ON storage.objects FOR DELETE
  TO anon, authenticated
  USING (bucket_id = 'inspection-photos');

-- =============================================================================
-- بيانات تجريبية أولية نظيفة (Seed Data)
-- كلمات المرور التجريبية (مشفّرة عبر bcrypt / pgcrypto — يُنصح بتغييرها فوراً):
--   sameh        -> Sameh4B@2026   (super_admin)
--   reviewer1    -> Review4B@2026  (staff_reviewer)
--   reviewer2    -> Review4B@2026  (staff_reviewer)
--   mokattam     -> Partner@2026   (field_partner - must_change_password = true)
--   perfectwash  -> Partner@2026   (field_partner - must_change_password = true)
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
    'سامح'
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
    'منى عبد الرحمن'
  )
ON CONFLICT (partner_code) DO NOTHING;

-- الفروع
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

-- موظفو الشركاء
INSERT INTO public.partner_staff (partner_id, branch_id, full_name, job_title, phone, is_active)
VALUES
  ('11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 'حسن السيد', 'فني فحص ميكانيكا', '01033445566', true),
  ('11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222202', 'رامي توفيق', 'مهندس استقبال', '01055667788', true),
  ('11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222203', 'وليد رمضان', 'مشرف جودة ونظافة', '01144332211', true);

-- المستخدمون (المسؤول العام سامح + موظفتا/موظفا متابعة + شريكان)
INSERT INTO public.portal_users (
  id, username, display_name, role, password_hash, phone, email,
  linked_partner_id, linked_partner_code, is_active, must_change_password
)
VALUES
  (
    '33333333-3333-4333-8333-333333333301',
    'sameh',
    'سامح — المسؤول العام',
    'super_admin',
    crypt('Sameh4B@2026', gen_salt('bf', 10)),
    '01000000001',
    'sameh@4b-egypt.example',
    NULL,
    NULL,
    true,
    false
  ),
  (
    '33333333-3333-4333-8333-333333333302',
    'reviewer1',
    'منى عبد الرحمن',
    'staff_reviewer',
    crypt('Review4B@2026', gen_salt('bf', 10)),
    '01000000002',
    'mona@4b-egypt.example',
    NULL,
    NULL,
    true,
    false
  ),
  (
    '33333333-3333-4333-8333-333333333303',
    'reviewer2',
    'خالد الدسوقي',
    'staff_reviewer',
    crypt('Review4B@2026', gen_salt('bf', 10)),
    '01000000003',
    'khaled@4b-egypt.example',
    NULL,
    NULL,
    true,
    false
  ),
  (
    '33333333-3333-4333-8333-333333333304',
    'mokattam',
    'ورشة المقطم لصيانة السيارات',
    'field_partner',
    crypt('Partner@2026', gen_salt('bf', 10)),
    '01012345678',
    'tariq@mokattam-auto.example',
    '11111111-1111-4111-8111-111111111101',
    'PRT-CAI-001',
    true,
    true
  ),
  (
    '33333333-3333-4333-8333-333333333305',
    'perfectwash',
    'مغسلة بيرفكت',
    'field_partner',
    crypt('Partner@2026', gen_salt('bf', 10)),
    '01123456789',
    'karim@perfectwash.example',
    '11111111-1111-4111-8111-111111111102',
    'PRT-CAI-002',
    true,
    true
  )
ON CONFLICT (username) DO NOTHING;

-- كشفا فحص تجريبيان
INSERT INTO public.vehicle_inspections (
  id, inspection_code, partner_id, branch_id, submitted_by_user_id, submitted_by_name,
  captain_name, captain_phone, captain_national_id,
  plate_number, vehicle_make, vehicle_model, vehicle_year, vehicle_color,
  odometer_km, vehicle_category, checks, photos, verdict, technician_notes,
  admin_review_status, admin_review_note, reviewed_by, reviewed_at
)
VALUES
  (
    '44444444-4444-4444-8444-444444444401',
    'INSP-202612-0001',
    '11111111-1111-4111-8111-111111111101',
    '22222222-2222-4222-8222-222222222201',
    '33333333-3333-4333-8333-333333333304',
    'ورشة المقطم لصيانة السيارات',
    'إسلام محمود عبد الله',
    '01022334455',
    '29405120102345',
    'ق ب ر 4821',
    'هيونداي',
    'إلنترا CN7',
    2023,
    'فضي',
    42500,
    'سيدان مميز VIP',
    '[
      {"key":"engine","label":"المحرك ودورة التبريد","status":"pass","note":""},
      {"key":"brakes","label":"المكابح والإطارات والعفشة","status":"pass","note":""},
      {"key":"ac_electric","label":"التكييف والكهرباء والإضاءة","status":"pass","note":""},
      {"key":"body_clean","label":"الهيكل والنظافة العامة","status":"pass","note":""},
      {"key":"safety_kit","label":"طفاية الحريق والمثلث والإستبن","status":"pass","note":""}
    ]'::jsonb,
    '[]'::jsonb,
    'fit',
    'المركبة بحالة ممتازة وجاهزة للتشغيل الفوري على تطبيق 4B.',
    'approved',
    'تمت المراجعة والاعتماد للتفعيل ضمن فئة VIP.',
    'سامح — المسؤول العام',
    now() - interval '1 day'
  ),
  (
    '44444444-4444-4444-8444-444444444402',
    'INSP-202612-0002',
    '11111111-1111-4111-8111-111111111102',
    '22222222-2222-4222-8222-222222222203',
    '33333333-3333-4333-8333-333333333305',
    'مغسلة بيرفكت',
    'عمرو حسن سيد',
    '01166778899',
    '',
    'أ س ط 7319',
    'نيسان',
    'صني',
    2021,
    'أبيض',
    86200,
    'سيدان اقتصادي',
    '[
      {"key":"engine","label":"المحرك ودورة التبريد","status":"pass","note":""},
      {"key":"brakes","label":"المكابح والإطارات والعفشة","status":"note","note":"الإطار الأمامي الأيمن يحتاج تبديل قريباً"},
      {"key":"ac_electric","label":"التكييف والكهرباء والإضاءة","status":"pass","note":""},
      {"key":"body_clean","label":"الهيكل والنظافة العامة","status":"pass","note":""},
      {"key":"safety_kit","label":"طفاية الحريق والمثلث والإستبن","status":"note","note":"طفاية الحريق منتهية الصلاحية"}
    ]'::jsonb,
    '[]'::jsonb,
    'conditional',
    'ينصح بتجديد طفاية الحريق ومراجعة الإطار الأمامي الأيمن خلال أسبوعين.',
    'pending',
    NULL,
    NULL,
    NULL
  )
ON CONFLICT (inspection_code) DO NOTHING;

-- شركاء الإعلان والترويج المشترك (مرجع خفيف)
INSERT INTO public.advertising_partners (name_ar, product_or_scale, channel_type, proposal_summary, status_label)
VALUES
  ('شركة النيل للإطارات', 'باقات خصم 20% على الإطارات', 'عروض داخل تطبيق الكابتن', 'كود خصم شهري للكباتن النشطين مقابل ظهور العلامة داخل قسم الشركاء.', 'نشط'),
  ('مجموعة القاهرة لتأمين السيارات', 'تغطية تأمينية مخفضة للأساطيل', 'ترويج مشترك / SMS', 'باقة تأمين سنوي مخصصة لمركبات 4B المعتمدة.', 'قيد الدراسة');

-- حملات الكوبونات والرحلات المدفوعة مسبقاً
INSERT INTO public.coupon_campaigns (
  id, campaign_code, sponsor_name, sponsor_name_en, brand_product,
  campaign_round, status, total_deposit, fee_percent, fee_amount,
  net_pool, total_coupons, coupon_value, redeemed_coupons,
  start_date, end_date, notes
)
VALUES
  (
    '77777777-7777-4777-8777-777777777701',
    'CMP-LMB-01',
    'أوشن فودز للصناعات الغذائية',
    'Ocean Foods',
    'لامبادا ويفر',
    1,
    'active',
    100000.00,
    10.00,
    10000.00,
    90000.00,
    1000,
    90.00,
    640,
    '2026-04-01',
    '2026-06-30',
    'كوبونات خصم رحلات داخل عبوات لامبادا الترويجية.'
  ),
  (
    '77777777-7777-4777-8777-777777777702',
    'CMP-CHP-01',
    'شيبسي مصر',
    'Chipsy Egypt',
    'شيبسي عائلي',
    1,
    'completed',
    100000.00,
    10.00,
    10000.00,
    90000.00,
    1000,
    90.00,
    1000,
    '2026-01-10',
    '2026-03-10',
    'الدورة الأولى مكتملة بالكامل.'
  ),
  (
    '77777777-7777-4777-8777-777777777703',
    'CMP-CHP-02',
    'شيبسي مصر',
    'Chipsy Egypt',
    'شيبسي الصيف',
    2,
    'active',
    150000.00,
    10.00,
    15000.00,
    135000.00,
    1500,
    90.00,
    410,
    '2026-04-15',
    '2026-07-15',
    'تجديد الدورة الثانية برصيد مضاف.'
  )
ON CONFLICT DO NOTHING;
