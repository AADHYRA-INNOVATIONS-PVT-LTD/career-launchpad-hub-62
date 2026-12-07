-- Allow HR to assign client/company projects to a Software Intern as soon as 50% advance is verified,
-- allow the assigned Software Intern to view their assigned projects via RLS, and update work status.

DROP POLICY IF EXISTS hr_student_projects_select_authorized ON public.hr_student_projects;
CREATE POLICY hr_student_projects_select_authorized
  ON public.hr_student_projects FOR SELECT TO authenticated
  USING (
    auth.uid() = hr_intern_id
    OR auth.uid() = student_user_id
    OR auth.uid() = project_portal_user_id
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
    OR (
      assigned_software_intern_ref IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.internships intern
        JOIN auth.users auth_user ON auth_user.id = intern.user_id
        LEFT JOIN public.profiles profile ON profile.user_id = intern.user_id
        WHERE intern.user_id = auth.uid()
          AND intern.program_type = 'software'
          AND (
            lower(intern.intern_code) = lower(hr_student_projects.assigned_software_intern_ref)
            OR lower(auth_user.email) = lower(hr_student_projects.assigned_software_intern_ref)
            OR (
              length(regexp_replace(coalesce(profile.mobile, ''), '[^0-9]', '', 'g')) >= 10
              AND length(regexp_replace(coalesce(hr_student_projects.assigned_software_intern_ref, ''), '[^0-9]', '', 'g')) >= 10
              AND right(regexp_replace(coalesce(profile.mobile, ''), '[^0-9]', '', 'g'), 10)
                = right(regexp_replace(coalesce(hr_student_projects.assigned_software_intern_ref, ''), '[^0-9]', '', 'g'), 10)
            )
            OR hr_student_projects.assigned_software_intern_ref = auth.uid()::TEXT
          )
      )
    )
  );

CREATE OR REPLACE FUNCTION public.assign_hr_student_project_software_intern(
  p_project_code TEXT,
  p_intern_reference TEXT
)
RETURNS public.hr_student_projects
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_project public.hr_student_projects;
BEGIN
  IF auth.uid() IS NULL OR coalesce(trim(p_intern_reference), '') = '' THEN
    RAISE EXCEPTION 'Enter a Software Intern ID, email, or mobile number.';
  END IF;

  UPDATE public.hr_student_projects
  SET assigned_software_intern_ref = trim(p_intern_reference), updated_at = now()
  WHERE upper(project_code) = upper(trim(p_project_code))
    AND (
      (payment_status = 'fully_paid' AND payment_verified_at IS NOT NULL)
      OR (
        project_category IN ('individual_client', 'company')
        AND (
          advance_verified_at IS NOT NULL
          OR payment_status IN ('advance_paid', 'awaiting_balance', 'balance_submitted')
        )
      )
    )
    AND (hr_intern_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
  RETURNING * INTO v_project;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Verify full payment (or 50%% advance for client/company projects) before assigning this project.';
  END IF;

  RETURN v_project;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_hr_student_project_work_status(
  p_project_code TEXT,
  p_work_status TEXT,
  p_note TEXT DEFAULT NULL
)
RETURNS public.hr_student_projects
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_project public.hr_student_projects;
BEGIN
  IF p_work_status NOT IN ('not_started', 'in_progress', 'under_review', 'completed') THEN
    RAISE EXCEPTION 'Invalid project status.';
  END IF;
  UPDATE public.hr_student_projects project
  SET work_status = p_work_status,
      work_status_note = nullif(trim(p_note), ''),
      work_status_updated_at = now(),
      updated_at = now()
  WHERE upper(project.project_code) = upper(trim(p_project_code))
    AND (
      project.payment_status = 'fully_paid'
      OR (
        project.project_category IN ('individual_client', 'company')
        AND (
          project.advance_verified_at IS NOT NULL
          OR project.payment_status IN ('advance_paid', 'awaiting_balance', 'balance_submitted')
        )
      )
    )
    AND EXISTS (
      SELECT 1
      FROM public.internships intern
      JOIN auth.users auth_user ON auth_user.id = intern.user_id
      LEFT JOIN public.profiles profile ON profile.user_id = intern.user_id
      WHERE intern.user_id = auth.uid()
        AND intern.program_type = 'software'
        AND (
          lower(intern.intern_code) = lower(project.assigned_software_intern_ref)
          OR lower(auth_user.email) = lower(project.assigned_software_intern_ref)
          OR (
            length(regexp_replace(coalesce(profile.mobile, ''), '[^0-9]', '', 'g')) >= 10
            AND length(regexp_replace(coalesce(project.assigned_software_intern_ref, ''), '[^0-9]', '', 'g')) >= 10
            AND right(regexp_replace(coalesce(profile.mobile, ''), '[^0-9]', '', 'g'), 10)
              = right(regexp_replace(coalesce(project.assigned_software_intern_ref, ''), '[^0-9]', '', 'g'), 10)
          )
          OR project.assigned_software_intern_ref = auth.uid()::TEXT
        )
    )
  RETURNING project.* INTO v_project;
  IF NOT FOUND THEN RAISE EXCEPTION 'Only the assigned Software Intern can update this paid project.'; END IF;
  RETURN v_project;
END;
$$;
