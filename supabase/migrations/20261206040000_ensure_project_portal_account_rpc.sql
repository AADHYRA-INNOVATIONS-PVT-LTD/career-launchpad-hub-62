-- Ensure every project portal login (STP-001, CLP-001, CMP-001) is atomically
-- allocated and persisted in Supabase regardless of RLS or stale browser localStorage.

CREATE OR REPLACE FUNCTION public.ensure_project_portal_account(
  p_category TEXT,
  p_full_name TEXT DEFAULT NULL,
  p_email TEXT DEFAULT NULL,
  p_mobile TEXT DEFAULT NULL,
  p_organization TEXT DEFAULT NULL
)
RETURNS public.project_portal_accounts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_account public.project_portal_accounts;
  v_prefix TEXT;
  v_max_seq INTEGER;
  v_next_id TEXT;
  v_email TEXT;
  v_name TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to access your project portal account.';
  END IF;
  IF p_category NOT IN ('student', 'client', 'company') THEN
    RAISE EXCEPTION 'Invalid project login category.';
  END IF;

  SELECT u.email INTO v_email FROM auth.users u WHERE u.id = v_uid;
  v_email := COALESCE(NULLIF(trim(p_email), ''), v_email, '');
  v_name := COALESCE(NULLIF(trim(p_full_name), ''), NULLIF(split_part(v_email, '@', 1), ''), 'Project User');

  -- Serialize ID generation per category so concurrent sign-ins never collide on UNIQUE(project_account_id).
  PERFORM pg_advisory_xact_lock(hashtext('project_portal_accounts:' || p_category));

  SELECT * INTO v_account
  FROM public.project_portal_accounts
  WHERE user_id = v_uid AND category = p_category;

  IF FOUND THEN
    UPDATE public.project_portal_accounts
    SET full_name = v_name,
        email = CASE WHEN v_email <> '' THEN v_email ELSE email END,
        mobile = COALESCE(NULLIF(trim(p_mobile), ''), mobile),
        organization = COALESCE(NULLIF(trim(p_organization), ''), organization),
        last_login_at = now(),
        updated_at = now()
    WHERE id = v_account.id
    RETURNING * INTO v_account;
    RETURN v_account;
  END IF;

  v_prefix := CASE p_category
    WHEN 'student' THEN 'STP'
    WHEN 'client' THEN 'CLP'
    WHEN 'company' THEN 'CMP'
  END;

  SELECT COALESCE(MAX((regexp_match(upper(project_account_id), '^' || v_prefix || '-([0-9]+)$'))[1]::INTEGER), 0)
  INTO v_max_seq
  FROM public.project_portal_accounts
  WHERE category = p_category;

  v_next_id := v_prefix || '-' || lpad((v_max_seq + 1)::TEXT, 3, '0');

  INSERT INTO public.project_portal_accounts (
    project_account_id,
    user_id,
    category,
    full_name,
    email,
    mobile,
    organization,
    status,
    last_login_at
  )
  VALUES (
    v_next_id,
    v_uid,
    p_category,
    v_name,
    v_email,
    NULLIF(trim(p_mobile), ''),
    NULLIF(trim(p_organization), ''),
    'active',
    now()
  )
  RETURNING * INTO v_account;

  RETURN v_account;
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_project_portal_account(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_project_portal_account(TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
