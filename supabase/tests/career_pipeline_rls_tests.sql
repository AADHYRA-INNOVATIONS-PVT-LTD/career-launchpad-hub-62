-- ==============================================================================
-- RLS & Security Verification Tests: Career Assessment Pipeline
-- Run against AADHYRA-DEV after applying 20260606 & 20260607 migrations.
-- ==============================================================================

DO $$
DECLARE
  v_student_privs INTEGER;
  v_mcq_privs INTEGER;
  v_cases_privs INTEGER;
  v_keys_privs INTEGER;
BEGIN
  -- 1. Verify students/anon have ZERO direct privileges on private answer-key tables
  SELECT count(*) INTO v_mcq_privs
  FROM information_schema.role_table_grants
  WHERE table_schema = 'public'
    AND table_name = 'career_mcq_bank'
    AND grantee IN ('anon', 'authenticated');

  IF v_mcq_privs > 0 THEN
    RAISE EXCEPTION 'SECURITY FAIL: career_mcq_bank exposes grants to anon/authenticated';
  END IF;

  SELECT count(*) INTO v_cases_privs
  FROM information_schema.role_table_grants
  WHERE table_schema = 'public'
    AND table_name = 'career_coding_test_cases'
    AND grantee IN ('anon', 'authenticated');

  IF v_cases_privs > 0 THEN
    RAISE EXCEPTION 'SECURITY FAIL: career_coding_test_cases exposes grants to anon/authenticated';
  END IF;

  SELECT count(*) INTO v_keys_privs
  FROM information_schema.role_table_grants
  WHERE table_schema = 'public'
    AND table_name = 'career_attempt_keys'
    AND grantee IN ('anon', 'authenticated');

  IF v_keys_privs > 0 THEN
    RAISE EXCEPTION 'SECURITY FAIL: career_attempt_keys exposes grants to anon/authenticated';
  END IF;

  -- 2. Verify authenticated users can ONLY SELECT (no INSERT/UPDATE/DELETE) on applications, attempts, payments
  SELECT count(*) INTO v_student_privs
  FROM information_schema.role_table_grants
  WHERE table_schema = 'public'
    AND table_name IN ('career_applications', 'career_round_attempts', 'career_fee_payments', 'career_hr_interviews')
    AND grantee IN ('anon', 'authenticated')
    AND privilege_type IN ('INSERT', 'UPDATE', 'DELETE');

  IF v_student_privs > 0 THEN
    RAISE EXCEPTION 'SECURITY FAIL: client roles have direct write grants on server-controlled career tables';
  END IF;

  RAISE NOTICE 'ALL CAREER PIPELINE RLS & GRANT CHECKS PASSED';
END;
$$;
