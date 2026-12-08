export type ProgramType = "hr" | "software";

export type Task3Option = "working_project" | "recruit_interviewers" | "client_onboarding";

export interface InternshipProgram {
  id: string;
  code: ProgramType;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  duration_label: string;
  duration_days: number;
  stipend_note: string;
  fte_note: string;
  deliverables: string[];
  curriculum: string[];
  course_id: string | null;
  is_active: boolean;
}

export interface InternshipPlan {
  id: string;
  program_id: string;
  plan_code: string;
  name: string;
  fee_inr: number;
  currency: string;
  duration_days: number;
  features: string[];
  is_active: boolean;
}

export interface TrainerRecord {
  id: string;
  user_id: string | null;
  full_name: string;
  email: string;
  phone: string | null;
  specialization: string;
  experience_years: number | null;
  bio: string | null;
  is_active: boolean;
}

export interface InternshipRecord {
  id: string;
  user_id: string;
  course_id: string;
  enrollment_id: string | null;
  plan_id: string | null;
  program_type: ProgramType | null;
  intern_code: string | null;
  trainer_id: string | null;
  batch_name: string | null;
  status: string;
  start_date: string | null;
  end_date: string | null;
  duration_months?: number | null;
  mentor_name: string | null;
  stipend_status: string;
  fte_status: string;
  completion_percentage: number;
  college: string | null;
  city: string | null;
  created_at: string;
  trainer?: TrainerRecord | null;
}

export interface InvoiceRecord {
  id: string;
  invoice_number: string;
  user_id: string;
  payment_id: string | null;
  enrollment_id: string | null;
  program_type: string | null;
  subtotal_inr: number;
  tax_inr: number;
  total_inr: number;
  status: string;
  line_items: Array<{ description: string; amount_inr: number; qty: number }>;
  billing_details: Record<string, string>;
  issued_at: string;
}

export interface HrTaskSubmission {
  id: string;
  internship_id: string;
  user_id: string;
  task_number: 1 | 2 | 3;
  title: string;
  status: "pending" | "in_progress" | "submitted" | "approved" | "rejected" | "changes_requested";
  target_count: number;
  approved_count: number;
  due_at: string | null;
  notes: string | null;
  proof_url: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  admin_notes: string | null;
}

export interface CandidateRecord {
  id: string;
  internship_id: string;
  hr_intern_id: string;
  task_number: 1 | 2;
  candidate_type: "paid_intern" | "paid_software_intern" | "paid_hr_intern" | "unpaid_or_software_intern";
  full_name: string;
  email: string;
  phone: string;
  program_interested: string;
  internship_category?: string | null;
  hr_reference_id?: string | null;
  hr_intern_name?: string | null;
  application_date?: string | null;
  recruitment_status?: string | null;
  selection_status?: string | null;
  onboarding_status?: string | null;
  payment_reference: string | null;
  payment_amount_inr: number | null;
  proof_url: string | null;
  notes: string | null;
  verification_status: "submitted" | "verified" | "onboarded" | "rejected";
  verified_at: string | null;
  admin_notes: string | null;
  created_at: string;
}

export interface Task3Selection {
  id: string;
  internship_id: string;
  user_id: string;
  selected_option: Task3Option;
  status: "selected" | "submitted" | "approved" | "rejected";
  locked: boolean;
  admin_notes: string | null;
  selected_at: string;
}

export interface InternshipProject {
  id: string;
  internship_id: string;
  user_id: string;
  program_type: ProgramType;
  title: string;
  description: string;
  tech_stack: string[];
  repo_url: string | null;
  live_url: string | null;
  doc_url: string | null;
  verification_status: "submitted" | "under_review" | "verified" | "rejected";
  score: number | null;
  verified_at: string | null;
  admin_feedback: string | null;
  submitted_at: string;
}

export interface InterviewerRecord {
  id: string;
  internship_id: string;
  hr_intern_id: string;
  full_name: string;
  email: string;
  phone: string;
  company: string;
  designation: string;
  domain: string;
  experience_years: number | null;
  availability?: string | null;
  linkedin_url: string | null;
  verification_status: "pending" | "verified" | "rejected";
  verified_at: string | null;
  admin_notes: string | null;
  created_at: string;
}

