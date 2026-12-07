-- Extend Task 4 to student, client and company projects, with verified split payments.

ALTER TABLE public.hr_student_projects
  ADD COLUMN IF NOT EXISTS project_portal_account_id TEXT,
  ADD COLUMN IF NOT EXISTS hr_contact_email TEXT,
  ADD COLUMN IF NOT EXISTS project_portal_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS contact_name TEXT,
  ADD COLUMN IF NOT EXISTS contact_email TEXT,
  ADD COLUMN IF NOT EXISTS mobile TEXT,
  ADD COLUMN IF NOT EXISTS address TEXT,
  ADD COLUMN IF NOT EXISTS requirements TEXT,
  ADD COLUMN IF NOT EXISTS payment_order_stage TEXT,
  ADD COLUMN IF NOT EXISTS payment_rejected_stage TEXT,
  ADD COLUMN IF NOT EXISTS payment_rejection_note TEXT,
  ADD COLUMN IF NOT EXISTS advance_order_id TEXT,
  ADD COLUMN IF NOT EXISTS advance_proof_submitted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS advance_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS advance_verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS balance_order_id TEXT,
  ADD COLUMN IF NOT EXISTS balance_proof_submitted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS balance_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS balance_verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS work_status TEXT NOT NULL DEFAULT 'not_started',
  ADD COLUMN IF NOT EXISTS work_status_note TEXT,
  ADD COLUMN IF NOT EXISTS work_status_updated_at TIMESTAMPTZ;
DROP POLICY IF EXISTS hr_student_projects_select_authorized ON public.hr_student_projects;
CREATE POLICY hr_student_projects_select_authorized
  ON public.hr_student_projects FOR SELECT TO authenticated
  USING (
    auth.uid() = hr_intern_id
    OR auth.uid() = student_user_id
    OR auth.uid() = project_portal_user_id
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  );

UPDATE public.hr_student_projects project
SET hr_contact_email = auth_user.email
FROM auth.users auth_user
WHERE project.hr_intern_id = auth_user.id
  AND project.hr_contact_email IS NULL;

ALTER TABLE public.hr_student_projects
  DROP CONSTRAINT IF EXISTS hr_student_projects_amount_inr_check,
  DROP CONSTRAINT IF EXISTS hr_student_projects_payment_status_check,
  DROP CONSTRAINT IF EXISTS hr_student_projects_work_status_check;

ALTER TABLE public.hr_student_projects
  ADD CONSTRAINT hr_student_projects_amount_inr_check CHECK (amount_inr > 0),
  ADD CONSTRAINT hr_student_projects_payment_status_check CHECK (
    payment_status IN (
      'awaiting_payment', 'payment_submitted', 'payment_rejected', 'fully_paid',
      'awaiting_advance', 'advance_submitted', 'advance_paid',
      'awaiting_balance', 'balance_submitted'
    )
  ),
  ADD CONSTRAINT hr_student_projects_work_status_check CHECK (
    work_status IN ('not_started', 'in_progress', 'under_review', 'completed')
  );

ALTER TABLE public.internships
  ADD COLUMN IF NOT EXISTS duration_months SMALLINT;

ALTER TABLE public.internships
  DROP CONSTRAINT IF EXISTS internships_duration_months_check;
ALTER TABLE public.internships
  ADD CONSTRAINT internships_duration_months_check
  CHECK (duration_months IS NULL OR duration_months BETWEEN 1 AND 6);

-- Existing HR enrollments predate the duration selector; use the one-month default
-- and align their dates with the same cumulative task deadlines used for new enrollments.
UPDATE public.internships
SET duration_months = 1
WHERE program_type = 'hr' AND duration_months IS NULL;

UPDATE public.internships
SET end_date = start_date + (duration_months::INTEGER * 30)
WHERE program_type = 'hr' AND status = 'active' AND start_date IS NOT NULL;

