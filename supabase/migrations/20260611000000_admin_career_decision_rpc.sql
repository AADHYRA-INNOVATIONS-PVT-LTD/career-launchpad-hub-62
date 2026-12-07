-- ==============================================================================
-- Migration: 20260611000000_admin_career_decision_rpc.sql
-- Description: Add SECURITY DEFINER RPC for admins to shortlist or reject
--              a career application and notify the candidate in real time.
-- ==============================================================================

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
  SET overall_status = p_decision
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
