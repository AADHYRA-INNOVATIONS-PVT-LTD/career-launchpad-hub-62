-- ==============================================================================
-- Pre-Migration Diagnostic & Schema Compatibility Suite for DEV Database
-- File: supabase/tests/pre_migration_dev_compatibility_checks.sql
-- Description: Read-only diagnostic queries to execute BEFORE applying
--              20260604000000 and 20260605000000 migrations on DEV (zxlkeglzqjhemsdfzpkg).
-- Safety: 100% read-only. Zero writes, zero schema modifications, zero data loss.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. MIGRATION HISTORY & SCHEMA MIGRATIONS LEDGER
-- ------------------------------------------------------------------------------
-- Inspect migration tracking table structure and latest recorded versions.
SELECT
    table_schema,
    table_name,
    column_name,
    data_type
FROM information_schema.columns
WHERE table_schema = 'supabase_migrations' AND table_name = 'schema_migrations'
ORDER BY ordinal_position;

-- Check if any Phase 1 migrations or subsequent migrations are already recorded
SELECT version, name
FROM supabase_migrations.schema_migrations
WHERE version >= '20260600000000'
ORDER BY version DESC;

-- ------------------------------------------------------------------------------
-- 2. EXISTING TABLES & COLUMN COMPATIBILITY
-- ------------------------------------------------------------------------------
-- Inspect presence of all tables relevant to Phase 1 and Security Hardening.
SELECT
    t.table_schema,
    t.table_name,
    c.relrowsecurity AS rls_enabled,
    c.relforcerowsecurity AS rls_forced
FROM information_schema.tables t
LEFT JOIN pg_class c ON c.relname = t.table_name
LEFT JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = t.table_schema
WHERE t.table_schema = 'public'
  AND t.table_name IN (
    'user_roles',
    'profiles',
    'employers',
    'jobs',
    'student_profiles',
    'internship_programs',
    'internship_durations',
    'internship_applications',
    'notifications',
    'internships'
  )
ORDER BY t.table_name;

-- Check specific column types on public.profiles (e.g., user_type column)
SELECT column_name, data_type, column_default, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'profiles'
  AND column_name IN ('user_id', 'full_name', 'mobile', 'user_type')
ORDER BY ordinal_position;

-- ------------------------------------------------------------------------------
-- 3. ENUM TYPES & VALUES INSPECTION
-- ------------------------------------------------------------------------------
-- List all active labels for public.app_role and other application enums.
SELECT
    t.typname AS enum_name,
    e.enumlabel AS enum_value,
    e.enumsortorder AS sort_order
FROM pg_type t
JOIN pg_enum e ON t.oid = e.enumtypid
JOIN pg_namespace n ON n.oid = t.typnamespace
WHERE n.nspname = 'public'
  AND t.typname IN ('app_role', 'user_role', 'application_status', 'internship_department')
ORDER BY t.typname, e.enumsortorder;

-- ------------------------------------------------------------------------------
-- 4. FUNCTION SIGNATURES & SECURITY DEFINER AUDIT
-- ------------------------------------------------------------------------------
-- Inspect existing definitions and parameter signatures to detect potential overload collisions.
SELECT
    p.proname AS function_name,
    pg_get_function_identity_arguments(p.oid) AS arguments,
    l.lanname AS language,
    p.prosecdef AS is_security_definer,
    p.provolatile AS volatility,
    pg_get_userbyid(p.proowner) AS owner
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
JOIN pg_language l ON l.oid = p.prolang
WHERE n.nspname = 'public'
  AND p.proname IN (
    'has_role',
    'is_admin',
    'handle_new_user',
    'handle_employer_role_grant',
    'protect_employer_verification',
    'protect_job_approval',
    'protect_profile_privilege',
    'admin_assign_role',
    'admin_revoke_role',
    'submit_internship_application',
    'cancel_internship_application',
    'ensure_student_profile',
    'sync_student_education_completed',
    'protect_student_profile_immutability',
    'generate_student_code',
    'generate_application_code'
  )
