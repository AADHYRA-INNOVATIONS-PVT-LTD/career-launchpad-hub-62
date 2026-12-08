-- ==============================================================================
-- Migration: 20260606000000_career_assessment_pipeline.sql
-- Description: Full 6-Step Career Application, AI-Proctored MCQ & Coding
--              Assessment, HR Scheduling Placeholder, and Razorpay Payment Schema
-- Target: AADHYRA-DEV first, then Production after verification
-- Characteristics: Idempotent, Additive, RLS-Hardened, Realtime-Enabled
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. SEQUENCE & CODE GENERATOR
-- ------------------------------------------------------------------------------

CREATE SEQUENCE IF NOT EXISTS public.career_application_code_seq START 1;

CREATE OR REPLACE FUNCTION public.generate_career_application_code()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  RETURN 'CAR-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(nextval('public.career_application_code_seq')::text, 6, '0');
END;
$$;

-- ------------------------------------------------------------------------------
-- 2. CAREER ROLES CATALOG
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.career_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  company TEXT NOT NULL DEFAULT 'AADHYRA INNOVATIONS',
  location TEXT NOT NULL DEFAULT 'Bangalore',
  salary_display TEXT NOT NULL,
  experience_display TEXT NOT NULL,
  category TEXT NOT NULL,
  job_type TEXT NOT NULL DEFAULT 'Full-time',
  skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  description TEXT NOT NULL,
  requires_coding BOOLEAN NOT NULL DEFAULT false,
  mcq_count INTEGER NOT NULL DEFAULT 15 CHECK (mcq_count BETWEEN 5 AND 50),
  mcq_time_minutes INTEGER NOT NULL DEFAULT 20 CHECK (mcq_time_minutes BETWEEN 5 AND 120),
  coding_count INTEGER NOT NULL DEFAULT 2 CHECK (coding_count BETWEEN 1 AND 5),
  coding_time_minutes INTEGER NOT NULL DEFAULT 45 CHECK (coding_time_minutes BETWEEN 10 AND 180),
  fresher_fee_inr INTEGER NOT NULL DEFAULT 300,
  experienced_fee_inr INTEGER NOT NULL DEFAULT 700,
  applicants_count INTEGER NOT NULL DEFAULT 0,
  is_hot BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.career_roles ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS update_career_roles_updated_at ON public.career_roles;
CREATE TRIGGER update_career_roles_updated_at
  BEFORE UPDATE ON public.career_roles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP POLICY IF EXISTS "Public can view active career roles" ON public.career_roles;
CREATE POLICY "Public can view active career roles"
  ON public.career_roles FOR SELECT
  USING (is_active = true OR public.is_admin());

DROP POLICY IF EXISTS "Admins can manage career roles" ON public.career_roles;
CREATE POLICY "Admins can manage career roles"
  ON public.career_roles FOR ALL
  USING (public.is_admin());

REVOKE ALL ON public.career_roles FROM PUBLIC;
GRANT SELECT ON public.career_roles TO anon, authenticated;
GRANT ALL ON public.career_roles TO service_role;

-- ------------------------------------------------------------------------------
-- 3. CAREER APPLICATIONS (MASTER 6-STEP PIPELINE TRACKER)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.career_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_code TEXT NOT NULL UNIQUE DEFAULT public.generate_career_application_code(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  career_role_id UUID NOT NULL REFERENCES public.career_roles(id) ON DELETE RESTRICT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  mobile TEXT NOT NULL,
  experience_level TEXT NOT NULL CHECK (experience_level IN ('fresher', 'experienced')),
  years_of_experience NUMERIC(4,1) NOT NULL DEFAULT 0 CHECK (years_of_experience >= 0 AND years_of_experience <= 50),
  highest_qualification TEXT NOT NULL,
  college_or_company TEXT,
  city TEXT,
  skills TEXT[] NOT NULL DEFAULT '{}'::text[],
  resume_path TEXT,
  cover_note TEXT,
  current_step SMALLINT NOT NULL DEFAULT 3 CHECK (current_step BETWEEN 1 AND 6),
  overall_status TEXT NOT NULL DEFAULT 'registered' CHECK (
    overall_status IN (
      'registered',
      'mcq_in_progress',
      'mcq_passed',
      'mcq_failed',
      'coding_in_progress',
      'coding_passed',
      'coding_failed',
      'hr_pending',
      'hr_scheduled',
      'hr_completed',
      'payment_pending',
      'paid',
      'shortlisted',
      'rejected',
      'disqualified'
    )
  ),
  mcq_score INTEGER,
  mcq_max_score INTEGER,
  mcq_passed BOOLEAN,
  coding_score INTEGER,
  coding_max_score INTEGER,
  coding_passed BOOLEAN,
  disqualification_reason TEXT,
  disqualified_stage TEXT,
  disqualified_at TIMESTAMPTZ,
  rejected_at TIMESTAMPTZ,
  fee_amount_inr INTEGER NOT NULL CHECK (fee_amount_inr IN (300, 700)),
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'order_created', 'paid', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT career_applications_resume_owner CHECK (resume_path IS NULL OR resume_path LIKE user_id::text || '/%')
);

