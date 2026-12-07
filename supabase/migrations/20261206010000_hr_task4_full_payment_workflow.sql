-- Task 4: college student project registration, full payment proof review, and intern assignment.

ALTER TABLE public.hr_student_projects
  ADD COLUMN IF NOT EXISTS project_category TEXT NOT NULL DEFAULT 'college_student',
  ADD COLUMN IF NOT EXISTS wishes TEXT,
  ADD COLUMN IF NOT EXISTS duration_days INTEGER NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS student_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS payment_proof_url TEXT,
  ADD COLUMN IF NOT EXISTS payment_proof_name TEXT,
  ADD COLUMN IF NOT EXISTS payment_order_id TEXT,
  ADD COLUMN IF NOT EXISTS payment_reference TEXT,
  ADD COLUMN IF NOT EXISTS payment_paid_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_submitted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS assigned_software_intern_ref TEXT;

ALTER TABLE public.hr_student_projects
  ALTER COLUMN year DROP NOT NULL;

ALTER TABLE public.hr_student_projects
  DROP CONSTRAINT IF EXISTS hr_student_projects_project_category_check,
  DROP CONSTRAINT IF EXISTS hr_student_projects_amount_inr_check,
  DROP CONSTRAINT IF EXISTS hr_student_projects_payment_status_check,
  DROP CONSTRAINT IF EXISTS hr_student_projects_duration_days_check;

ALTER TABLE public.hr_student_projects
  ADD CONSTRAINT hr_student_projects_project_category_check
    CHECK (project_category IN ('college_student', 'individual_client', 'company')),
  ADD CONSTRAINT hr_student_projects_amount_inr_check
    CHECK (amount_inr IN (3000, 4000, 6000, 9000)),
  ADD CONSTRAINT hr_student_projects_payment_status_check
    CHECK (payment_status IN ('awaiting_payment', 'payment_submitted', 'awaiting_advance', 'advance_paid', 'fully_paid')),
  ADD CONSTRAINT hr_student_projects_duration_days_check CHECK (duration_days > 0);

CREATE SEQUENCE IF NOT EXISTS public.hr_student_project_code_seq START WITH 1;

SELECT setval(
  'public.hr_student_project_code_seq',
  COALESCE(MAX((regexp_match(project_code, '^STP-([0-9]+)$'))[1]::BIGINT), 0) + 1,
  false
)
FROM public.hr_student_projects;

CREATE OR REPLACE FUNCTION public.generate_hr_student_project_code()
RETURNS TEXT
LANGUAGE SQL
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT 'STP-' || CASE WHEN next_code < 1000 THEN lpad(next_code::TEXT, 3, '0') ELSE next_code::TEXT END
  FROM (SELECT nextval('public.hr_student_project_code_seq') AS next_code) codes;
$$;

REVOKE ALL ON FUNCTION public.generate_hr_student_project_code() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_hr_student_project_code() TO authenticated;

DROP POLICY IF EXISTS hr_student_projects_update_payment ON public.hr_student_projects;
DROP POLICY IF EXISTS hr_student_projects_update_owner ON public.hr_student_projects;
CREATE POLICY hr_student_projects_update_owner
  ON public.hr_student_projects FOR UPDATE
  USING (auth.uid() = hr_intern_id OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (auth.uid() = hr_intern_id OR public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.claim_hr_student_project(p_project_code TEXT)
RETURNS public.hr_student_projects
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_project public.hr_student_projects;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in to link this project.';
  END IF;

  UPDATE public.hr_student_projects
  SET student_user_id = auth.uid(), updated_at = now()
  WHERE upper(project_code) = upper(trim(p_project_code))
    AND (student_user_id IS NULL OR student_user_id = auth.uid())
  RETURNING * INTO v_project;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Project code was not found or is already linked to another student.';
  END IF;

  RETURN v_project;
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_hr_student_project_payment(
  p_project_code TEXT,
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
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in before submitting payment proof.';
  END IF;
  IF coalesce(trim(p_proof_url), '') = '' OR coalesce(trim(p_proof_name), '') = '' THEN
    RAISE EXCEPTION 'Payment screenshot is required.';
  END IF;
  IF coalesce(trim(p_payment_reference), '') = '' THEN
    RAISE EXCEPTION 'Verified Razorpay payment reference is required.';
  END IF;

  UPDATE public.hr_student_projects
  SET student_user_id = auth.uid(),
      payment_status = 'payment_submitted',
      payment_proof_url = p_proof_url,
      payment_proof_name = p_proof_name,
      payment_reference = p_payment_reference,
      payment_submitted_at = now(),
      payment_verified_at = NULL,
      payment_verified_by = NULL,
      updated_at = now()
  WHERE upper(project_code) = upper(trim(p_project_code))
    AND (student_user_id IS NULL OR student_user_id = auth.uid())
    AND payment_paid_at IS NOT NULL
    AND payment_reference = p_payment_reference
    AND payment_status = 'awaiting_payment'
  RETURNING * INTO v_project;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This project is already paid, waiting for verification, or linked to another student.';
  END IF;

  RETURN v_project;
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_hr_student_project_payment(p_project_code TEXT)
RETURNS public.hr_student_projects
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_project public.hr_student_projects;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in as HR to verify payment.';
  END IF;

  UPDATE public.hr_student_projects
  SET payment_status = 'fully_paid',
      payment_verified_at = now(),
      payment_verified_by = auth.uid(),
      advance_paid_at = now(),
      advance_amount_inr = amount_inr,
      balance_amount_inr = 0,
      updated_at = now()
  WHERE upper(project_code) = upper(trim(p_project_code))
    AND payment_status = 'payment_submitted'
    AND (hr_intern_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
  RETURNING * INTO v_project;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Only the HR project owner can verify a submitted payment.';
  END IF;

  RETURN v_project;
END;
$$;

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
    AND payment_status = 'fully_paid'
    AND payment_verified_at IS NOT NULL
    AND (hr_intern_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
  RETURNING * INTO v_project;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Verify full payment before assigning this project.';
  END IF;

  RETURN v_project;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_hr_student_project(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_hr_student_project_payment(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.verify_hr_student_project_payment(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.assign_hr_student_project_software_intern(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_hr_student_project(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_hr_student_project_payment(TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_hr_student_project_payment(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.assign_hr_student_project_software_intern(TEXT, TEXT) TO authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'student-project-payment-proofs',
  'student-project-payment-proofs',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS student_project_payment_proofs_authorized_read ON storage.objects;
CREATE POLICY student_project_payment_proofs_authorized_read
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'student-project-payment-proofs'
    AND (
      (storage.foldername(name))[1] = auth.uid()::TEXT
      OR public.has_role(auth.uid(), 'admin')
      OR EXISTS (
        SELECT 1
        FROM public.hr_student_projects project
        WHERE project.project_code = (storage.foldername(name))[2]
          AND project.hr_intern_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS student_project_payment_proofs_owner_insert ON storage.objects;
CREATE POLICY student_project_payment_proofs_owner_insert
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'student-project-payment-proofs'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

DROP POLICY IF EXISTS student_project_payment_proofs_owner_update ON storage.objects;
CREATE POLICY student_project_payment_proofs_owner_update
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'student-project-payment-proofs'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  )
  WITH CHECK (
    bucket_id = 'student-project-payment-proofs'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );
