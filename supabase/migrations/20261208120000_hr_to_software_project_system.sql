-- ============================================================================
-- Aadhyra Innovations — Complete HR to Software Intern Project Assignment System
-- Safe, additive & idempotent migration extending public.hr_assigned_projects
-- ============================================================================

-- Ensure base table exists if 20261207000000 was skipped on a clean dev instance
CREATE TABLE IF NOT EXISTS public.hr_assigned_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  intern_code TEXT NOT NULL,
  internship_id UUID REFERENCES public.internships(id) ON DELETE CASCADE,
  software_intern_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  assigned_by_hr_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  hr_reference_code TEXT,
  assigned_by_name TEXT,
  project_title TEXT NOT NULL,
  project_description TEXT NOT NULL,
  requirements TEXT[] NOT NULL DEFAULT '{}',
  technologies TEXT[] NOT NULL DEFAULT '{}',
  resource_url TEXT,
  deadline TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'assigned',
  submission_github_url TEXT,
  submission_live_url TEXT,
  submission_doc_url TEXT,
  submission_notes TEXT,
  supporting_files JSONB NOT NULL DEFAULT '[]'::jsonb,
  submitted_at TIMESTAMPTZ,
  hr_feedback TEXT,
  reviewed_at TIMESTAMPTZ,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Extend TABLE 1: public.hr_assigned_projects with comprehensive HR assignment fields
ALTER TABLE public.hr_assigned_projects
  ADD COLUMN IF NOT EXISTS project_code TEXT,
  ADD COLUMN IF NOT EXISTS project_category TEXT NOT NULL DEFAULT 'Full-Stack Web Application',
  ADD COLUMN IF NOT EXISTS project_objectives TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS problem_statement TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS functional_requirements TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS technical_requirements JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS deliverables TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS submission_instructions TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS additional_instructions TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS difficulty TEXT NOT NULL DEFAULT 'Intermediate',
  ADD COLUMN IF NOT EXISTS expected_duration TEXT NOT NULL DEFAULT '7 Days',
  ADD COLUMN IF NOT EXISTS expected_completion_date TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reference_links TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS is_draft BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS allow_resubmission BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS candidate_name_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS candidate_email_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS revision_instructions TEXT;

-- Expand status CHECK constraint cleanly to all 9 workflow statuses
DO $$
DECLARE
  v_con RECORD;
BEGIN
  FOR v_con IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'hr_assigned_projects'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%status%'
  LOOP
    EXECUTE format('ALTER TABLE public.hr_assigned_projects DROP CONSTRAINT %I', v_con.conname);
  END LOOP;
END $$;

ALTER TABLE public.hr_assigned_projects
  ADD CONSTRAINT hr_assigned_projects_status_check
  CHECK (status IN (
    'assigned',
    'in_progress',
    'submitted',
    'under_review',
    'revision_requested',
    'approved',
    'rejected',
    'overdue',
    'cancelled'
  ));

-- Sequence + generator for readable unique project_code (HR-PRJ-YYYY-001)
CREATE SEQUENCE IF NOT EXISTS public.hr_assigned_project_seq START 1;

CREATE OR REPLACE FUNCTION public.assign_hr_project_code_and_intern()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_intern RECORD;
  v_year TEXT := to_char(now(), 'YYYY');