ALTER TABLE public.career_applications ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_career_apps_user_created
  ON public.career_applications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_career_apps_role
  ON public.career_applications (career_role_id);

CREATE INDEX IF NOT EXISTS idx_career_apps_status
  ON public.career_applications (overall_status);

CREATE UNIQUE INDEX IF NOT EXISTS idx_career_apps_unique_active
  ON public.career_applications (user_id, career_role_id)
  WHERE overall_status NOT IN ('rejected');

DROP TRIGGER IF EXISTS update_career_applications_updated_at ON public.career_applications;
CREATE TRIGGER update_career_applications_updated_at
  BEFORE UPDATE ON public.career_applications
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP POLICY IF EXISTS "Users can view own career applications or admin" ON public.career_applications;
CREATE POLICY "Users can view own career applications or admin"
  ON public.career_applications FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Admins can manage career applications" ON public.career_applications;
CREATE POLICY "Admins can manage career applications"
  ON public.career_applications FOR ALL TO authenticated
  USING (public.is_admin());

REVOKE ALL ON public.career_applications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.career_applications TO authenticated;
GRANT ALL ON public.career_applications TO service_role;

-- ------------------------------------------------------------------------------
-- 4. PRIVATE MCQ QUESTION BANK (ANSWER KEYS NEVER EXPOSED TO CLIENTS)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.career_mcq_bank (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  career_role_id UUID REFERENCES public.career_roles(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  topic TEXT NOT NULL DEFAULT 'General',
  difficulty TEXT NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  question_text TEXT NOT NULL,
  options JSONB NOT NULL,
  correct_option_index SMALLINT NOT NULL CHECK (correct_option_index BETWEEN 0 AND 3),
  explanation TEXT,
  points SMALLINT NOT NULL DEFAULT 1 CHECK (points BETWEEN 1 AND 5),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.career_mcq_bank ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_career_mcq_role_cat
  ON public.career_mcq_bank (career_role_id, category, is_active);

DROP POLICY IF EXISTS "Admins can manage career mcq bank" ON public.career_mcq_bank;
CREATE POLICY "Admins can manage career mcq bank"
  ON public.career_mcq_bank FOR ALL TO authenticated
  USING (public.is_admin());

REVOKE ALL ON public.career_mcq_bank FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.career_mcq_bank TO service_role;

-- ------------------------------------------------------------------------------
-- 5. CODING PROBLEMS & PRIVATE TEST CASES
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.career_coding_problems (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  career_role_id UUID REFERENCES public.career_roles(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'IT',
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  examples JSONB NOT NULL DEFAULT '[]'::jsonb,
  constraints JSONB NOT NULL DEFAULT '[]'::jsonb,
  starter_code JSONB NOT NULL DEFAULT '{}'::jsonb,
  difficulty TEXT NOT NULL DEFAULT 'easy' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  time_limit_ms INTEGER NOT NULL DEFAULT 2000,
  memory_limit_kb INTEGER NOT NULL DEFAULT 262144,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.career_coding_problems ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can manage coding problems" ON public.career_coding_problems;
CREATE POLICY "Admins can manage coding problems"
  ON public.career_coding_problems FOR ALL TO authenticated
  USING (public.is_admin());

REVOKE ALL ON public.career_coding_problems FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.career_coding_problems TO service_role;

CREATE TABLE IF NOT EXISTS public.career_coding_test_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  problem_id UUID NOT NULL REFERENCES public.career_coding_problems(id) ON DELETE CASCADE,
  stdin TEXT NOT NULL,
  expected_stdout TEXT NOT NULL,
  is_sample BOOLEAN NOT NULL DEFAULT false,
  weight SMALLINT NOT NULL DEFAULT 1,
  order_index INTEGER NOT NULL DEFAULT 0
);

ALTER TABLE public.career_coding_test_cases ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can manage coding test cases" ON public.career_coding_test_cases;
CREATE POLICY "Admins can manage coding test cases"
  ON public.career_coding_test_cases FOR ALL TO authenticated
  USING (public.is_admin());

REVOKE ALL ON public.career_coding_test_cases FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.career_coding_test_cases TO service_role;

-- ------------------------------------------------------------------------------
-- 6. ROUND ATTEMPTS, PRIVATE PERMUTATIONS, RESPONSES, SUBMISSIONS & PROCTORING
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.career_round_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.career_applications(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  round TEXT NOT NULL CHECK (round IN ('mcq', 'coding')),
  assigned_question_ids UUID[] NOT NULL DEFAULT '{}'::uuid[],
  question_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  answers_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  score INTEGER NOT NULL DEFAULT 0,
  max_score INTEGER NOT NULL DEFAULT 0,
  percentage NUMERIC(5,2) NOT NULL DEFAULT 0,
  passed BOOLEAN,
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'disqualified', 'expired')),
  termination_reason TEXT,
  warning_count INTEGER NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (application_id, round)
);

ALTER TABLE public.career_round_attempts ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_career_attempts_app_round
  ON public.career_round_attempts (application_id, round);

CREATE INDEX IF NOT EXISTS idx_career_attempts_user
  ON public.career_round_attempts (user_id, created_at DESC);

DROP POLICY IF EXISTS "Users can view own career attempts or admin" ON public.career_round_attempts;
CREATE POLICY "Users can view own career attempts or admin"
  ON public.career_round_attempts FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Admins can manage career attempts" ON public.career_round_attempts;
CREATE POLICY "Admins can manage career attempts"
  ON public.career_round_attempts FOR ALL TO authenticated
  USING (public.is_admin());

REVOKE ALL ON public.career_round_attempts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.career_round_attempts TO authenticated;
GRANT ALL ON public.career_round_attempts TO service_role;

-- Private option-permutation map so shuffled MCQ options map back to canonical index server-side
CREATE TABLE IF NOT EXISTS public.career_attempt_keys (
  attempt_id UUID PRIMARY KEY REFERENCES public.career_round_attempts(id) ON DELETE CASCADE,
  option_permutations JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.career_attempt_keys ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.career_attempt_keys FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.career_attempt_keys TO service_role;

-- Per-question MCQ performance log
CREATE TABLE IF NOT EXISTS public.career_mcq_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID NOT NULL REFERENCES public.career_round_attempts(id) ON DELETE CASCADE,
  application_id UUID NOT NULL REFERENCES public.career_applications(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.career_mcq_bank(id) ON DELETE CASCADE,
  selected_option_index SMALLINT,
  selected_option_text TEXT,
  is_correct BOOLEAN NOT NULL DEFAULT false,
  points_awarded INTEGER NOT NULL DEFAULT 0,
  time_spent_seconds INTEGER NOT NULL DEFAULT 0,
  flagged BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (attempt_id, question_id)
);

ALTER TABLE public.career_mcq_responses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own mcq responses or admin" ON public.career_mcq_responses;
CREATE POLICY "Users can view own mcq responses or admin"
  ON public.career_mcq_responses FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

REVOKE ALL ON public.career_mcq_responses FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.career_mcq_responses TO authenticated;
GRANT ALL ON public.career_mcq_responses TO service_role;

-- Per-run / final Coding submission log
CREATE TABLE IF NOT EXISTS public.career_coding_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID NOT NULL REFERENCES public.career_round_attempts(id) ON DELETE CASCADE,
  application_id UUID NOT NULL REFERENCES public.career_applications(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  problem_id UUID NOT NULL REFERENCES public.career_coding_problems(id) ON DELETE CASCADE,
  language TEXT NOT NULL,
  source_code TEXT NOT NULL,
  submission_mode TEXT NOT NULL CHECK (submission_mode IN ('sample', 'submit')),
  passed_cases INTEGER NOT NULL DEFAULT 0,
  total_cases INTEGER NOT NULL DEFAULT 0,
  passed BOOLEAN NOT NULL DEFAULT false,
  execution_time_ms INTEGER,
  memory_kb INTEGER,
  test_results JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.career_coding_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own coding submissions or admin" ON public.career_coding_submissions;
CREATE POLICY "Users can view own coding submissions or admin"
  ON public.career_coding_submissions FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

REVOKE ALL ON public.career_coding_submissions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.career_coding_submissions TO authenticated;
GRANT ALL ON public.career_coding_submissions TO service_role;

-- Proctoring event log (warnings + terminations)
CREATE TABLE IF NOT EXISTS public.career_proctoring_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID NOT NULL REFERENCES public.career_round_attempts(id) ON DELETE CASCADE,
  application_id UUID NOT NULL REFERENCES public.career_applications(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (
    event_type IN (
      'tab_switch',
      'window_blur',
      'fullscreen_exit',
      'noise_detected',
      'motion_detected',
      'no_face',
      'multiple_faces',
      'camera_stopped',
      'copy_attempt'
    )
  ),
  action_taken TEXT NOT NULL CHECK (action_taken IN ('warning', 'terminated')),
  warning_number INTEGER NOT NULL DEFAULT 0,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.career_proctoring_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own proctoring events or admin" ON public.career_proctoring_events;
CREATE POLICY "Users can view own proctoring events or admin"
  ON public.career_proctoring_events FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

REVOKE ALL ON public.career_proctoring_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.career_proctoring_events TO authenticated;
GRANT ALL ON public.career_proctoring_events TO service_role;

-- ------------------------------------------------------------------------------
-- 7. STEP 5: HR INTERVIEW SCHEDULING PLACEHOLDER
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.career_hr_interviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL UNIQUE REFERENCES public.career_applications(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  interview_mode TEXT NOT NULL CHECK (interview_mode IN ('zoom', 'in_office')),
  preferred_slot_1 TIMESTAMPTZ,
  preferred_slot_2 TIMESTAMPTZ,
  candidate_notes TEXT,
  scheduled_at TIMESTAMPTZ,
  meeting_url TEXT,
  office_address TEXT NOT NULL DEFAULT 'AADHYRA INNOVATIONS PVT. LTD., J. P. Nagar 2nd Phase, Bengaluru, Karnataka',
  hr_notes TEXT,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (
    status IN ('pending_selection', 'requested', 'scheduled', 'completed', 'cancelled')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.career_hr_interviews ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS update_career_hr_interviews_updated_at ON public.career_hr_interviews;
CREATE TRIGGER update_career_hr_interviews_updated_at
  BEFORE UPDATE ON public.career_hr_interviews
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP POLICY IF EXISTS "Users can view own hr interviews or admin" ON public.career_hr_interviews;
CREATE POLICY "Users can view own hr interviews or admin"
  ON public.career_hr_interviews FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Admins can manage hr interviews" ON public.career_hr_interviews;
CREATE POLICY "Admins can manage hr interviews"
  ON public.career_hr_interviews FOR ALL TO authenticated
  USING (public.is_admin());

REVOKE ALL ON public.career_hr_interviews FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.career_hr_interviews TO authenticated;
GRANT ALL ON public.career_hr_interviews TO service_role;

-- ------------------------------------------------------------------------------
-- 8. STEP 6: EVALUATION FEE PAYMENTS (SERVER-VERIFIED RAZORPAY)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.career_fee_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.career_applications(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount_inr INTEGER NOT NULL CHECK (amount_inr IN (300, 700)),
  currency TEXT NOT NULL DEFAULT 'INR',
  razorpay_order_id TEXT NOT NULL UNIQUE,
  razorpay_payment_id TEXT UNIQUE,
  razorpay_signature TEXT,
  status TEXT NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'paid', 'failed', 'refunded')),
  verified_at TIMESTAMPTZ,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.career_fee_payments ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_career_payments_app
  ON public.career_fee_payments (application_id, created_at DESC);

DROP TRIGGER IF EXISTS update_career_fee_payments_updated_at ON public.career_fee_payments;
CREATE TRIGGER update_career_fee_payments_updated_at
  BEFORE UPDATE ON public.career_fee_payments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP POLICY IF EXISTS "Users can view own career payments or admin" ON public.career_fee_payments;
CREATE POLICY "Users can view own career payments or admin"
  ON public.career_fee_payments FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Admins can manage career payments" ON public.career_fee_payments;
CREATE POLICY "Admins can manage career payments"
  ON public.career_fee_payments FOR ALL TO authenticated
  USING (public.is_admin());

REVOKE ALL ON public.career_fee_payments FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.career_fee_payments TO authenticated;
GRANT ALL ON public.career_fee_payments TO service_role;

-- ------------------------------------------------------------------------------
-- 9. SECURITY DEFINER RPCS
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.register_career_application(
  p_role_slug TEXT,
  p_full_name TEXT,
  p_email TEXT,
  p_mobile TEXT,
  p_experience_level TEXT,
  p_years_of_experience NUMERIC DEFAULT 0,
  p_highest_qualification TEXT DEFAULT '',
  p_college_or_company TEXT DEFAULT NULL,
  p_city TEXT DEFAULT NULL,
  p_skills TEXT[] DEFAULT '{}'::text[],
  p_resume_path TEXT DEFAULT NULL,
  p_cover_note TEXT DEFAULT NULL
)
RETURNS public.career_applications
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_uid UUID;
  v_email_confirmed_at TIMESTAMPTZ;
  v_role public.career_roles;
  v_fee INTEGER;
  v_last_rejected_at TIMESTAMPTZ;
  v_app public.career_applications;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  SELECT email_confirmed_at INTO v_email_confirmed_at
  FROM auth.users WHERE id = v_uid;

  IF v_email_confirmed_at IS NULL THEN
    RAISE EXCEPTION 'email_not_verified' USING ERRCODE = '42501';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('career_app_' || v_uid::text));

  IF p_experience_level NOT IN ('fresher', 'experienced') THEN
    RAISE EXCEPTION 'invalid_experience_level' USING ERRCODE = '22023';
  END IF;

  IF p_resume_path IS NOT NULL AND p_resume_path NOT LIKE (v_uid::text || '/%') THEN
    RAISE EXCEPTION 'invalid_resume_path' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_role
  FROM public.career_roles
  WHERE slug = p_role_slug AND is_active = true;

  IF v_role.id IS NULL THEN
    RAISE EXCEPTION 'role_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.career_applications
    WHERE user_id = v_uid
      AND career_role_id = v_role.id
      AND overall_status <> 'rejected'
  ) THEN
    RAISE EXCEPTION 'duplicate_application' USING ERRCODE = '23505';
  END IF;

  SELECT COALESCE(rejected_at, updated_at) INTO v_last_rejected_at
  FROM public.career_applications
  WHERE user_id = v_uid
    AND career_role_id = v_role.id
    AND overall_status = 'rejected'
  ORDER BY COALESCE(rejected_at, updated_at) DESC
  LIMIT 1;

  IF v_last_rejected_at IS NOT NULL AND now() < (v_last_rejected_at + interval '30 days') THEN
    RAISE EXCEPTION 'reapply_cooldown_active' USING ERRCODE = '42501';
  END IF;

  v_fee := CASE
    WHEN p_experience_level = 'experienced' THEN v_role.experienced_fee_inr
    ELSE v_role.fresher_fee_inr
  END;

  INSERT INTO public.career_applications (
    user_id,
    career_role_id,
    full_name,
    email,
    mobile,
    experience_level,
    years_of_experience,
    highest_qualification,
    college_or_company,
    city,
    skills,
    resume_path,
    cover_note,
    current_step,
    overall_status,
    fee_amount_inr
  ) VALUES (
    v_uid,
    v_role.id,
    trim(p_full_name),
    trim(p_email),
    trim(p_mobile),
    p_experience_level,
    COALESCE(p_years_of_experience, 0),
    trim(COALESCE(p_highest_qualification, '')),
    NULLIF(trim(COALESCE(p_college_or_company, '')), ''),
    NULLIF(trim(COALESCE(p_city, '')), ''),
    COALESCE(p_skills, '{}'::text[]),
    p_resume_path,
    NULLIF(trim(COALESCE(p_cover_note, '')), ''),
    3,
    'registered',
    v_fee
  )
  RETURNING * INTO v_app;

  UPDATE public.career_roles
  SET applicants_count = applicants_count + 1
  WHERE id = v_role.id;

  INSERT INTO public.notifications (user_id, type, title, body, link)
  VALUES (
    v_uid,
    'career_registered',
    'Application Registered: ' || v_role.title,
    'Your application ' || v_app.application_code || ' is registered. Proceed to Step 3 (AI-Proctored MCQ Round).',
    '/career/apply/' || v_role.slug
  );

  RETURN v_app;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.register_career_application(TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT, TEXT[], TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_career_application(TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT, TEXT[], TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.request_hr_interview_slot(
  p_application_id UUID,
  p_interview_mode TEXT,
  p_preferred_slot_1 TIMESTAMPTZ DEFAULT NULL,
  p_preferred_slot_2 TIMESTAMPTZ DEFAULT NULL,
  p_candidate_notes TEXT DEFAULT NULL
)
RETURNS public.career_hr_interviews
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_uid UUID;
  v_app public.career_applications;
  v_role public.career_roles;
  v_hr public.career_hr_interviews;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  IF p_interview_mode NOT IN ('zoom', 'in_office') THEN
    RAISE EXCEPTION 'invalid_interview_mode' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_app
  FROM public.career_applications
  WHERE id = p_application_id AND user_id = v_uid
  FOR UPDATE;

  IF v_app.id IS NULL THEN
    RAISE EXCEPTION 'application_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF v_app.overall_status = 'disqualified' THEN
    RAISE EXCEPTION 'application_disqualified' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_role FROM public.career_roles WHERE id = v_app.career_role_id;

  IF v_role.requires_coding THEN
    IF COALESCE(v_app.coding_passed, false) = false THEN
      RAISE EXCEPTION 'prerequisite_coding_not_passed' USING ERRCODE = '42501';
    END IF;
  ELSE
    IF COALESCE(v_app.mcq_passed, false) = false THEN
      RAISE EXCEPTION 'prerequisite_mcq_not_passed' USING ERRCODE = '42501';
    END IF;
  END IF;

  INSERT INTO public.career_hr_interviews (
    application_id,
    user_id,
    interview_mode,
    preferred_slot_1,
    preferred_slot_2,
    candidate_notes,
    status
  ) VALUES (
    v_app.id,
    v_uid,
    p_interview_mode,
    p_preferred_slot_1,
    p_preferred_slot_2,
    NULLIF(trim(COALESCE(p_candidate_notes, '')), ''),
    'requested'
  )
  ON CONFLICT (application_id) DO UPDATE SET
    interview_mode = EXCLUDED.interview_mode,
    preferred_slot_1 = EXCLUDED.preferred_slot_1,
    preferred_slot_2 = EXCLUDED.preferred_slot_2,
    candidate_notes = EXCLUDED.candidate_notes,
    status = CASE WHEN career_hr_interviews.status = 'completed' THEN 'completed' ELSE 'requested' END,
    updated_at = now()
  RETURNING * INTO v_hr;

  UPDATE public.career_applications
  SET
    current_step = GREATEST(current_step, 6),
    overall_status = CASE
      WHEN overall_status IN ('paid', 'shortlisted', 'hr_completed') THEN overall_status
      ELSE 'hr_scheduled'
    END
  WHERE id = v_app.id;

  INSERT INTO public.notifications (user_id, type, title, body, link)
  VALUES (
    v_uid,
    'career_hr_requested',
    'HR Interview Preference Saved',
    'Your ' || CASE WHEN p_interview_mode = 'zoom' THEN 'Zoom Meeting' ELSE 'In-Office Face-to-Face' END || ' preference has been recorded. Complete Step 6 to finalize your evaluation.',
    '/career/apply/' || v_role.slug
  );

  RETURN v_hr;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.request_hr_interview_slot(UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_hr_interview_slot(UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT) TO authenticated;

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
  SET
    overall_status = p_decision,
    rejected_at = CASE WHEN p_decision = 'rejected' THEN now() ELSE NULL END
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

-- ------------------------------------------------------------------------------
-- 10. ENABLE SUPABASE REALTIME FOR SIMULTANEOUS DASHBOARD SYNC
-- ------------------------------------------------------------------------------

DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.career_applications;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.career_round_attempts;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.career_hr_interviews;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.career_fee_payments;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END;
$$;
