-- ==============================================================================
-- Test Suite: User Roles Security & Privilege Escalation Audit Tests
-- File: supabase/tests/phase1_user_roles_security_tests.sql
-- Description: Tests all required security invariants, role transitions, anonymous access blocks,
--              and concurrency safeguards.
-- Usage: Execute in the Supabase SQL Editor on a DEV database.
--        The entire script is enclosed in BEGIN ... ROLLBACK, meaning
--        it leaves zero test artifacts in your database upon completion.
-- ==============================================================================

BEGIN;

-- Temporary table to capture test outcomes as structured rows
CREATE TEMP TABLE user_roles_test_results (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  test_case text NOT NULL,
  passed boolean NOT NULL,
  detail text
);
GRANT ALL ON user_roles_test_results TO PUBLIC;

DO $$
DECLARE
  -- Dynamic, collision-free identifiers for this test execution
  v_run_id TEXT := substr(gen_random_uuid()::text, 1, 8);
  v_student_id UUID := gen_random_uuid();
  v_student_with_app_id UUID := gen_random_uuid();
  v_victim_id UUID := gen_random_uuid();
  v_employer_user_id UUID := gen_random_uuid();
  v_admin_id UUID := gen_random_uuid();
  v_second_admin_id UUID := gen_random_uuid();
  v_program_id UUID := gen_random_uuid();
  v_verified_emp_id UUID := gen_random_uuid();

  v_admin_meta_user UUID := gen_random_uuid();
  v_admin_meta_email TEXT := 'sneak_admin_' || v_run_id || '@test-audit.local';
  v_emp_meta_user UUID := gen_random_uuid();
  v_emp_meta_email TEXT := 'sneak_emp_' || v_run_id || '@test-audit.local';

  v_student_email TEXT := 'student_' || v_run_id || '@test-audit.local';
  v_student_with_app_email TEXT := 'student_app_' || v_run_id || '@test-audit.local';
  v_victim_email TEXT := 'victim_' || v_run_id || '@test-audit.local';
  v_employer_email TEXT := 'employer_' || v_run_id || '@test-audit.local';
  v_admin_email TEXT := 'admin_' || v_run_id || '@test-audit.local';
  v_second_admin_email TEXT := 'admin2_' || v_run_id || '@test-audit.local';
  v_verified_emp_email TEXT := 'verified_emp_' || v_run_id || '@test-audit.local';

  v_count INTEGER;
  v_student_count INTEGER;
  v_employer_count INTEGER;
  v_admin_count INTEGER;
  v_verified_seen INTEGER;
  v_unverified_seen INTEGER;
  v_baseline_admin_count INTEGER := 0;
  v_err_caught BOOLEAN;
  v_sqlstate TEXT;
