-- ==============================================================================
-- Migration: 20260612000000_rejected_reapply_cooldown.sql
-- Description: Track rejected_at on career_applications and enforce a 30-day
--              cooldown in register_career_application after a 'rejected'
--              application before allowing a candidate to re-apply & retake MCQ.
-- ==============================================================================

ALTER TABLE public.career_applications
  ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMPTZ;

UPDATE public.career_applications
SET rejected_at = updated_at
WHERE overall_status = 'rejected'
  AND rejected_at IS NULL;

CREATE OR REPLACE FUNCTION public.admin_decide_career_application(
  p_application_id UUID,
  p_decision TEXT,
  p_notes TEXT DEFAULT NULL
)
RETURNS public.career_applications
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_app public.career_applications;
  v_role_title TEXT;
  v_role_slug TEXT;
  v_clean_notes TEXT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'admin_required' USING ERRCODE = '42501';
  END IF;

  IF p_decision NOT IN ('shortlisted', 'rejected') THEN
    RAISE EXCEPTION 'invalid_decision' USING ERRCODE = '22023';
  END IF;

  v_clean_notes := NULLIF(trim(COALESCE(p_notes, '')), '');

  UPDATE public.career_applications
  SET
    overall_status = p_decision,
    rejected_at = CASE WHEN p_decision = 'rejected' THEN now() ELSE NULL END
  WHERE id = p_application_id
  RETURNING * INTO v_app;

  IF v_app.id IS NULL THEN
    RAISE EXCEPTION 'application_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF v_clean_notes IS NOT NULL THEN
    UPDATE public.career_hr_interviews
    SET hr_notes = v_clean_notes, updated_at = now()
    WHERE application_id = p_application_id;
  END IF;

  SELECT title, slug INTO v_role_title, v_role_slug
  FROM public.career_roles
  WHERE id = v_app.career_role_id;

  INSERT INTO public.notifications (user_id, type, title, body, link)
  VALUES (
    v_app.user_id,
    CASE WHEN p_decision = 'shortlisted' THEN 'career_shortlisted' ELSE 'career_rejected' END,
    CASE WHEN p_decision = 'shortlisted' THEN 'Application Shortlisted!' ELSE 'Application Decision Updated' END,
    CASE
      WHEN p_decision = 'shortlisted' THEN
        'Congratulations! Your application ' || v_app.application_code || ' for ' || COALESCE(v_role_title, 'Career Role') || ' has been shortlisted.'
      ELSE
        'Your application ' || v_app.application_code || ' for ' || COALESCE(v_role_title, 'Career Role') || ' was not selected at this stage.'
    END
    || CASE WHEN v_clean_notes IS NOT NULL THEN ' • Note: ' || v_clean_notes ELSE '' END,
    CASE WHEN v_role_slug IS NOT NULL THEN '/career/apply/' || v_role_slug ELSE '/dashboard/interview' END
  );

  RETURN v_app;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_decide_career_application(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_decide_career_application(UUID, TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.register_career_application(
  p_role_slug TEXT,
  p_full_name TEXT,
  p_email TEXT,
  p_mobile TEXT,
  p_experience_level TEXT,
  p_years_of_experience NUMERIC DEFAULT 0,
  p_highest_qualification TEXT DEFAULT '',
  p_college_or_company TEXT DEFAULT NULL,
  p_city TEXT DEFAULT NULL,
  p_skills TEXT[] DEFAULT '{}'::text[],
  p_resume_path TEXT DEFAULT NULL,
  p_cover_note TEXT DEFAULT NULL
)
RETURNS public.career_applications
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_uid UUID;
  v_email_confirmed_at TIMESTAMPTZ;
  v_role public.career_roles;
  v_fee INTEGER;
  v_last_rejected_at TIMESTAMPTZ;
  v_app public.career_applications;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  SELECT email_confirmed_at INTO v_email_confirmed_at
  FROM auth.users WHERE id = v_uid;

  IF v_email_confirmed_at IS NULL THEN
    RAISE EXCEPTION 'email_not_verified' USING ERRCODE = '42501';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('career_app_' || v_uid::text));

  IF p_experience_level NOT IN ('fresher', 'experienced') THEN
    RAISE EXCEPTION 'invalid_experience_level' USING ERRCODE = '22023';
  END IF;

  IF p_resume_path IS NOT NULL AND p_resume_path NOT LIKE (v_uid::text || '/%') THEN
    RAISE EXCEPTION 'invalid_resume_path' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_role
  FROM public.career_roles
  WHERE slug = p_role_slug AND is_active = true;

  IF v_role.id IS NULL THEN
    RAISE EXCEPTION 'role_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.career_applications
    WHERE user_id = v_uid
      AND career_role_id = v_role.id
      AND overall_status <> 'rejected'
  ) THEN
    RAISE EXCEPTION 'duplicate_application' USING ERRCODE = '23505';
  END IF;

  SELECT COALESCE(rejected_at, updated_at) INTO v_last_rejected_at
  FROM public.career_applications
  WHERE user_id = v_uid
    AND career_role_id = v_role.id
    AND overall_status = 'rejected'
  ORDER BY COALESCE(rejected_at, updated_at) DESC
  LIMIT 1;

  IF v_last_rejected_at IS NOT NULL AND now() < (v_last_rejected_at + interval '30 days') THEN
    RAISE EXCEPTION 'reapply_cooldown_active' USING ERRCODE = '42501';
  END IF;

  v_fee := CASE
    WHEN p_experience_level = 'experienced' THEN v_role.experienced_fee_inr
    ELSE v_role.fresher_fee_inr
  END;

  INSERT INTO public.career_applications (
    user_id,
    career_role_id,
    full_name,
    email,
    mobile,
    experience_level,
    years_of_experience,
    highest_qualification,
    college_or_company,
    city,
    skills,
    resume_path,
    cover_note,
    current_step,
    overall_status,
    fee_amount_inr
  ) VALUES (
    v_uid,
    v_role.id,
    trim(p_full_name),
    trim(p_email),
    trim(p_mobile),
    p_experience_level,
    COALESCE(p_years_of_experience, 0),
    trim(COALESCE(p_highest_qualification, '')),
    NULLIF(trim(COALESCE(p_college_or_company, '')), ''),
    NULLIF(trim(COALESCE(p_city, '')), ''),
    COALESCE(p_skills, '{}'::text[]),
    p_resume_path,
    NULLIF(trim(COALESCE(p_cover_note, '')), ''),
    3,
    'registered',
    v_fee
  )
  RETURNING * INTO v_app;

  UPDATE public.career_roles
  SET applicants_count = applicants_count + 1
  WHERE id = v_role.id;

  INSERT INTO public.notifications (user_id, type, title, body, link)
  VALUES (
    v_uid,
    'career_registered',
    'Application Registered: ' || v_role.title,
    'Your application ' || v_app.application_code || ' is registered. Proceed to Step 3 (AI-Proctored MCQ Round).',
    '/career/apply/' || v_role.slug
  );

  RETURN v_app;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.register_career_application(TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT, TEXT[], TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_career_application(TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT, TEXT[], TEXT, TEXT) TO authenticated;