export interface ClientRecord {
  id: string;
  internship_id: string;
  hr_intern_id: string;
  company_name: string;
  contact_person: string;
  email: string;
  phone: string;
  industry: string | null;
  service_scope: string;
  deal_value_inr: number | null;
  meeting_details?: string | null;
  agreement_url: string | null;
  onboarding_status: "submitted" | "verified" | "onboarded" | "rejected";
  verified_at: string | null;
  admin_notes: string | null;
  created_at: string;
}

export interface TrainingSession {
  id: string;
  program_code: ProgramType;
  trainer_id: string | null;
  batch_name: string | null;
  title: string;
  description: string | null;
  module_name: string | null;
  session_date: string;
  duration_minutes: number;
  meeting_link: string;
  recording_url: string | null;
  materials_url: string | null;
  status: "scheduled" | "live" | "completed" | "cancelled";
  trainer?: TrainerRecord | null;
}

export interface SessionAttendance {
  id: string;
  session_id: string;
  user_id: string;
  internship_id: string | null;
  status: "present" | "absent" | "late";
  remarks: string | null;
  marked_at: string;
}

export interface AssignmentRecord {
  id: string;
  program_code: ProgramType;
  trainer_id: string | null;
  batch_name: string | null;
  week_number: number;
  title: string;
  description: string;
  materials_url: string | null;
  max_score: number;
  due_date: string | null;
  is_active: boolean;
}

export interface AssignmentSubmission {
  id: string;
  assignment_id: string;
  user_id: string;
  internship_id: string | null;
  repo_url: string | null;
  submission_url: string | null;
  notes: string | null;
  status: "submitted" | "graded" | "needs_revision";
  score: number | null;
  feedback: string | null;
  submitted_at: string;
  graded_at: string | null;
}

export interface InternDocument {
  id: string;
  user_id: string;
  internship_id: string | null;
  doc_type: "offer_letter" | "id_card" | "invoice" | "certificate";
  doc_number: string;
  title: string;
  status: "active" | "revoked";
  metadata: Record<string, unknown>;
  issued_at: string;
}

export interface EmailLogRecord {
  id: string;
  user_id: string | null;
  recipient_email: string;
  recipient_name: string | null;
  template: string;
  subject: string;
  status: string;
  provider: string | null;
  error_message: string | null;
  created_at: string;
}

export interface SyncLogRecord {
  id: string;
  sync_target: string;
  entity_type: string;
  records_synced: number;
  status: string;
  error_message: string | null;
  created_at: string;
}

export interface AuditLogRecord {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  new_data: Record<string, unknown> | null;
  created_at: string;
}

export type SoftwareTaskNumber = 1 | 2 | 3 | 4 | 5 | 6;

export type SoftwareTaskDifficulty = "Beginner" | "Intermediate" | "Advanced" | "Expert";

export type SoftwareTaskAssignmentStatus =
  | "locked"
  | "assigned"
  | "in_progress"
  | "submitted"
  | "revision_requested"
  | "completed";

export type SoftwareTaskSubmissionStatus =
  | "submitted"
  | "under_review"
  | "approved"
  | "revision_requested";

export type SoftwareTaskEvaluationDecision = "approved" | "revision_requested";

export interface SoftwareTaskSupportingFile {
  name: string;
  path: string;
  size: number;
  mime_type: string;
  uploaded_at?: string;
}

export interface SoftwareProgrammingChallenge {
  id: string;
  number: number;
  title: string;
  tier: "Beginner" | "Intermediate" | "Advanced";
  problem_statement: string;
  input_spec: string;
  output_spec: string;
  constraints: string[];
  sample_cases: { input: string; output: string; explanation: string }[];
  expected_time_complexity: string;
  expected_space_complexity: string;
  evaluation_focus: string;
  supported_languages: string[];
}

export interface SoftwareDebuggingExercise {
  id: string;
  number: number;
  title: string;
  bug_category: "Syntax Error" | "Runtime Error" | "Logical Error" | "Incorrect Output" | "Performance Issue";
  language: string;
  symptom: string;
  buggy_code: string;
  sample_input: string;
  expected_behavior: string;
  required_report_sections: string[];
}

export interface SoftwareApiDbAssessment {
  sample_tables: {
    table_name: string;
    columns: string[];
    sample_rows: string[][];
  }[];
  api_scenarios: {
    id: string;
    method: "GET" | "POST" | "PUT" | "DELETE";
    endpoint: string;
    request_payload?: string;
    observed_status: number;
    observed_response: string;
    expected_status: number;
    expected_behavior: string;
    investigation_prompt: string;
  }[];
  sql_tasks: {
    id: string;
    title: string;
    topic: string;
    prompt: string;
    expected_columns: string[];
    expected_sample_output: string;
  }[];
}

export interface SoftwareCodeReviewAssessment {
  codebase_title: string;
  stack: string;
  review_focus_areas: string[];
  source_files: {
    filename: string;
    language: string;
    code: string;
  }[];
  required_report_sections: string[];
}

export interface SoftwareProjectStageAssessment {
  stage_type: "mini_project" | "industry_project";
  suggested_duration: string;
  project_domains: {
    name: string;
    summary: string;
    key_modules: string[];
  }[];
  milestone_plan: string[];
}

export interface SoftwareTaskAssessmentPayload {
  stage_label: string;
  is_project_stage: boolean;
  supported_languages?: string[];
  challenges?: SoftwareProgrammingChallenge[];
  debugging_exercises?: SoftwareDebuggingExercise[];
  api_db_assessment?: SoftwareApiDbAssessment;
  code_review?: SoftwareCodeReviewAssessment;
  project_stage?: SoftwareProjectStageAssessment;
}

export interface SoftwareTaskRubricItem {
  criterion: string;
  max_marks: number;
  focus: string;
}

export interface SoftwareTaskAdminMaterial {
  id?: string;
  task_number: SoftwareTaskNumber;
  stage_title: string;
  model_answers: { title: string; summary: string; details: string[] }[];
  reference_implementations: { title: string; language: string; code: string }[];
  hidden_test_cases: { target: string; input: string; expected_output: string; edge_case_reason: string }[];
  scoring_guidelines: string[];
  interview_followup_questions: string[];
  plagiarism_red_flags: string[];
}

export interface SoftwareTask {
  id: string;
  task_number: SoftwareTaskNumber;
  slug: string;
  title: string;
  difficulty: SoftwareTaskDifficulty;
  introduction?: string;
  description: string;
  problem_statement: string;
  objectives: string[];
  functional_requirements: string[];
  technical_requirements: string[];
  technologies: string[];
  instructions: string[];
  expected_deliverables: string[];
  expected_output: string;
  submission_guidelines: string[];
  deadline_note?: string;
  common_mistakes?: string[];
  plagiarism_guidelines?: string[];
  rubric_breakdown?: SoftwareTaskRubricItem[];
  assessment_payload?: SoftwareTaskAssessmentPayload | null;
  default_duration_days: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface SoftwareTaskAssignment {
  id: string;
  internship_id: string;
  user_id: string;
  task_id: string;
  task_number: SoftwareTaskNumber;
  deadline: string | null;
  status: SoftwareTaskAssignmentStatus;
  assigned_by: string | null;
  assigned_at: string;
  completed_at: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface SoftwareTaskSubmission {
  id: string;
  assignment_id: string;
  internship_id: string;
  user_id: string;
  task_id: string;
  task_number: SoftwareTaskNumber;
  github_repo_url: string;
  live_deployment_url: string | null;
  project_description: string;
  technical_doc_url: string | null;
  additional_comments: string | null;
  supporting_files: SoftwareTaskSupportingFile[];
  status: SoftwareTaskSubmissionStatus;
  submitted_at: string;
  updated_at: string;
}

export interface SoftwareTaskEvaluation {
  id: string;
  submission_id: string;
  assignment_id: string;
  internship_id: string;
  user_id: string;
  task_number: SoftwareTaskNumber;
  functionality_score: number;
  code_quality_score: number;
  ui_ux_score: number;
  problem_solving_score: number;
  db_api_score: number;
  documentation_score: number;
  total_marks: number;
  decision: SoftwareTaskEvaluationDecision;
  technical_feedback: string;
  is_published: boolean;
  published_at: string | null;
  evaluated_by: string | null;
  evaluated_at: string;
}

export const SOFTWARE_EVALUATION_RUBRIC = [
  { key: "functionality_score", label: "Functionality", maxMarks: 25, description: "Core requirements, edge cases & end-to-end working flow" },
  { key: "code_quality_score", label: "Code Quality", maxMarks: 20, description: "Clean architecture, modularity, TypeScript safety & naming" },
  { key: "ui_ux_score", label: "UI/UX", maxMarks: 15, description: "Responsive layout, accessibility, visual polish & states" },
  { key: "problem_solving_score", label: "Problem Solving", maxMarks: 15, description: "Validation logic, state management & algorithm clarity" },
  { key: "db_api_score", label: "Database / API Integration", maxMarks: 15, description: "Normalized schema, RLS/auth security & clean API mutations" },
  { key: "documentation_score", label: "Documentation", maxMarks: 10, description: "README, setup steps, architecture & technical notes" },
] as const;

export type HrAssignedProjectStatus =
  | "assigned"
  | "in_progress"
  | "submitted"
  | "under_review"
  | "revision_requested"
  | "approved"
  | "rejected"
  | "overdue"
  | "cancelled";

export interface TechnicalRequirementsSpec {
  languages?: string[];
  frameworks?: string[];
  databases?: string[];
  tools?: string[];
  apis?: string[];
  specifications?: string;
}

export interface HrAssignedProject {
  id: string;
  project_code?: string | null;
  intern_code: string;
  internship_id: string | null;
  software_intern_id: string | null;
  assigned_by_hr_id: string | null;
  hr_reference_code: string | null;
  assigned_by_name: string | null;
  project_title: string;
  project_category?: string | null;
  project_description: string;
  project_objectives?: string[];
  problem_statement?: string | null;
  requirements: string[];
  functional_requirements?: string[];
  technical_requirements?: TechnicalRequirementsSpec | null;
  technologies: string[];
  deliverables?: string[];
  submission_instructions?: string | null;
  additional_instructions?: string | null;
  difficulty?: "Beginner" | "Intermediate" | "Advanced" | string | null;
  expected_duration?: string | null;
  expected_completion_date?: string | null;
  reference_links?: string[];
  resource_url: string | null;
  deadline: string;
  status: HrAssignedProjectStatus;
  is_draft?: boolean;
  allow_resubmission?: boolean;
  candidate_name_snapshot?: string | null;
  candidate_email_snapshot?: string | null;
  revision_instructions?: string | null;
  submission_github_url: string | null;
  submission_live_url: string | null;
  submission_doc_url: string | null;
  submission_notes: string | null;
  supporting_files: SoftwareTaskSupportingFile[];
  submitted_at: string | null;
  hr_feedback: string | null;
  reviewed_at: string | null;
  assigned_at: string;
  created_at?: string;
  updated_at?: string;
}

export interface HrProjectAttachment {
  id: string;
  assigned_project_id: string;
  file_name: string;
  storage_path: string;
  file_type: string;
  file_size: number;
  uploaded_by: string | null;
  created_at: string;
}

export interface HrProjectSubmissionRecord {
  id: string;
  assigned_project_id: string;
  software_intern_id: string;
  github_url: string;
  deployment_url: string | null;
  project_description: string;
  documentation_path: string | null;
  documentation_name: string | null;
  screenshots: SoftwareTaskSupportingFile[];
  demonstration_video_path: string | null;
  demonstration_video_name: string | null;
  additional_attachments: SoftwareTaskSupportingFile[];
  submission_notes: string | null;
  submission_status: "draft" | "submitted" | "under_review" | "revision_requested" | "approved" | "rejected";
  submitted_at: string | null;
  updated_at: string;
}

export interface HrProjectReviewRecord {
  id: string;
  assigned_project_id: string;
  submission_id: string | null;
  reviewed_by: string | null;
  reviewer_name: string | null;
  review_status: "pending" | "under_review" | "approved" | "rejected" | "revision_requested";
  feedback: string;
  revision_instructions: string | null;
  allow_resubmission: boolean;
  reviewed_at: string;
  created_at: string;
}

export interface HrProjectHistoryRecord {
  id: string;
  assigned_project_id: string;
  changed_by: string | null;
  changed_by_name: string | null;
  change_type: string;
  previous_values: Record<string, unknown>;
  new_values: Record<string, unknown>;
  created_at: string;
}

export interface SoftwareInternLookupResult {
  internship_id: string;
  user_id: string;
  intern_code: string;
  full_name: string;
  email: string | null;
  qualification: string | null;
  batch_name: string | null;
  status: string;
  start_date: string | null;
  end_date: string | null;
  duration_months: number | null;
}

export interface ProgramCatalogSpec {
  code: ProgramType;
  planCode: string;
  title: string;
  subtitle: string;
  feeInr: number;
  durationLabel: string;
  durationDays: number;
  stipendSummary: string;
  fteSummary: string;
  disclaimer: string;
  highlights: string[];
  deliverables: string[];
}

export const INTERNSHIP_CATALOG: Record<ProgramType, ProgramCatalogSpec> = {
  hr: {
    code: "hr",
    planCode: "HR-30D",
    title: "HR Internship Program",
    subtitle: "1–6 Month Practical HR & Talent Acquisition Track",
    feeInr: 299,
    durationLabel: "1–6 Months",
    durationDays: 30,
    stipendSummary: "Performance-based stipend opportunity ₹20,000–₹25,000",
    fteSummary: "Performance-based FTE conversion opportunity",
    disclaimer:
      "The ₹20,000–₹25,000 stipend opportunity and Full-Time Employment (FTE) conversion are performance-based and depend on verified milestone completion, evaluation, and admin approval.",
    highlights: [
      "Structured HR training & onboarding orientation",
      "Recruitment fundamentals & sourcing workflows",
      "Candidate screening & duplicate-safe verification",
      "Talent acquisition & pipeline tracking",
      "Practical HR exposure with 4 tracked task milestones",
    ],
    deliverables: ["Official Offer Letter", "Digital Intern ID Card", "Verified Completion Certificate"],
  },
  software: {
    code: "software",
    planCode: "SW-6M",
    title: "Software Internship Program",
    subtitle: "1–6 Month Live Online Trainer-Led Engineering Track",
    feeInr: 4999,
    durationLabel: "1–6 Months",
    durationDays: 180,
    stipendSummary: "Performance-based stipend opportunity up to ₹20,000",
    fteSummary: "Performance-based FTE conversion opportunity",
    disclaimer:
      "Stipend (up to ₹20,000) and Full-Time Employment (FTE) conversion are strictly performance-based and awarded solely upon live attendance, assignment evaluation, verified project delivery, and admin approval.",
    highlights: [
      "1–6 months flexible live online training with industry mentors",
      "Trainer-led interactive sessions & meeting links",
      "Curated learning materials & code repositories",
      "Practical weekly assignments with grading & feedback",
      "Project-based learning & capstone evaluation (zero HR recruitment tasks)",
    ],
    deliverables: ["Official Offer Letter", "Digital Intern ID Card", "Verified Completion Certificate"],
  },
};

export interface SoftwareCourseOption {
  id: string;
  label: string;
  skills: string;
  duration: string;
}

export const SOFTWARE_INTERNSHIP_COURSES: SoftwareCourseOption[] = [
  { id: "java-fullstack", label: "Java Full Stack Developer", skills: "Java, Spring Boot, React, MySQL", duration: "6 Months" },
  { id: "python-aiml", label: "Python & AI/ML", skills: "Python, TensorFlow, Machine Learning", duration: "6 Months" },
  { id: "mern-fullstack", label: "MERN Full Stack Developer", skills: "MongoDB, Express.js, React, Node.js", duration: "6 Months" },
  { id: "software-testing-qa", label: "Software Testing & QA Automation", skills: "Selenium, Cypress, API Testing, JUnit", duration: "6 Months" },
  { id: "salesforce-crm", label: "Salesforce CRM & Developer", skills: "Salesforce Admin, Apex, Lightning Web Components, Flow", duration: "6 Months" },
  { id: "data-analytics", label: "Data Analytics", skills: "SQL, Python, Tableau, Power BI", duration: "6 Months" },
  { id: "cloud-devops", label: "Cloud & DevOps", skills: "AWS, Docker, CI/CD", duration: "6 Months" },
  { id: "cyber-security", label: "Cyber Security", skills: "Vulnerability Assessment, Pentesting", duration: "6 Months" },
  { id: "mobile-app-dev", label: "Mobile App Development", skills: "Android, iOS, React Native", duration: "6 Months" },
  { id: "accounting-tally", label: "Accounting & Tally GST", skills: "TallyPrime, GST Filing, Financial Reporting, Excel", duration: "3 Months" },
  { id: "digital-marketing", label: "Digital Marketing", skills: "SEO, Google Ads, Social Media", duration: "3 Months" },
  { id: "ui-ux-design", label: "UI/UX Design", skills: "Figma, Adobe XD, Prototyping", duration: "2 Months" },
  { id: "nursing-clinical", label: "Nursing Clinical", skills: "Patient Care, ICU, Emergency Care", duration: "6 Months" },
  { id: "content-writing", label: "Content Writing", skills: "Blog Writing, SEO Content, Copywriting", duration: "1 Month" },
];

export const STUDENT_PROJECT_PRICE_OPTIONS = [4000, 6000, 9000] as const;
export type StudentProjectPrice = 3000 | (typeof STUDENT_PROJECT_PRICE_OPTIONS)[number];
export type StudentProjectPaymentStatus =
  | "awaiting_payment"
  | "payment_submitted"
  | "payment_rejected"
  | "awaiting_advance"
  | "advance_submitted"
  | "advance_paid"
  | "awaiting_balance"
  | "balance_submitted"
  | "fully_paid";
export type StudentProjectCategory = "college_student" | "individual_client" | "company";
export type StudentProjectPaymentStage = "full" | "advance" | "balance";
export type StudentProjectWorkStatus = "not_started" | "in_progress" | "under_review" | "completed";

export interface HrStudentProject {
  id: string;
  project_code: string;
  internship_id: string | null;
  hr_intern_id: string | null;
  hr_reference_id: string | null;
  hr_intern_name: string | null;
  hr_contact_email?: string | null;
  project_category?: StudentProjectCategory;
  project_portal_account_id?: string | null;
  project_portal_user_id?: string | null;
  contact_name?: string | null;
  contact_email?: string | null;
  mobile?: string | null;
  address?: string | null;
  requirements?: string | null;
  student_name: string;
  college: string;
  year: string;
  project_title: string;
  project_description: string;
  wishes?: string | null;
  duration_days?: number;
  student_user_id?: string | null;
  amount_inr: number;
  advance_amount_inr: number;
  balance_amount_inr: number;
  payment_status: StudentProjectPaymentStatus;
  advance_payment_id: string | null;
  advance_proof_url: string | null;
  advance_proof_name: string | null;
  advance_paid_at: string | null;
  balance_payment_id: string | null;
  balance_proof_url: string | null;
  balance_proof_name: string | null;
  balance_paid_at: string | null;
  payment_proof_url?: string | null;
  payment_proof_name?: string | null;
  payment_order_id?: string | null;
  payment_order_stage?: StudentProjectPaymentStage | null;
  payment_reference?: string | null;
  payment_paid_at?: string | null;
  payment_rejected_stage?: StudentProjectPaymentStage | null;
  payment_rejection_note?: string | null;
  payment_submitted_at?: string | null;
  payment_verified_at?: string | null;
  payment_verified_by?: string | null;
  assigned_software_intern_ref?: string | null;
  advance_order_id?: string | null;
  advance_proof_submitted_at?: string | null;
  advance_verified_at?: string | null;
  advance_verified_by?: string | null;
  balance_order_id?: string | null;
  balance_proof_submitted_at?: string | null;
  balance_verified_at?: string | null;
  balance_verified_by?: string | null;
  work_status?: StudentProjectWorkStatus;
  work_status_note?: string | null;
  work_status_updated_at?: string | null;
  created_at: string;
  updated_at: string;
}
export type InternProofKey = "aadhaar_proof" | "resume" | "passport_photo" | "pan_card";

export interface InternEnrollmentDocumentsRecord {
  id: string;
  user_id: string;
  internship_id: string | null;
  program_type: ProgramType;
  full_name: string | null;
  email: string | null;
  mobile: string | null;
  qualification: string | null;
  college: string | null;
  city: string | null;
  blood_group: string | null;
  address: string | null;
  course_specialization: string | null;
  aadhaar_proof_path: string | null;
  aadhaar_proof_name: string | null;
  resume_path: string | null;
  resume_name: string | null;
  passport_photo_path: string | null;
  passport_photo_name: string | null;
  pan_card_path: string | null;
  pan_card_name: string | null;
  submitted_at: string;
  updated_at: string;
}
