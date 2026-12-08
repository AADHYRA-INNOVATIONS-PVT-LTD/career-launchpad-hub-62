-- ==============================================================================
-- Migration: 20260610000000_hr_notification_details.sql
-- Description: Enrich admin_update_hr_interview in-app notification body with
--              interview mode (Zoom vs In-Office), IST slot time, Zoom URL /
--              Bengaluru office venue, and HR remarks.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.admin_update_hr_interview(
  p_application_id UUID,
  p_status TEXT,
  p_scheduled_at TIMESTAMPTZ DEFAULT NULL,
  p_meeting_url TEXT DEFAULT NULL,
  p_hr_notes TEXT DEFAULT NULL
)
RETURNS public.career_hr_interviews
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_hr public.career_hr_interviews;
  v_app public.career_applications;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'admin_required' USING ERRCODE = '42501';
  END IF;

  UPDATE public.career_hr_interviews
  SET
    status = p_status,
    scheduled_at = COALESCE(p_scheduled_at, scheduled_at),
    meeting_url = COALESCE(NULLIF(trim(COALESCE(p_meeting_url, '')), ''), meeting_url),
    hr_notes = COALESCE(NULLIF(trim(COALESCE(p_hr_notes, '')), ''), hr_notes),
    updated_at = now()
  WHERE application_id = p_application_id
  RETURNING * INTO v_hr;

  IF v_hr.id IS NULL THEN
    RAISE EXCEPTION 'hr_record_not_found' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_app FROM public.career_applications WHERE id = p_application_id;

  IF p_status = 'completed' AND v_app.overall_status NOT IN ('paid', 'shortlisted', 'rejected', 'disqualified') THEN
    UPDATE public.career_applications SET overall_status = 'hr_completed', current_step = 6 WHERE id = p_application_id;
  ELSIF p_status = 'scheduled' AND v_app.overall_status NOT IN ('paid', 'shortlisted', 'rejected', 'disqualified') THEN
    UPDATE public.career_applications SET overall_status = 'hr_scheduled', current_step = 6 WHERE id = p_application_id;
  END IF;

  INSERT INTO public.notifications (user_id, type, title, body, link)
  VALUES (
    v_hr.user_id,
    'career_hr_updated',
    'HR Interview ' || initcap(replace(p_status, '_', ' ')),
    (
      CASE
        WHEN v_hr.interview_mode = 'zoom' THEN 'Zoom Video Meeting'
        ELSE 'In-Office Face-to-Face Interview'
      END
      || ' — Status: ' || p_status
      || CASE
           WHEN v_hr.scheduled_at IS NOT NULL THEN ' • Scheduled: ' || to_char(v_hr.scheduled_at AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY, HH12:MI AM') || ' IST'
           ELSE ''
         END
      || CASE
           WHEN v_hr.interview_mode = 'zoom' AND v_hr.meeting_url IS NOT NULL THEN ' • Link: ' || v_hr.meeting_url
           WHEN v_hr.interview_mode = 'in_office' AND p_status = 'scheduled' THEN ' • Venue: ' || v_hr.office_address
           ELSE ''
         END
      || CASE
           WHEN v_hr.hr_notes IS NOT NULL THEN ' • Note: ' || v_hr.hr_notes
           ELSE ''
         END
    ),
    '/dashboard/interview'
  );

  RETURN v_hr;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_update_hr_interview(UUID, TEXT, TIMESTAMPTZ, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_hr_interview(UUID, TEXT, TIMESTAMPTZ, TEXT, TEXT) TO authenticated;
