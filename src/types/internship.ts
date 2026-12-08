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
    stipendSummary: "Performance-based stipend opportunity ₹10,000–₹15,000",
    fteSummary: "Performance-based FTE conversion opportunity",
    disclaimer:
      "The ₹10,000–₹15,000 stipend opportunity and Full-Time Employment (FTE) conversion are performance-based and depend on verified milestone completion, evaluation, and admin approval.",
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
    subtitle: "6-Month Live Online Trainer-Led Engineering Track",
    feeInr: 4999,
    durationLabel: "6 Months",
    durationDays: 180,
    stipendSummary: "Performance-based stipend opportunity up to ₹20,000",
    fteSummary: "Performance-based FTE conversion opportunity",
    disclaimer:
      "Stipend (up to ₹20,000) and Full-Time Employment (FTE) conversion are strictly performance-based and awarded solely upon live attendance, assignment evaluation, verified project delivery, and admin approval.",
    highlights: [
      "6 months live online training with industry mentors",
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
