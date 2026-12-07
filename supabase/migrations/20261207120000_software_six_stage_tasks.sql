-- ============================================================================
-- Aadhyra Innovations — Software Internship Six-Stage Technical Assessment
-- Plus Fee Restoration (SW-6M -> ₹4,999) and Admin-Only Evaluator Materials
-- ============================================================================

-- 1. Restore Software Internship Plan & Course Fees to ₹4,999
UPDATE public.internship_plans
SET fee_inr = 4999
WHERE plan_code = 'SW-6M';

UPDATE public.courses
SET price = 4999
WHERE slug = 'software-internship';

-- 2. Expand task_number CHECK constraints from (1..4) to (1..6) across Software Task tables
DO $$
DECLARE
  v_rec RECORD;
BEGIN
  FOR v_rec IN
    SELECT con.conname, rel.relname
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname IN (
        'software_tasks',
        'software_task_assignments',
        'software_task_submissions',
        'software_task_evaluations'
      )
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) ILIKE '%task_number%'
  LOOP
    EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT IF EXISTS %I', v_rec.relname, v_rec.conname);
  END LOOP;
END $$;

ALTER TABLE public.software_tasks
  ADD CONSTRAINT software_tasks_task_number_check CHECK (task_number BETWEEN 1 AND 6);

ALTER TABLE public.software_task_assignments
  ADD CONSTRAINT software_task_assignments_task_number_check CHECK (task_number BETWEEN 1 AND 6);

ALTER TABLE public.software_task_submissions
  ADD CONSTRAINT software_task_submissions_task_number_check CHECK (task_number BETWEEN 1 AND 6);

ALTER TABLE public.software_task_evaluations
  ADD CONSTRAINT software_task_evaluations_task_number_check CHECK (task_number BETWEEN 1 AND 6);

-- 3. Extend software_tasks with Corporate Assessment Sections & Assessment Payload
ALTER TABLE public.software_tasks
  ADD COLUMN IF NOT EXISTS introduction TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS deadline_note TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS common_mistakes TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS plagiarism_guidelines TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS rubric_breakdown JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS assessment_payload JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 4. Upsert the Six-Stage Assessment Tasks (1–4 non-project engineering challenges, 5–6 practical projects)
INSERT INTO public.software_tasks (
  task_number,
  slug,
  title,
  difficulty,
  introduction,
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
  deadline_note,
  common_mistakes,
  plagiarism_guidelines,
  rubric_breakdown,
  assessment_payload,
  default_duration_days,
  is_active
) VALUES
(
  1,
  'logic-arena-programming-challenges',
  'TASK 01: LOGIC ARENA – PROGRAMMING CHALLENGES',
  'Beginner',
  'Welcome to Stage 01 of the Aadhyra Innovations Software Engineering Technical Assessment. Before building production services, engineers must reason clearly about algorithmic correctness, edge cases, data structures, and runtime complexity under strict constraints.',
  'Solve 7 original corporate-scenario programming challenges (2 Beginner, 3 Intermediate, 2 Advanced) using Python, Java, C++, or JavaScript with clean I/O handling and optimal time/space complexity.',
  'This stage evaluates foundational problem-solving across real operational scenarios: badge logs, handle deduplication, sliding-window rate limits, task dependency waves, ledger reconciliation, TTL caches, and priority dispatchers. Tasks 01–04 intentionally avoid full application building so core computer science fundamentals are tested cleanly.',
  ARRAY[
    'Translate written engineering requirements into deterministic algorithms.',
    'Choose optimal data structures (hash maps, queues, heaps, graphs) for O(N) / O(N log N) targets.',
    'Handle edge inputs (empty datasets, duplicates, cycles, negative adjustments, expiry ties).',
    'Document expected time and space complexity for all 7 problems.'
  ],
  ARRAY[
    'Solve all 7 programming challenges in Python, Java, C++, or JavaScript.',
    'Match I/O format strictly and verify all provided sample test cases.',
    'Document Big-O time/space complexity and boundary test runs for each solution.',
    'Do NOT submit boilerplate full-stack web apps for Stage 01.'
  ],
  ARRAY[
    'Pass sample and unseen boundary test cases within expected time/space constraints.',
    'Avoid O(N^2) nested loops where O(N) or O(N log N) bounds are required.',
    'Organize solutions cleanly as task-01-logic-arena/q1.* through q7.* with README.md.'
  ],
  ARRAY['Python 3', 'Java 17+', 'C++17', 'JavaScript (Node.js)', 'Algorithms & Data Structures', 'Git / GitHub'],
  ARRAY[
    'Review all 7 challenges (2 Beginner, 3 Intermediate, 2 Advanced).',
    'Trace sample cases manually before coding edge cases.',
    'Implement q1..q7 in Python, Java, C++, or JavaScript.',
    'Document language, run commands, and Big-O complexity in README.md and submit repo URL.'
  ],
  ARRAY[
    'GitHub repository (task-01-logic-arena/) with solutions q1..q7',
    'README.md stating language, execution commands, and Time/Space Big-O analysis',
    'Sample and edge-case test execution notes or screenshots'
  ],
  '7 modular algorithmic solutions (q1–q7) meeting stated complexity targets and verified against edge cases.',
  ARRAY[
    'Paste your GitHub Repository / Gist URL in the Solution Repository field.',
    'List language used and Time/Space complexity per question in the Written Summary field.'
  ],
  'Complete within 3 Days from Task 01 assignment.',
  ARRAY[
    'Ignoring negative values in Problem 5 (Invoice Split-Bucket Reconciliation).',
    'Using nested O(N^2) loops on Problem 3 or Problem 5.',
    'Omitting cycle detection in Problem 4 (Topological Wave Scheduler).',
    'Evicting LRU items before purging expired TTL keys in Problem 6.'
  ],
  ARRAY[
    'Every line of code must be authored independently; identical code or unedited AI dumps result in disqualification.',
    'Evaluators conduct live complexity walkthroughs during follow-up interviews.'
  ],
  '[{"criterion":"Problem Solving & Correctness (Q1-Q7)","max_marks":40,"focus":"Sample + hidden boundary coverage"},{"criterion":"Time & Space Complexity","max_marks":25,"focus":"Optimal Big-O data structures"},{"criterion":"Edge-Case Defensive Coding","max_marks":15,"focus":"Empty inputs, cycles, overflow safety"},{"criterion":"Code Quality","max_marks":10,"focus":"Clean idiomatic helpers"},{"criterion":"Writeup & Test Evidence","max_marks":10,"focus":"README & complexity notes"}]'::jsonb,
  '{"stage_label":"Stage 01 · Algorithms & Core Logic (No App Build)","is_project_stage":false,"supported_languages":["Python","Java","C++","JavaScript"]}'::jsonb,
  3,
  true
),
(
  2,
  'bug-hunter-debugging-challenge',
  'TASK 02: BUG HUNTER – DEBUGGING CHALLENGE',
  'Intermediate',
  'Production engineers spend significant time diagnosing subtle defects in existing systems. Stage 02 tests systematic root-cause debugging across 5 broken source modules spanning syntax, runtime, logic, output accuracy, and algorithmic performance bugs.',
  'Inspect 5 broken code exercises (Syntax, Runtime, Logical, Incorrect Output, Performance), pinpoint every root cause, patch each snippet cleanly, and submit a 4-part debugging report.',
  'Each exercise contains realistic production defects from billing, task-gating, and applicant screening modules. Fix each broken snippet cleanly and deliver a structured root-cause report without building a web app.',
  ARRAY[
    'Classify and reproduce Syntax, Runtime, Logical, Output, and Performance defects.',
    'Separate symptom from root cause before patching code.',
    'Apply minimal, backward-compatible fixes without mutating caller state.',
    'Benchmark performance improvements cleanly.'
  ],
  ARRAY[
    'Fix all 5 debugging exercises (Bug 01 through Bug 05).',
    'Submit all 4 sections per bug: (1) Original issue, (2) Root cause, (3) Corrected source code, (4) Explanation of the fix.',
    'Include verification test runs including Bug 05 timing on 50,000+ records.'
  ],
  ARRAY[
    'Preserve existing function signatures and backward compatibility.',
    'Handle null/missing nested fields and empty lists safely.',
    'Commit corrected modules and DEBUG_REPORT.md under task-02-bug-hunter/.'
  ],
  ARRAY['JavaScript / TypeScript', 'Python 3', 'Java 17', 'Complexity Profiling', 'Git / GitHub'],
  ARRAY[
    'Read each broken module and observed symptom carefully.',
    'Identify exact root causes before editing.',
    'Commit patched bug1..bug5 source files and DEBUG_REPORT.md covering all 4 mandatory sections per bug.'
  ],
  ARRAY[
    'GitHub repository (task-02-bug-hunter/) with corrected modules bug1..bug5',
    'Structured DEBUG_REPORT.md containing all 4 sections for each of the 5 exercises',
    'Before/after verification output and Bug 05 runtime comparison'
  ],
  '5 cleanly patched modules with verified before/after tests and structured 4-part root-cause documentation.',
  ARRAY[
    'Submit GitHub repository URL and paste or attach your 4-part DEBUG_REPORT per exercise.'
  ],
  'Complete within 3 Days from Task 02 unlock.',
  ARRAY[
    'Wrapping runtime crashes in empty try/catch instead of fixing null/key handling.',
    'Missing integer truncation (completedDays / totalDays) AND list mutation in Bug 04.',
    'Leaving O(N*M) list scans in Bug 05 instead of using hash sets.'
  ],
  ARRAY[
    'Explanations must reference exact lines and symbols from the provided 5 exercises.',
    'Generic pasted explanations without concrete line-level analysis lose full credit.'
  ],
  '[{"criterion":"Original Issue & Root Cause Accuracy","max_marks":30,"focus":"Pinpointing exact failing lines & causes"},{"criterion":"Patched Code Correctness & Safety","max_marks":35,"focus":"Null safety, logic, math precision, O(N+M) speedup"},{"criterion":"Fix Explanation Clarity","max_marks":20,"focus":"All 4 sections answered concisely"},{"criterion":"Verification & Benchmarks","max_marks":15,"focus":"Before/after proof & 50k record benchmark"}]'::jsonb,
  '{"stage_label":"Stage 02 · Debugging & Root-Cause Analysis (No App Build)","is_project_stage":false}'::jsonb,
  3,
  true
),
(
  3,
  'api-and-database-investigator',
  'TASK 03: API & DATABASE INVESTIGATOR',
  'Intermediate',
  'Reliable backend engineering depends on accurate REST contracts and sound relational SQL queries. Stage 03 simulates API incident triage and PostgreSQL data reconciliation across GET, POST, PUT, DELETE endpoints and multi-table queries.',
  'Diagnose 4 failing REST scenarios (GET, POST, PUT, DELETE), fix HTTP status codes & JSON payloads, and write 5 analytical PostgreSQL queries using JOINs, aggregates, HAVING, and anomaly filtering.',
  'Aadhyra''s internal Payout & Milestone API exhibits status-code errors, duplicate insert crashes, and stale metrics. Audit all 4 REST traces and write 5 PostgreSQL queries against the provided 4-table sample schema.',
  ARRAY[
    'Audit GET/POST/PUT/DELETE endpoints for proper HTTP status codes (200/201/204 vs 400/403/404/409/422).',
    'Spot sensitive internal field leaks, missing idempotency keys, and unsafe deletions.',
    'Write JOIN, LEFT JOIN, GROUP BY, HAVING, and window/anti-join PostgreSQL queries.'
  ],
  ARRAY[
    'Analyze API-01 (GET), API-02 (POST), API-03 (PUT), and API-04 (DELETE).',
    'Write and verify SQL-01 through SQL-05 against sw_cohorts, intern_records, milestone_submissions, and payout_ledger.'
  ],
  ARRAY[
    'Handle zero/NULL rows cleanly with LEFT JOIN & COALESCE and avoid 1:N join fan-out duplication.',
    'Commit schema_seed.sql, queries.sql, and API_AUDIT.md inside task-03-api-db-investigator/.'
  ],
  ARRAY['REST APIs & HTTP', 'JSON', 'PostgreSQL / SQL', 'Postman / cURL', 'Git / GitHub'],
  ARRAY[
    'Seed the 4 sample tables in PostgreSQL / DB Fiddle / SQLite.',
    'Audit each failing API scenario and write expected HTTP status + sanitized JSON contract.',
    'Execute SQL-01..SQL-05, verify output rows, and submit repo + report.'
  ],
  ARRAY[
    'GitHub repository with schema_seed.sql, queries.sql, and API_AUDIT.md',
    'Fixed HTTP status/JSON specifications for all 4 REST scenarios',
    'Verified SQL result outputs for SQL-01 through SQL-05'
  ],
  'Complete HTTP/JSON diagnostics for GET/POST/PUT/DELETE plus 5 verified PostgreSQL queries matching expected outputs.',
  ARRAY[
    'Submit GitHub repository URL containing SQL scripts and API audit notes.'
  ],
  'Complete within 4 Days from Task 03 unlock.',
  ARRAY[
    'Using INNER JOIN instead of LEFT JOIN and dropping interns with zero submissions.',
    'Causing 1:N join fan-out inflation in SQL-03 by joining two detail tables directly without CTE aggregation.',
    'Returning 500 or 200 instead of 409 Conflict / 422 Unprocessable Entity.'
  ],
  ARRAY[
    'Queries must target exact provided table and column names.',
    'Unrelated schema dumps or copied query screenshots result in disqualification.'
  ],
  '[{"criterion":"SQL Joins, Aggregates & Filtering","max_marks":40,"focus":"Accurate JOINs, CTEs, GROUP BY/HAVING"},{"criterion":"API Failure Diagnosis (GET/POST/PUT/DELETE)","max_marks":25,"focus":"Field leaks, idempotency, concurrency, delete guards"},{"criterion":"HTTP Status & JSON Design","max_marks":20,"focus":"Semantic status codes & sanitized payloads"},{"criterion":"Scripts & Output Evidence","max_marks":15,"focus":"Runnable SQL + cURL/JSON trace docs"}]'::jsonb,
  '{"stage_label":"Stage 03 · REST APIs & SQL Database Auditing (No App Build)","is_project_stage":false}'::jsonb,
  4,
  true
),
(
  4,
  'code-detective-software-code-review',
  'TASK 04: CODE DETECTIVE – SOFTWARE CODE REVIEW',
  'Advanced',
  'Senior engineers protect production codebases through rigorous pull-request reviews before faulty code ships. In Stage 04, audit an existing 2-file TypeScript/Node service module and deliver a structured Code Review Report.',
  'Review the provided Vendor Settlement & Session Service codebase to detect poor practices, duplicated code, logical bugs, security vulnerabilities, performance bottlenecks, and readability issues—without building a full application.',
  'Inspect orderSettlementController.ts and authSessionHelper.ts line by line. Categorize every defect by severity (Critical/High/Medium/Low), explain risk impact, and submit clean refactored TypeScript patches.',
  ARRAY[
    'Spot critical OWASP security issues (SQL injection, fail-open JWT catch, hardcoded secrets, IDOR, PII logs).',
    'Catch subtle async/logic bugs (non-awaited async forEach, error swallowing returning HTTP 200).',
    'Eliminate duplicated math & magic numbers and resolve N+1 query loops.'
  ],
  ARRAY[
    'Audit both provided files completely and submit CODE_REVIEW_REPORT.md.',
    'Cover all 6 dimensions: Poor Practices, Duplication, Logic Bugs, Security, Performance, Readability.',
    'Commit clean refactored TypeScript files in task-04-code-detective/refactored/.'
  ],
  ARRAY[
    'Use strict TypeScript interfaces instead of any.',
    'Keep refactored patches clean, parameterized ($1 / ANY($1)), and error-propagating.'
  ],
  ARRAY['TypeScript', 'Node.js / Express', 'OWASP Security', 'PostgreSQL Parameterization', 'Git / GitHub'],
  ARRAY[
    'Read both sample files carefully and annotate every suspicious line.',
    'Compile Critical/High/Medium/Low findings into CODE_REVIEW_REPORT.md.',
    'Commit refactored patches alongside the report and submit.'
  ],
  ARRAY[
    'Structured CODE_REVIEW_REPORT.md organized by Severity and Defect Category',
    'Refactored orderSettlementController.ts and authSessionHelper.ts in GitHub repo'
  ],
  'A PR-ready Software Code Review Report capturing security, async/logic, duplication, performance, and readability fixes.',
  ARRAY[
    'Submit GitHub repo URL containing CODE_REVIEW_REPORT.md and refactored files.'
  ],
  'Complete within 4 Days from Task 04 unlock.',
  ARRAY[
    'Noticing variable naming while missing SQL injection or fail-open admin JWT catch.',
    'Missing that Array.forEach(async ...) does not await DB queries before INSERT runs.',
    'Ignoring PII logging (bankAccountNumber, panNumber) and duplicated fee constants.'
  ],
  ARRAY[
    'Review findings must cite exact symbols and lines from orderSettlementController.ts and authSessionHelper.ts.'
  ],
  '[{"criterion":"Security Vulnerability Detection","max_marks":30,"focus":"SQLi, JWT fail-open/secret, IDOR, PII logs"},{"criterion":"Logical & Async Bug Detection","max_marks":25,"focus":"forEach async bug, silent 200 error trap"},{"criterion":"Duplication & Performance Refactor","max_marks":20,"focus":"Shared helper extraction & N+1 elimination"},{"criterion":"Readability, Types & Report Structure","max_marks":25,"focus":"Clear severity triage & clean TypeScript"}]'::jsonb,
  '{"stage_label":"Stage 04 · Pull-Request Security & Architecture Review (No App Build)","is_project_stage":false}'::jsonb,
  4,
  true
),
(
  5,
  'build-it-mini-software-project',
  'TASK 05: BUILD IT – MINI SOFTWARE PROJECT',
  'Advanced',
  'After demonstrating algorithmic rigor, debugging, SQL/API auditing, and code-review precision in Stages 01–04, Stage 05 transitions you into practical software construction with a focused 3–5 day Mini Software Project.',
  'Build and deploy a functional mini full-stack application within 3–5 days in one domain (Employee, Expense, Inventory, Attendance, or Task Management) with frontend, backend, database, validation, basic auth, README, screenshots, and demo video.',
  'Select one operational domain and ship a cohesive, database-backed web app featuring clean UI, API endpoints, input validation, error handling, basic authentication, screenshots, and a walkthrough video.',
  ARRAY[
    'Design a clean frontend, backend/API, and database schema scoped cleanly for 3–5 days.',
    'Implement basic authentication, full domain CRUD, filtering, and dashboard KPIs.',
    'Enforce client + server validation and graceful error handling.'
  ],
  ARRAY[
    'Pick 1 domain: Employee / Expense / Inventory / Attendance / Task Management.',
    'Include Signup/Login auth, DB-persisted CRUD, input validation, error states, README with screenshots, and demo video link.'
  ],
  ARRAY[
    'Commit SQL schema/migrations and .env.example (zero secrets in Git).',
    'Verify data persists cleanly across browser hard reloads.'
  ],
  ARRAY['React / TypeScript', 'Node.js / FastAPI / Supabase', 'PostgreSQL / MySQL', 'Validation (Zod)', 'Vercel / Render'],
  ARRAY[
    'Day 1: Choose domain, initialize repo, design SQL schema & auth.',
    'Day 2–3: Implement backend APIs/DB persistence, validation & error handling.',
    'Day 4–5: Polish UI, capture screenshots, record 2–4 min demo video, deploy & submit.'
  ],
  ARRAY[
    'GitHub repository with source, schema/migrations, .env.example & README with screenshots',
    'Live deployed URL and demo walkthrough video link'
  ],
  'A deployed, persistent mini full-stack web application scoped to 3–5 days with auth, validation, README screenshots, and demo video.',
  ARRAY[
    'Submit GitHub Repo, Live URL, Technical Docs / Demo Video URL, and supporting screenshots.'
  ],
  'Achievable scope: 3–5 Days from Task 05 unlock.',
  ARRAY[
    'Saving records only in browser memory/state instead of persisting to a real database.',
    'Over-scoping into unfinished features instead of delivering crisp core CRUD + auth.',
    'Missing screenshots, `.env.example`, or demo walkthrough video.'
  ],
  ARRAY[
    'Repository history must reflect incremental self-authored commits.',
    'Unmodified tutorial clones or hardcoded mock arrays will fail evaluation.'
  ],
  '[{"criterion":"Functionality & DB Persistence","max_marks":25,"focus":"Auth + full domain CRUD across refreshes"},{"criterion":"Code Quality & Architecture","max_marks":20,"focus":"Clean separation & zero secret leaks"},{"criterion":"UI/UX & Responsive Polish","max_marks":15,"focus":"Loading/empty/error states"},{"criterion":"Validation & Error Handling","max_marks":15,"focus":"Client/server checks & clear alerts"},{"criterion":"Database & API Integration","max_marks":15,"focus":"Normalized tables & clean mutations"},{"criterion":"README, Screenshots & Demo Video","max_marks":10,"focus":"Setup guide, visuals & video link"}]'::jsonb,
  '{"stage_label":"Stage 05 · Practical Mini Application (3–5 Days)","is_project_stage":true}'::jsonb,
  5,
  true
),
(
  6,
  'industry-project-advanced-software-development',
  'TASK 06: INDUSTRY PROJECT – ADVANCED SOFTWARE DEVELOPMENT',
  'Expert',
  'The capstone stage mirrors real-world product engineering at Aadhyra Innovations. Over a 7–10 day sprint, design, secure, test, document, and deploy a multi-role enterprise platform.',
  'Deliver a comprehensive 7–10 day real-world application (Recruitment, CRM, LMS, Appointment Booking, or Workflow Automation) with system architecture, normalized DB design, RBAC/RLS auth & authorization, automated tests, deployment, docs, and final demo.',
  'Choose one enterprise domain and execute the full engineering lifecycle: problem definition, architecture & ER diagrams, multi-role authentication/authorization, validated APIs, security hardening, production deployment, docs, and live demo.',
  ARRAY[
    'Produce System Architecture, normalized ER Database Design, and RBAC authorization matrix.',
    'Enforce role-based permissions in both frontend guards and backend/RLS policies.',
    'Write automated unit/integration tests and deploy cleanly to production.'
  ],
  ARRAY[
    'Choose 1 domain: Recruitment Management, CRM Platform, Learning Management, Appointment Booking, or Workflow Automation.',
    'Implement multi-role workflows, analytics, audit/activity trail, live deployment, full technical docs, and final demo video.'
  ],
  ARRAY[
    'Enforce zero horizontal/vertical privilege escalation at DB/API layer.',
    'Provide .env.example, migrations, automated test suite, and live production URL.'
  ],
  ARRAY['React / Next.js / TypeScript', 'PostgreSQL / Supabase / Node.js', 'RBAC & RLS Security', 'Automated Testing', 'Cloud Deployment'],
  ARRAY[
    'Day 1–2: Problem definition, System Architecture diagram, ER Schema & RBAC Matrix.',
    'Day 3–5: Database migrations, RLS/auth guards, validated APIs.',
    'Day 6–8: Multi-role frontend workflows, analytics & automated tests.',
    'Day 9–10: Production deployment, technical documentation, final demo & submit.'
  ],
  ARRAY[
    'Production GitHub repository with migrations, backend handlers, automated tests & docs',
    'Live deployed URL with non-privileged demo credentials per role',
    'Architecture/ER/API technical documentation & final demonstration video'
  ],
  'A live-deployed, RBAC-secured, documented real-world industry software platform shipped within 7–10 days.',
  ARRAY[
    'Submit GitHub Repo, Live Production URL, Technical Docs URL, demo credentials, and Architecture/Test PDF.'
  ],
  'Achievable capstone scope: 7–10 Days from Task 06 unlock.',
  ARRAY[
    'Hiding admin tabs only in React UI without backend/RLS authorization.',
    'Leaving localhost auth redirects in deployed builds or missing architecture/ER docs.'
  ],
  ARRAY[
    'Candidates must trace and defend every architectural and security decision in live technical evaluation.'
  ],
  '[{"criterion":"Architecture & Functional Delivery","max_marks":25,"focus":"Stateful multi-role workflows deployed live"},{"criterion":"Code Quality & Automated Tests","max_marks":20,"focus":"Modular TS & passing unit/API tests"},{"criterion":"UI/UX & Multi-Role Experience","max_marks":15,"focus":"Role dashboards, analytics & responsiveness"},{"criterion":"Validation, Security & RBAC/RLS","max_marks":15,"focus":"Backend/DB authorization & error recovery"},{"criterion":"Database Design & API Spec","max_marks":15,"focus":"Normalized ER schema, indexes & APIs"},{"criterion":"Technical Docs & Final Demo","max_marks":10,"focus":"Architecture/ER docs & live walkthrough"}]'::jsonb,
  '{"stage_label":"Stage 06 · Production Capstone Engineering (7–10 Days)","is_project_stage":true}'::jsonb,
  10,
  true
)
ON CONFLICT (task_number) DO UPDATE SET
  slug = EXCLUDED.slug,
  title = EXCLUDED.title,
  difficulty = EXCLUDED.difficulty,
  introduction = EXCLUDED.introduction,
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
  deadline_note = EXCLUDED.deadline_note,
  common_mistakes = EXCLUDED.common_mistakes,
  plagiarism_guidelines = EXCLUDED.plagiarism_guidelines,
  rubric_breakdown = EXCLUDED.rubric_breakdown,
  assessment_payload = EXCLUDED.assessment_payload,
  default_duration_days = EXCLUDED.default_duration_days,
  is_active = EXCLUDED.is_active;

