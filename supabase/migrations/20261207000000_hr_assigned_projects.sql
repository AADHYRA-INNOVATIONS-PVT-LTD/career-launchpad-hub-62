-- HR-Assigned Projects for Software Interns (Linked by Unique Intern ID / intern_code)
-- Designed so the HR module (developed separately) can assign a project with a deadline
-- to a Software Intern using either `intern_code` (unique Intern ID) or `internship_id` / `software_intern_id`.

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
  status TEXT NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned', 'in_progress', 'submitted', 'revision_requested', 'approved')),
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

CREATE INDEX IF NOT EXISTS idx_hr_assigned_projects_intern_code ON public.hr_assigned_projects (upper(trim(intern_code)));
CREATE INDEX IF NOT EXISTS idx_hr_assigned_projects_sw_intern ON public.hr_assigned_projects (software_intern_id, status);
CREATE INDEX IF NOT EXISTS idx_hr_assigned_projects_hr_user ON public.hr_assigned_projects (assigned_by_hr_id);

-- Auto-resolve missing linkage between unique `intern_code`, `internship_id`, and `software_intern_id`
CREATE OR REPLACE FUNCTION public.resolve_hr_project_intern()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_intern RECORD;
BEGIN
  IF NEW.internship_id IS NOT NULL THEN
    SELECT id, user_id, intern_code
    INTO v_intern
    FROM public.internships
    WHERE id = NEW.internship_id
    LIMIT 1;
  ELSIF NEW.intern_code IS NOT NULL AND length(trim(NEW.intern_code)) > 0 THEN
    SELECT id, user_id, intern_code
    INTO v_intern
    FROM public.internships
    WHERE upper(trim(intern_code)) = upper(trim(NEW.intern_code))
      AND program_type = 'software'
    LIMIT 1;
  END IF;

  IF FOUND THEN
    NEW.internship_id := COALESCE(NEW.internship_id, v_intern.id);
    NEW.software_intern_id := COALESCE(NEW.software_intern_id, v_intern.user_id);
    IF (NEW.intern_code IS NULL OR length(trim(NEW.intern_code)) = 0) AND v_intern.intern_code IS NOT NULL THEN
      NEW.intern_code := v_intern.intern_code;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS resolve_hr_project_intern_trigger ON public.hr_assigned_projects;
CREATE TRIGGER resolve_hr_project_intern_trigger
  BEFORE INSERT OR UPDATE ON public.hr_assigned_projects
  FOR EACH ROW
  EXECUTE FUNCTION public.resolve_hr_project_intern();

DROP TRIGGER IF EXISTS update_hr_assigned_projects_updated_at ON public.hr_assigned_projects;
CREATE TRIGGER update_hr_assigned_projects_updated_at
  BEFORE UPDATE ON public.hr_assigned_projects
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Row Level Security
ALTER TABLE public.hr_assigned_projects ENABLE ROW LEVEL SECURITY;

-- Software interns can read projects assigned to their unique intern_code or user_id
DROP POLICY IF EXISTS "Software interns view own HR assigned projects" ON public.hr_assigned_projects;
CREATE POLICY "Software interns view own HR assigned projects" ON public.hr_assigned_projects
  FOR SELECT USING (
    auth.uid() = software_intern_id
    OR EXISTS (
      SELECT 1 FROM public.internships i
      WHERE i.user_id = auth.uid()
        AND i.program_type = 'software'
        AND upper(trim(i.intern_code)) = upper(trim(hr_assigned_projects.intern_code))
    )
    OR auth.uid() = assigned_by_hr_id
    OR public.is_admin()
  );

-- Software interns can update their own submission fields while not already approved
DROP POLICY IF EXISTS "Software interns submit HR assigned project" ON public.hr_assigned_projects;
CREATE POLICY "Software interns submit HR assigned project" ON public.hr_assigned_projects
  FOR UPDATE
  USING (
    status IN ('assigned', 'in_progress', 'submitted', 'revision_requested')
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

-- Active HR interns (or Admins) can assign & review projects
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

DROP POLICY IF EXISTS "Admins manage all HR assigned projects" ON public.hr_assigned_projects;
CREATE POLICY "Admins manage all HR assigned projects" ON public.hr_assigned_projects
  FOR ALL USING (public.is_admin());
