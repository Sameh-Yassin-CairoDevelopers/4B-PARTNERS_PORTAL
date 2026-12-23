-- =============================================================================
-- Migration 002: اتفاقات الشركاء + تقارير الاستهلاك + المتابعات الخاصة
-- + تقسيم دقيق للصلاحيات (10 صلاحيات مستقلة) + إضافة الشركاء الثلاثة الحقيقيين
-- آمن للتنفيذ على قاعدة بيانات قائمة تحتوي على بيانات (بدون أي DROP TABLE).
-- ملاحظة: لا يحتوي على أي حسابات أو كلمات مرور أو اتفاقات وهمية.
-- =============================================================================

-- 1) إضافة partner_type على جدول advertising_partners الموجود مع الإبقاء على channel_type وstatus_label
ALTER TABLE public.advertising_partners
  ADD COLUMN IF NOT EXISTS partner_type text;

-- تعبئة الصفوف الحالية قبل تفعيل NOT NULL
UPDATE public.advertising_partners
   SET partner_type = 'captain_services'
 WHERE id = '66666666-6666-4666-8666-666666666601'
   AND partner_type IS NULL;

UPDATE public.advertising_partners
   SET partner_type = 'corporate'
 WHERE id = '66666666-6666-4666-8666-666666666602'
   AND partner_type IS NULL;

UPDATE public.advertising_partners
   SET partner_type = 'rider_acquisition'
 WHERE partner_type IS NULL;

ALTER TABLE public.advertising_partners
  ALTER COLUMN partner_type SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'advertising_partners_partner_type_check'
       AND conrelid = 'public.advertising_partners'::regclass
  ) THEN
    ALTER TABLE public.advertising_partners
      ADD CONSTRAINT advertising_partners_partner_type_check
      CHECK (
        partner_type IN (
          'rider_acquisition',
          'captain_services',
          'vehicles',
          'venues',
          'corporate',
          'payments',
          'technology',
          'community'
        )
      );
  END IF;
END;
$$;

-- إضافة الشركاء الثلاثة الحقيقيين (بدون اتفاقات — تُضاف تفاصيل كل اتفاق لاحقاً من الواجهة)
INSERT INTO public.advertising_partners (
  id, name_ar, partner_type, product_or_scale, channel_type, proposal_summary, status_label
)
VALUES
  (
    '66666666-6666-4666-8666-666666666603',
    'سوبر ماركت كازيون',
    'rider_acquisition',
    'فروع القاهرة الكبرى',
    'باركود QR على الكاشير',
    'شراكة لاستقطاب الركاب عبر باركود على نقاط الدفع بفروع القاهرة الكبرى — تفاصيل الاتفاق تُستكمل لاحقاً.',
    'قيد التفاوض'
  ),
  (
    '66666666-6666-4666-8666-666666666604',
    'أوشن فودز — لامبادا',
    'rider_acquisition',
    'حملة منتج لامبادا',
    'حملة كوبونات مدفوعة مسبقاً',
    'حملة ترويجية لمنتج لامبادا (تفاصيل الاتفاق وعدد الكوبونات تُستكمل لاحقاً).',
    'قيد الاتفاق'
  ),
  (
    '66666666-6666-4666-8666-666666666605',
    'مراكز رنين',
    'corporate',
    'خدمات النقل والطرود',
    'كوبونات خدمات النقل والطرود',
    'توفير كوبونات لخدمات النقل والطرود لصالح مراكز رنين — تفاصيل الاتفاق تُستكمل لاحقاً.',
    'قيد التفاوض'
  )
ON CONFLICT (id) DO NOTHING;

-- 2) جدول اتفاقات الشركاء (partner_agreements)
CREATE TABLE IF NOT EXISTS public.partner_agreements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agreement_code text NOT NULL UNIQUE,
  ad_partner_id uuid NOT NULL REFERENCES public.advertising_partners(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('coupons', 'barcode', 'general')),
  title text NOT NULL CHECK (length(trim(title)) > 0),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'closed')),
  signed_on date,
  paid_amount numeric(12,2),
  operating_fee numeric(12,2),
  coupon_value numeric(10,2),
  coupons_total integer,
  terms_notes text,
  created_by uuid REFERENCES public.portal_users(id) ON DELETE SET NULL,
  created_by_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT partner_agreements_signed_on_check CHECK (
    status = 'draft' OR signed_on IS NOT NULL
  ),
  CONSTRAINT partner_agreements_coupons_fields_check CHECK (
    (
      kind = 'coupons'
      AND paid_amount IS NOT NULL AND paid_amount > 0
      AND operating_fee IS NOT NULL AND operating_fee >= 0 AND operating_fee <= paid_amount
      AND coupon_value IS NOT NULL AND coupon_value > 0
      AND coupons_total IS NOT NULL AND coupons_total > 0
    )
    OR (
      kind <> 'coupons'
      AND paid_amount IS NULL
      AND operating_fee IS NULL
      AND coupon_value IS NULL
      AND coupons_total IS NULL
    )
  )
);