UPDATE public.hr_task_submissions task
SET due_at = intern.start_date::TIMESTAMP + (
  CASE task.task_number
    WHEN 1 THEN 5
    WHEN 2 THEN 15
    WHEN 3 THEN 22
    WHEN 4 THEN 30
  END * coalesce(intern.duration_months, 1)::INTEGER * INTERVAL '1 day'
)
FROM public.internships intern
WHERE task.internship_id = intern.id
  AND task.task_number BETWEEN 1 AND 4
  AND intern.program_type = 'hr'
  AND intern.start_date IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.hr_student_project_code_counters (
  prefix TEXT NOT NULL,
  project_year INTEGER NOT NULL,
  last_sequence INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (prefix, project_year)
);
ALTER TABLE public.hr_student_project_code_counters ENABLE ROW LEVEL SECURITY;

WITH parsed_codes AS (
  SELECT regexp_match(upper(project_code), '^(STP|CLP|CMP)-([0-9]+)-([0-9]{4})$') AS parts
  FROM public.hr_student_projects
), existing_counters AS (
  SELECT parts[1] AS prefix, parts[3]::INTEGER AS project_year, max(parts[2]::INTEGER) AS last_sequence
  FROM parsed_codes
  WHERE parts IS NOT NULL
  GROUP BY parts[1], parts[3]::INTEGER
)
INSERT INTO public.hr_student_project_code_counters(prefix, project_year, last_sequence)
SELECT prefix, project_year, last_sequence FROM existing_counters
ON CONFLICT (prefix, project_year) DO UPDATE
SET last_sequence = greatest(public.hr_student_project_code_counters.last_sequence, EXCLUDED.last_sequence);

CREATE OR REPLACE FUNCTION public.generate_hr_student_project_code(p_category TEXT)
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_prefix TEXT;
  v_year INTEGER := EXTRACT(YEAR FROM now())::INTEGER;
  v_sequence INTEGER;
BEGIN
  v_prefix := CASE p_category
    WHEN 'college_student' THEN 'STP'
    WHEN 'individual_client' THEN 'CLP'
    WHEN 'company' THEN 'CMP'
    ELSE NULL
  END;
  IF v_prefix IS NULL THEN RAISE EXCEPTION 'Invalid project category'; END IF;

  INSERT INTO public.hr_student_project_code_counters(prefix, project_year, last_sequence)
  VALUES (v_prefix, v_year, 1)
  ON CONFLICT (prefix, project_year)
  DO UPDATE SET last_sequence = public.hr_student_project_code_counters.last_sequence + 1
  RETURNING last_sequence INTO v_sequence;

  RETURN v_prefix || '-' || lpad(v_sequence::TEXT, 2, '0') || '-' || v_year::TEXT;
