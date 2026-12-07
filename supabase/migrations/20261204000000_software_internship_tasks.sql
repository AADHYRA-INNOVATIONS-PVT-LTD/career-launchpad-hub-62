-- Software Internship Task Management System
-- Reuses public.internships & public.profiles (zero duplicate intern tables).
-- Adds: software_tasks, software_task_assignments, software_task_submissions,
--       software_task_evaluations, private storage bucket 'software-task-files',
--       sequential unlock enforcement, and published-only evaluation RLS.

-- 1. Canonical 4 Software Internship Tasks (seeded & admin-configurable)
CREATE TABLE IF NOT EXISTS public.software_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_number INTEGER NOT NULL UNIQUE CHECK (task_number BETWEEN 1 AND 4),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced', 'Expert')),
  description TEXT NOT NULL,
  problem_statement TEXT NOT NULL,
  objectives TEXT[] NOT NULL DEFAULT '{}',
  functional_requirements TEXT[] NOT NULL DEFAULT '{}',
  technical_requirements TEXT[] NOT NULL DEFAULT '{}',
  technologies TEXT[] NOT NULL DEFAULT '{}',
  instructions TEXT[] NOT NULL DEFAULT '{}',
  expected_deliverables TEXT[] NOT NULL DEFAULT '{}',
  expected_output TEXT NOT NULL,
  submission_guidelines TEXT[] NOT NULL DEFAULT '{}',
  default_duration_days INTEGER NOT NULL DEFAULT 30,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Per-Intern Task Assignments & Sequential Lock/Deadline Tracking
CREATE TABLE IF NOT EXISTS public.software_task_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  internship_id UUID NOT NULL REFERENCES public.internships(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_id UUID NOT NULL REFERENCES public.software_tasks(id) ON DELETE CASCADE,
  task_number INTEGER NOT NULL CHECK (task_number BETWEEN 1 AND 4),
  deadline TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'locked' CHECK (status IN ('locked', 'assigned', 'in_progress', 'submitted', 'revision_requested', 'completed')),
  assigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(internship_id, task_number)
);

-- 3. Candidate Task Submissions + Supporting File Metadata
CREATE TABLE IF NOT EXISTS public.software_task_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL UNIQUE REFERENCES public.software_task_assignments(id) ON DELETE CASCADE,
  internship_id UUID NOT NULL REFERENCES public.internships(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_id UUID NOT NULL REFERENCES public.software_tasks(id) ON DELETE CASCADE,
  task_number INTEGER NOT NULL CHECK (task_number BETWEEN 1 AND 4),
  github_repo_url TEXT NOT NULL,
  live_deployment_url TEXT,
  project_description TEXT NOT NULL,
  technical_doc_url TEXT,
  additional_comments TEXT,
  supporting_files JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'under_review', 'approved', 'revision_requested')),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Structured 100-Mark Rubric Evaluations (Publish-Gated)