BEGIN
  IF NEW.project_code IS NULL OR length(trim(NEW.project_code)) = 0 THEN
    NEW.project_code := 'HR-PRJ-' || v_year || '-' || lpad(nextval('public.hr_assigned_project_seq')::text, 3, '0');
  END IF;

  IF NEW.internship_id IS NOT NULL THEN
    SELECT i.id, i.user_id, i.intern_code, p.full_name, u.email
    INTO v_intern
    FROM public.internships i
    LEFT JOIN public.profiles p ON p.user_id = i.user_id
    LEFT JOIN auth.users u ON u.id = i.user_id
    WHERE i.id = NEW.internship_id
      AND i.program_type = 'software'
    LIMIT 1;
  ELSIF NEW.intern_code IS NOT NULL AND length(trim(NEW.intern_code)) > 0 THEN
    SELECT i.id, i.user_id, i.intern_code, p.full_name, u.email
    INTO v_intern
    FROM public.internships i
    LEFT JOIN public.profiles p ON p.user_id = i.user_id
    LEFT JOIN auth.users u ON u.id = i.user_id
    WHERE upper(trim(i.intern_code)) = upper(trim(NEW.intern_code))
      AND i.program_type = 'software'
    LIMIT 1;
  END IF;

  IF FOUND THEN
    NEW.internship_id := COALESCE(NEW.internship_id, v_intern.id);
    NEW.software_intern_id := COALESCE(NEW.software_intern_id, v_intern.user_id);
    IF v_intern.intern_code IS NOT NULL THEN
      NEW.intern_code := v_intern.intern_code;
    END IF;
    NEW.candidate_name_snapshot := COALESCE(NEW.candidate_name_snapshot, v_intern.full_name);
    NEW.candidate_email_snapshot := COALESCE(NEW.candidate_email_snapshot, v_intern.email);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS resolve_hr_project_intern_trigger ON public.hr_assigned_projects;
CREATE TRIGGER resolve_hr_project_intern_trigger
  BEFORE INSERT OR UPDATE ON public.hr_assigned_projects
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_hr_project_code_and_intern();

-- Backfill any existing rows missing project_code
UPDATE public.hr_assigned_projects
SET project_code = 'HR-PRJ-' || to_char(COALESCE(created_at, now()), 'YYYY') || '-' || lpad(nextval('public.hr_assigned_project_seq')::text, 3, '0')
WHERE project_code IS NULL OR length(trim(project_code)) = 0;

CREATE UNIQUE INDEX IF NOT EXISTS idx_hr_assigned_projects_project_code
  ON public.hr_assigned_projects (project_code);
CREATE INDEX IF NOT EXISTS idx_hr_assigned_projects_intern_code ON public.hr_assigned_projects (upper(trim(intern_code)));
CREATE INDEX IF NOT EXISTS idx_hr_assigned_projects_sw_intern ON public.hr_assigned_projects (software_intern_id, status);
CREATE INDEX IF NOT EXISTS idx_hr_assigned_projects_hr_user ON public.hr_assigned_projects (assigned_by_hr_id);

-- TABLE 2: public.hr_project_attachments (HR reference files)
CREATE TABLE IF NOT EXISTS public.hr_project_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assigned_project_id UUID NOT NULL REFERENCES public.hr_assigned_projects(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  file_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  file_size BIGINT NOT NULL DEFAULT 0,
  uploaded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_hr_project_attachments_proj ON public.hr_project_attachments(assigned_project_id);

-- TABLE 3: public.hr_project_submissions (Detailed candidate submissions & drafts)
CREATE TABLE IF NOT EXISTS public.hr_project_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assigned_project_id UUID NOT NULL UNIQUE REFERENCES public.hr_assigned_projects(id) ON DELETE CASCADE,
  software_intern_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  github_url TEXT NOT NULL DEFAULT '',
  deployment_url TEXT,
  project_description TEXT NOT NULL DEFAULT '',
  documentation_path TEXT,
  documentation_name TEXT,
  screenshots JSONB NOT NULL DEFAULT '[]'::jsonb,
  demonstration_video_path TEXT,
  demonstration_video_name TEXT,
  additional_attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  submission_notes TEXT,
  submission_status TEXT NOT NULL DEFAULT 'draft'
    CHECK (submission_status IN ('draft', 'submitted', 'under_review', 'revision_requested', 'approved', 'rejected')),
  submitted_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_hr_project_submissions_intern ON public.hr_project_submissions(software_intern_id, submission_status);

-- TABLE 4: public.hr_project_reviews (HR Coordinator reviews & revision feedback)
CREATE TABLE IF NOT EXISTS public.hr_project_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assigned_project_id UUID NOT NULL REFERENCES public.hr_assigned_projects(id) ON DELETE CASCADE,
  submission_id UUID REFERENCES public.hr_project_submissions(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewer_name TEXT,
  review_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (review_status IN ('pending', 'under_review', 'approved', 'rejected', 'revision_requested')),
  feedback TEXT NOT NULL DEFAULT '',
  revision_instructions TEXT,
  allow_resubmission BOOLEAN NOT NULL DEFAULT false,
  reviewed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_hr_project_reviews_proj ON public.hr_project_reviews(assigned_project_id, created_at DESC);

-- TABLE 5: public.hr_project_assignment_history (Audit trail of assignment changes)
CREATE TABLE IF NOT EXISTS public.hr_project_assignment_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assigned_project_id UUID NOT NULL REFERENCES public.hr_assigned_projects(id) ON DELETE CASCADE,
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  changed_by_name TEXT,
  change_type TEXT NOT NULL,
  previous_values JSONB NOT NULL DEFAULT '{}'::jsonb,
  new_values JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_hr_project_history_proj ON public.hr_project_assignment_history(assigned_project_id, created_at DESC);

-- Updated-at triggers
DROP TRIGGER IF EXISTS update_hr_assigned_projects_updated_at ON public.hr_assigned_projects;
CREATE TRIGGER update_hr_assigned_projects_updated_at
  BEFORE UPDATE ON public.hr_assigned_projects
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_hr_project_submissions_updated_at ON public.hr_project_submissions;
CREATE TRIGGER update_hr_project_submissions_updated_at
  BEFORE UPDATE ON public.hr_project_submissions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Secure RPC: Validate Software Intern Unique ID and retrieve candidate details
CREATE OR REPLACE FUNCTION public.lookup_software_intern_by_code(p_intern_code TEXT)
RETURNS TABLE (
  internship_id UUID,
  user_id UUID,
  intern_code TEXT,
  full_name TEXT,
  email TEXT,
  qualification TEXT,
  batch_name TEXT,
  status TEXT,
  start_date DATE,
  end_date DATE,
  duration_months INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_clean TEXT := upper(trim(COALESCE(p_intern_code, '')));
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  IF NOT (public.is_admin() OR public.has_internship_program(v_uid, 'hr')) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  IF length(v_clean) = 0 THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    i.id AS internship_id,
    i.user_id,
    i.intern_code,
    COALESCE(p.full_name, 'Software Intern') AS full_name,
    u.email::text AS email,
    p.qualification,
    i.batch_name,
    i.status,
    i.start_date,
    i.end_date,
    i.duration_months::integer
  FROM public.internships i
  LEFT JOIN public.profiles p ON p.user_id = i.user_id
  LEFT JOIN auth.users u ON u.id = i.user_id
  WHERE upper(trim(i.intern_code)) = v_clean
    AND i.program_type = 'software'
  LIMIT 1;
END;
$$;

GRANT EXECUTE ON FUNCTION public.lookup_software_intern_by_code(TEXT) TO authenticated;

-- Automatic Notifications Trigger on hr_assigned_projects transitions
CREATE OR REPLACE FUNCTION public.notify_hr_project_lifecycle()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deadline_label TEXT;
BEGIN
  v_deadline_label := to_char(NEW.deadline AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY, HH24:MI IST');

  IF TG_OP = 'INSERT' AND NEW.is_draft = false AND NEW.software_intern_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, type, title, body, link)
    VALUES (
      NEW.software_intern_id,
      'hr_project_assigned',
      'New HR Project Assigned: ' || NEW.project_title,
      COALESCE(NEW.assigned_by_name, 'HR Coordinator') || ' assigned ' || COALESCE(NEW.project_code, 'a project') || '. Deadline: ' || v_deadline_label || '.',
      '/dashboard/software?tab=hr-assigned-projects'
    );
  ELSIF TG_OP = 'UPDATE' THEN
    -- Draft published -> assigned
    IF OLD.is_draft = true AND NEW.is_draft = false AND NEW.software_intern_id IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, type, title, body, link)
      VALUES (
        NEW.software_intern_id,
        'hr_project_assigned',
        'New HR Project Assigned: ' || NEW.project_title,
        COALESCE(NEW.assigned_by_name, 'HR Coordinator') || ' assigned ' || COALESCE(NEW.project_code, 'a project') || '. Deadline: ' || v_deadline_label || '.',
        '/dashboard/software?tab=hr-assigned-projects'
      );
    -- Software Intern submitted -> notify HR Coordinator
    ELSIF OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'submitted' AND NEW.assigned_by_hr_id IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, type, title, body, link)
      VALUES (
        NEW.assigned_by_hr_id,
        'hr_project_submitted',
        'Project Submission Received: ' || NEW.project_title,
        COALESCE(NEW.candidate_name_snapshot, NEW.intern_code) || ' (' || NEW.intern_code || ') submitted ' || COALESCE(NEW.project_code, '') || ' for review.',
        '/dashboard/hr/assigned-projects'
      );
    -- HR approved / requested revision / rejected -> notify Software Intern
    ELSIF OLD.status IS DISTINCT FROM NEW.status AND NEW.status IN ('approved', 'revision_requested', 'rejected', 'cancelled') AND NEW.software_intern_id IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, type, title, body, link)
      VALUES (
        NEW.software_intern_id,
        'hr_project_reviewed',
        'Project Status Updated (' || upper(replace(NEW.status, '_', ' ')) || '): ' || NEW.project_title,
        COALESCE(NULLIF(trim(NEW.hr_feedback), ''), 'Your HR coordinator updated your project review status.'),
        '/dashboard/software?tab=hr-assigned-projects'
      );
    -- HR edited deadline or instructions -> notify Software Intern
    ELSIF NEW.is_draft = false AND NEW.software_intern_id IS NOT NULL AND (
      OLD.deadline IS DISTINCT FROM NEW.deadline OR
      OLD.project_title IS DISTINCT FROM NEW.project_title OR
      OLD.project_description IS DISTINCT FROM NEW.project_description OR
      OLD.additional_instructions IS DISTINCT FROM NEW.additional_instructions
    ) THEN
      INSERT INTO public.notifications (user_id, type, title, body, link)
      VALUES (
        NEW.software_intern_id,
        'hr_project_updated',
        'HR Project Updated: ' || NEW.project_title,
        CASE
          WHEN OLD.deadline IS DISTINCT FROM NEW.deadline THEN 'Submission deadline updated to ' || v_deadline_label || '.'
          ELSE 'Your HR coordinator updated instructions or project details for ' || COALESCE(NEW.project_code, NEW.project_title) || '.'
        END,
        '/dashboard/software?tab=hr-assigned-projects'
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_notify_hr_project_lifecycle ON public.hr_assigned_projects;
CREATE TRIGGER trigger_notify_hr_project_lifecycle
  AFTER INSERT OR UPDATE ON public.hr_assigned_projects
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_hr_project_lifecycle();

-- ============================================================================
-- Row Level Security (Strict Role & Intern Ownership)
-- ============================================================================

ALTER TABLE public.hr_assigned_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hr_project_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hr_project_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hr_project_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hr_project_assignment_history ENABLE ROW LEVEL SECURITY;

-- Refresh hr_assigned_projects policies cleanly
DROP POLICY IF EXISTS "Software interns view own HR assigned projects" ON public.hr_assigned_projects;
CREATE POLICY "Software interns view own HR assigned projects" ON public.hr_assigned_projects
  FOR SELECT USING (
    (
      is_draft = false AND (
        auth.uid() = software_intern_id
        OR EXISTS (
          SELECT 1 FROM public.internships i
          WHERE i.user_id = auth.uid()
            AND i.program_type = 'software'
            AND upper(trim(i.intern_code)) = upper(trim(hr_assigned_projects.intern_code))
        )
      )
    )
    OR auth.uid() = assigned_by_hr_id
    OR public.has_internship_program(auth.uid(), 'hr')
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "Software interns submit HR assigned project" ON public.hr_assigned_projects;
CREATE POLICY "Software interns submit HR assigned project" ON public.hr_assigned_projects
  FOR UPDATE
  USING (
    is_draft = false
    AND status IN ('assigned', 'in_progress', 'submitted', 'revision_requested', 'overdue')
    AND (
      auth.uid() = software_intern_id
      OR EXISTS (
        SELECT 1 FROM public.internships i
        WHERE i.user_id = auth.uid()
          AND i.program_type = 'software'
          AND upper(trim(i.intern_code)) = upper(trim(hr_assigned_projects.intern_code))
      )
    )
  )
  WITH CHECK (
    status IN ('in_progress', 'submitted')
  );

DROP POLICY IF EXISTS "HR interns assign projects to software interns" ON public.hr_assigned_projects;
CREATE POLICY "HR interns assign projects to software interns" ON public.hr_assigned_projects
  FOR INSERT
  WITH CHECK (
    (auth.uid() = assigned_by_hr_id AND public.has_internship_program(auth.uid(), 'hr'))
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "HR assigners review their assigned projects" ON public.hr_assigned_projects;
CREATE POLICY "HR assigners review their assigned projects" ON public.hr_assigned_projects
  FOR UPDATE
  USING (
    (auth.uid() = assigned_by_hr_id AND public.has_internship_program(auth.uid(), 'hr'))
    OR public.is_admin()
  );

-- Attachments RLS
DROP POLICY IF EXISTS "Authorized users read hr project attachments" ON public.hr_project_attachments;
CREATE POLICY "Authorized users read hr project attachments" ON public.hr_project_attachments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.hr_assigned_projects p
      WHERE p.id = hr_project_attachments.assigned_project_id
        AND (
          p.assigned_by_hr_id = auth.uid()
          OR public.has_internship_program(auth.uid(), 'hr')
          OR public.is_admin()
          OR (p.is_draft = false AND (p.software_intern_id = auth.uid() OR EXISTS (
            SELECT 1 FROM public.internships i WHERE i.user_id = auth.uid() AND i.program_type = 'software' AND upper(trim(i.intern_code)) = upper(trim(p.intern_code))
          )))
        )
    )
  );

DROP POLICY IF EXISTS "HR manage hr project attachments" ON public.hr_project_attachments;
CREATE POLICY "HR manage hr project attachments" ON public.hr_project_attachments
  FOR ALL USING (
    public.is_admin() OR public.has_internship_program(auth.uid(), 'hr')
  )
  WITH CHECK (
    public.is_admin() OR public.has_internship_program(auth.uid(), 'hr')
  );

-- Submissions RLS
DROP POLICY IF EXISTS "Interns and HR view hr project submissions" ON public.hr_project_submissions;
CREATE POLICY "Interns and HR view hr project submissions" ON public.hr_project_submissions
  FOR SELECT USING (
    auth.uid() = software_intern_id
    OR EXISTS (
      SELECT 1 FROM public.hr_assigned_projects p
      WHERE p.id = hr_project_submissions.assigned_project_id
        AND (p.assigned_by_hr_id = auth.uid() OR public.has_internship_program(auth.uid(), 'hr') OR public.is_admin())
    )
  );

DROP POLICY IF EXISTS "Interns upsert own hr project submissions" ON public.hr_project_submissions;
CREATE POLICY "Interns upsert own hr project submissions" ON public.hr_project_submissions
  FOR INSERT WITH CHECK (auth.uid() = software_intern_id);

DROP POLICY IF EXISTS "Interns and HR update hr project submissions" ON public.hr_project_submissions;
CREATE POLICY "Interns and HR update hr project submissions" ON public.hr_project_submissions
  FOR UPDATE USING (
    auth.uid() = software_intern_id
    OR public.has_internship_program(auth.uid(), 'hr')
    OR public.is_admin()
  );

-- Reviews RLS
DROP POLICY IF EXISTS "Interns and HR read project reviews" ON public.hr_project_reviews;
CREATE POLICY "Interns and HR read project reviews" ON public.hr_project_reviews
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.hr_assigned_projects p
      WHERE p.id = hr_project_reviews.assigned_project_id
        AND (
          p.software_intern_id = auth.uid()
          OR p.assigned_by_hr_id = auth.uid()
          OR public.has_internship_program(auth.uid(), 'hr')
          OR public.is_admin()
        )
    )
  );

DROP POLICY IF EXISTS "HR and Admin write project reviews" ON public.hr_project_reviews;
CREATE POLICY "HR and Admin write project reviews" ON public.hr_project_reviews
  FOR ALL USING (public.is_admin() OR public.has_internship_program(auth.uid(), 'hr'))
  WITH CHECK (public.is_admin() OR public.has_internship_program(auth.uid(), 'hr'));

-- Assignment History RLS
DROP POLICY IF EXISTS "Authorized users read project history" ON public.hr_project_assignment_history;
CREATE POLICY "Authorized users read project history" ON public.hr_project_assignment_history
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.hr_assigned_projects p
      WHERE p.id = hr_project_assignment_history.assigned_project_id
        AND (
          p.software_intern_id = auth.uid()
          OR p.assigned_by_hr_id = auth.uid()
          OR public.has_internship_program(auth.uid(), 'hr')
          OR public.is_admin()
        )
    )
  );

DROP POLICY IF EXISTS "Authorized users insert project history" ON public.hr_project_assignment_history;
CREATE POLICY "Authorized users insert project history" ON public.hr_project_assignment_history
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- ============================================================================
-- Private Storage Bucket: hr-project-assets
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'hr-project-assets',
  'hr-project-assets',
  false,
  104857600,
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'text/markdown',
    'application/zip',
    'application/x-zip-compressed',
    'image/png',
    'image/jpeg',
    'image/webp',
    'video/webm',
    'video/mp4'
  ]
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "HR and Software upload project assets" ON storage.objects;
CREATE POLICY "HR and Software upload project assets"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'hr-project-assets' AND (
      (
        (storage.foldername(name))[1] = 'references'
        AND (public.has_internship_program(auth.uid(), 'hr') OR public.is_admin())
      )
      OR (
        (storage.foldername(name))[1] = 'submissions'
        AND (storage.foldername(name))[2] = auth.uid()::text
      )
    )
  );

DROP POLICY IF EXISTS "Authorized users read hr project assets" ON storage.objects;
CREATE POLICY "Authorized users read hr project assets"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'hr-project-assets' AND (
      public.is_admin()
      OR public.has_internship_program(auth.uid(), 'hr')
      OR (
        (storage.foldername(name))[1] = 'submissions'
        AND (storage.foldername(name))[2] = auth.uid()::text
      )
      OR (
        (storage.foldername(name))[1] = 'references'
        AND EXISTS (
          SELECT 1 FROM public.hr_assigned_projects p
          WHERE p.id::text = (storage.foldername(name))[2]
            AND p.is_draft = false
            AND (
              p.software_intern_id = auth.uid()
              OR EXISTS (
                SELECT 1 FROM public.internships i
                WHERE i.user_id = auth.uid()
                  AND i.program_type = 'software'
                  AND upper(trim(i.intern_code)) = upper(trim(p.intern_code))
              )
            )
        )
      )
    )
  );

-- Enable Realtime safely for automatic UI updates
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.hr_assigned_projects;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.hr_project_submissions;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.hr_project_reviews;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