END;
$$;
REVOKE ALL ON FUNCTION public.generate_hr_student_project_code(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_hr_student_project_code(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.link_hr_student_project_portal_account(
  p_project_code TEXT,
  p_project_account_id TEXT
)
RETURNS public.hr_student_projects
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_project public.hr_student_projects;
  v_account public.project_portal_accounts;
  v_expected_category TEXT;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in as HR to link a project login.'; END IF;
  SELECT * INTO v_project FROM public.hr_student_projects
  WHERE upper(project_code) = upper(trim(p_project_code));
  IF NOT FOUND THEN RAISE EXCEPTION 'Project code was not found.'; END IF;
  IF NOT (v_project.hr_intern_id = auth.uid() OR public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'Only the HR project owner or admin can link a project login.';
  END IF;

  v_expected_category := CASE v_project.project_category
    WHEN 'college_student' THEN 'student'
    WHEN 'individual_client' THEN 'client'
    WHEN 'company' THEN 'company'
    ELSE NULL
  END;
  SELECT * INTO v_account FROM public.project_portal_accounts
  WHERE upper(project_account_id) = upper(trim(p_project_account_id))
    AND category = v_expected_category
    AND status = 'active';
  IF NOT FOUND THEN RAISE EXCEPTION 'Active login ID was not found for this project category.'; END IF;

  UPDATE public.hr_student_projects
  SET project_portal_account_id = v_account.project_account_id,
      project_portal_user_id = v_account.user_id,
      student_user_id = CASE WHEN v_project.project_category = 'college_student' THEN v_account.user_id ELSE student_user_id END,
      updated_at = now()
  WHERE id = v_project.id
  RETURNING * INTO v_project;
  RETURN v_project;
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_hr_student_project_payment(
  p_project_code TEXT,
  p_payment_stage TEXT,
  p_proof_url TEXT,
  p_proof_name TEXT,
  p_payment_reference TEXT
)
RETURNS public.hr_student_projects
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_project public.hr_student_projects;
  v_new_status TEXT;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in before submitting payment proof.'; END IF;
  IF coalesce(trim(p_proof_url), '') = '' OR coalesce(trim(p_proof_name), '') = '' THEN
    RAISE EXCEPTION 'Payment screenshot is required.';
  END IF;
  IF coalesce(trim(p_payment_reference), '') = '' OR p_payment_stage NOT IN ('full', 'advance', 'balance') THEN
    RAISE EXCEPTION 'A verified Razorpay payment and valid payment stage are required.';
  END IF;

  v_new_status := CASE p_payment_stage
    WHEN 'full' THEN 'payment_submitted'
    WHEN 'advance' THEN 'advance_submitted'
    WHEN 'balance' THEN 'balance_submitted'
  END;

  UPDATE public.hr_student_projects
  SET student_user_id = auth.uid(),
      project_portal_user_id = auth.uid(),
      payment_status = v_new_status,
      payment_rejected_stage = NULL,
      payment_rejection_note = NULL,
      payment_proof_url = CASE WHEN p_payment_stage = 'full' THEN p_proof_url ELSE payment_proof_url END,
      payment_proof_name = CASE WHEN p_payment_stage = 'full' THEN p_proof_name ELSE payment_proof_name END,
      payment_submitted_at = CASE WHEN p_payment_stage = 'full' THEN now() ELSE payment_submitted_at END,
      advance_proof_url = CASE WHEN p_payment_stage = 'advance' THEN p_proof_url ELSE advance_proof_url END,
      advance_proof_name = CASE WHEN p_payment_stage = 'advance' THEN p_proof_name ELSE advance_proof_name END,
      advance_payment_id = CASE WHEN p_payment_stage = 'advance' THEN p_payment_reference ELSE advance_payment_id END,
      advance_proof_submitted_at = CASE WHEN p_payment_stage = 'advance' THEN now() ELSE advance_proof_submitted_at END,
      balance_proof_url = CASE WHEN p_payment_stage = 'balance' THEN p_proof_url ELSE balance_proof_url END,
      balance_proof_name = CASE WHEN p_payment_stage = 'balance' THEN p_proof_name ELSE balance_proof_name END,
      balance_payment_id = CASE WHEN p_payment_stage = 'balance' THEN p_payment_reference ELSE balance_payment_id END,
      balance_proof_submitted_at = CASE WHEN p_payment_stage = 'balance' THEN now() ELSE balance_proof_submitted_at END,
      updated_at = now()
  WHERE upper(project_code) = upper(trim(p_project_code))
    AND (project_portal_user_id IS NULL OR project_portal_user_id = auth.uid())
    AND payment_order_stage = p_payment_stage
    AND payment_reference = p_payment_reference
    AND payment_paid_at IS NOT NULL
    AND (
      (p_payment_stage = 'full' AND project_category = 'college_student' AND payment_status IN ('awaiting_payment', 'payment_rejected') AND (payment_status <> 'payment_rejected' OR payment_rejected_stage = 'full'))
      OR (p_payment_stage = 'advance' AND project_category IN ('individual_client', 'company') AND payment_status IN ('awaiting_advance', 'payment_rejected') AND (payment_status <> 'payment_rejected' OR payment_rejected_stage = 'advance'))
      OR (p_payment_stage = 'balance' AND project_category IN ('individual_client', 'company') AND payment_status IN ('advance_paid', 'awaiting_balance', 'payment_rejected') AND (payment_status <> 'payment_rejected' OR payment_rejected_stage = 'balance'))
    )
  RETURNING * INTO v_project;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment is not verified, linked to this project, or ready for proof submission.'; END IF;
  RETURN v_project;
END;
$$;

CREATE OR REPLACE FUNCTION public.review_hr_student_project_payment(
  p_project_code TEXT,
  p_payment_stage TEXT,
  p_is_valid BOOLEAN,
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
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in as HR to review payment proof.'; END IF;
  SELECT * INTO v_project FROM public.hr_student_projects
  WHERE upper(project_code) = upper(trim(p_project_code));
  IF NOT FOUND THEN RAISE EXCEPTION 'Project code was not found.'; END IF;
  IF NOT (v_project.hr_intern_id = auth.uid() OR public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'Only the HR project owner or admin can review payment proof.';
  END IF;

  IF p_is_valid THEN
    UPDATE public.hr_student_projects
    SET payment_status = CASE p_payment_stage
          WHEN 'full' THEN 'fully_paid'
          WHEN 'advance' THEN 'advance_paid'
          WHEN 'balance' THEN 'fully_paid'
          ELSE payment_status
        END,
        payment_rejected_stage = NULL,
        payment_rejection_note = NULL,
        advance_paid_at = CASE WHEN p_payment_stage = 'full' THEN now() WHEN p_payment_stage = 'advance' THEN now() ELSE advance_paid_at END,
        advance_amount_inr = CASE WHEN p_payment_stage = 'full' THEN amount_inr ELSE advance_amount_inr END,
        balance_amount_inr = CASE WHEN p_payment_stage = 'full' THEN 0 ELSE balance_amount_inr END,
        advance_verified_at = CASE WHEN p_payment_stage = 'advance' THEN now() ELSE advance_verified_at END,
        advance_verified_by = CASE WHEN p_payment_stage = 'advance' THEN auth.uid() ELSE advance_verified_by END,
        balance_paid_at = CASE WHEN p_payment_stage = 'balance' THEN now() ELSE balance_paid_at END,
        balance_verified_at = CASE WHEN p_payment_stage = 'balance' THEN now() ELSE balance_verified_at END,
        balance_verified_by = CASE WHEN p_payment_stage = 'balance' THEN auth.uid() ELSE balance_verified_by END,
        payment_verified_at = CASE WHEN p_payment_stage IN ('full', 'balance') THEN now() ELSE payment_verified_at END,
        payment_verified_by = CASE WHEN p_payment_stage IN ('full', 'balance') THEN auth.uid() ELSE payment_verified_by END,
        updated_at = now()
    WHERE id = v_project.id
      AND ((p_payment_stage = 'full' AND payment_status = 'payment_submitted')
        OR (p_payment_stage = 'advance' AND payment_status = 'advance_submitted')
        OR (p_payment_stage = 'balance' AND payment_status = 'balance_submitted'))
    RETURNING * INTO v_project;
  ELSE
    UPDATE public.hr_student_projects
    SET payment_status = 'payment_rejected',
        payment_rejected_stage = p_payment_stage,
        payment_rejection_note = nullif(trim(p_note), ''),
        updated_at = now()
    WHERE id = v_project.id
      AND ((p_payment_stage = 'full' AND payment_status = 'payment_submitted')
        OR (p_payment_stage = 'advance' AND payment_status = 'advance_submitted')
        OR (p_payment_stage = 'balance' AND payment_status = 'balance_submitted'))
    RETURNING * INTO v_project;
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'This payment proof is not waiting for review.'; END IF;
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
    AND project.payment_status = 'fully_paid'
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
          OR regexp_replace(coalesce(profile.mobile, ''), '[^0-9]', '', 'g') = regexp_replace(coalesce(project.assigned_software_intern_ref, ''), '[^0-9]', '', 'g')
          OR project.assigned_software_intern_ref = auth.uid()::TEXT
        )
    )
  RETURNING project.* INTO v_project;
  IF NOT FOUND THEN RAISE EXCEPTION 'Only the assigned Software Intern can update this paid project.'; END IF;
  RETURN v_project;
END;
$$;

REVOKE ALL ON FUNCTION public.link_hr_student_project_portal_account(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_hr_student_project_payment(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.review_hr_student_project_payment(TEXT, TEXT, BOOLEAN, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_hr_student_project_work_status(TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.link_hr_student_project_portal_account(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_hr_student_project_payment(TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_hr_student_project_payment(TEXT, TEXT, BOOLEAN, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_hr_student_project_work_status(TEXT, TEXT, TEXT) TO authenticated;