-- 3) جدول تقارير الاستهلاك التراكمية (إضافة فقط — حذف آخر تقرير فقط للتصحيح)
CREATE TABLE IF NOT EXISTS public.agreement_usage_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agreement_id uuid NOT NULL REFERENCES public.partner_agreements(id) ON DELETE CASCADE,
  reported_on date NOT NULL,
  used_count integer NOT NULL CHECK (used_count >= 0),
  note text,
  created_by uuid REFERENCES public.portal_users(id) ON DELETE SET NULL,
  created_by_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agreement_id, reported_on)
);

-- 4) جدول المتابعة الخاصة (منفصل تماماً عن أي شاشة شريك)
CREATE TABLE IF NOT EXISTS public.agreement_followups (
  agreement_id uuid PRIMARY KEY REFERENCES public.partner_agreements(id) ON DELETE CASCADE,
  next_followup_on date,
  private_note text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 5) الفهارس
CREATE INDEX IF NOT EXISTS idx_advertising_partners_type ON public.advertising_partners(partner_type);
CREATE INDEX IF NOT EXISTS idx_partner_agreements_partner_id ON public.partner_agreements(ad_partner_id);
CREATE INDEX IF NOT EXISTS idx_partner_agreements_status ON public.partner_agreements(status);
CREATE INDEX IF NOT EXISTS idx_partner_agreements_kind ON public.partner_agreements(kind);
CREATE INDEX IF NOT EXISTS idx_agreement_usage_reports_agr_date ON public.agreement_usage_reports(agreement_id, reported_on DESC);
CREATE INDEX IF NOT EXISTS idx_agreement_followups_next_date ON public.agreement_followups(next_followup_on);

-- 6) المحفزات (Triggers) لتحديث التواريخ وتوليد الكود وفرض الصلاحيات الدقيقة
DROP TRIGGER IF EXISTS trg_partner_agreements_updated_at ON public.partner_agreements;
CREATE TRIGGER trg_partner_agreements_updated_at
  BEFORE UPDATE ON public.partner_agreements
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_agreement_followups_updated_at ON public.agreement_followups;
CREATE TRIGGER trg_agreement_followups_updated_at
  BEFORE UPDATE ON public.agreement_followups
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- توليد كود الاتفاق AGR-YYYY-NNNN + فرض المنشئ والصلاحية عند الإنشاء
CREATE OR REPLACE FUNCTION public.enforce_agreement_insert_auth()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users%ROWTYPE;
  v_year text;
  v_prefix text;
  v_seq integer;
BEGIN
  v_user := public.current_portal_user();
  IF v_user.id IS NULL OR NOT public.portal_has_perm('can_create_agreements') THEN
    RAISE EXCEPTION 'لا تملك صلاحية إنشاء اتفاق جديد';
  END IF;

  IF NEW.status <> 'draft' AND NOT public.portal_has_perm('can_change_agreement_status') THEN
    RAISE EXCEPTION 'لا تملك صلاحية تفعيل أو إغلاق الاتفاق عند الإنشاء';
  END IF;

  v_year := to_char(now() AT TIME ZONE 'Africa/Cairo', 'YYYY');
  v_prefix := 'AGR-' || v_year || '-';
  PERFORM pg_advisory_xact_lock(hashtext(v_prefix));

  SELECT COALESCE(MAX(substring(agreement_code from 10)::integer), 0) + 1
    INTO v_seq
    FROM public.partner_agreements
   WHERE agreement_code ~ ('^' || v_prefix || '[0-9]+$');

  NEW.agreement_code := v_prefix || lpad(v_seq::text, 4, '0');
  NEW.title := trim(NEW.title);
  NEW.created_by := v_user.id;
  NEW.created_by_name := v_user.display_name;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_agreement_insert_auth ON public.partner_agreements;
CREATE TRIGGER trg_enforce_agreement_insert_auth
  BEFORE INSERT ON public.partner_agreements
  FOR EACH ROW EXECUTE FUNCTION public.enforce_agreement_insert_auth();

