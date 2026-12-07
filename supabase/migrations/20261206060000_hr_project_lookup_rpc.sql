-- Dedicated HR lookup RPC so HR interns and admins can look up any Project ID
-- and inspect both its project details and linked portal login ID account details.

CREATE OR REPLACE FUNCTION public.hr_lookup_project_details(p_query TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_query TEXT := upper(trim(coalesce(p_query, '')));
  v_project public.hr_student_projects;
  v_account public.project_portal_accounts;
  v_is_hr BOOLEAN := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in as HR to look up project details.';
  END IF;
  IF v_query = '' THEN
    RAISE EXCEPTION 'Enter a Project ID or Login ID to search.';
  END IF;

  SELECT (
    public.has_role(v_uid, 'admin'::public.app_role)
    OR EXISTS (
      SELECT 1 FROM public.internships i
      WHERE i.user_id = v_uid AND i.program_type = 'hr'
    )
    OR EXISTS (
      SELECT 1 FROM public.hr_student_projects p
      WHERE p.hr_intern_id = v_uid
    )
  ) INTO v_is_hr;

  IF NOT v_is_hr THEN
    RAISE EXCEPTION 'Only HR coordinators or admins can access HR project lookup.';
  END IF;

  SELECT * INTO v_project
  FROM public.hr_student_projects
  WHERE upper(project_code) = v_query
     OR upper(coalesce(project_portal_account_id, '')) = v_query
  ORDER BY created_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF v_project.project_portal_account_id IS NOT NULL THEN
    SELECT * INTO v_account
    FROM public.project_portal_accounts
    WHERE upper(project_account_id) = upper(v_project.project_portal_account_id)
    LIMIT 1;
  END IF;

  RETURN jsonb_build_object(
    'project', to_jsonb(v_project),
    'portal_account', CASE WHEN v_account.id IS NOT NULL THEN to_jsonb(v_account) ELSE NULL END
  );
END;
$$;

REVOKE ALL ON FUNCTION public.hr_lookup_project_details(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hr_lookup_project_details(TEXT) TO authenticated;
