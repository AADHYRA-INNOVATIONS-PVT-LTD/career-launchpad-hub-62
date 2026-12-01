-- ==============================================================================
-- Production Hardened Migration: 02_role_security_FINAL.sql
-- Environment Target: Supabase LIVE / Production (csllteiujfpkblpsjcrp)
-- Execution Order: 3rd (Run AFTER 00_pre_migration_enum_extension_FINAL.sql and
--                  01_phase1_schema_FINAL.sql have been successfully executed)
-- Description: Secures public.user_roles against client privilege escalation,
--              establishes SELECT-only RLS, manages table grants, provides concurrency-
--              safe triggers on employers, hardens is_admin/has_role, and provides
--              hardened admin role management RPCs.
-- Characteristics: Idempotent, Additive, Concurrency-Safe, Non-Destructive.
-- Safety Guarantee: Existing valid user_roles, profiles, employers, and admins are preserved.
--                   Incomplete employer accounts (no row in public.employers) are unaffected.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. PREFLIGHT ASSERTION: VERIFY EXTENDED app_role ENUM VALUES EXIST
-- ------------------------------------------------------------------------------

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'app_role' AND e.enumlabel = 'doctor'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'app_role' AND e.enumlabel = 'patient'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'app_role' AND e.enumlabel = 'freelancer'
  ) THEN
    RAISE EXCEPTION 'Pre-requisite missing: 00_pre_migration_enum_extension_FINAL.sql must be executed and committed before running 02_role_security_FINAL.sql.' USING ERRCODE = 'P0001';
  END IF;
END;
$$;

-- Note: Script 00 must already be committed. No ALTER TYPE statements are included here
-- so this entire migration executes cleanly inside a single atomic transaction.

-- ------------------------------------------------------------------------------
-- 2. DROP ALL EXISTING RLS POLICIES ON public.user_roles
-- Prevents any unrecognized or differently-named legacy policy from bypassing
-- SELECT-only restrictions.
-- ------------------------------------------------------------------------------

DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'user_roles'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.user_roles', pol.policyname);
  END LOOP;
END;
$$;

-- ------------------------------------------------------------------------------
-- 3. REINFORCE CANONICAL SELECT-ONLY RLS POLICIES ON public.user_roles
-- ------------------------------------------------------------------------------

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Policy 1: Authenticated users can SELECT ONLY their own assigned roles
CREATE POLICY "Users can view their own roles"
  ON public.user_roles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy 2: Admins can SELECT all roles for auditing and management
CREATE POLICY "Admins can view all roles"
  ON public.user_roles
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- Policy 3: Authenticated users can discover practitioners (doctors) for telehealth booking
-- Uses text comparison (role::text = 'doctor') for transactional compatibility with ALTER TYPE
CREATE POLICY "Authenticated users can view practitioner roles"
  ON public.user_roles
  FOR SELECT
  TO authenticated
  USING (role::text = 'doctor');

-- CRITICAL SECURITY NOTE:
-- No INSERT, UPDATE, or DELETE RLS policies exist on user_roles for client roles.
-- Direct client writes are blocked by both RLS and table-level permission revokes.

-- ------------------------------------------------------------------------------
-- 4. REVOKE DANGEROUS TABLE PRIVILEGES FROM CLIENT ROLES
-- ------------------------------------------------------------------------------

-- public.user_roles table privileges:
REVOKE ALL ON public.user_roles FROM PUBLIC;
REVOKE ALL ON public.user_roles FROM anon;
REVOKE ALL ON public.user_roles FROM authenticated;

-- Strictly allow SELECT only to authenticated users
GRANT SELECT ON public.user_roles TO authenticated;
-- Allow full management to service_role for trusted backend operations
GRANT ALL ON public.user_roles TO service_role;

-- public.employers table privileges:
REVOKE ALL ON public.employers FROM PUBLIC;
REVOKE ALL ON public.employers FROM anon;
REVOKE ALL ON public.employers FROM authenticated;

-- Grant SELECT only to anon so public visitors can browse verified employers under RLS
GRANT SELECT ON public.employers TO anon;
-- Grant SELECT, INSERT, UPDATE to authenticated users for company registration and updates
GRANT SELECT, INSERT, UPDATE ON public.employers TO authenticated;
-- Grant ALL to service_role
GRANT ALL ON public.employers TO service_role;

-- ------------------------------------------------------------------------------
-- 5. STANDARDIZE is_admin() TO RECOGNIZE TRUSTED SYSTEM CONTEXTS
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_jwt_role TEXT;
BEGIN
  -- 1. Trusted database superusers in psql or SQL Editor
  IF session_user IN ('postgres', 'supabase_admin') THEN
    RETURN TRUE;
  END IF;

  -- 2. Service-role API callers via PostgREST
  v_jwt_role := current_setting('request.jwt.claim.role', true);
  IF v_jwt_role IS NULL THEN
    BEGIN
      v_jwt_role := (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role');
    EXCEPTION WHEN OTHERS THEN
      v_jwt_role := NULL;
    END;
  END IF;

  IF v_jwt_role = 'service_role' THEN
    RETURN TRUE;
  END IF;

  -- 3. Authenticated dashboard users with the 'admin' role in public.user_roles
  IF auth.uid() IS NOT NULL THEN
    RETURN EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    );
  END IF;

  RETURN FALSE;
END;
$$;
COMMENT ON FUNCTION public.is_admin() IS 'Returns true if caller is a database superuser, service-role client, or authenticated user with admin role.';

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, anon, service_role;

-- ------------------------------------------------------------------------------
-- 6. HARDEN has_role() ROLE ENUMERATION AND EXECUTION PRIVILEGES
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  -- 1. Anonymous callers cannot test or enumerate any user roles
  IF auth.uid() IS NULL AND NOT public.is_admin() THEN
    RETURN FALSE;
  END IF;

  -- 2. Non-admin users can ONLY test their own roles
  IF auth.uid() IS NOT NULL AND _user_id <> auth.uid() AND NOT public.is_admin() THEN
    RETURN FALSE;
  END IF;

  -- 3. Evaluate role under SECURITY DEFINER privileges for authorized callers
  RETURN EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
END;
$$;
COMMENT ON FUNCTION public.has_role(UUID, public.app_role) IS 'Checks if a user has a specific role. Restricted so non-admins can only query their own roles and anonymous callers cannot enumerate roles.';

REVOKE EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 7. TRUSTED SERVER-SIDE ROLE ASSIGNMENT: EMPLOYERS TRIGGER
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_employer_role_grant()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  -- 1. Authentication requirement: Ensure caller is authenticated or running in trusted system context
  IF auth.uid() IS NULL AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Authentication required to register employer profile' USING ERRCODE = '42501';
  END IF;

  -- 2. Validate account ownership: Authenticated user can only register employer profile for own user_id
  IF auth.uid() IS NOT NULL AND auth.uid() <> NEW.user_id AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Cannot create employer profile for another user' USING ERRCODE = '42501';
  END IF;

  -- 3. Concurrency Protection: Acquire exclusive transaction advisory lock matching submit_internship_application
  PERFORM pg_advisory_xact_lock(hashtext('user_role_assignment_' || NEW.user_id::text));

  -- 4. Invariant check: Prevent students with active internship applications from role conversion
  IF EXISTS (
    SELECT 1
    FROM public.internship_applications
    WHERE user_id = NEW.user_id
      AND status NOT IN ('rejected', 'cancelled')
  ) THEN
    RAISE EXCEPTION 'Student accounts with active internship applications or enrollments cannot register as employers. Please create a dedicated employer account with your company email.' USING ERRCODE = '42501';
  END IF;

  -- 5. Server-side role assignment in user_roles (runs under SECURITY DEFINER privileges)
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.user_id, 'employer'::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  -- 6. Atomically remove default initial student role to prevent dual-role state and routing loops
  DELETE FROM public.user_roles
  WHERE user_id = NEW.user_id AND role = 'student';

  RETURN NEW;
END;
$$;
COMMENT ON FUNCTION public.handle_employer_role_grant() IS 'Automatically provisions employer role and removes initial student role upon company registration.';

DROP TRIGGER IF EXISTS trg_grant_employer_role ON public.employers;
CREATE TRIGGER trg_grant_employer_role
  AFTER INSERT ON public.employers
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_employer_role_grant();

