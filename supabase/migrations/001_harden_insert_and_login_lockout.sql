-- =============================================================================
-- Migration 001: تشديد أمان إنشاء الكشوفات + حماية تسجيل الدخول من المحاولات المتكررة
-- آمن للتنفيذ على قاعدة بيانات تحتوي على بيانات حقيقية (لا يهدم أي جدول أو صف).
-- =============================================================================

-- 1) أعمدة القفل المؤقت ضد تخمين كلمات المرور (idempotent)
ALTER TABLE public.portal_users
  ADD COLUMN IF NOT EXISTS failed_login_attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS locked_until timestamptz;

-- 2) حارس INSERT على vehicle_inspections
-- يمنع أي شريك أو مستخدم من تمرير admin_review_status='approved' أو تزوير
-- اسم المراجع أو المرسل أو ربط الكشف بفرع يتبع شريكاً آخر عند الإنشاء.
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

  -- فرض هوية المرسل الحقيقية من جلسة الخادم
  NEW.submitted_by_user_id := v_user.id;
  NEW.submitted_by_name := v_user.display_name;

  -- التحقق من أن الفرع يتبع نفس الشريك (إن وُجد)
  IF NEW.branch_id IS NOT NULL THEN
    SELECT b.partner_id
      INTO v_branch_partner_id
      FROM public.partner_branches b
     WHERE b.id = NEW.branch_id;

    IF v_branch_partner_id IS NULL OR v_branch_partner_id IS DISTINCT FROM NEW.partner_id THEN
      RAISE EXCEPTION 'الفرع المحدد لا يتبع هذا الشريك';
    END IF;
  END IF;

  -- فرض الحالة الأولية وتصفير حقول المراجعة والاعتماد لكل كشف جديد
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

DROP TRIGGER IF EXISTS trg_enforce_inspection_insert_auth ON public.vehicle_inspections;
CREATE TRIGGER trg_enforce_inspection_insert_auth
  BEFORE INSERT ON public.vehicle_inspections
  FOR EACH ROW EXECUTE FUNCTION public.enforce_inspection_insert_auth();

-- 3) تشديد حارس UPDATE لمنع تغيير هوية المرسل أيضاً لغير المسؤول العام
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

  IF NEW.preliminary_status IS DISTINCT FROM OLD.preliminary_status
     OR NEW.preliminary_note IS DISTINCT FROM OLD.preliminary_note THEN
    IF NOT public.portal_has_perm('can_pass_preliminary') THEN
      RAISE EXCEPTION 'لا تملك صلاحية التمرير المبدئي';
    END IF;
    NEW.preliminary_by := v_user.display_name;
    NEW.preliminary_at := now();
  END IF;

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

-- 4) تحديث portal_login بإضافة عدّاد محاولات فاشلة وقفل مؤقت ذري
-- 5 محاولات خاطئة متتالية => قفل الحساب لمدة 15 دقيقة تلقائياً.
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

  -- فحص حالة القفل المؤقت (إرجاع NULL موحّد يمنع كشف وجود الحساب ولا يتراجع عن التعديلات)
  IF v_user.locked_until IS NOT NULL AND v_user.locked_until > now() THEN
    RETURN NULL;
  END IF;

  -- كلمة مرور خاطئة => زيادة العدّاد وتفعيل القفل عند بلوغ الحد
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

  -- تصفير عدّاد الفشل والقفل عند الدخول الناجح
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

-- 5) فك القفل المؤقت تلقائياً عند إعادة تعيين كلمة المرور من المسؤول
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