-- حارس تعديل الاتفاق: فصل صلاحية تعديل البيانات عن تغيير الحالة + تجميد الحقول بعد أول تقرير
CREATE OR REPLACE FUNCTION public.enforce_agreement_update_auth()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users%ROWTYPE;
  v_data_changed boolean;
  v_status_changed boolean;
  v_has_reports boolean;
BEGIN
  v_user := public.current_portal_user();
  IF v_user.id IS NULL THEN
    RAISE EXCEPTION 'غير مصرح بتعديل الاتفاق';
  END IF;

  IF NEW.agreement_code IS DISTINCT FROM OLD.agreement_code THEN
    RAISE EXCEPTION 'لا يمكن تغيير كود الاتفاق بعد الإنشاء';
  END IF;

  IF NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_by_name IS DISTINCT FROM OLD.created_by_name THEN
    RAISE EXCEPTION 'لا يمكن تغيير بيانات منشئ الاتفاق';
  END IF;

  v_status_changed := (NEW.status IS DISTINCT FROM OLD.status);
  v_data_changed := (
    NEW.ad_partner_id IS DISTINCT FROM OLD.ad_partner_id
    OR NEW.kind IS DISTINCT FROM OLD.kind
    OR NEW.title IS DISTINCT FROM OLD.title
    OR NEW.signed_on IS DISTINCT FROM OLD.signed_on
    OR NEW.paid_amount IS DISTINCT FROM OLD.paid_amount
    OR NEW.operating_fee IS DISTINCT FROM OLD.operating_fee
    OR NEW.coupon_value IS DISTINCT FROM OLD.coupon_value
    OR NEW.coupons_total IS DISTINCT FROM OLD.coupons_total
    OR NEW.terms_notes IS DISTINCT FROM OLD.terms_notes
  );

  IF v_status_changed AND NOT public.portal_has_perm('can_change_agreement_status') THEN
    RAISE EXCEPTION 'لا تملك صلاحية تغيير حالة الاتفاق';
  END IF;

  IF v_data_changed AND NOT public.portal_has_perm('can_edit_agreements') THEN
    RAISE EXCEPTION 'لا تملك صلاحية تعديل بيانات الاتفاق';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.agreement_usage_reports r WHERE r.agreement_id = OLD.id
  ) INTO v_has_reports;

  IF v_has_reports THEN
    IF NEW.kind IS DISTINCT FROM OLD.kind
       OR NEW.ad_partner_id IS DISTINCT FROM OLD.ad_partner_id
       OR NEW.coupon_value IS DISTINCT FROM OLD.coupon_value
       OR NEW.coupons_total IS DISTINCT FROM OLD.coupons_total THEN
      RAISE EXCEPTION 'لا يمكن تعديل نوع الاتفاق أو الشريك أو قيمة وعدد الكوبونات بعد تسجيل تقارير استهلاك';
    END IF;
  END IF;

  NEW.title := trim(NEW.title);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_agreement_update_auth ON public.partner_agreements;
CREATE TRIGGER trg_enforce_agreement_update_auth
  BEFORE UPDATE ON public.partner_agreements
  FOR EACH ROW EXECUTE FUNCTION public.enforce_agreement_update_auth();

-- حارس حذف الاتفاق: مسموح فقط إذا كان draft وبدون أي تقارير
CREATE OR REPLACE FUNCTION public.enforce_agreement_delete_auth()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NOT public.portal_has_perm('can_delete_agreements') THEN
    RAISE EXCEPTION 'لا تملك صلاحية حذف الاتفاقات';
  END IF;

  IF OLD.status <> 'draft' THEN
    RAISE EXCEPTION 'لا يمكن حذف إلا الاتفاقات في حالة مسودة فقط';
  END IF;

  IF EXISTS (SELECT 1 FROM public.agreement_usage_reports r WHERE r.agreement_id = OLD.id) THEN
    RAISE EXCEPTION 'لا يمكن حذف اتفاق مرتبط بتقارير استهلاك';
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_agreement_delete_auth ON public.partner_agreements;
CREATE TRIGGER trg_enforce_agreement_delete_auth
  BEFORE DELETE ON public.partner_agreements
  FOR EACH ROW EXECUTE FUNCTION public.enforce_agreement_delete_auth();

-- سجل الأحداث للاتفاقات
CREATE OR REPLACE FUNCTION public.log_agreement_audit()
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
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF TG_OP = 'DELETE' THEN
    INSERT INTO public.portal_activity_log (
      category, action, actor_user_id, actor_name, actor_role, summary, details
    )
    VALUES (
      'partners',
      'agreement_deleted',
      v_user.id,
      v_user.display_name,
      v_user.role,
      'حذف مسودة اتفاق: ' || OLD.agreement_code || ' — ' || OLD.title,
      NULL
    );
    RETURN OLD;
  END IF;

  INSERT INTO public.portal_activity_log (
    category, action, actor_user_id, actor_name, actor_role, summary, details
  )
  VALUES (
    'partners',
    'agreement_saved',
    v_user.id,
    v_user.display_name,
    v_user.role,
    CASE WHEN TG_OP = 'INSERT'
      THEN 'إنشاء اتفاق جديد: ' || NEW.agreement_code || ' — ' || NEW.title
      ELSE 'تحديث اتفاق: ' || NEW.agreement_code || ' — ' || NEW.title
    END,
    'الحالة: ' || NEW.status
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_agreement_audit ON public.partner_agreements;
CREATE TRIGGER trg_log_agreement_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.partner_agreements
  FOR EACH ROW EXECUTE FUNCTION public.log_agreement_audit();

-- حارس إدراج تقارير الاستهلاك التراكمية
CREATE OR REPLACE FUNCTION public.enforce_usage_report_insert_auth()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users%ROWTYPE;
  v_agr public.partner_agreements%ROWTYPE;
  v_today date;
  v_last_date date;
  v_last_count integer;
BEGIN
  v_user := public.current_portal_user();
  IF v_user.id IS NULL OR NOT public.portal_has_perm('can_add_usage_reports') THEN
    RAISE EXCEPTION 'لا تملك صلاحية تسجيل تقارير الاستهلاك';
  END IF;

  SELECT *
    INTO v_agr
    FROM public.partner_agreements
   WHERE id = NEW.agreement_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'الاتفاق المحدد غير موجود';
  END IF;

  IF v_agr.kind = 'general' THEN
    RAISE EXCEPTION 'الاتفاقات العامة لا تقبل تقارير استهلاك رقمية';
  END IF;

  IF v_agr.status <> 'active' THEN
    RAISE EXCEPTION 'لا يمكن تسجيل تقرير إلا لاتفاق نشط';
  END IF;

  v_today := (now() AT TIME ZONE 'Africa/Cairo')::date;
  IF NEW.reported_on > v_today THEN
    RAISE EXCEPTION 'تاريخ التقرير لا يمكن أن يكون في المستقبل';
  END IF;

  SELECT r.reported_on, r.used_count
    INTO v_last_date, v_last_count
    FROM public.agreement_usage_reports r
   WHERE r.agreement_id = NEW.agreement_id
   ORDER BY r.reported_on DESC
   LIMIT 1;

  IF FOUND THEN
    IF NEW.reported_on <= v_last_date THEN
      RAISE EXCEPTION 'يجب أن يكون تاريخ التقرير أحدث من آخر تقرير مسجّل (%)', v_last_date;
    END IF;
    IF NEW.used_count < v_last_count THEN
      RAISE EXCEPTION 'العدد التراكمي لا يمكن أن يقل عن التقرير السابق (%)', v_last_count;
    END IF;
  END IF;

  IF v_agr.kind = 'coupons' AND NEW.used_count > v_agr.coupons_total THEN
    RAISE EXCEPTION 'العدد المستخدم يتجاوز إجمالي الكوبونات المتفق عليها (%)', v_agr.coupons_total;
  END IF;

  NEW.created_by := v_user.id;
  NEW.created_by_name := v_user.display_name;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_usage_report_insert_auth ON public.agreement_usage_reports;
CREATE TRIGGER trg_enforce_usage_report_insert_auth
  BEFORE INSERT ON public.agreement_usage_reports
  FOR EACH ROW EXECUTE FUNCTION public.enforce_usage_report_insert_auth();

-- منع تعديل تقارير الاستهلاك مطلقاً
CREATE OR REPLACE FUNCTION public.block_usage_report_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'لا يمكن تعديل تقارير الاستهلاك القديمة — يمكنك حذف آخر تقرير فقط وإعادة تسجيله';
END;
$$;

DROP TRIGGER IF EXISTS trg_block_usage_report_update ON public.agreement_usage_reports;
CREATE TRIGGER trg_block_usage_report_update
  BEFORE UPDATE ON public.agreement_usage_reports
  FOR EACH ROW EXECUTE FUNCTION public.block_usage_report_update();

-- السماح بحذف آخر تقرير فقط لتصحيح الخطأ
CREATE OR REPLACE FUNCTION public.enforce_usage_report_delete_auth()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NOT public.portal_has_perm('can_delete_last_report') THEN
    RAISE EXCEPTION 'لا تملك صلاحية حذف تقارير الاستهلاك';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM public.agreement_usage_reports r
     WHERE r.agreement_id = OLD.agreement_id
       AND r.reported_on > OLD.reported_on
  ) THEN
    RAISE EXCEPTION 'مسموح بحذف آخر تقرير استهلاك فقط لتصحيح الخطأ';
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_usage_report_delete_auth ON public.agreement_usage_reports;
CREATE TRIGGER trg_enforce_usage_report_delete_auth
  BEFORE DELETE ON public.agreement_usage_reports
  FOR EACH ROW EXECUTE FUNCTION public.enforce_usage_report_delete_auth();

-- سجل الأحداث لتقارير الاستهلاك
CREATE OR REPLACE FUNCTION public.log_usage_report_audit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users%ROWTYPE;
  v_code text;
BEGIN
  v_user := public.current_portal_user();
  IF v_user.id IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  SELECT agreement_code INTO v_code
    FROM public.partner_agreements
   WHERE id = COALESCE(NEW.agreement_id, OLD.agreement_id);

  IF TG_OP = 'DELETE' THEN
    INSERT INTO public.portal_activity_log (
      category, action, actor_user_id, actor_name, actor_role, summary, details
    )
    VALUES (
      'partners',
      'agreement_report_deleted',
      v_user.id,
      v_user.display_name,
      v_user.role,
      'حذف آخر تقرير استهلاك للاتفاق ' || COALESCE(v_code, ''),
      'التاريخ: ' || OLD.reported_on || ' · العدد: ' || OLD.used_count
    );
    RETURN OLD;
  END IF;

  INSERT INTO public.portal_activity_log (
    category, action, actor_user_id, actor_name, actor_role, summary, details
  )
  VALUES (
    'partners',
    'agreement_report_added',
    v_user.id,
    v_user.display_name,
    v_user.role,
    'تسجيل تقرير استهلاك للاتفاق ' || COALESCE(v_code, ''),
    'التاريخ: ' || NEW.reported_on || ' · العدد التراكمي: ' || NEW.used_count
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_usage_report_audit ON public.agreement_usage_reports;
CREATE TRIGGER trg_log_usage_report_audit
  AFTER INSERT OR DELETE ON public.agreement_usage_reports
  FOR EACH ROW EXECUTE FUNCTION public.log_usage_report_audit();

-- سجل الأحداث لتحديث المتابعة الخاصة (بدون نسخ نص الملاحظة الخاصة للسجل العام)
CREATE OR REPLACE FUNCTION public.log_followup_audit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.portal_users%ROWTYPE;
  v_code text;
BEGIN
  v_user := public.current_portal_user();
  IF v_user.id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT agreement_code INTO v_code
    FROM public.partner_agreements
   WHERE id = NEW.agreement_id;

  INSERT INTO public.portal_activity_log (
    category, action, actor_user_id, actor_name, actor_role, summary, details
  )
  VALUES (
    'partners',
    'agreement_followup_saved',
    v_user.id,
    v_user.display_name,
    v_user.role,
    'تحديث موعد متابعة الاتفاق ' || COALESCE(v_code, ''),
    CASE WHEN NEW.next_followup_on IS NOT NULL
      THEN 'الموعد القادم: ' || NEW.next_followup_on
      ELSE 'تمت إزالة الموعد'
    END
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_followup_audit ON public.agreement_followups;
CREATE TRIGGER trg_log_followup_audit
  AFTER INSERT OR UPDATE ON public.agreement_followups
  FOR EACH ROW EXECUTE FUNCTION public.log_followup_audit();

-- 7) سياسات الأمان RLS والصلاحيات الدقيقة للجداول الثلاثة + advertising_partners
ALTER TABLE public.partner_agreements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agreement_usage_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agreement_followups ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.partner_agreements TO anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.agreement_usage_reports TO anon, authenticated;
REVOKE UPDATE ON public.agreement_usage_reports FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agreement_followups TO anon, authenticated;

-- سياسة قراءة إضافية لشركاء الترويج لمن لديه صلاحيات الاتفاقات أو المتابعة
DROP POLICY IF EXISTS "advertising_partners_agreements_select" ON public.advertising_partners;
CREATE POLICY "advertising_partners_agreements_select" ON public.advertising_partners
  FOR SELECT TO anon, authenticated
  USING (
    public.portal_has_perm('can_view_agreements')
    OR public.portal_has_perm('can_create_agreements')
    OR public.portal_has_perm('can_edit_agreements')
    OR public.portal_has_perm('can_change_agreement_status')
    OR public.portal_has_perm('can_view_usage_reports')
    OR public.portal_has_perm('can_add_usage_reports')
    OR public.portal_has_perm('can_view_contract_followups')
    OR public.portal_has_perm('can_edit_contract_followups')
  );

-- سياسات partner_agreements
DROP POLICY IF EXISTS "partner_agreements_select_policy" ON public.partner_agreements;
CREATE POLICY "partner_agreements_select_policy" ON public.partner_agreements
  FOR SELECT TO anon, authenticated
  USING (
    public.portal_has_perm('can_view_agreements')
    OR public.portal_has_perm('can_create_agreements')
    OR public.portal_has_perm('can_edit_agreements')
    OR public.portal_has_perm('can_change_agreement_status')
    OR public.portal_has_perm('can_delete_agreements')
    OR public.portal_has_perm('can_view_usage_reports')
    OR public.portal_has_perm('can_add_usage_reports')
    OR public.portal_has_perm('can_delete_last_report')
    OR public.portal_has_perm('can_view_contract_followups')
    OR public.portal_has_perm('can_edit_contract_followups')
  );

DROP POLICY IF EXISTS "partner_agreements_insert_policy" ON public.partner_agreements;
CREATE POLICY "partner_agreements_insert_policy" ON public.partner_agreements
  FOR INSERT TO anon, authenticated
  WITH CHECK (public.portal_has_perm('can_create_agreements'));

DROP POLICY IF EXISTS "partner_agreements_update_policy" ON public.partner_agreements;
CREATE POLICY "partner_agreements_update_policy" ON public.partner_agreements
  FOR UPDATE TO anon, authenticated
  USING (
    public.portal_has_perm('can_edit_agreements')
    OR public.portal_has_perm('can_change_agreement_status')
  )
  WITH CHECK (
    public.portal_has_perm('can_edit_agreements')
    OR public.portal_has_perm('can_change_agreement_status')
  );

DROP POLICY IF EXISTS "partner_agreements_delete_policy" ON public.partner_agreements;
CREATE POLICY "partner_agreements_delete_policy" ON public.partner_agreements
  FOR DELETE TO anon, authenticated
  USING (public.portal_has_perm('can_delete_agreements'));

-- سياسات agreement_usage_reports (إضافة فقط + حذف الأخير فقط)
DROP POLICY IF EXISTS "usage_reports_select_policy" ON public.agreement_usage_reports;
CREATE POLICY "usage_reports_select_policy" ON public.agreement_usage_reports
  FOR SELECT TO anon, authenticated
  USING (
    public.portal_has_perm('can_view_usage_reports')
    OR public.portal_has_perm('can_add_usage_reports')
    OR public.portal_has_perm('can_delete_last_report')
  );

DROP POLICY IF EXISTS "usage_reports_insert_policy" ON public.agreement_usage_reports;
CREATE POLICY "usage_reports_insert_policy" ON public.agreement_usage_reports
  FOR INSERT TO anon, authenticated
  WITH CHECK (public.portal_has_perm('can_add_usage_reports'));

DROP POLICY IF EXISTS "usage_reports_delete_policy" ON public.agreement_usage_reports;
CREATE POLICY "usage_reports_delete_policy" ON public.agreement_usage_reports
  FOR DELETE TO anon, authenticated
  USING (public.portal_has_perm('can_delete_last_report'));

-- سياسات agreement_followups (خاصة ومستقلة تماماً)
DROP POLICY IF EXISTS "agreement_followups_select_policy" ON public.agreement_followups;
CREATE POLICY "agreement_followups_select_policy" ON public.agreement_followups
  FOR SELECT TO anon, authenticated
  USING (
    public.portal_has_perm('can_view_contract_followups')
    OR public.portal_has_perm('can_edit_contract_followups')
  );

DROP POLICY IF EXISTS "agreement_followups_write_policy" ON public.agreement_followups;
CREATE POLICY "agreement_followups_write_policy" ON public.agreement_followups
  FOR ALL TO anon, authenticated
  USING (public.portal_has_perm('can_edit_contract_followups'))
  WITH CHECK (public.portal_has_perm('can_edit_contract_followups'));