-- Breakdown: Functionality(25) + Code Quality(20) + UI/UX(15) + Problem Solving(15) + DB/API(15) + Documentation(10) = 100
CREATE TABLE IF NOT EXISTS public.software_task_evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL UNIQUE REFERENCES public.software_task_submissions(id) ON DELETE CASCADE,
  assignment_id UUID NOT NULL UNIQUE REFERENCES public.software_task_assignments(id) ON DELETE CASCADE,
  internship_id UUID NOT NULL REFERENCES public.internships(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_number INTEGER NOT NULL CHECK (task_number BETWEEN 1 AND 4),
  functionality_score INTEGER NOT NULL DEFAULT 0 CHECK (functionality_score BETWEEN 0 AND 25),
  code_quality_score INTEGER NOT NULL DEFAULT 0 CHECK (code_quality_score BETWEEN 0 AND 20),
  ui_ux_score INTEGER NOT NULL DEFAULT 0 CHECK (ui_ux_score BETWEEN 0 AND 15),
  problem_solving_score INTEGER NOT NULL DEFAULT 0 CHECK (problem_solving_score BETWEEN 0 AND 15),
  db_api_score INTEGER NOT NULL DEFAULT 0 CHECK (db_api_score BETWEEN 0 AND 15),
  documentation_score INTEGER NOT NULL DEFAULT 0 CHECK (documentation_score BETWEEN 0 AND 10),
  total_marks INTEGER GENERATED ALWAYS AS (
    functionality_score + code_quality_score + ui_ux_score + problem_solving_score + db_api_score + documentation_score
  ) STORED,
  decision TEXT NOT NULL DEFAULT 'approved' CHECK (decision IN ('approved', 'revision_requested')),
  technical_feedback TEXT NOT NULL DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT false,
  published_at TIMESTAMPTZ,
  evaluated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  evaluated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Performance Indexes
CREATE INDEX IF NOT EXISTS idx_sw_task_assignments_user ON public.software_task_assignments(user_id, internship_id, task_number);
CREATE INDEX IF NOT EXISTS idx_sw_task_assignments_status ON public.software_task_assignments(status);
CREATE INDEX IF NOT EXISTS idx_sw_task_submissions_user ON public.software_task_submissions(user_id, internship_id, status);
CREATE INDEX IF NOT EXISTS idx_sw_task_evaluations_publish ON public.software_task_evaluations(user_id, is_published);

-- 6. Seed Canonical 4 Tasks (Idempotent)
INSERT INTO public.software_tasks (
  task_number,
  slug,
  title,
  difficulty,
  description,
  problem_statement,
  objectives,
  functional_requirements,
  technical_requirements,
  technologies,
  instructions,
  expected_deliverables,
  expected_output,
  submission_guidelines,
  default_duration_days
) VALUES
(
  1,
  'responsive-business-website',
  'TASK 01 – Responsive Business Website',
  'Beginner',
  'Design and build a fast, accessible, responsive multi-section corporate business website for an enterprise services company with interactive service filters, lead-capture inquiry forms, and SEO-ready layout.',
  'Modern B2B service firms lose potential enterprise leads when their landing pages are static, slow on mobile viewports, or lack structured service discovery. Your challenge is to engineer a production-grade Responsive Business Website with modular React UI components, smooth section navigation, interactive inquiry validation, and pixel-consistent responsiveness across mobile, tablet, and desktop breakpoints.',
  ARRAY[
    'Build a clean visual hierarchy using reusable components and consistent design tokens.',
    'Implement mobile-first responsive grids, navigation drawer, and accessible interactive states.',
    'Validate contact/consultation inquiry forms with user-friendly inline feedback.',
    'Optimize asset loading, semantic HTML5 structure, and Lighthouse performance.'
  ],
  ARRAY[
    'Sticky responsive navigation bar with mobile hamburger drawer and smooth anchor scrolling.',
    'Hero banner with primary/secondary calls to action and trust metrics.',
    'Filterable Services / Solutions showcase cards (minimum 6 services across 3 categories).',
    'Client Testimonials, Pricing / Engagement tiers, and FAQ accordion section.',
    'Validated Contact / Inquiry form with confirmation toast & client-side schema checks.'
  ],
  ARRAY[
    'Modular component structure using TypeScript strict props without runtime console errors.',
    'Zero horizontal overflow from 320px mobile width up to 1440px+ desktop screens.',
    'WCAG-friendly focus rings, aria-labels, and semantic landmarks (<header>, <main>, <footer>).',
    'Clean Git commit history and production deployment on Vercel, Netlify, or GitHub Pages.'
  ],
  ARRAY['React', 'TypeScript', 'Tailwind CSS', 'HTML5', 'Zod', 'Lucide Icons'],
  ARRAY[
    'Initialize your repository with a clean folder structure (components, pages, data, utils).',
    'Define responsive breakpoints and consistent typography & spacing tokens.',
    'Build all core sections and connect interactive category filters and FAQ toggles.',
    'Add Zod validation to the inquiry form and test edge cases on mobile and desktop viewports.',
    'Deploy the application live and prepare a clear README with setup steps and screenshots.'
  ],
  ARRAY[
    'Public GitHub repository with modular source code and README.md',
    'Working live deployment URL verified on desktop and mobile',
    'Technical summary documenting component hierarchy and Lighthouse checks'
  ],
  'A deployed, responsive business website supporting 320px–1440px viewports, interactive service filtering, validated inquiry submission, and clean Lighthouse accessibility/performance metrics.',
  ARRAY[
    'Ensure your GitHub repository is public (or accessible to evaluators) with a clean README.',
    'Provide a live hosted URL with no broken routes or console errors.',
    'Describe architectural decisions and browser/device testing in your project description.'
  ],
  30
),
(
  2,
  'employee-management-system',
  'TASK 02 – Employee Management System',
  'Intermediate',
  'Develop a role-aware Employee Management System supporting full employee directory CRUD, department/designation filtering, attendance & leave tracking, and real-time analytics.',
  'Growing organizations struggle with fragmented spreadsheets for tracking employee onboarding, department allocation, attendance logs, and leave approvals. You will build an Employee Management System backed by PostgreSQL/REST or Supabase APIs with clean state management, server-validated CRUD mutations, search/filter/pagination, and role-aware actions.',
  ARRAY[
    'Design relational data models for employees, departments, attendance, and leave requests.',
    'Build complete Create, Read, Update, and Delete workflows with optimistic/verified state updates.',
    'Implement multi-criteria search, department filtering, and CSV report export.',
    'Enforce validation rules and clean error/loading/empty states on every view.'
  ],
  ARRAY[
    'Employee Directory table with search by name/ID/email, department filter, and status badges.',
    'Add/Edit Employee drawer/modal with salary/CTC, joining date, department, and role validation.',
    'Attendance check-in/status tracker and Leave Request submission + approval workflow.',
    'KPI summary cards (Total Staff, Active Departments, Today Attendance %, Pending Leaves).',
    'Export filtered employee roster to CSV cleanly.'
  ],
  ARRAY[
    'Normalized database schema with foreign keys and status constraints.',
    'REST/Supabase API integration with parameterized queries and zero client secret leaks.',
    'Form validation preventing duplicate employee codes/emails and invalid date ranges.',
    'Responsive SaaS tables that remain usable on tablet/mobile screens.'
  ],
  ARRAY['React', 'TypeScript', 'PostgreSQL / Supabase', 'Tailwind CSS', 'React Hook Form', 'Zod'],
  ARRAY[
    'Design your database schema (employees, departments, attendance_logs, leave_requests).',
    'Create typed API service functions for CRUD, search, and aggregation queries.',
    'Build the dashboard KPI cards and interactive Employee Directory table.',
    'Implement Add/Edit/Archive employee flows plus Leave approval state transitions.',
    'Document the ER schema and test workflows before submitting repository & live demo.'
  ],
  ARRAY[
    'GitHub repository including SQL schema / API documentation and seed instructions',
    'Live hosted Employee Management application with working CRUD workflows',
    'Database ER diagram or technical architecture notes'
  ],
  'An interactive Employee Management dashboard with full employee CRUD, leave approval workflows, attendance tracking, CSV export, and verified database persistence.',
  ARRAY[
    'Include your database schema/migration file inside the repository.',
    'Do not hardcode mock credentials; document demo login or setup clearly in Technical Docs.',
    'Verify all CRUD operations persist properly across browser reloads.'
  ],
  45
),
(
  3,
  'student-internship-management-portal',
  'TASK 03 – Student Internship Management Portal',
  'Advanced',
  'Architect an end-to-end Student Internship Management Portal featuring role-based auth (Intern & Mentor/Admin), cohort enrollment, task submissions, mentor review queues, and certificate generation.',
  'Training institutes and edtech cohorts require isolated portals where interns view assigned tracks, track attendance/milestones, and submit deliverables while mentors review submissions and issue verified credentials. Your goal is to engineer an authenticated, RLS-secured Student Internship Management Portal supporting multi-role workflows and real database security policies.',
  ARRAY[
    'Implement secure authentication, protected routes, and strict role-based UI isolation.',
    'Model cohort enrollments, milestone tracking, mentor reviews, and verifiable certificates.',
    'Enforce database-level ownership and role authorization policies (Row Level Security).',
    'Design clear mentor review workflows with revision feedback and approval tracking.'
  ],
  ARRAY[
    'Protected Student/Intern portal and Admin/Mentor review portal with distinct navigation.',
    'Cohort & internship overview showing progress indicators, deadlines, and trainer details.',
    'Deliverable submission workflow supporting repository links, descriptions, and file attachments.',
    'Mentor/Admin evaluation panel to review submissions, send revision notes, or approve.',
    'Publicly verifiable Certificate Lookup screen by unique certificate ID.'
  ],
  ARRAY[
    'Strict authentication guards redirecting unauthenticated or unauthorized roles safely.',
    'Database RLS / authorization middleware preventing horizontal privilege escalation.',
    'Type-safe API layer with comprehensive loading, error, and empty states.',
    'Unit tests covering auth guards, progression logic, or validation schemas.'
  ],
  ARRAY['React', 'TypeScript', 'Supabase / Node.js', 'PostgreSQL RLS', 'REST / Edge Functions', 'Vitest'],
  ARRAY[
    'Define role matrix (Student/Intern vs Mentor/Admin) and relational portal schema.',
    'Implement protected routing and role-aware navigation.',
    'Build the intern workspace for viewing cohorts, submitting milestones, and viewing reviews.',
    'Implement mentor review & certificate verification endpoints with authorization checks.',
    'Run unit tests and provide SQL/RLS documentation alongside your live deployment.'
  ],
  ARRAY[
    'Full-stack repository with auth guards, RLS/API security policies, and automated tests',
    'Live portal URL supporting Intern workflow, Mentor review, and Certificate verification',
    'Architecture & Security documentation detailing roles and access control'
  ],
  'A secure multi-role Student Internship Portal with protected routes, database-enforced access control, deliverable submission & review lifecycle, and certificate verification.',
  ARRAY[
    'Never expose service-role or admin keys in frontend bundles.',
    'Explain every table, policy, and role guard in your Technical Documentation URL or file.',
    'Include test instructions or non-privileged demo credentials if auth is enabled.'
  ],
  50
),
(
  4,
  'real-world-full-stack-application',
  'TASK 04 – Real-World Full Stack Application',
  'Expert',
  'Build and ship a production-ready real-world SaaS full-stack application with multi-entity backend architecture, payments or webhook automation, file storage, analytics dashboard, and automated tests.',
  'Transitioning from trainee to production software engineer requires shipping a complete end-to-end SaaS product under real engineering standards: clean architecture, idempotent backend workflows, secure storage, auditability, observability/analytics, and comprehensive test coverage. You will architect and deploy a full-stack application solving a real industry workflow (e.g., AI Recruiting ATS, Telehealth Booking SaaS, Multi-Tenant Billing/Project Platform, or Career Hub).',
  ARRAY[
    'Architect scalable frontend and backend layers with strict validation and error boundaries.',
    'Implement secure authentication, role permissions, transactional DB operations, and file uploads.',
    'Integrate analytics/reporting views, audit trails, and external API/webhook workflows.',
    'Achieve production reliability with automated tests, CI checks, and thorough documentation.'
  ],
  ARRAY[
    'Complete user onboarding, authentication, and multi-role SaaS workspace.',
    'Core domain workflow with database persistence, search/filtering, and status state machines.',
    'File upload & secure storage integration with size/type validation.',
    'Admin/Operations analytics dashboard with metrics, tables, and audit history.',
    'Production deployment with automated test suite covering critical business logic.'
  ],
  ARRAY[
    'Clean modular architecture separating UI, domain logic, validation schemas, and API services.',
    'Idempotent backend mutations/webhooks and zero SQL/XSS vulnerabilities.',
    'Comprehensive error handling, loading skeletons, empty states, and accessible SaaS polish.',
    'Passing unit/integration tests plus complete API, schema, and deployment documentation.'
  ],
  ARRAY['React', 'TypeScript', 'PostgreSQL', 'Edge Functions / Node.js', 'Storage / Cloud', 'CI & Testing'],
  ARRAY[
    'Write an RFC/architecture plan covering entities, state transitions, APIs, and security boundaries.',
    'Implement database migrations, storage policies, and backend functions with input validation.',
    'Build the full SaaS frontend with role-aware dashboards, analytics, and file attachments.',
    'Add automated tests covering validation, state transitions, and authorization checks.',
    'Deploy to production, verify end-to-end user journeys, and submit complete documentation.'
  ],
  ARRAY[
    'Production-grade GitHub repository with migrations, backend handlers, and passing test suite',
    'Live deployed SaaS application ready for end-to-end evaluation',
    'Complete Technical Documentation (architecture, DB ER diagram, API spec, test evidence)'
  ],
  'A deployed, well-tested real-world Full Stack SaaS application demonstrating production database design, secure backend automation, file storage, analytics, and comprehensive documentation.',
  ARRAY[
    'Submit complete repository, live deployment URL, and technical documentation URL.',
    'Upload architecture PDF or test report if applicable under supporting files.',
    'Verify all security checks: zero exposed secrets, strict access control, validated inputs.'
  ],
  55
)
ON CONFLICT (task_number) DO UPDATE SET
  slug = EXCLUDED.slug,
  title = EXCLUDED.title,
  difficulty = EXCLUDED.difficulty,
  description = EXCLUDED.description,
  problem_statement = EXCLUDED.problem_statement,
  objectives = EXCLUDED.objectives,
  functional_requirements = EXCLUDED.functional_requirements,
  technical_requirements = EXCLUDED.technical_requirements,
  technologies = EXCLUDED.technologies,
  instructions = EXCLUDED.instructions,
  expected_deliverables = EXCLUDED.expected_deliverables,
  expected_output = EXCLUDED.expected_output,
  submission_guidelines = EXCLUDED.submission_guidelines,
  default_duration_days = EXCLUDED.default_duration_days;

-- 7. Idempotent Initializer RPC (Seeds Task 01 assigned + Tasks 02-04 locked for a Software Intern)
CREATE OR REPLACE FUNCTION public.initialize_software_tasks_for_internship(_internship_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_intern RECORD;
  v_task RECORD;
  v_cum_days INTEGER := 0;
  v_base_date TIMESTAMPTZ;
  v_status TEXT;
BEGIN
  SELECT id, user_id, program_type, start_date, status
  INTO v_intern
  FROM public.internships
  WHERE id = _internship_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Internship not found';
  END IF;

  IF v_intern.program_type <> 'software' THEN
    RAISE EXCEPTION 'Software tasks can only be initialized for software internships';
  END IF;

  IF auth.uid() IS NOT NULL AND auth.uid() <> v_intern.user_id AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  v_base_date := COALESCE(v_intern.start_date::timestamptz, now());

  FOR v_task IN
    SELECT id, task_number, default_duration_days
    FROM public.software_tasks
    WHERE is_active = true
    ORDER BY task_number ASC
  LOOP
    v_cum_days := v_cum_days + GREATEST(v_task.default_duration_days, 1);
    v_status := CASE WHEN v_task.task_number = 1 THEN 'assigned' ELSE 'locked' END;

    INSERT INTO public.software_task_assignments (
      internship_id,
      user_id,
      task_id,
      task_number,
      deadline,
      status
    ) VALUES (
      v_intern.id,
      v_intern.user_id,
      v_task.id,
      v_task.task_number,
      v_base_date + make_interval(days => v_cum_days),
      v_status
    )
    ON CONFLICT (internship_id, task_number) DO NOTHING;
  END LOOP;
END;
$$;

-- 8. Row Level Security
ALTER TABLE public.software_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.software_task_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.software_task_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.software_task_evaluations ENABLE ROW LEVEL SECURITY;

-- software_tasks: enrolled software interns & admins can view; admins manage
DROP POLICY IF EXISTS "Software interns view active tasks" ON public.software_tasks;
CREATE POLICY "Software interns view active tasks" ON public.software_tasks
  FOR SELECT USING ((is_active = true AND public.has_internship_program(auth.uid(), 'software')) OR public.is_admin());
DROP POLICY IF EXISTS "Admins manage software tasks" ON public.software_tasks;
CREATE POLICY "Admins manage software tasks" ON public.software_tasks
  FOR ALL USING (public.is_admin());

-- software_task_assignments: candidates view own only; admins full access
DROP POLICY IF EXISTS "Software interns view own task assignments" ON public.software_task_assignments;
CREATE POLICY "Software interns view own task assignments" ON public.software_task_assignments
  FOR SELECT USING ((auth.uid() = user_id AND public.has_internship_program(auth.uid(), 'software')) OR public.is_admin());
DROP POLICY IF EXISTS "Software interns update unlocked own assignments" ON public.software_task_assignments;
CREATE POLICY "Software interns update unlocked own assignments" ON public.software_task_assignments
  FOR UPDATE
  USING (
    auth.uid() = user_id
    AND public.has_internship_program(auth.uid(), 'software')
    AND status IN ('assigned', 'in_progress', 'revision_requested')
  )
  WITH CHECK (
    auth.uid() = user_id
    AND status IN ('in_progress', 'submitted')
  );
DROP POLICY IF EXISTS "Admins manage all software task assignments" ON public.software_task_assignments;
CREATE POLICY "Admins manage all software task assignments" ON public.software_task_assignments
  FOR ALL USING (public.is_admin());

-- software_task_submissions: candidates strictly own + unlocked/editable only; admins full access
DROP POLICY IF EXISTS "Software interns view own task submissions" ON public.software_task_submissions;
CREATE POLICY "Software interns view own task submissions" ON public.software_task_submissions
  FOR SELECT USING ((auth.uid() = user_id AND public.has_internship_program(auth.uid(), 'software')) OR public.is_admin());
DROP POLICY IF EXISTS "Software interns insert unlocked task submission" ON public.software_task_submissions;
CREATE POLICY "Software interns insert unlocked task submission" ON public.software_task_submissions
  FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND public.has_internship_program(auth.uid(), 'software')
    AND EXISTS (
      SELECT 1 FROM public.software_task_assignments a
      WHERE a.id = assignment_id
        AND a.user_id = auth.uid()
        AND a.status IN ('assigned', 'in_progress', 'revision_requested')
    )
  );
DROP POLICY IF EXISTS "Software interns update own pending task submission" ON public.software_task_submissions;
CREATE POLICY "Software interns update own pending task submission" ON public.software_task_submissions
  FOR UPDATE
  USING (
    auth.uid() = user_id
    AND public.has_internship_program(auth.uid(), 'software')
    AND status IN ('submitted', 'revision_requested')
  )
  WITH CHECK (
    auth.uid() = user_id
    AND status = 'submitted'
  );
DROP POLICY IF EXISTS "Admins manage all software task submissions" ON public.software_task_submissions;
CREATE POLICY "Admins manage all software task submissions" ON public.software_task_submissions
  FOR ALL USING (public.is_admin());

-- software_task_evaluations: candidates can ONLY read published evaluations; admins manage all
DROP POLICY IF EXISTS "Software interns view own published evaluations" ON public.software_task_evaluations;
CREATE POLICY "Software interns view own published evaluations" ON public.software_task_evaluations
  FOR SELECT USING ((auth.uid() = user_id AND is_published = true) OR public.is_admin());
DROP POLICY IF EXISTS "Admins manage all software task evaluations" ON public.software_task_evaluations;
CREATE POLICY "Admins manage all software task evaluations" ON public.software_task_evaluations
  FOR ALL USING (public.is_admin());

-- 9. Updated-at Triggers
DROP TRIGGER IF EXISTS update_software_tasks_updated_at ON public.software_tasks;
CREATE TRIGGER update_software_tasks_updated_at BEFORE UPDATE ON public.software_tasks FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS update_software_task_assignments_updated_at ON public.software_task_assignments;
CREATE TRIGGER update_software_task_assignments_updated_at BEFORE UPDATE ON public.software_task_assignments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS update_software_task_submissions_updated_at ON public.software_task_submissions;
CREATE TRIGGER update_software_task_submissions_updated_at BEFORE UPDATE ON public.software_task_submissions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS update_software_task_evaluations_updated_at ON public.software_task_evaluations;
CREATE TRIGGER update_software_task_evaluations_updated_at BEFORE UPDATE ON public.software_task_evaluations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 10. Private Storage Bucket for Supporting Files
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'software-task-files',
  'software-task-files',
  false,
  10485760,
  ARRAY[
    'application/pdf',
    'application/zip',
    'application/x-zip-compressed',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'text/markdown',
    'image/png',
    'image/jpeg',
    'image/webp'
  ]
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Software interns upload own task files" ON storage.objects;
CREATE POLICY "Software interns upload own task files"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'software-task-files' AND
    (storage.foldername(name))[1] = auth.uid()::text AND
    public.has_internship_program(auth.uid(), 'software')
  );

DROP POLICY IF EXISTS "Software interns or admins read task files" ON storage.objects;
CREATE POLICY "Software interns or admins read task files"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'software-task-files' AND
    ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin())
  );

DROP POLICY IF EXISTS "Software interns update own task files" ON storage.objects;
CREATE POLICY "Software interns update own task files"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'software-task-files' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Software interns delete own task files" ON storage.objects;
CREATE POLICY "Software interns delete own task files"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'software-task-files' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );
