-- HR Task 4: Student Project Acquisition & Split 50%/50% Razorpay Payment Tracking
-- Note: Kept local in this branch; do not deploy to live server until ready.

ALTER TABLE public.hr_task_submissions
  DROP CONSTRAINT IF EXISTS hr_task_submissions_task_number_check;

ALTER TABLE public.hr_task_submissions
  ADD CONSTRAINT hr_task_submissions_task_number_check CHECK (task_number IN (1, 2, 3, 4));

CREATE TABLE IF NOT EXISTS public.hr_student_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_code TEXT NOT NULL UNIQUE,
  internship_id UUID REFERENCES public.internships(id) ON DELETE CASCADE,
  hr_intern_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  hr_reference_id TEXT,
  hr_intern_name TEXT,
  student_name TEXT NOT NULL,
  college TEXT NOT NULL,
  year TEXT NOT NULL,
  project_title TEXT NOT NULL,
  project_description TEXT NOT NULL,
  amount_inr INTEGER NOT NULL CHECK (amount_inr IN (3000, 4000, 9000)),
  advance_amount_inr INTEGER NOT NULL,
  balance_amount_inr INTEGER NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'awaiting_advance'
    CHECK (payment_status IN ('awaiting_advance', 'advance_paid', 'fully_paid')),
  advance_payment_id TEXT,
  advance_proof_url TEXT,
  advance_proof_name TEXT,
  advance_paid_at TIMESTAMPTZ,
  balance_payment_id TEXT,
  balance_proof_url TEXT,
  balance_proof_name TEXT,
  balance_paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.hr_student_projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "hr_student_projects_select_authorized"
  ON public.hr_student_projects FOR SELECT TO authenticated
  USING (
    auth.uid() = hr_intern_id
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  );

CREATE POLICY "hr_student_projects_insert_hr"
  ON public.hr_student_projects FOR INSERT
  WITH CHECK (auth.uid() = hr_intern_id);

CREATE POLICY "hr_student_projects_update_payment"
  ON public.hr_student_projects FOR UPDATE TO authenticated
  USING (auth.uid() = hr_intern_id OR public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (auth.uid() = hr_intern_id OR public.has_role(auth.uid(), 'admin'::public.app_role));