ORDER BY p.proname;

-- ------------------------------------------------------------------------------
-- 5. TRIGGER AUDIT ON TARGET TABLES
-- ------------------------------------------------------------------------------
-- Check all active triggers on auth.users, profiles, employers, and jobs.
SELECT
    event_object_schema AS schema_name,
    event_object_table AS table_name,
    trigger_name,
    action_timing,
    event_manipulation AS event,
    action_statement
FROM information_schema.triggers
WHERE event_object_schema IN ('public', 'auth')
  AND event_object_table IN ('users', 'profiles', 'employers', 'jobs', 'student_profiles', 'internship_applications')
ORDER BY event_object_table, trigger_name;

-- ------------------------------------------------------------------------------
-- 6. RLS POLICIES & TABLE GRANTS AUDIT
-- ------------------------------------------------------------------------------
-- Check current policies on user_roles and employers
SELECT
    tablename,
    policyname,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('user_roles', 'employers', 'student_profiles', 'internship_applications')
ORDER BY tablename, cmd, policyname;

-- Check table-level grants for anon, authenticated, and service_role
SELECT
    table_name,
    grantee,
    privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND table_name IN ('user_roles', 'employers', 'internship_applications')
  AND grantee IN ('anon', 'authenticated', 'service_role', 'PUBLIC')
ORDER BY table_name, grantee, privilege_type;

-- ------------------------------------------------------------------------------
-- 7. EXISTING INTERNSHIP DATA AUDIT
-- ------------------------------------------------------------------------------
-- Inspect legacy internships table or pre-existing program rows to prevent slug conflicts.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'internships') THEN
    RAISE NOTICE 'Legacy public.internships table exists: % rows found.',
      (SELECT count(*) FROM public.internships);
  ELSE
    RAISE NOTICE 'No legacy public.internships table found.';
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'internship_programs') THEN
    RAISE NOTICE 'public.internship_programs already exists: % rows found.',
      (SELECT count(*) FROM public.internship_programs);
  ELSE
    RAISE NOTICE 'public.internship_programs does not exist yet. Ready for creation.';
  END IF;
END;
$$;

-- ------------------------------------------------------------------------------
-- 8. EMPLOYER ACCOUNTS & ROLE BACKFILL IMPACT ANALYSIS
-- ------------------------------------------------------------------------------
-- Detailed audit of employer accounts that will be processed by Section 6 backfill.
SELECT
    count(DISTINCT e.id) AS total_employer_records,
    count(DISTINCT e.user_id) AS distinct_employer_users,
    count(DISTINCT CASE WHEN ur.role = 'employer' THEN e.user_id END) AS already_has_employer_role,
    count(DISTINCT CASE WHEN ur.role = 'student' THEN e.user_id END) AS currently_has_student_role
FROM public.employers e
LEFT JOIN public.user_roles ur ON ur.user_id = e.user_id;

-- Detailed check: Accounts with BOTH an employer profile AND active internship applications
-- (These will NOT be modified by the migration backfill and will be flagged for review)
DO $$
DECLARE
  v_has_apps_table BOOLEAN;
  v_conflicted_count INTEGER := 0;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'internship_applications'
  ) INTO v_has_apps_table;

  IF v_has_apps_table THEN
    EXECUTE '
      SELECT count(DISTINCT e.user_id)
      FROM public.employers e
      WHERE EXISTS (
        SELECT 1
        FROM public.internship_applications ia
        WHERE ia.user_id = e.user_id
          AND ia.status NOT IN (''rejected'', ''cancelled'')
      )
    ' INTO v_conflicted_count;

    RAISE NOTICE 'Employer/Application conflict check: % account(s) have both an employer profile and active applications.', v_conflicted_count;
  ELSE
    RAISE NOTICE 'public.internship_applications table does not exist yet; zero application conflicts exist.';
  END IF;
END;
$$;