-- 5. Update Initializer RPC to support all 6 stages & backfill active software interns safely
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
  v_prev_completed BOOLEAN := false;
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

    IF v_task.task_number = 1 OR v_prev_completed THEN
      v_status := 'assigned';
    ELSE
      v_status := 'locked';
    END IF;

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
    ON CONFLICT (internship_id, task_number) DO UPDATE
      SET task_id = EXCLUDED.task_id;

    SELECT (status = 'completed')
    INTO v_prev_completed
    FROM public.software_task_assignments
    WHERE internship_id = v_intern.id
      AND task_number = v_task.task_number;
  END LOOP;
END;
$$;

-- Backfill tasks 5 & 6 for existing active/completed software internships
DO $$
DECLARE
  v_row RECORD;
BEGIN
  FOR v_row IN SELECT id FROM public.internships WHERE program_type = 'software' LOOP
    PERFORM public.initialize_software_tasks_for_internship(v_row.id);
  END LOOP;
END $$;

-- 6. Strictly Admin-Only Evaluator Material Table (NEVER readable by candidates)
CREATE TABLE IF NOT EXISTS public.software_task_admin_materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_number INTEGER NOT NULL UNIQUE CHECK (task_number BETWEEN 1 AND 6),
  stage_title TEXT NOT NULL,
  model_answers JSONB NOT NULL DEFAULT '[]'::jsonb,
  reference_implementations JSONB NOT NULL DEFAULT '[]'::jsonb,
  hidden_test_cases JSONB NOT NULL DEFAULT '[]'::jsonb,
  scoring_guidelines TEXT[] NOT NULL DEFAULT '{}',
  interview_followup_questions TEXT[] NOT NULL DEFAULT '{}',
  plagiarism_red_flags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.software_task_admin_materials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Only admins access software task admin materials" ON public.software_task_admin_materials;
CREATE POLICY "Only admins access software task admin materials" ON public.software_task_admin_materials
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP TRIGGER IF EXISTS update_sw_task_admin_materials_updated_at ON public.software_task_admin_materials;
CREATE TRIGGER update_sw_task_admin_materials_updated_at
  BEFORE UPDATE ON public.software_task_admin_materials
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.software_task_admin_materials (
  task_number,
  stage_title,
  scoring_guidelines,
  interview_followup_questions,
  plagiarism_red_flags
) VALUES
(
  1,
  'TASK 01: LOGIC ARENA – PROGRAMMING CHALLENGES',
  ARRAY[
    'Full 40/40 Problem Solving only if Q1-Q7 pass sample & unseen boundary tests.',
    'Deduct Complexity marks if quadratic loops appear in Q3, Q5, or Q7.'
  ],
  ARRAY[
    'In Q6 (LRU + TTL), how do you prevent evicting a live entry when expired keys still remain?',
    'In Q5, why is freq[0] = 1 seeded before traversing the ledger array?'
  ],
  ARRAY[
    'Identical non-idiomatic variable names matching another candidate.',
    'Candidate cannot trace Q5 on [1, -1, 1] during live follow-up.'
  ]
),
(
  2,
  'TASK 02: BUG HUNTER – DEBUGGING CHALLENGE',
  ARRAY[
    'Verify Bug 04 reports BOTH integer division truncation AND caller list mutation.',
    'Verify Bug 05 converts list lookup to Hash Set for O(E + L) time.'
  ],
  ARRAY[
    'What happens when Java executes completedDays / totalDays with two integers?',
    'Why does if (taskNumber = 1) pass silently in untyped JS?'
  ],
  ARRAY[
    'Generic debugging commentary missing exact symbols (completedDays, normalized_seen, rubric).'
  ]
),
(
  3,
  'TASK 03: API & DATABASE INVESTIGATOR',
  ARRAY[
    'Check SQL-03 avoids 1:N join fan-out (pre-aggregate payouts vs submissions via CTEs).',
    'Verify API-01 removes reviewer_internal_note and API-02 returns 422/409 instead of raw SQL 500.'
  ],
  ARRAY[
    'How does joining two child tables directly distort SUM(amount_inr)?',
    'When do you choose 409 Conflict vs 422 Unprocessable Entity?'
  ],
  ARRAY[
    'SQL queries referencing wrong table names instead of sw_cohorts / payout_ledger.'
  ]
),
(
  4,
  'TASK 04: CODE DETECTIVE – SOFTWARE CODE REVIEW',
  ARRAY[
    'Require spotting fail-open JWT catch returning role: admin and forEach(async) race bug for >= 80 marks.'
  ],
  ARRAY[
    'Why does Array.prototype.forEach ignore async callbacks?',
    'Why is silent catch returning HTTP 200 hazardous in financial endpoints?'
  ],
  ARRAY[
    'Superficial formatting comments missing SQLi, hardcoded JWT secret, and IDOR.'
  ]
),
(
  5,
  'TASK 05: BUILD IT – MINI SOFTWARE PROJECT',
  ARRAY[
    'Test persistence across browser reloads and verify real form/server validation errors.'
  ],
  ARRAY[
    'Trace one write operation from React validation through API to PostgreSQL.',
    'How would you paginate this endpoint at 100k rows?'
  ],
  ARRAY[
    'Single initial commit dumping boilerplate template with missing DB persistence.'
  ]
),
(
  6,
  'TASK 06: INDUSTRY PROJECT – ADVANCED SOFTWARE DEVELOPMENT',
  ARRAY[
    'Test unauthorized cross-role API/URL access live; verify ER diagram & deployed app.'
  ],
  ARRAY[
    'Where is RBAC enforced if someone invokes your endpoint via curl directly?',
    'What breaks first under 10x traffic and how would you scale it?'
  ],
  ARRAY[
    'UI-only role hiding with mocked JSON arrays instead of real DB authorization.'
  ]
)
ON CONFLICT (task_number) DO UPDATE SET
  stage_title = EXCLUDED.stage_title,
  scoring_guidelines = EXCLUDED.scoring_guidelines,
  interview_followup_questions = EXCLUDED.interview_followup_questions,
  plagiarism_red_flags = EXCLUDED.plagiarism_red_flags;
