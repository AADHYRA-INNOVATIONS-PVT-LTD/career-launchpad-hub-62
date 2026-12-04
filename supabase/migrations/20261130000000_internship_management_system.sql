-- =============================================================================
-- AADHYRA INNOVATIONS: HR & SOFTWARE INTERNSHIP MANAGEMENT SYSTEM
-- Idempotent migration reusing existing profiles, courses, enrollments,
-- course_payments, internships, hr_internship_tasks, and certificates tables.
-- =============================================================================

-- 1. Extend app_role enum safely (keep existing values intact)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'hr_intern' AND enumtypid = 'public.app_role'::regtype) THEN
    ALTER TYPE public.app_role ADD VALUE 'hr_intern';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'software_intern' AND enumtypid = 'public.app_role'::regtype) THEN
    ALTER TYPE public.app_role ADD VALUE 'software_intern';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'trainer' AND enumtypid = 'public.app_role'::regtype) THEN
    ALTER TYPE public.app_role ADD VALUE 'trainer';
  END IF;
EXCEPTION
  WHEN others THEN
    RAISE NOTICE 'app_role enum extension skipped or already applied: %', SQLERRM;
END $$;

-- 2. Programs & Plans (Backend source of truth for pricing and rules)
CREATE TABLE IF NOT EXISTS public.internship_programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE CHECK (code IN ('hr', 'software')),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  title TEXT,
  vertical TEXT,
  tagline TEXT,
  description TEXT,
  duration_label TEXT NOT NULL,
  duration_days INTEGER NOT NULL,
  stipend_note TEXT NOT NULL,
  fte_note TEXT NOT NULL,
  deliverables JSONB NOT NULL DEFAULT '["Offer Letter","ID Card","Completion Certificate"]'::jsonb,
  curriculum JSONB NOT NULL DEFAULT '[]'::jsonb,
  course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ensure compatibility when 20260604000000_phase1_internship_portal_schema.sql created internship_programs first
ALTER TABLE public.internship_programs
  ADD COLUMN IF NOT EXISTS code TEXT UNIQUE CHECK (code IN ('hr', 'software')),
  ADD COLUMN IF NOT EXISTS name TEXT,
  ADD COLUMN IF NOT EXISTS title TEXT,
  ADD COLUMN IF NOT EXISTS vertical TEXT,
  ADD COLUMN IF NOT EXISTS tagline TEXT,
  ADD COLUMN IF NOT EXISTS duration_label TEXT,
  ADD COLUMN IF NOT EXISTS duration_days INTEGER,
  ADD COLUMN IF NOT EXISTS stipend_note TEXT,
  ADD COLUMN IF NOT EXISTS fte_note TEXT,
  ADD COLUMN IF NOT EXISTS deliverables JSONB DEFAULT '["Offer Letter","ID Card","Completion Certificate"]'::jsonb,
  ADD COLUMN IF NOT EXISTS curriculum JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

CREATE TABLE IF NOT EXISTS public.internship_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES public.internship_programs(id) ON DELETE CASCADE,
  plan_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  fee_inr INTEGER NOT NULL CHECK (fee_inr > 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  duration_days INTEGER NOT NULL,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Trainers & Training Sessions (Software Internship)
CREATE TABLE IF NOT EXISTS public.trainers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  specialization TEXT NOT NULL,
  experience_years INTEGER DEFAULT 3,
  bio TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Reuse and extend existing enrollments, course_payments, internships, certificates
ALTER TABLE public.enrollments
  ADD COLUMN IF NOT EXISTS plan_id UUID REFERENCES public.internship_plans(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS program_type TEXT CHECK (program_type IN ('hr', 'software', 'course'));

ALTER TABLE public.course_payments
  ADD COLUMN IF NOT EXISTS plan_id UUID REFERENCES public.internship_plans(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS program_type TEXT CHECK (program_type IN ('hr', 'software', 'course')),
  ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'INR',
  ADD COLUMN IF NOT EXISTS razorpay_signature TEXT,
  ADD COLUMN IF NOT EXISTS payment_method TEXT,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS webhook_event_id TEXT,
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_course_payments_rzp_order_unique
  ON public.course_payments (razorpay_order_id) WHERE razorpay_order_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_course_payments_rzp_payment_unique
  ON public.course_payments (razorpay_payment_id) WHERE razorpay_payment_id IS NOT NULL;

ALTER TABLE public.internships
  ADD COLUMN IF NOT EXISTS intern_code TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS program_type TEXT CHECK (program_type IN ('hr', 'software')),
  ADD COLUMN IF NOT EXISTS plan_id UUID REFERENCES public.internship_plans(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS enrollment_id UUID REFERENCES public.enrollments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS trainer_id UUID REFERENCES public.trainers(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS batch_name TEXT,
  ADD COLUMN IF NOT EXISTS stipend_status TEXT NOT NULL DEFAULT 'performance_based',
  ADD COLUMN IF NOT EXISTS fte_status TEXT NOT NULL DEFAULT 'performance_based',
  ADD COLUMN IF NOT EXISTS completion_percentage INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS college TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_internships_user_program_unique
  ON public.internships (user_id, program_type) WHERE program_type IS NOT NULL;

ALTER TABLE public.certificates
  ADD COLUMN IF NOT EXISTS internship_id UUID REFERENCES public.internships(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS program_type TEXT,
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

-- 5. Invoices
CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  payment_id UUID REFERENCES public.course_payments(id) ON DELETE SET NULL,
  enrollment_id UUID REFERENCES public.enrollments(id) ON DELETE SET NULL,
  program_type TEXT,
  subtotal_inr INTEGER NOT NULL,
  tax_inr INTEGER NOT NULL DEFAULT 0,
  total_inr INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'paid' CHECK (status IN ('pending', 'paid', 'refunded', 'cancelled')),
  line_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  billing_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. HR Internship Task Submissions, Candidates & Task 3 Options
CREATE TABLE IF NOT EXISTS public.hr_task_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  internship_id UUID NOT NULL REFERENCES public.internships(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_number INTEGER NOT NULL CHECK (task_number IN (1, 2, 3)),
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'submitted', 'approved', 'rejected', 'changes_requested')),
  target_count INTEGER NOT NULL DEFAULT 3,
  approved_count INTEGER NOT NULL DEFAULT 0,
  due_at TIMESTAMPTZ,
  notes TEXT,
  proof_url TEXT,
  submitted_at TIMESTAMPTZ,
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(internship_id, task_number)
);

CREATE TABLE IF NOT EXISTS public.candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  internship_id UUID NOT NULL REFERENCES public.internships(id) ON DELETE CASCADE,
  hr_intern_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_number INTEGER NOT NULL CHECK (task_number IN (1, 2)),
  candidate_type TEXT NOT NULL CHECK (candidate_type IN ('paid_intern', 'paid_software_intern', 'paid_hr_intern', 'unpaid_or_software_intern')),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  email_lower TEXT GENERATED ALWAYS AS (lower(trim(email))) STORED,
  phone TEXT NOT NULL,
  phone_digits TEXT GENERATED ALWAYS AS (regexp_replace(phone, '[^0-9]', '', 'g')) STORED,
  program_interested TEXT NOT NULL,
  internship_category TEXT,
  hr_reference_id TEXT,
  hr_intern_name TEXT,
  application_date DATE NOT NULL DEFAULT CURRENT_DATE,
  recruitment_status TEXT NOT NULL DEFAULT 'submitted',
  selection_status TEXT NOT NULL DEFAULT 'submitted',
  onboarding_status TEXT NOT NULL DEFAULT 'pending',
  payment_reference TEXT,
  payment_amount_inr INTEGER DEFAULT 0,
  proof_url TEXT,
  notes TEXT,
  verification_status TEXT NOT NULL DEFAULT 'submitted' CHECK (verification_status IN ('submitted', 'verified', 'onboarded', 'rejected')),
  verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Duplicate candidate prevention across the platform
CREATE UNIQUE INDEX IF NOT EXISTS idx_candidates_email_unique ON public.candidates (email_lower);
CREATE UNIQUE INDEX IF NOT EXISTS idx_candidates_phone_unique ON public.candidates (phone_digits);

CREATE TABLE IF NOT EXISTS public.task3_selections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  internship_id UUID NOT NULL UNIQUE REFERENCES public.internships(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  selected_option TEXT NOT NULL CHECK (selected_option IN ('working_project', 'recruit_interviewers', 'client_onboarding')),
  status TEXT NOT NULL DEFAULT 'selected' CHECK (status IN ('selected', 'submitted', 'approved', 'rejected')),
  locked BOOLEAN NOT NULL DEFAULT true,
  admin_notes TEXT,
  selected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.internship_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  internship_id UUID NOT NULL REFERENCES public.internships(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  program_type TEXT NOT NULL CHECK (program_type IN ('hr', 'software')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  tech_stack TEXT[] DEFAULT '{}',
  repo_url TEXT,
  live_url TEXT,
  doc_url TEXT,
  verification_status TEXT NOT NULL DEFAULT 'submitted' CHECK (verification_status IN ('submitted', 'under_review', 'verified', 'rejected')),
  score INTEGER,
  verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  admin_feedback TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.interviewers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  internship_id UUID NOT NULL REFERENCES public.internships(id) ON DELETE CASCADE,
  hr_intern_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  email_lower TEXT GENERATED ALWAYS AS (lower(trim(email))) STORED,
  phone TEXT NOT NULL,
  phone_digits TEXT GENERATED ALWAYS AS (regexp_replace(phone, '[^0-9]', '', 'g')) STORED,
  company TEXT NOT NULL,
  designation TEXT NOT NULL,
  domain TEXT NOT NULL,
  experience_years INTEGER DEFAULT 2,
  availability TEXT,
  linkedin_url TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_interviewers_email_unique ON public.interviewers (email_lower);
CREATE UNIQUE INDEX IF NOT EXISTS idx_interviewers_phone_unique ON public.interviewers (phone_digits);

CREATE TABLE IF NOT EXISTS public.clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  internship_id UUID NOT NULL REFERENCES public.internships(id) ON DELETE CASCADE,
  hr_intern_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  contact_person TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  industry TEXT,
  service_scope TEXT NOT NULL,
  deal_value_inr INTEGER DEFAULT 0,
  meeting_details TEXT,
  agreement_url TEXT,
  onboarding_status TEXT NOT NULL DEFAULT 'submitted' CHECK (onboarding_status IN ('submitted', 'verified', 'onboarded', 'rejected')),
  verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Software Internship Training Sessions, Attendance & Assignments
CREATE TABLE IF NOT EXISTS public.training_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_code TEXT NOT NULL DEFAULT 'software' CHECK (program_code IN ('hr', 'software')),
  trainer_id UUID REFERENCES public.trainers(id) ON DELETE SET NULL,
  batch_name TEXT DEFAULT 'Batch-2026-A',
  title TEXT NOT NULL,
  description TEXT,
  module_name TEXT,
  session_date TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 90,
  meeting_link TEXT NOT NULL,
  recording_url TEXT,
  materials_url TEXT,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'live', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.session_attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.training_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  internship_id UUID REFERENCES public.internships(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'present' CHECK (status IN ('present', 'absent', 'late')),
  remarks TEXT,
  marked_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  marked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(session_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_code TEXT NOT NULL DEFAULT 'software' CHECK (program_code IN ('software', 'hr')),
  trainer_id UUID REFERENCES public.trainers(id) ON DELETE SET NULL,
  batch_name TEXT DEFAULT 'Batch-2026-A',
  week_number INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  materials_url TEXT,
  max_score INTEGER NOT NULL DEFAULT 100,
  due_date TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.assignment_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  internship_id UUID REFERENCES public.internships(id) ON DELETE CASCADE,
  repo_url TEXT,
  submission_url TEXT,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'graded', 'needs_revision')),
  score INTEGER,
  feedback TEXT,
  graded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  graded_at TIMESTAMPTZ,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(assignment_id, user_id)
);

-- 8. Issued Documents (Offer Letters, ID Cards, Invoices, Certificates)
CREATE TABLE IF NOT EXISTS public.intern_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  internship_id UUID REFERENCES public.internships(id) ON DELETE CASCADE,
  doc_type TEXT NOT NULL CHECK (doc_type IN ('offer_letter', 'id_card', 'invoice', 'certificate')),
  doc_number TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Email Logs, Google Sheets Sync & Audit Logs
CREATE TABLE IF NOT EXISTS public.email_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  recipient_email TEXT NOT NULL,
  recipient_name TEXT,
  template TEXT NOT NULL,
  subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'failed', 'queued_provider_pending')),
  provider TEXT DEFAULT 'transactional',
  provider_message_id TEXT,
  error_message TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sheets_sync_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  spreadsheet_id TEXT,
  auto_sync_enabled BOOLEAN NOT NULL DEFAULT true,
  tabs_config JSONB NOT NULL DEFAULT '{"enrollments":"Enrollments","payments":"Payments","hr_candidates":"HR_Candidates","interviewers":"Interviewers","clients":"Clients","certificates":"Certificates"}'::jsonb,
  last_synced_at TIMESTAMPTZ,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sync_target TEXT NOT NULL DEFAULT 'google_sheets',
  entity_type TEXT NOT NULL,
  records_synced INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('success', 'partial', 'failed', 'skipped_missing_credentials')),
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_message TEXT,
  triggered_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  old_data JSONB,
  new_data JSONB,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 10. Indexes for performance
CREATE INDEX IF NOT EXISTS idx_invoices_user_id ON public.invoices(user_id);
CREATE INDEX IF NOT EXISTS idx_hr_task_submissions_user ON public.hr_task_submissions(user_id, internship_id);
CREATE INDEX IF NOT EXISTS idx_candidates_hr_intern ON public.candidates(hr_intern_id, task_number, verification_status);
CREATE INDEX IF NOT EXISTS idx_interviewers_hr_intern ON public.interviewers(hr_intern_id, verification_status);
CREATE INDEX IF NOT EXISTS idx_clients_hr_intern ON public.clients(hr_intern_id, onboarding_status);
CREATE INDEX IF NOT EXISTS idx_training_sessions_date ON public.training_sessions(session_date);
CREATE INDEX IF NOT EXISTS idx_session_attendance_user ON public.session_attendance(user_id);
CREATE INDEX IF NOT EXISTS idx_assignment_submissions_user ON public.assignment_submissions(user_id);
CREATE INDEX IF NOT EXISTS idx_intern_documents_user ON public.intern_documents(user_id, doc_type);
CREATE INDEX IF NOT EXISTS idx_email_logs_created ON public.email_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);

-- 11. Helper functions for role & program isolation
CREATE OR REPLACE FUNCTION public.has_internship_program(_user_id UUID, _program_type TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.internships
    WHERE user_id = _user_id
      AND program_type = _program_type
      AND status IN ('active', 'completed')
  )
$$;

-- 12. Enable RLS on all new tables
ALTER TABLE public.internship_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.internship_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trainers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hr_task_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task3_selections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.internship_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interviewers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intern_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sheets_sync_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 13. RLS Policies

-- Programs & Plans (public read active, admin full)
DROP POLICY IF EXISTS "Public view active programs" ON public.internship_programs;
CREATE POLICY "Public view active programs" ON public.internship_programs
  FOR SELECT USING (is_active = true OR public.is_admin());
DROP POLICY IF EXISTS "Admins manage programs" ON public.internship_programs;
CREATE POLICY "Admins manage programs" ON public.internship_programs
  FOR ALL USING (public.is_admin());

DROP POLICY IF EXISTS "Public view active plans" ON public.internship_plans;
CREATE POLICY "Public view active plans" ON public.internship_plans
  FOR SELECT USING (is_active = true OR public.is_admin());
DROP POLICY IF EXISTS "Admins manage plans" ON public.internship_plans;
CREATE POLICY "Admins manage plans" ON public.internship_plans
  FOR ALL USING (public.is_admin());

-- Trainers (authenticated view active, admin manage)
DROP POLICY IF EXISTS "Authenticated view active trainers" ON public.trainers;
CREATE POLICY "Authenticated view active trainers" ON public.trainers
  FOR SELECT USING (is_active = true OR public.is_admin());
DROP POLICY IF EXISTS "Admins manage trainers" ON public.trainers;
CREATE POLICY "Admins manage trainers" ON public.trainers
  FOR ALL USING (public.is_admin());

-- Invoices (own read, admin manage)
DROP POLICY IF EXISTS "Users view own invoices" ON public.invoices;
CREATE POLICY "Users view own invoices" ON public.invoices
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
DROP POLICY IF EXISTS "Admins manage invoices" ON public.invoices;
CREATE POLICY "Admins manage invoices" ON public.invoices
  FOR ALL USING (public.is_admin());

-- HR Task Submissions (strictly HR interns or admin)
DROP POLICY IF EXISTS "HR interns view own task submissions" ON public.hr_task_submissions;
CREATE POLICY "HR interns view own task submissions" ON public.hr_task_submissions
  FOR SELECT USING ((auth.uid() = user_id AND public.has_internship_program(auth.uid(), 'hr')) OR public.is_admin());
DROP POLICY IF EXISTS "HR interns manage own task submissions" ON public.hr_task_submissions;
CREATE POLICY "HR interns manage own task submissions" ON public.hr_task_submissions
  FOR INSERT WITH CHECK (auth.uid() = user_id AND public.has_internship_program(auth.uid(), 'hr'));
DROP POLICY IF EXISTS "HR interns update own pending task submissions" ON public.hr_task_submissions;
CREATE POLICY "HR interns update own pending task submissions" ON public.hr_task_submissions
  FOR UPDATE USING (auth.uid() = user_id AND public.has_internship_program(auth.uid(), 'hr'));
DROP POLICY IF EXISTS "Admins manage all hr task submissions" ON public.hr_task_submissions;
CREATE POLICY "Admins manage all hr task submissions" ON public.hr_task_submissions
  FOR ALL USING (public.is_admin());

-- Candidates (strictly HR interns or admin)
DROP POLICY IF EXISTS "HR interns view own candidates" ON public.candidates;
CREATE POLICY "HR interns view own candidates" ON public.candidates
  FOR SELECT USING ((auth.uid() = hr_intern_id AND public.has_internship_program(auth.uid(), 'hr')) OR public.is_admin());
DROP POLICY IF EXISTS "HR interns submit candidates" ON public.candidates;
CREATE POLICY "HR interns submit candidates" ON public.candidates
  FOR INSERT WITH CHECK (auth.uid() = hr_intern_id AND public.has_internship_program(auth.uid(), 'hr'));
DROP POLICY IF EXISTS "Admins manage all candidates" ON public.candidates;
CREATE POLICY "Admins manage all candidates" ON public.candidates
  FOR ALL USING (public.is_admin());

-- Task 3 Selections (strictly HR interns or admin)
DROP POLICY IF EXISTS "HR interns view own task3 selection" ON public.task3_selections;
CREATE POLICY "HR interns view own task3 selection" ON public.task3_selections
  FOR SELECT USING ((auth.uid() = user_id AND public.has_internship_program(auth.uid(), 'hr')) OR public.is_admin());
DROP POLICY IF EXISTS "HR interns select task3 once" ON public.task3_selections;
CREATE POLICY "HR interns select task3 once" ON public.task3_selections
  FOR INSERT WITH CHECK (auth.uid() = user_id AND public.has_internship_program(auth.uid(), 'hr'));
DROP POLICY IF EXISTS "Admins manage task3 selections" ON public.task3_selections;
CREATE POLICY "Admins manage task3 selections" ON public.task3_selections
  FOR ALL USING (public.is_admin());

-- Internship Projects (own HR/Software intern + admin)
DROP POLICY IF EXISTS "Interns view own projects" ON public.internship_projects;
CREATE POLICY "Interns view own projects" ON public.internship_projects
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
DROP POLICY IF EXISTS "Interns submit own projects" ON public.internship_projects;
CREATE POLICY "Interns submit own projects" ON public.internship_projects
  FOR INSERT WITH CHECK (auth.uid() = user_id AND public.has_internship_program(auth.uid(), program_type));
DROP POLICY IF EXISTS "Interns update own unverified projects" ON public.internship_projects;
CREATE POLICY "Interns update own unverified projects" ON public.internship_projects
  FOR UPDATE USING (auth.uid() = user_id AND verification_status IN ('submitted', 'rejected'));
DROP POLICY IF EXISTS "Admins manage all internship projects" ON public.internship_projects;
CREATE POLICY "Admins manage all internship projects" ON public.internship_projects
  FOR ALL USING (public.is_admin());

-- Interviewers (strictly HR interns or admin)
DROP POLICY IF EXISTS "HR interns view own interviewers" ON public.interviewers;
CREATE POLICY "HR interns view own interviewers" ON public.interviewers
  FOR SELECT USING ((auth.uid() = hr_intern_id AND public.has_internship_program(auth.uid(), 'hr')) OR public.is_admin());
DROP POLICY IF EXISTS "HR interns add interviewers" ON public.interviewers;
CREATE POLICY "HR interns add interviewers" ON public.interviewers
  FOR INSERT WITH CHECK (auth.uid() = hr_intern_id AND public.has_internship_program(auth.uid(), 'hr'));
DROP POLICY IF EXISTS "Admins manage all interviewers" ON public.interviewers;
CREATE POLICY "Admins manage all interviewers" ON public.interviewers
  FOR ALL USING (public.is_admin());

-- Clients (strictly HR interns or admin)
DROP POLICY IF EXISTS "HR interns view own clients" ON public.clients;
CREATE POLICY "HR interns view own clients" ON public.clients
  FOR SELECT USING ((auth.uid() = hr_intern_id AND public.has_internship_program(auth.uid(), 'hr')) OR public.is_admin());
DROP POLICY IF EXISTS "HR interns add clients" ON public.clients;
CREATE POLICY "HR interns add clients" ON public.clients
  FOR INSERT WITH CHECK (auth.uid() = hr_intern_id AND public.has_internship_program(auth.uid(), 'hr'));
DROP POLICY IF EXISTS "Admins manage all clients" ON public.clients;
CREATE POLICY "Admins manage all clients" ON public.clients
  FOR ALL USING (public.is_admin());

-- Training Sessions (active interns for that program + admin)
DROP POLICY IF EXISTS "Enrolled interns view training sessions" ON public.training_sessions;
CREATE POLICY "Enrolled interns view training sessions" ON public.training_sessions
  FOR SELECT USING (public.has_internship_program(auth.uid(), program_code) OR public.is_admin());
DROP POLICY IF EXISTS "Admins manage training sessions" ON public.training_sessions;
CREATE POLICY "Admins manage training sessions" ON public.training_sessions
  FOR ALL USING (public.is_admin());

-- Session Attendance (own read, admin manage)
DROP POLICY IF EXISTS "Interns view own attendance" ON public.session_attendance;
CREATE POLICY "Interns view own attendance" ON public.session_attendance
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
DROP POLICY IF EXISTS "Admins manage attendance" ON public.session_attendance;
CREATE POLICY "Admins manage attendance" ON public.session_attendance
  FOR ALL USING (public.is_admin());

-- Assignments (software interns + admin)
DROP POLICY IF EXISTS "Enrolled interns view assignments" ON public.assignments;
CREATE POLICY "Enrolled interns view assignments" ON public.assignments
  FOR SELECT USING ((is_active = true AND public.has_internship_program(auth.uid(), program_code)) OR public.is_admin());
DROP POLICY IF EXISTS "Admins manage assignments" ON public.assignments;
CREATE POLICY "Admins manage assignments" ON public.assignments
  FOR ALL USING (public.is_admin());

-- Assignment Submissions
DROP POLICY IF EXISTS "Interns view own assignment submissions" ON public.assignment_submissions;
CREATE POLICY "Interns view own assignment submissions" ON public.assignment_submissions
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
DROP POLICY IF EXISTS "Interns submit assignments" ON public.assignment_submissions;
CREATE POLICY "Interns submit assignments" ON public.assignment_submissions
  FOR INSERT WITH CHECK (auth.uid() = user_id AND public.has_internship_program(auth.uid(), 'software'));
DROP POLICY IF EXISTS "Interns update ungraded assignment submissions" ON public.assignment_submissions;
CREATE POLICY "Interns update ungraded assignment submissions" ON public.assignment_submissions
  FOR UPDATE USING (auth.uid() = user_id AND status IN ('submitted', 'needs_revision'));
DROP POLICY IF EXISTS "Admins manage assignment submissions" ON public.assignment_submissions;
CREATE POLICY "Admins manage assignment submissions" ON public.assignment_submissions
  FOR ALL USING (public.is_admin());

-- Intern Documents (own read + public verify lookup for certificates, admin manage)
DROP POLICY IF EXISTS "Users view own documents" ON public.intern_documents;
CREATE POLICY "Users view own documents" ON public.intern_documents
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
DROP POLICY IF EXISTS "Admins manage documents" ON public.intern_documents;
CREATE POLICY "Admins manage documents" ON public.intern_documents
  FOR ALL USING (public.is_admin());

-- Public certificate verification policy (allows public verification on /verify without exposing private data)
DROP POLICY IF EXISTS "Public verify certificates" ON public.certificates;
CREATE POLICY "Public verify certificates" ON public.certificates
  FOR SELECT USING (verified = true OR auth.uid() = user_id OR public.is_admin());

-- Logs & Sheets config (admin only)
DROP POLICY IF EXISTS "Admins view email logs" ON public.email_logs;
CREATE POLICY "Admins view email logs" ON public.email_logs FOR ALL USING (public.is_admin());
DROP POLICY IF EXISTS "Admins manage sheets config" ON public.sheets_sync_config;
CREATE POLICY "Admins manage sheets config" ON public.sheets_sync_config FOR ALL USING (public.is_admin());
DROP POLICY IF EXISTS "Admins manage sync logs" ON public.sync_logs;
CREATE POLICY "Admins manage sync logs" ON public.sync_logs FOR ALL USING (public.is_admin());
DROP POLICY IF EXISTS "Admins view audit logs" ON public.audit_logs;
CREATE POLICY "Admins view audit logs" ON public.audit_logs FOR ALL USING (public.is_admin());

-- 14. Updated_at triggers on new tables
CREATE TRIGGER update_internship_programs_updated_at BEFORE UPDATE ON public.internship_programs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_internship_plans_updated_at BEFORE UPDATE ON public.internship_plans FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_trainers_updated_at BEFORE UPDATE ON public.trainers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_hr_task_submissions_updated_at BEFORE UPDATE ON public.hr_task_submissions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_candidates_updated_at BEFORE UPDATE ON public.candidates FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_task3_selections_updated_at BEFORE UPDATE ON public.task3_selections FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_internship_projects_updated_at BEFORE UPDATE ON public.internship_projects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_interviewers_updated_at BEFORE UPDATE ON public.interviewers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_clients_updated_at BEFORE UPDATE ON public.clients FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_training_sessions_updated_at BEFORE UPDATE ON public.training_sessions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_assignment_submissions_updated_at BEFORE UPDATE ON public.assignment_submissions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 15. Seed canonical courses, programs, plans, default trainer, sample sessions & assignments
DO $$
DECLARE
  v_hr_cat_id UUID;
  v_it_cat_id UUID;
  v_hr_course_id UUID;
  v_sw_course_id UUID;
  v_hr_prog_id UUID;
  v_sw_prog_id UUID;
  v_trainer_id UUID;
BEGIN
  SELECT id INTO v_hr_cat_id FROM public.course_categories WHERE slug = 'hr' LIMIT 1;
  IF v_hr_cat_id IS NULL THEN
    INSERT INTO public.course_categories (name, slug, description, icon, color)
    VALUES ('HR Training', 'hr', 'HR Generalist, Recruiter, Payroll', 'Users', 'green')
    RETURNING id INTO v_hr_cat_id;
  END IF;

  SELECT id INTO v_it_cat_id FROM public.course_categories WHERE slug = 'it' LIMIT 1;
  IF v_it_cat_id IS NULL THEN
    INSERT INTO public.course_categories (name, slug, description, icon, color)
    VALUES ('IT Training', 'it', 'Java, Python, AI/ML, Cloud & more', 'Monitor', 'blue')
    RETURNING id INTO v_it_cat_id;
  END IF;

  INSERT INTO public.courses (category_id, title, slug, description, duration, price, eligibility, tools_covered, has_internship, has_placement, is_active)
  VALUES (
    v_hr_cat_id,
    'HR Internship Program (30 Days)',
    'hr-internship',
    '30-day practical HR & Talent Acquisition internship covering recruitment fundamentals, candidate screening, and live hiring exposure.',
    '30 Days',
    299,
    'Any Graduate / Final Year Student / Fresher',
    ARRAY['ATS Sourcing', 'Candidate Screening', 'Talent Acquisition', 'HR Operations'],
    true, true, true
  )
  ON CONFLICT (slug) DO UPDATE SET price = 299, duration = '30 Days', is_active = true
  RETURNING id INTO v_hr_course_id;

  INSERT INTO public.courses (category_id, title, slug, description, duration, price, eligibility, tools_covered, has_internship, has_placement, is_active)
  VALUES (
    v_it_cat_id,
    'Software Internship Program (6 Months)',
    'software-internship',
    '6-month trainer-led live online software engineering internship with assignments, practical projects, and mentorship.',
    '6 Months',
    4999,
    'CS/IT Students, Graduates & Aspiring Developers',
    ARRAY['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Git', 'Cloud Deployment'],
    true, true, true
  )
  ON CONFLICT (slug) DO UPDATE SET price = 4999, duration = '6 Months', is_active = true
  RETURNING id INTO v_sw_course_id;

  INSERT INTO public.internship_programs (code, slug, name, title, vertical, tagline, description, duration_label, duration_days, stipend_note, fte_note, curriculum, course_id)
  VALUES (
    'hr', 'hr-internship', 'HR Internship Program', 'HR Internship Program', 'NON_IT',
    '30-Day Practical HR & Talent Acquisition Program',
    'Hands-on HR training covering recruitment fundamentals, candidate screening, talent acquisition, and structured execution milestones.',
    '30 Days', 30,
    'Performance-based stipend opportunity up to Rs. 20,000 - Rs. 30,000 (subject to verified task completion & admin approval).',
    'Performance-based FTE conversion opportunity based on 30-day execution, quality, and merit evaluation.',
    '["HR Training & Orientation","Recruitment Fundamentals","Candidate Screening & Validation","Talent Acquisition & Pipeline Tracking","Practical HR Exposure & Capstone"]'::jsonb,
    v_hr_course_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    code = EXCLUDED.code,
    name = EXCLUDED.name,
    title = EXCLUDED.title,
    vertical = EXCLUDED.vertical,
    course_id = v_hr_course_id,
    duration_days = 30
  RETURNING id INTO v_hr_prog_id;

  INSERT INTO public.internship_programs (code, slug, name, title, vertical, tagline, description, duration_label, duration_days, stipend_note, fte_note, curriculum, course_id)
  VALUES (
    'software', 'software-internship', 'Software Internship Program', 'Software Internship Program', 'IT',
    '6-Month Live Online Trainer-Led Engineering Internship',
    'Comprehensive 6-month software engineering program with live online training, trainer-led sessions, learning materials, assignments, and real-world projects.',
    '6 Months', 180,
    'Performance-based stipend opportunity up to Rs. 20,000 (evaluated on attendance, assignments & verified project quality).',
    'Performance-based FTE conversion opportunity upon successful project defense and technical evaluation.',
    '["Live Online Training & Architecture","Trainer-Led Full-Stack Sessions","Curated Learning Materials & Labs","Weekly Practical Assignments","Project-Based Learning & Code Review"]'::jsonb,
    v_sw_course_id
  )
  ON CONFLICT (slug) DO UPDATE SET
    code = EXCLUDED.code,
    name = EXCLUDED.name,
    title = EXCLUDED.title,
    vertical = EXCLUDED.vertical,
    course_id = v_sw_course_id,
    duration_days = 180
  RETURNING id INTO v_sw_prog_id;

  INSERT INTO public.internship_plans (program_id, plan_code, name, fee_inr, duration_days, features)
  VALUES
    (v_hr_prog_id, 'HR-30D', 'HR Internship — 30 Days Enrollment', 299, 30,
     '["HR Training & Recruitment Fundamentals","Candidate Screening & Talent Acquisition","Dedicated HR Intern ID","Offer Letter, ID Card & Completion Certificate","Performance-Based Stipend up to Rs. 20,000-30,000 (Merit-Evaluated)","Performance-Based FTE Opportunity (Merit-Evaluated)"]'::jsonb),
    (v_sw_prog_id, 'SW-6M', 'Software Internship — 6 Months Enrollment', 4999, 180,
     '["6 Months Live Online Trainer-Led Sessions","Learning Materials & Practical Assignments","Project-Based Software Engineering Track","Dedicated Software Intern ID","Offer Letter, ID Card & Completion Certificate","Performance-Based Stipend up to Rs. 20,000 (Merit-Evaluated)","Performance-Based FTE Opportunity (Merit-Evaluated)"]'::jsonb)
  ON CONFLICT (plan_code) DO UPDATE SET fee_inr = EXCLUDED.fee_inr, duration_days = EXCLUDED.duration_days, features = EXCLUDED.features;

  INSERT INTO public.trainers (full_name, email, phone, specialization, experience_years, bio)
  VALUES (
    'Arjun Nair', 'arjun.trainer@aadhyra-demo.local', '+91 80000 11111',
    'Full-Stack React, TypeScript & PostgreSQL', 7,
    'Lead Engineering Trainer at Aadhyra Innovations specializing in scalable React + Supabase architectures.'
  )
  ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
  RETURNING id INTO v_trainer_id;

  IF NOT EXISTS (SELECT 1 FROM public.training_sessions WHERE program_code = 'software') THEN
    INSERT INTO public.training_sessions (program_code, trainer_id, batch_name, title, description, module_name, session_date, duration_minutes, meeting_link, status)
    VALUES
      ('software', v_trainer_id, 'Batch-2026-A', 'Orientation & Git/TypeScript Foundations', 'Live onboarding, environment setup, TypeScript strictness, and Git workflow.', 'Module 1: Foundations', now() + interval '2 days', 90, 'https://meet.google.com/aadhyra-sw-m1', 'scheduled'),
      ('software', v_trainer_id, 'Batch-2026-A', 'React 18 Hooks, Routing & State Architecture', 'Component composition, React Query caching, and form validation with Zod.', 'Module 2: Frontend Architecture', now() + interval '5 days', 90, 'https://meet.google.com/aadhyra-sw-m2', 'scheduled'),
      ('software', v_trainer_id, 'Batch-2026-A', 'PostgreSQL, RLS Security & Edge Functions', 'Schema modeling, Row Level Security, and building Deno Edge Functions.', 'Module 3: Backend & Security', now() + interval '9 days', 90, 'https://meet.google.com/aadhyra-sw-m3', 'scheduled');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.assignments WHERE program_code = 'software') THEN
    INSERT INTO public.assignments (program_code, trainer_id, batch_name, week_number, title, description, max_score, due_date)
    VALUES
      ('software', v_trainer_id, 'Batch-2026-A', 1, 'Responsive Landing & Component Library Task', 'Build a responsive modular dashboard card & table component using React 18, TypeScript, and Tailwind CSS.', 100, now() + interval '7 days'),
      ('software', v_trainer_id, 'Batch-2026-A', 2, 'REST / Supabase Data Integration & Form Validation', 'Implement a CRUD workflow with Zod validation, loading/empty/error states, and React Query.', 100, now() + interval '14 days'),
      ('software', v_trainer_id, 'Batch-2026-A', 3, 'Capstone Architecture & Production Deployment Prep', 'Deliver your end-to-end capstone project specification, database schema, and automated tests.', 100, now() + interval '28 days');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.sheets_sync_config) THEN
    INSERT INTO public.sheets_sync_config (spreadsheet_id, auto_sync_enabled) VALUES (NULL, true);
  END IF;
END $$;