REVOKE EXECUTE ON FUNCTION public.handle_employer_role_grant() FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------------------------
-- 8. TRUSTED SERVER-SIDE ADMINISTRATIVE RPCS FOR ROLE MANAGEMENT
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_assign_role(
  p_target_user_id UUID,
  p_role public.app_role
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  -- 1. Strict administrator check
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: Administrator access required' USING ERRCODE = '42501';
  END IF;

  IF p_target_user_id IS NULL THEN
    RAISE EXCEPTION 'Invalid target user' USING ERRCODE = 'P0001';
  END IF;

  -- 2. Concurrency Protection: Serialize role assignments for target user
  PERFORM pg_advisory_xact_lock(hashtext('user_role_assignment_' || p_target_user_id::text));

  -- 3. Enforce single-domain role requirement:
  IF p_role = 'employer' THEN
    IF EXISTS (
      SELECT 1
      FROM public.internship_applications
      WHERE user_id = p_target_user_id
        AND status NOT IN ('rejected', 'cancelled')
    ) THEN
      RAISE EXCEPTION 'Cannot assign employer role to student with active internship applications' USING ERRCODE = '42501';
    END IF;

    INSERT INTO public.user_roles (user_id, role)
    VALUES (p_target_user_id, 'employer'::public.app_role)
    ON CONFLICT (user_id, role) DO NOTHING;

    DELETE FROM public.user_roles
    WHERE user_id = p_target_user_id AND role = 'student';

  ELSIF p_role = 'student' THEN
    -- Prevent unsafe employer -> student conversion when an employer record or job postings still exist
    IF EXISTS (
      SELECT 1 FROM public.employers e
      WHERE e.user_id = p_target_user_id
    ) OR EXISTS (
      SELECT 1 FROM public.jobs j
      JOIN public.employers e ON e.id = j.employer_id
      WHERE e.user_id = p_target_user_id
    ) THEN
      RAISE EXCEPTION 'Cannot assign student role to an account with an active employer company record or job postings' USING ERRCODE = '42501';
    END IF;

    INSERT INTO public.user_roles (user_id, role)
    VALUES (p_target_user_id, 'student'::public.app_role)
    ON CONFLICT (user_id, role) DO NOTHING;

    DELETE FROM public.user_roles
    WHERE user_id = p_target_user_id AND role = 'employer';

  ELSE
    -- Other roles (admin, doctor, patient, freelancer) do not conflict with marketplace roles
    INSERT INTO public.user_roles (user_id, role)
    VALUES (p_target_user_id, p_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;

  -- 4. Invariant assertion: Ensure no student/employer collision exists
  IF EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = p_target_user_id AND role = 'student'
  ) AND EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = p_target_user_id AND role = 'employer'
  ) THEN
    RAISE EXCEPTION 'Internal error: Dual student/employer role conflict detected' USING ERRCODE = 'P0004';
  END IF;
END;
$$;
COMMENT ON FUNCTION public.admin_assign_role(UUID, public.app_role) IS 'Allows administrators to securely assign a role with per-user concurrency locking and single-domain enforcement.';

CREATE OR REPLACE FUNCTION public.admin_revoke_role(
  p_target_user_id UUID,
  p_role public.app_role
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_admin_count INTEGER;
BEGIN
  -- 1. Strict administrator check
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: Administrator access required' USING ERRCODE = '42501';
  END IF;

  IF p_target_user_id IS NULL THEN
    RAISE EXCEPTION 'Invalid target user' USING ERRCODE = 'P0001';
  END IF;

  -- 2. Concurrency Protection 1: Acquire exclusive transaction advisory lock on target user
  PERFORM pg_advisory_xact_lock(hashtext('user_role_assignment_' || p_target_user_id::text));

  -- If target user does not possess this role, return cleanly
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = p_target_user_id AND role = p_role
  ) THEN
    RETURN;
  END IF;

  -- Special protection for admin role
  IF p_role = 'admin' THEN
    -- Concurrency Protection 2: Serialize concurrent administrator revocations across all sessions
    PERFORM pg_advisory_xact_lock(hashtext('admin_role_mutation'));

    -- Safety Check 1: Verify total remaining admin count across platform
    SELECT count(*) INTO v_admin_count
    FROM public.user_roles
    WHERE role = 'admin';

    IF v_admin_count <= 1 THEN
      RAISE EXCEPTION 'Safety check: Cannot revoke the last administrator on the platform' USING ERRCODE = 'P0003';
    END IF;

    -- Safety Check 2: When multiple admins exist, prevent self-revocation
    IF auth.uid() IS NOT NULL AND p_target_user_id = auth.uid() THEN
      RAISE EXCEPTION 'Safety check: Cannot revoke your own administrator role' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  -- Protect active employers from having their employer role stripped while company/job records exist
  IF p_role = 'employer' THEN
    IF EXISTS (
      SELECT 1 FROM public.employers e
      WHERE e.user_id = p_target_user_id
    ) OR EXISTS (
      SELECT 1 FROM public.jobs j
      JOIN public.employers e ON e.id = j.employer_id
      WHERE e.user_id = p_target_user_id
    ) THEN
      RAISE EXCEPTION 'Safety check: Cannot revoke employer role while an employer company record or job postings exist' USING ERRCODE = '42501';
    END IF;
  END IF;

  DELETE FROM public.user_roles
  WHERE user_id = p_target_user_id AND role = p_role;
END;
$$;
COMMENT ON FUNCTION public.admin_revoke_role(UUID, public.app_role) IS 'Allows administrators to securely revoke a role with concurrency-safe last-admin protection.';

REVOKE EXECUTE ON FUNCTION public.admin_assign_role(UUID, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_assign_role(UUID, public.app_role) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.admin_revoke_role(UUID, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_revoke_role(UUID, public.app_role) TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 9. IDEMPOTENT BACKFILL & CLEANUP FOR EXISTING EMPLOYERS
-- ------------------------------------------------------------------------------

-- Ensure existing employers who do NOT have active internship applications receive the 'employer' role
-- NOTE: Incomplete employer accounts (no row in public.employers) are NOT modified here.
INSERT INTO public.user_roles (user_id, role)
SELECT DISTINCT e.user_id, 'employer'::public.app_role
FROM public.employers e
WHERE NOT EXISTS (
  SELECT 1
  FROM public.internship_applications ia
  WHERE ia.user_id = e.user_id
    AND ia.status NOT IN ('rejected', 'cancelled')
)
ON CONFLICT (user_id, role) DO NOTHING;

-- Clean up legacy 'student' role strictly from eligible employer accounts
DELETE FROM public.user_roles
WHERE role = 'student'
  AND user_id IN (
    SELECT e.user_id
    FROM public.employers e
    WHERE NOT EXISTS (
      SELECT 1
      FROM public.internship_applications ia
      WHERE ia.user_id = e.user_id
        AND ia.status NOT IN ('rejected', 'cancelled')
    )
  );

-- Flag accounts with active internship applications for manual review
DO $$
DECLARE
  r RECORD;
  v_flagged_count INTEGER := 0;
BEGIN
  FOR r IN
    SELECT DISTINCT e.user_id, e.company_name, e.company_email
    FROM public.employers e
    WHERE EXISTS (
      SELECT 1
      FROM public.internship_applications ia
      WHERE ia.user_id = e.user_id
        AND ia.status NOT IN ('rejected', 'cancelled')
    )
  LOOP
    v_flagged_count := v_flagged_count + 1;
    RAISE WARNING 'MANUAL REVIEW REQUIRED: Account % (company: "%", email: "%") has an employer record and active internship applications. Student role was preserved and employer role was NOT assigned.',
      r.user_id, r.company_name, r.company_email;
  END LOOP;

  IF v_flagged_count > 0 THEN
    RAISE WARNING 'Employer role backfill: % conflicted account(s) flagged for manual review.', v_flagged_count;
  END IF;
END;
$$;

-- ------------------------------------------------------------------------------
-- 10. HARDEN EMPLOYER VERIFICATION AND JOB APPROVAL MUTATION
-- ------------------------------------------------------------------------------

-- Trigger function restricting employer is_verified and user_id mutations to administrators
-- Enforced on BOTH INSERT and UPDATE to prevent self-verification during registration.
CREATE OR REPLACE FUNCTION public.protect_employer_verification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.is_verified IS TRUE THEN
        RAISE EXCEPTION 'Only administrators can verify employer accounts' USING ERRCODE = '42501';
      END IF;
      NEW.is_verified := false;
    ELSIF TG_OP = 'UPDATE' THEN
      -- Restrict is_verified modifications to administrators
      IF NEW.is_verified IS DISTINCT FROM OLD.is_verified THEN
        RAISE EXCEPTION 'Only administrators can modify employer verification status' USING ERRCODE = '42501';
      END IF;

      -- Restrict employer profile ownership transfer to administrators
      IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
        RAISE EXCEPTION 'Cannot transfer employer profile ownership' USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
COMMENT ON FUNCTION public.protect_employer_verification() IS 'Restricts employer verification status on INSERT/UPDATE and profile ownership transfers to administrators.';

DROP TRIGGER IF EXISTS trg_protect_employer_verification ON public.employers;
CREATE TRIGGER trg_protect_employer_verification
  BEFORE INSERT OR UPDATE ON public.employers
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_employer_verification();

-- Explicitly reinforce employer UPDATE policy with matching WITH CHECK constraint
DROP POLICY IF EXISTS "Employers can update their own company" ON public.employers;
CREATE POLICY "Employers can update their own company"
  ON public.employers
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Trigger function restricting job is_approved mutations to administrators
-- Enforced on BOTH INSERT and UPDATE to prevent self-approval during job creation.
CREATE OR REPLACE FUNCTION public.protect_job_approval()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.is_approved IS TRUE THEN
        RAISE EXCEPTION 'Only administrators can approve job postings' USING ERRCODE = '42501';
      END IF;
      NEW.is_approved := false;
    ELSIF TG_OP = 'UPDATE' THEN
      IF NEW.is_approved IS DISTINCT FROM OLD.is_approved THEN
        RAISE EXCEPTION 'Only administrators can approve job postings' USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
COMMENT ON FUNCTION public.protect_job_approval() IS 'Restricts job approval on INSERT/UPDATE to administrators.';

DROP TRIGGER IF EXISTS trg_protect_job_approval ON public.jobs;
CREATE TRIGGER trg_protect_job_approval
  BEFORE INSERT OR UPDATE ON public.jobs
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_job_approval();

-- Revoke direct execution of trigger functions from client roles
REVOKE EXECUTE ON FUNCTION public.protect_employer_verification() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_job_approval() FROM PUBLIC, anon, authenticated;
