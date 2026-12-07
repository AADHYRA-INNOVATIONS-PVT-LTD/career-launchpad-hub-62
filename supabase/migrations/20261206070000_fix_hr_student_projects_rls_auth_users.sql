-- Fix RLS policy on hr_student_projects: authenticated role cannot read auth.users
-- directly inside a table policy; encapsulate the Software Intern match inside a
-- SECURITY DEFINER helper function instead.

CREATE OR REPLACE FUNCTION public.is_assigned_software_intern(p_assigned_ref TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL OR coalesce(trim(p_assigned_ref), '') = '' THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.internships intern
      JOIN auth.users auth_user ON auth_user.id = intern.user_id
      LEFT JOIN public.profiles profile ON profile.user_id = intern.user_id
      WHERE intern.user_id = auth.uid()
        AND intern.program_type = 'software'
        AND (
          lower(intern.intern_code) = lower(trim(p_assigned_ref))
          OR lower(auth_user.email) = lower(trim(p_assigned_ref))
          OR (
            length(regexp_replace(coalesce(profile.mobile, ''), '[^0-9]', '', 'g')) >= 10
            AND length(regexp_replace(trim(p_assigned_ref), '[^0-9]', '', 'g')) >= 10
            AND right(regexp_replace(coalesce(profile.mobile, ''), '[^0-9]', '', 'g'), 10)
              = right(regexp_replace(trim(p_assigned_ref), '[^0-9]', '', 'g'), 10)
          )
          OR trim(p_assigned_ref) = auth.uid()::TEXT
        )
    )
  END;
$$;

REVOKE ALL ON FUNCTION public.is_assigned_software_intern(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_assigned_software_intern(TEXT) TO authenticated;

DROP POLICY IF EXISTS hr_student_projects_select_authorized ON public.hr_student_projects;
CREATE POLICY hr_student_projects_select_authorized
  ON public.hr_student_projects FOR SELECT TO authenticated
  USING (
    auth.uid() = hr_intern_id
    OR auth.uid() = student_user_id
    OR auth.uid() = project_portal_user_id
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.is_assigned_software_intern(assigned_software_intern_ref)
  );