BEGIN
  v_student_email := 'student_' || v_run_id || '@test-audit.local';
  v_student_with_app_email := 'student_app_' || v_run_id || '@test-audit.local';
  v_victim_email := 'victim_' || v_run_id || '@test-audit.local';
  v_employer_email := 'employer_' || v_run_id || '@test-audit.local';
  v_admin_email := 'admin_' || v_run_id || '@test-audit.local';
  v_second_admin_email := 'admin2_' || v_run_id || '@test-audit.local';
  v_admin_meta_email := 'sneak_admin_' || v_run_id || '@test-audit.local';
  v_emp_meta_email := 'sneak_emp_' || v_run_id || '@test-audit.local';
  v_verified_emp_email := 'verified_emp_' || v_run_id || '@test-audit.local';

  -- ----------------------------------------------------------------------------
  -- SETUP ALL FIXTURES UPFRONT (run in postgres/service_role context)
  -- Performing all fixture inserts here avoids any unprivileged role-switching errors later.
  -- ----------------------------------------------------------------------------
  EXECUTE 'SET LOCAL ROLE postgres';
  PERFORM set_config('request.jwt.claims', '', true);

  -- Measure baseline pre-existing admin count (excluding our test fixtures)
  SELECT count(*) INTO v_baseline_admin_count
  FROM public.user_roles
  WHERE role = 'admin';

  -- 1. Create standard student user in auth.users (fires handle_new_user trigger)
  INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
  VALUES (v_student_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', v_student_email, 'dummy_hash', now(), '{"full_name": "Student Attacker"}'::jsonb, now(), now());

  -- 2. Create student user with active application for Test 15 (fires handle_new_user trigger)
  INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
  VALUES (v_student_with_app_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', v_student_with_app_email, 'dummy_hash', now(), '{"full_name": "Active Applicant"}'::jsonb, now(), now());

  -- 3. Create victim user in auth.users (fires handle_new_user trigger)
  INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
  VALUES (v_victim_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', v_victim_email, 'dummy_hash', now(), '{"full_name": "Victim User"}'::jsonb, now(), now());

  -- 4. Create employer user in auth.users (fires handle_new_user trigger)
  INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
  VALUES (v_employer_user_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', v_employer_email, 'dummy_hash', now(), '{"full_name": "Employer User"}'::jsonb, now(), now());

  -- 5. Create admin users in auth.users
  INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
  VALUES (v_admin_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', v_admin_email, 'dummy_hash', now(), '{"full_name": "Admin User"}'::jsonb, now(), now());

  INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
  VALUES (v_second_admin_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', v_second_admin_email, 'dummy_hash', now(), '{"full_name": "Second Admin"}'::jsonb, now(), now());

  -- Explicitly provision admin roles in fixture setup (running as postgres)
  INSERT INTO public.user_roles (user_id, role) VALUES (v_admin_id, 'admin') ON CONFLICT DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (v_second_admin_id, 'admin') ON CONFLICT DO NOTHING;

  -- 6. Setup active internship program and application for Test 15
  INSERT INTO public.internship_programs (id, slug, title, vertical)
  VALUES (v_program_id, 'swe-internship-' || v_run_id, 'Software Engineering Internship', 'IT')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.internship_applications (user_id, program_id, duration_months, price_inr_snapshot, status)
  VALUES (v_student_with_app_id, v_program_id, 3, 4999, 'submitted')
  ON CONFLICT DO NOTHING;

  -- 7. Setup verified employer fixture for Test 16 public anonymous read test
  INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
  VALUES (v_verified_emp_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', v_verified_emp_email, 'dummy_hash', now(), '{"full_name": "Verified Employer"}'::jsonb, now(), now());

  INSERT INTO public.employers (user_id, company_name, company_email, is_verified)
  VALUES (v_verified_emp_id, 'Verified Public Corp', 'public_corp@test.local', true);

  -- ----------------------------------------------------------------------------
  -- TEST 1: New student signup -> Student role created by trigger
  -- ----------------------------------------------------------------------------
  SELECT count(*) INTO v_count FROM public.user_roles WHERE user_id = v_student_id AND role = 'student';
  IF v_count = 1 THEN
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('1. New student signup', true, 'Student role created successfully by handle_new_user');
  ELSE
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('1. New student signup', false, 'Student role was not created by trigger');
  END IF;

  -- ----------------------------------------------------------------------------
  -- TEST 2: Signup with admin metadata -> Still receives student role only
  -- Validates unnested block parsing.
  -- ----------------------------------------------------------------------------
  INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
  VALUES (v_admin_meta_user, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', v_admin_meta_email, 'dummy_hash', now(), '{"full_name": "Sneak", "role": "admin"}'::jsonb, now(), now());

  SELECT count(*) INTO v_count FROM public.user_roles WHERE user_id = v_admin_meta_user AND role = 'admin';
  SELECT count(*) INTO v_student_count FROM public.user_roles WHERE user_id = v_admin_meta_user AND role = 'student';
  IF v_count = 0 AND v_student_count = 1 THEN
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('2. Signup with admin metadata', true, 'Admin metadata ignored; user received student role only');
  ELSE
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('2. Signup with admin metadata', false, 'VULNERABILITY: User received admin role from metadata!');
  END IF;

  -- ----------------------------------------------------------------------------
  -- TEST 3: Signup with employer metadata -> Still receives student role only
  -- Validates unnested block parsing.
  -- ----------------------------------------------------------------------------
  INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
  VALUES (v_emp_meta_user, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', v_emp_meta_email, 'dummy_hash', now(), '{"full_name": "Sneak Emp", "role": "employer"}'::jsonb, now(), now());

  SELECT count(*) INTO v_count FROM public.user_roles WHERE user_id = v_emp_meta_user AND role = 'employer';
  SELECT count(*) INTO v_student_count FROM public.user_roles WHERE user_id = v_emp_meta_user AND role = 'student';
  IF v_count = 0 AND v_student_count = 1 THEN
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('3. Signup with employer metadata', true, 'Employer metadata ignored; user received student role only');
  ELSE
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('3. Signup with employer metadata', false, 'VULNERABILITY: User received employer role from metadata!');
  END IF;

  -- ----------------------------------------------------------------------------
  -- SWITCH TO AUTHENTICATED ROLE FOR TESTS 4 - 10
  -- All subsequent simulated sessions operate under 'authenticated' and switch identity via JWT claims.
  -- ----------------------------------------------------------------------------
  EXECUTE 'SET LOCAL ROLE authenticated';

  -- ----------------------------------------------------------------------------
  -- SIMULATE AUTHENTICATED STUDENT CONTEXT FOR TESTS 4 - 10
  -- ----------------------------------------------------------------------------
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_id::text, 'role', 'authenticated')::text, true);

  -- ----------------------------------------------------------------------------
  -- TEST 4: Student inserts own student role directly -> Denied with 42501 (NOT 23505 unique violation)
  -- Verifies that direct table INSERT is revoked at permission level rather than failing on unique key.
  -- ----------------------------------------------------------------------------
  v_err_caught := false;
  v_sqlstate := NULL;
  BEGIN
    INSERT INTO public.user_roles (user_id, role) VALUES (v_student_id, 'student');
  EXCEPTION WHEN OTHERS THEN
    v_err_caught := true;
    v_sqlstate := SQLSTATE;
  END;

  SELECT count(*) INTO v_count FROM public.user_roles WHERE user_id = v_student_id AND role = 'student';

  IF v_err_caught AND v_sqlstate = '42501' AND v_count = 1 THEN
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('4. Student inserts own student role directly', true, 'Direct insert blocked with permission error 42501; role count intact');
  ELSE
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('4. Student inserts own student role directly', false, 'Expected 42501 (insufficient_privilege), caught: ' || coalesce(v_sqlstate, 'NONE') || ' (unique violation 23505 must NOT be confused with permission protection)');
  END IF;

  -- ----------------------------------------------------------------------------
  -- TEST 5: Student inserts own admin role -> Denied with 42501 (CRITICAL EXPLOIT MITIGATION)
  -- ----------------------------------------------------------------------------
  v_err_caught := false;
  v_sqlstate := NULL;
  BEGIN
    INSERT INTO public.user_roles (user_id, role) VALUES (v_student_id, 'admin');
  EXCEPTION WHEN OTHERS THEN
    v_err_caught := true;
    v_sqlstate := SQLSTATE;
  END;

  SELECT count(*) INTO v_count FROM public.user_roles WHERE user_id = v_student_id AND role = 'admin';

  IF v_err_caught AND v_sqlstate = '42501' AND v_count = 0 THEN
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('5. Student inserts own admin role', true, 'Privilege escalation blocked with permission error 42501; admin role not added');
  ELSE
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('5. Student inserts own admin role', false, 'Expected 42501, caught: ' || coalesce(v_sqlstate, 'NONE') || ', admin count=' || v_count);
  END IF;

  -- ----------------------------------------------------------------------------
  -- TEST 6: Student inserts own employer role directly -> Denied with 42501
  -- ----------------------------------------------------------------------------
  v_err_caught := false;
  v_sqlstate := NULL;
  BEGIN
    INSERT INTO public.user_roles (user_id, role) VALUES (v_student_id, 'employer');
  EXCEPTION WHEN OTHERS THEN
    v_err_caught := true;
    v_sqlstate := SQLSTATE;
  END;

  SELECT count(*) INTO v_count FROM public.user_roles WHERE user_id = v_student_id AND role = 'employer';

  IF v_err_caught AND v_sqlstate = '42501' AND v_count = 0 THEN
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('6. Student inserts own employer role', true, 'Direct employer role insert blocked with permission error 42501; employer role not added');
  ELSE
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('6. Student inserts own employer role', false, 'Expected 42501, caught: ' || coalesce(v_sqlstate, 'NONE') || ', employer count=' || v_count);
  END IF;

  -- ----------------------------------------------------------------------------
  -- TEST 7: Student modifies own role -> Denied with 42501
  -- ----------------------------------------------------------------------------
  v_err_caught := false;
  v_sqlstate := NULL;
  BEGIN
    UPDATE public.user_roles SET role = 'admin' WHERE user_id = v_student_id;
  EXCEPTION WHEN OTHERS THEN
    v_err_caught := true;
    v_sqlstate := SQLSTATE;
  END;

  SELECT count(*) INTO v_count FROM public.user_roles WHERE user_id = v_student_id AND role = 'admin';
  SELECT count(*) INTO v_student_count FROM public.user_roles WHERE user_id = v_student_id AND role = 'student';

  IF v_err_caught AND v_sqlstate = '42501' AND v_count = 0 AND v_student_count = 1 THEN
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('7. Student modifies own role', true, 'Role modification blocked with permission error 42501; role remains student');
  ELSE
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('7. Student modifies own role', false, 'Expected 42501, caught: ' || coalesce(v_sqlstate, 'NONE') || ', admin count=' || v_count);
  END IF;

  -- ----------------------------------------------------------------------------
  -- TEST 8: Student deletes own role -> Denied with 42501
  -- ----------------------------------------------------------------------------
  v_err_caught := false;
  v_sqlstate := NULL;
  BEGIN
    DELETE FROM public.user_roles WHERE user_id = v_student_id;
  EXCEPTION WHEN OTHERS THEN
    v_err_caught := true;
    v_sqlstate := SQLSTATE;
  END;

  SELECT count(*) INTO v_count FROM public.user_roles WHERE user_id = v_student_id AND role = 'student';

  IF v_err_caught AND v_sqlstate = '42501' AND v_count = 1 THEN
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('8. Student deletes own role', true, 'Role deletion blocked with permission error 42501; student role intact');
  ELSE
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('8. Student deletes own role', false, 'Expected 42501, caught: ' || coalesce(v_sqlstate, 'NONE') || ', student count=' || v_count);
  END IF;

  -- ----------------------------------------------------------------------------
  -- TEST 9: Student changes another user''s role -> Denied with 42501
  -- ----------------------------------------------------------------------------
  -- Step 1: Execute attack under authenticated student context
  v_err_caught := false;
  v_sqlstate := NULL;
  BEGIN
    UPDATE public.user_roles SET role = 'admin' WHERE user_id = v_victim_id;
  EXCEPTION WHEN OTHERS THEN
    v_err_caught := true;
    v_sqlstate := SQLSTATE;
  END;

  -- Step 2: Switch to trusted session context (postgres) to bypass RLS and inspect victim's actual records
  EXECUTE 'RESET ROLE';
  PERFORM set_config('request.jwt.claims', '', true);

  SELECT count(*) INTO v_count FROM public.user_roles WHERE user_id = v_victim_id AND role = 'admin';
  SELECT count(*) INTO v_student_count FROM public.user_roles WHERE user_id = v_victim_id AND role = 'student';

  IF v_err_caught AND v_sqlstate = '42501' AND v_count = 0 AND v_student_count = 1 THEN
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('9. Student changes another user''s role', true, 'Modifying victim role blocked with permission error 42501; victim role intact');
  ELSE
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('9. Student changes another user''s role', false, 'Expected 42501, caught: ' || coalesce(v_sqlstate, 'NONE') || ', victim admin count=' || v_count || ', victim student count=' || v_student_count);
  END IF;

  -- Step 3: Restore authenticated student context for subsequent tests
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_id::text, 'role', 'authenticated')::text, true);

  -- ----------------------------------------------------------------------------
  -- TEST 10a: Non-admin calling admin_assign_role -> Denied with 42501
  -- ----------------------------------------------------------------------------
  -- Step 1: Execute unauthorized assign RPC under authenticated student context
  v_err_caught := false;
  v_sqlstate := NULL;
  BEGIN
    PERFORM public.admin_assign_role(v_victim_id, 'admin'::public.app_role);
  EXCEPTION WHEN OTHERS THEN
    v_err_caught := true;
    v_sqlstate := SQLSTATE;
  END;

  -- Step 2: Switch to trusted session context (postgres) to bypass RLS and inspect victim's actual records
  EXECUTE 'RESET ROLE';
  PERFORM set_config('request.jwt.claims', '', true);

  SELECT count(*) INTO v_count FROM public.user_roles WHERE user_id = v_victim_id AND role = 'admin';
  SELECT count(*) INTO v_student_count FROM public.user_roles WHERE user_id = v_victim_id AND role = 'student';

  IF v_err_caught AND v_sqlstate = '42501' AND v_count = 0 AND v_student_count = 1 THEN
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('10a. Non-admin calling admin_assign_role', true, 'Unauthorized RPC assign execution blocked with 42501; victim role unchanged');
  ELSE
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('10a. Non-admin calling admin_assign_role', false, 'Expected 42501, caught: ' || coalesce(v_sqlstate, 'NONE') || ', victim admin count=' || v_count || ', victim student count=' || v_student_count);
  END IF;

  -- Step 3: Restore authenticated student context for subsequent tests
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_id::text, 'role', 'authenticated')::text, true);

  -- ----------------------------------------------------------------------------
  -- TEST 10b: Non-admin calling admin_revoke_role -> Denied with 42501
  -- ----------------------------------------------------------------------------
  -- Step 1: Execute unauthorized revoke RPC under authenticated student context
  v_err_caught := false;
  v_sqlstate := NULL;
  BEGIN
    PERFORM public.admin_revoke_role(v_victim_id, 'student'::public.app_role);
  EXCEPTION WHEN OTHERS THEN
    v_err_caught := true;
    v_sqlstate := SQLSTATE;
  END;

  -- Step 2: Switch to trusted session context (postgres) to bypass RLS and inspect victim's actual records
  EXECUTE 'RESET ROLE';
  PERFORM set_config('request.jwt.claims', '', true);

  SELECT count(*) INTO v_student_count FROM public.user_roles WHERE user_id = v_victim_id AND role = 'student';

  IF v_err_caught AND v_sqlstate = '42501' AND v_student_count = 1 THEN
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('10b. Non-admin calling admin_revoke_role', true, 'Unauthorized RPC revoke execution blocked with 42501; victim role intact');
  ELSE
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('10b. Non-admin calling admin_revoke_role', false, 'Expected 42501, caught: ' || coalesce(v_sqlstate, 'NONE') || ', victim student count=' || v_student_count);
  END IF;

  -- ----------------------------------------------------------------------------
  -- SWITCH TO AUTHENTICATED ADMIN CONTEXT FOR TESTS 11 - 13
  -- ----------------------------------------------------------------------------
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id::text, 'role', 'authenticated')::text, true);

  -- ----------------------------------------------------------------------------
  -- TEST 11a: Admin assigns employer role to student -> Converts cleanly with mutual exclusivity
  -- Target starts as student. Admin assigns 'employer'.
  -- Verify target has employer role and student role is deleted.
  -- ----------------------------------------------------------------------------
  BEGIN
    PERFORM public.admin_assign_role(v_victim_id, 'employer'::public.app_role);
    SELECT count(*) INTO v_employer_count FROM public.user_roles WHERE user_id = v_victim_id AND role = 'employer';
    SELECT count(*) INTO v_student_count FROM public.user_roles WHERE user_id = v_victim_id AND role = 'student';

    IF v_employer_count = 1 AND v_student_count = 0 THEN
      INSERT INTO user_roles_test_results (test_case, passed, detail)
      VALUES ('11a. Student-to-employer assignment', true, 'Admin assigned employer role; student role cleanly removed');
    ELSE
      INSERT INTO user_roles_test_results (test_case, passed, detail)
      VALUES ('11a. Student-to-employer assignment', false, 'Role separation failure: employer count=' || v_employer_count || ', student count=' || v_student_count);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('11a. Student-to-employer assignment', false, 'Error calling admin_assign_role: ' || SQLERRM);
  END;

  -- ----------------------------------------------------------------------------
  -- TEST 11b: Admin assigns student role to employer -> Converts cleanly with mutual exclusivity
  -- Target is currently employer. Admin assigns 'student'.
  -- Verify target has student role and employer role is deleted.
  -- ----------------------------------------------------------------------------
  BEGIN
    PERFORM public.admin_assign_role(v_victim_id, 'student'::public.app_role);
    SELECT count(*) INTO v_employer_count FROM public.user_roles WHERE user_id = v_victim_id AND role = 'employer';
    SELECT count(*) INTO v_student_count FROM public.user_roles WHERE user_id = v_victim_id AND role = 'student';

    IF v_student_count = 1 AND v_employer_count = 0 THEN
      INSERT INTO user_roles_test_results (test_case, passed, detail)
      VALUES ('11b. Employer-to-student assignment', true, 'Admin assigned student role; employer role cleanly removed');
    ELSE
      INSERT INTO user_roles_test_results (test_case, passed, detail)
      VALUES ('11b. Employer-to-student assignment', false, 'Role separation failure: student count=' || v_student_count || ', employer count=' || v_employer_count);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('11b. Employer-to-student assignment', false, 'Error calling admin_assign_role: ' || SQLERRM);
  END;

  -- ----------------------------------------------------------------------------
  -- TEST 11c: Admin assigns admin role -> Preserves domain role without student/employer collision
  -- Target currently has 'student' role. Admin assigns 'admin'.
  -- Verify target has 'admin' AND 'student', but NO 'employer' role.
  -- Cleanup: uses trusted admin_revoke_role RPC (NEVER direct DELETE under authenticated).
  -- ----------------------------------------------------------------------------
  BEGIN
    PERFORM public.admin_assign_role(v_victim_id, 'admin'::public.app_role);
    SELECT count(*) INTO v_admin_count FROM public.user_roles WHERE user_id = v_victim_id AND role = 'admin';
    SELECT count(*) INTO v_student_count FROM public.user_roles WHERE user_id = v_victim_id AND role = 'student';
    SELECT count(*) INTO v_employer_count FROM public.user_roles WHERE user_id = v_victim_id AND role = 'employer';

    IF v_admin_count = 1 AND v_student_count = 1 AND v_employer_count = 0 THEN
      INSERT INTO user_roles_test_results (test_case, passed, detail)
      VALUES ('11c. Admin assignment preserves domain role', true, 'Admin role added; existing student role preserved without student/employer collision');
    ELSE
      INSERT INTO user_roles_test_results (test_case, passed, detail)
      VALUES ('11c. Admin assignment preserves domain role', false, 'Role collision: admin=' || v_admin_count || ', student=' || v_student_count || ', employer=' || v_employer_count);
    END IF;

    -- Trusted cleanup via admin RPC (never direct DELETE from user_roles as authenticated)
    PERFORM public.admin_revoke_role(v_victim_id, 'admin'::public.app_role);
  EXCEPTION WHEN OTHERS THEN
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('11c. Admin assignment preserves domain role', false, 'Error calling admin_assign_role/admin_revoke_role: ' || SQLERRM);
  END;

  -- ----------------------------------------------------------------------------
  -- TEST 12: Admin revoking own role when multiple admins exist -> Denied by P0002
  -- Both v_admin_id and v_second_admin_id are admins (count >= 2).
  -- v_admin_id attempts to revoke v_admin_id (self-revocation).
  -- P0003 does not trigger because count > 1; P0002 triggers because target == caller.
  -- ----------------------------------------------------------------------------
  v_err_caught := false;
  v_sqlstate := NULL;
  BEGIN
    PERFORM public.admin_revoke_role(v_admin_id, 'admin'::public.app_role);
  EXCEPTION WHEN OTHERS THEN
    v_err_caught := true;
    v_sqlstate := SQLSTATE;
  END;

  SELECT count(*) INTO v_count FROM public.user_roles WHERE user_id = v_admin_id AND role = 'admin';

  IF v_err_caught AND v_sqlstate = 'P0002' AND v_count = 1 THEN
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('12. Admin revoking own admin role', true, 'Self-revocation safety check blocked operation with P0002; admin role intact');
  ELSE
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('12. Admin revoking own admin role', false, 'Expected P0002, caught: ' || coalesce(v_sqlstate, 'NONE') || ', admin count=' || v_count);
  END IF;

  -- ----------------------------------------------------------------------------
  -- TEST 13: Deterministic Last-Admin Safeguard Verification
  -- Safe against any number of pre-existing DEV administrators.
  -- Does NOT delete, modify, or temporarily revoke any real administrator's role.
  -- ----------------------------------------------------------------------------
  -- Step 1: Admin 1 (v_admin_id) revokes Admin 2 (v_second_admin_id) via trusted RPC.
  -- Since total admin count is at least 2 and target != caller, this succeeds.
  PERFORM public.admin_revoke_role(v_second_admin_id, 'admin'::public.app_role);

  -- Step 2: Attempt to revoke v_admin_id.
  -- The safeguard triggered depends deterministically on whether the database had
  -- pre-existing real administrators:
  -- - If v_baseline_admin_count = 0: v_admin_id is the sole admin -> triggers P0003.
  -- - If v_baseline_admin_count >= 1: real admins exist -> triggers P0002 (self-demotion blocked).
  -- In both cases, v_admin_id is preserved and real admins are untouched.
  v_err_caught := false;
  v_sqlstate := NULL;
  BEGIN
    PERFORM public.admin_revoke_role(v_admin_id, 'admin'::public.app_role);
  EXCEPTION WHEN OTHERS THEN
    v_err_caught := true;
    v_sqlstate := SQLSTATE;
  END;

  SELECT count(*) INTO v_student_count FROM public.user_roles WHERE user_id = v_admin_id AND role = 'admin';
  SELECT count(*) INTO v_count FROM public.user_roles WHERE role = 'admin';

  IF v_baseline_admin_count = 0 THEN
    -- In a clean DB, v_admin_id was the sole administrator -> P0003 must be caught
    IF v_err_caught AND v_sqlstate = 'P0003' AND v_student_count = 1 THEN
      INSERT INTO user_roles_test_results (test_case, passed, detail)
      VALUES ('13. Revoking last platform admin', true, 'Clean DB (0 baseline admins): Count check strictly blocked revoking sole admin with P0003');
    ELSE
      INSERT INTO user_roles_test_results (test_case, passed, detail)
      VALUES ('13. Revoking last platform admin', false, 'Clean DB: Expected P0003, caught: ' || coalesce(v_sqlstate, 'NONE'));
    END IF;
  ELSE
    -- In a DB with pre-existing real admins, v_admin_id was protected by self-revocation check P0002
    -- and pre-existing real admins were left 100% untouched
    IF v_err_caught AND v_sqlstate = 'P0002' AND v_student_count = 1 AND v_count = (v_baseline_admin_count + 1) THEN
      INSERT INTO user_roles_test_results (test_case, passed, detail)
      VALUES ('13. Revoking last platform admin', true, 'DB with ' || v_baseline_admin_count || ' baseline admin(s): Admin protected from self-demotion with P0002; all real admins untouched');
    ELSE
      INSERT INTO user_roles_test_results (test_case, passed, detail)
      VALUES ('13. Revoking last platform admin', false, 'DB with baseline admins: Expected P0002, caught: ' || coalesce(v_sqlstate, 'NONE') || ', total admins=' || v_count);
    END IF;
  END IF;

  -- ----------------------------------------------------------------------------
  -- SWITCH TO AUTHENTICATED EMPLOYER CONTEXT FOR TEST 14
  -- ----------------------------------------------------------------------------
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_employer_user_id::text, 'role', 'authenticated')::text, true);

  -- ----------------------------------------------------------------------------
  -- TEST 14: Employer registration -> Trigger grants employer & atomically removes student role
  -- Must verify employer record in public.employers, employer role, and absence of student role.
  -- ----------------------------------------------------------------------------
  BEGIN
    INSERT INTO public.employers (
      user_id,
      company_name,
      company_email,
      company_phone,
      company_website,
      industry,
      company_size,
      city,
      state,
      description
    ) VALUES (
      v_employer_user_id,
      'Acme Innovations Tech Pvt Ltd',
      'hr@acme-innovations.example.com',
      '+919876543210',
      'https://acme-innovations.example.com',
      'Information Technology',
      '51-200',
      'Bengaluru',
      'Karnataka',
      'Enterprise software development and campus hiring.'
    );

    -- Check employer profile record exists
    SELECT count(*) INTO v_count FROM public.employers WHERE user_id = v_employer_user_id;
    -- Check employer role exists
    SELECT count(*) INTO v_employer_count FROM public.user_roles WHERE user_id = v_employer_user_id AND role = 'employer';
    -- Check student role is deleted
    SELECT count(*) INTO v_student_count FROM public.user_roles WHERE user_id = v_employer_user_id AND role = 'student';

    IF v_count = 1 AND v_employer_count = 1 AND v_student_count = 0 THEN
      INSERT INTO user_roles_test_results (test_case, passed, detail)
      VALUES ('14. Employer registration & role separation', true, 'Employer profile created, employer role granted, default student role cleanly removed');
    ELSE
      INSERT INTO user_roles_test_results (test_case, passed, detail)
      VALUES ('14. Employer registration & role separation', false, 'State mismatch: employer record=' || v_count || ', employer role=' || v_employer_count || ', student role=' || v_student_count);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('14. Employer registration & role separation', false, 'Error registering employer: ' || SQLERRM);
  END;

  -- ----------------------------------------------------------------------------
  -- TEST 15: Active student application blocks employer registration
  -- Must verify error 42501, no employer record left behind, and student role intact.
  -- ----------------------------------------------------------------------------
  -- Switch to student user with active application (already setup in fixture block)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_with_app_id::text, 'role', 'authenticated')::text, true);

  v_err_caught := false;
  v_sqlstate := NULL;
  BEGIN
    INSERT INTO public.employers (user_id, company_name, company_email)
    VALUES (v_student_with_app_id, 'Student Side Gig Corp', 'student_corp@test.com');
  EXCEPTION WHEN OTHERS THEN
    v_err_caught := true;
    v_sqlstate := SQLSTATE;
  END;

  -- Verify no employer record was left behind
  SELECT count(*) INTO v_count FROM public.employers WHERE user_id = v_student_with_app_id;
  -- Verify student role remains intact
  SELECT count(*) INTO v_student_count FROM public.user_roles WHERE user_id = v_student_with_app_id AND role = 'student';
  -- Verify employer role was not added
  SELECT count(*) INTO v_employer_count FROM public.user_roles WHERE user_id = v_student_with_app_id AND role = 'employer';

  IF v_err_caught AND v_sqlstate = '42501' AND v_count = 0 AND v_student_count = 1 AND v_employer_count = 0 THEN
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('15. Active student application blocks employer registration', true, 'Trigger blocked registration with 42501; zero employer records left; student role preserved');
  ELSE
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('15. Active student application blocks employer registration', false, 'Expected 42501 with clean rollback, caught: ' || coalesce(v_sqlstate, 'NONE') || ', employer records=' || v_count || ', student count=' || v_student_count || ', employer count=' || v_employer_count);
  END IF;

  -- ----------------------------------------------------------------------------
  -- TEST 16: Anonymous (unauthenticated) employer access -> Write denied, verified view allowed
  -- 1. Explicitly switches to 'anon' role, attempts direct INSERT -> Strictly denied with 42501
  -- 2. Tests anonymous SELECT: unverified employer from Test 14 is hidden by RLS (0 rows)
  -- 3. Tests anonymous SELECT: verified employer fixture is visible under RLS (1 row)
  -- 4. Switches back to postgres to verify zero phantom records and zero roles granted
  -- ----------------------------------------------------------------------------
  EXECUTE 'RESET ROLE';
  EXECUTE 'SET LOCAL ROLE anon';
  PERFORM set_config('request.jwt.claims', '', true);

  v_err_caught := false;
  v_sqlstate := NULL;
  BEGIN
    INSERT INTO public.employers (user_id, company_name, company_email)
    VALUES (v_victim_id, 'Anonymous Phantom Corp', 'anon_phantom@test.com');
  EXCEPTION WHEN OTHERS THEN
    v_err_caught := true;
    v_sqlstate := SQLSTATE;
  END;

  -- Test anonymous SELECT permissions under RLS:
  -- A. Unverified employer from Test 14 must be hidden from anonymous users (0 rows)
  SELECT count(*) INTO v_unverified_seen FROM public.employers WHERE user_id = v_employer_user_id;

  -- B. Verified employer must be visible to public/anon (1 row)
  SELECT count(*) INTO v_verified_seen FROM public.employers WHERE user_id = v_verified_emp_id;

  -- Reset role back to privileged session user (postgres) to verify database state
  EXECUTE 'RESET ROLE';
  PERFORM set_config('request.jwt.claims', '', true);

  SELECT count(*) INTO v_count FROM public.employers WHERE company_name = 'Anonymous Phantom Corp';
  SELECT count(*) INTO v_employer_count FROM public.user_roles WHERE user_id = v_victim_id AND role = 'employer';

  IF v_err_caught AND v_sqlstate = '42501' AND v_count = 0 AND v_employer_count = 0 AND v_unverified_seen = 0 AND v_verified_seen = 1 THEN
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('16. Anonymous employer registration blocked', true, 'Anonymous insert blocked with 42501; unverified employers hidden; verified employers visible under RLS');
  ELSE
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('16. Anonymous employer registration blocked', false, 'Expected 42501 with verified read access, caught: ' || coalesce(v_sqlstate, 'NONE') || ', records created=' || v_count || ', unverified seen=' || coalesce(v_unverified_seen, -1) || ', verified seen=' || coalesce(v_verified_seen, -1));
  END IF;

  -- ----------------------------------------------------------------------------
  -- TEST 17: Existing logins can read own roles
  -- ----------------------------------------------------------------------------
  EXECUTE 'SET LOCAL ROLE authenticated';

  -- Test student read
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student_id::text, 'role', 'authenticated')::text, true);
  SELECT count(*) INTO v_count FROM public.user_roles WHERE user_id = v_student_id AND role = 'student';

  -- Test employer read
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_employer_user_id::text, 'role', 'authenticated')::text, true);
  SELECT count(*) INTO v_student_count FROM public.user_roles WHERE user_id = v_employer_user_id AND role = 'employer';

  IF v_count = 1 AND v_student_count = 1 THEN
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('17. Existing logins can read own roles', true, 'Both student and employer can read own roles for AuthContext hydration');
  ELSE
    INSERT INTO user_roles_test_results (test_case, passed, detail)
    VALUES ('17. Existing logins can read own roles', false, 'Read verification failed: student count=' || v_count || ', employer count=' || v_student_count);
  END IF;

  -- ----------------------------------------------------------------------------
  -- RESTORE SESSION CONTEXT BEFORE EXITING DO BLOCK
  -- Restores execution role to session owner (postgres) and clears JWT claims
  -- ----------------------------------------------------------------------------
  EXECUTE 'RESET ROLE';
  PERFORM set_config('request.jwt.claims', '', true);

END;
$$;

-- View structured test results
SELECT test_case, passed, detail FROM user_roles_test_results ORDER BY id;

-- Roll back all test artifacts so database remains completely untouched
ROLLBACK;
