export interface CareerRole {
  id: string;
  slug: string;
  title: string;
  company: string;
  location: string;
  salary_display: string;
  experience_display: string;
  category: string;
  job_type: string;
  skills: string[];
  description: string;
  requires_coding: boolean;
  mcq_count: number;
  mcq_time_minutes: number;
  coding_count: number;
  coding_time_minutes: number;
  fresher_fee_inr: number;
  experienced_fee_inr: number;
  applicants_count: number;
  is_hot: boolean;
  is_active: boolean;
  sort_order: number;
}

export interface CareerApplication {
  id: string;
  application_code: string;
  user_id: string;
  career_role_id: string;
  full_name: string;
  email: string;
  mobile: string;
  experience_level: 'fresher' | 'experienced';
  years_of_experience: number;
  highest_qualification: string;
  college_or_company: string | null;
  city: string | null;
  skills: string[];
  resume_path: string | null;
  cover_note: string | null;
  current_step: number;
  overall_status: string;
  mcq_score: number | null;
  mcq_max_score: number | null;
  mcq_passed: boolean | null;
  coding_score: number | null;
  coding_max_score: number | null;
  coding_passed: boolean | null;
  disqualification_reason: string | null;
  disqualified_stage: string | null;
  disqualified_at: string | null;
  rejected_at?: string | null;
  fee_amount_inr: number;
  payment_status: string;
  created_at: string;
  updated_at: string;
  career_roles?: CareerRole | null;
}

export interface CareerHRInterview {
  id: string;
  application_id: string;
  user_id: string;
  interview_mode: 'zoom' | 'in_office';
  preferred_slot_1: string | null;
  preferred_slot_2: string | null;
  candidate_notes: string | null;
  scheduled_at: string | null;
  meeting_url: string | null;
  office_address: string;
  hr_notes: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export const FALLBACK_CAREER_ROLES: CareerRole[] = [
  {
    id: 'fallback-java-fs',
    slug: 'java-full-stack-developer',
    title: 'Java Full Stack Developer',
    company: 'AADHYRA INNOVATIONS',
    location: 'Bangalore / Hybrid',
    salary_display: '₹4.5 - 12 LPA',
    experience_display: '0-2 Years',
    category: 'IT',
    job_type: 'Full-time',
    skills: ['Java', 'Spring Boot', 'React', 'REST API', 'SQL', 'Git'],
    description:
      "Develop and maintain full-stack web applications using Java, Spring Boot, SQL databases and modern frontend technologies. Work with the development team to build reliable APIs, implement user-facing features, troubleshoot issues and deliver maintainable software.\n\nKey responsibilities:\n• Develop backend services using Java and Spring Boot.\n• Build and maintain REST APIs.\n• Implement frontend features using React or the project's approved frontend technology.\n• Design and query relational databases.\n• Write readable, maintainable code and participate in code reviews.",
    requires_coding: true,
    mcq_count: 15,
    mcq_time_minutes: 20,
    coding_count: 2,
    coding_time_minutes: 45,
    fresher_fee_inr: 300,
    experienced_fee_inr: 700,
    applicants_count: 15,
    is_hot: false,
    is_active: true,
    sort_order: 1,
  },
  {
    id: 'fallback-python-fs',
    slug: 'python-full-stack-developer',
    title: 'Python Full Stack Developer',
    company: 'AADHYRA INNOVATIONS',
    location: 'Bangalore / Hybrid',
    salary_display: '₹4.5 - 12 LPA',
    experience_display: '0-2 Years',
    category: 'IT',
    job_type: 'Full-time',
    skills: ['Python', 'Django', 'FastAPI', 'React', 'REST API', 'SQL'],
    description:
      'Develop full-stack applications using Python-based backend technologies, REST APIs, relational databases and modern frontend technologies. Contribute to application design, implementation, testing and maintenance.',
    requires_coding: true,
    mcq_count: 15,
    mcq_time_minutes: 20,
    coding_count: 2,
    coding_time_minutes: 45,
    fresher_fee_inr: 300,
    experienced_fee_inr: 700,
    applicants_count: 12,
    is_hot: false,
    is_active: true,
    sort_order: 2,
  },
  {
    id: 'fallback-ai-dev',
    slug: 'artificial-intelligence-developer',
    title: 'Artificial Intelligence Developer',
    company: 'AADHYRA INNOVATIONS',
    location: 'Bangalore / Remote',
    salary_display: '₹6 - 12 LPA',
    experience_display: '0-3 Years',
    category: 'IT',
    job_type: 'Full-time',
    skills: ['Python', 'Machine Learning', 'LLMs', 'NLP', 'AI APIs', 'Model Evaluation'],
    description:
      'Develop and integrate AI-powered features into software applications. Work with Python, machine learning concepts, AI APIs and language-model-based systems to build useful, reliable and testable solutions.',
    requires_coding: true,
    mcq_count: 15,
    mcq_time_minutes: 20,
    coding_count: 2,
    coding_time_minutes: 45,
    fresher_fee_inr: 300,
    experienced_fee_inr: 700,
    applicants_count: 17,
    is_hot: false,
    is_active: true,
    sort_order: 3,
  },
  {
    id: 'fallback-ds-dev',
    slug: 'data-science-developer',
    title: 'Data Science Developer',
    company: 'AADHYRA INNOVATIONS',
    location: 'Bangalore / Hybrid',
    salary_display: '₹5.5 - 11 LPA',
    experience_display: '0-3 Years',
    category: 'Data Science',
    job_type: 'Full-time',
    skills: ['Python', 'Pandas', 'NumPy', 'Statistics', 'Machine Learning', 'Scikit-learn'],
    description:
      'Analyze datasets and develop data science solutions to support business decisions. Perform data cleaning, exploratory analysis, feature engineering, model development and evaluation.',
    requires_coding: true,
    mcq_count: 15,
    mcq_time_minutes: 20,
    coding_count: 2,
    coding_time_minutes: 45,
    fresher_fee_inr: 300,
    experienced_fee_inr: 700,
    applicants_count: 11,
    is_hot: false,
    is_active: true,
    sort_order: 4,
  },
  {
    id: 'fallback-data-analyst',
    slug: 'data-analyst',
    title: 'Data Analyst',
    company: 'AADHYRA INNOVATIONS',
    location: 'Bangalore / Hybrid',
    salary_display: '₹4 - 8 LPA',
    experience_display: '0-2 Years',
    category: 'Data Science',
    job_type: 'Full-time',
    skills: ['SQL', 'Excel', 'Power BI', 'Data Visualization', 'Statistics', 'Python'],
    description:
      'Analyze business data, prepare reports and dashboards, monitor key performance indicators and communicate actionable insights to support business decisions.',
    requires_coding: true,
    mcq_count: 15,
    mcq_time_minutes: 20,
    coding_count: 2,
    coding_time_minutes: 45,
    fresher_fee_inr: 300,
    experienced_fee_inr: 700,
    applicants_count: 10,
    is_hot: false,
    is_active: true,
    sort_order: 5,
  },
  {
    id: 'fallback-embedded',
    slug: 'embedded-systems-developer',
    title: 'Embedded Systems Developer',
    company: 'AADHYRA INNOVATIONS',
    location: 'Bangalore',
    salary_display: '₹4.5 - 8.5 LPA',
    experience_display: '0-2 Years',
    category: 'IT',
    job_type: 'Full-time',
    skills: ['Embedded C/C++', 'Microcontrollers', 'Firmware', 'UART', 'SPI', 'I2C'],
    description:
      'Develop and test embedded software and firmware for microcontroller-based systems using low-level programming, hardware interfaces and communication protocols.',
    requires_coding: true,
    mcq_count: 15,
    mcq_time_minutes: 20,
    coding_count: 2,
    coding_time_minutes: 45,
    fresher_fee_inr: 300,
    experienced_fee_inr: 700,
    applicants_count: 13,
    is_hot: false,
    is_active: true,
    sort_order: 6,
  },
  {
    id: 'fallback-java-trainer',
    slug: 'java-full-stack-trainer',
    title: 'Java Full Stack Trainer',
    company: 'AADHYRA INNOVATIONS',
    location: 'Bangalore',
    salary_display: '₹4-8 LPA',
    experience_display: '1-3 Years',
    category: 'IT',
    job_type: 'Full-time',
    skills: ['Java', 'Spring Boot', 'React', 'Teaching'],
    description:
      'Train students on Java Full Stack Development. Create course content, conduct live sessions, and mentor students through projects and internships.',
    requires_coding: true,
    mcq_count: 15,
    mcq_time_minutes: 20,
    coding_count: 2,
    coding_time_minutes: 45,
    fresher_fee_inr: 300,
    experienced_fee_inr: 700,
    applicants_count: 85,
    is_hot: true,
    is_active: true,
    sort_order: 7,
  },
  {
    id: 'fallback-python-trainer',
    slug: 'python-ai-trainer',
    title: 'Python & AI Trainer',
    company: 'AADHYRA INNOVATIONS',
    location: 'Bangalore',
    salary_display: '₹5-10 LPA',
    experience_display: '1-3 Years',
    category: 'IT',
    job_type: 'Full-time',
    skills: ['Python', 'TensorFlow', 'ML', 'Teaching'],
    description:
      'Teach Python, AI/ML concepts to students. Design curriculum, build projects, and guide students through real-world applications.',
    requires_coding: true,
    mcq_count: 15,
    mcq_time_minutes: 20,
    coding_count: 2,
    coding_time_minutes: 45,
    fresher_fee_inr: 300,
    experienced_fee_inr: 700,
    applicants_count: 62,
    is_hot: true,
    is_active: true,
    sort_order: 8,
  },
  {
    id: 'fallback-hr-coord',
    slug: 'hr-training-coordinator',
    title: 'HR Training Coordinator',
    company: 'AADHYRA INNOVATIONS',
    location: 'Bangalore',
    salary_display: '₹3-5 LPA',
    experience_display: '0-2 Years',
    category: 'HR',
    job_type: 'Full-time',
    skills: ['Recruitment', 'Training', 'HRMS', 'Communication'],
    description:
      'Coordinate HR training programs, manage student batches, handle placement coordination and employer relations.',
    requires_coding: false,
    mcq_count: 15,
    mcq_time_minutes: 20,
    coding_count: 1,
    coding_time_minutes: 30,
    fresher_fee_inr: 300,
    experienced_fee_inr: 700,
    applicants_count: 120,
    is_hot: false,
    is_active: true,
    sort_order: 9,
  },
  {
    id: 'fallback-dm-exec',
    slug: 'digital-marketing-executive',
    title: 'Digital Marketing Executive',
    company: 'AADHYRA INNOVATIONS',
    location: 'Bangalore',
    salary_display: '₹3.5-6 LPA',
    experience_display: '0-2 Years',
    category: 'Digital Marketing',
    job_type: 'Full-time',
    skills: ['SEO', 'Google Ads', 'Social Media', 'Content'],
    description:
      "Manage Aadhyra Innovations's digital presence. Run campaigns, manage social media, create content, and drive student enrollments.",
    requires_coding: false,
    mcq_count: 15,
    mcq_time_minutes: 20,
    coding_count: 1,
    coding_time_minutes: 30,
    fresher_fee_inr: 300,
    experienced_fee_inr: 700,
    applicants_count: 145,
    is_hot: true,
    is_active: true,
    sort_order: 10,
  },
  {
    id: 'fallback-graphic-designer',
    slug: 'graphic-designer',
    title: 'Graphic Designer',
    company: 'AADHYRA INNOVATIONS',
    location: 'Bangalore',
    salary_display: '₹3-5 LPA',
    experience_display: '0-2 Years',
    category: 'Graphic Design',
    job_type: 'Full-time',
    skills: ['Photoshop', 'Illustrator', 'Figma', 'Canva'],
    description:
      'Create marketing creatives, course thumbnails, social media posts, and branding materials for Aadhyra Innovations.',
    requires_coding: false,
    mcq_count: 15,
    mcq_time_minutes: 20,
    coding_count: 1,
    coding_time_minutes: 30,
    fresher_fee_inr: 300,
    experienced_fee_inr: 700,
    applicants_count: 95,
    is_hot: false,
    is_active: true,
    sort_order: 11,
  },
  {
    id: 'fallback-nursing-faculty',
    slug: 'nursing-faculty',
    title: 'Nursing Faculty',
    company: 'AADHYRA HEALTH CONNECT',
    location: 'Bangalore',
    salary_display: '₹4-7 LPA',
    experience_display: '2-5 Years',
    category: 'Nursing',
    job_type: 'Full-time',
    skills: ['Clinical Training', 'ICU', 'Patient Care', 'Teaching'],
    description:
      'Teach nursing students clinical procedures, hospital management, and patient care. Conduct practical sessions.',
    requires_coding: false,
    mcq_count: 15,
    mcq_time_minutes: 20,
    coding_count: 1,
    coding_time_minutes: 30,
    fresher_fee_inr: 300,
    experienced_fee_inr: 700,
    applicants_count: 45,
    is_hot: false,
    is_active: true,
    sort_order: 12,
  },
  {
    id: 'fallback-content-creator',
    slug: 'content-creator-curriculum-designer',
    title: 'Content Creator & Curriculum Designer',
    company: 'AADHYRA INNOVATIONS',
    location: 'Work From Home',
    salary_display: '₹2.5-4 LPA',
    experience_display: '0-1 Years',
    category: 'Digital Marketing',
    job_type: 'Full-time',
    skills: ['Content Writing', 'Curriculum Design', 'Video Script', 'Research'],
    description:
      'Create course content, write scripts for training videos, design curriculum for new programs.',
    requires_coding: false,
    mcq_count: 15,
    mcq_time_minutes: 20,
    coding_count: 1,
    coding_time_minutes: 30,
    fresher_fee_inr: 300,
    experienced_fee_inr: 700,
    applicants_count: 210,
    is_hot: false,
    is_active: true,
    sort_order: 13,
  },
  {
    id: 'fallback-student-success',
    slug: 'student-success-manager',
    title: 'Student Success Manager',
    company: 'AADHYRA INNOVATIONS',
    location: 'Bangalore',
    salary_display: '₹3-5 LPA',
    experience_display: '0-2 Years',
    category: 'HR',
    job_type: 'Full-time',
    skills: ['Communication', 'CRM', 'Counseling', 'Follow-up'],
    description:
      'Guide enrolled students through their learning journey. Handle queries, track progress, and ensure completion.',
    requires_coding: false,
    mcq_count: 15,
    mcq_time_minutes: 20,
    coding_count: 1,
    coding_time_minutes: 30,
    fresher_fee_inr: 300,
    experienced_fee_inr: 700,
    applicants_count: 175,
    is_hot: false,
    is_active: true,
    sort_order: 14,
  },
  {
    id: 'fallback-bd-exec',
    slug: 'business-development-executive',
    title: 'Business Development Executive',
    company: 'AADHYRA INNOVATIONS',
    location: 'Bangalore / Hybrid',
    salary_display: '₹3-6 LPA + Incentives',
    experience_display: '0-2 Years',
    category: 'Business',
    job_type: 'Full-time',
    skills: ['Sales', 'Lead Generation', 'Communication', 'CRM'],
    description:
      'Drive business growth through client acquisition, lead generation, and partnership development. Attractive incentives on target achievement. Hybrid work mode available.',
    requires_coding: false,
    mcq_count: 15,
    mcq_time_minutes: 20,
    coding_count: 1,
    coding_time_minutes: 30,
    fresher_fee_inr: 300,
    experienced_fee_inr: 700,
    applicants_count: 230,
    is_hot: true,
    is_active: true,
    sort_order: 15,
  },
  {
    id: 'fallback-bd-mgr',
    slug: 'business-development-manager',
    title: 'Business Development Manager',
    company: 'AADHYRA INNOVATIONS',
    location: 'Bangalore / Hybrid',
    salary_display: '₹5-12 LPA + Incentives',
    experience_display: '2-5 Years',
    category: 'Business',
    job_type: 'Full-time',
    skills: ['Team Management', 'Strategy', 'B2B Sales', 'Negotiation'],
    description:
      'Lead the business development team, build strategic partnerships, manage key accounts, and drive revenue growth. Incentives + career growth to VP-level roles.',
    requires_coding: false,
    mcq_count: 15,
    mcq_time_minutes: 20,
    coding_count: 1,
    coding_time_minutes: 30,
    fresher_fee_inr: 300,
    experienced_fee_inr: 700,
    applicants_count: 110,
    is_hot: true,
    is_active: true,
    sort_order: 16,
  },
  {
    id: 'fallback-academic-counselor',
    slug: 'academic-counselor',
    title: 'Academic Counselor',
    company: 'AADHYRA INNOVATIONS',
    location: 'Bangalore / Hybrid',
    salary_display: '₹2.5-5 LPA + Incentives',
    experience_display: '0-2 Years',
    category: 'Business',
    job_type: 'Full-time',
    skills: ['Counseling', 'Communication', 'Education', 'CRM'],
    description:
      'Guide prospective students in choosing the right courses and career paths. Handle inbound inquiries, conduct counseling sessions, and drive enrollments.',
    requires_coding: false,
    mcq_count: 15,
    mcq_time_minutes: 20,
    coding_count: 1,
    coding_time_minutes: 30,
    fresher_fee_inr: 300,
    experienced_fee_inr: 700,
    applicants_count: 290,
    is_hot: true,
    is_active: true,
    sort_order: 17,
  },
  {
    id: 'fallback-career-counsellor',
    slug: 'career-counsellor',
    title: 'Career Counsellor',
    company: 'AADHYRA INNOVATIONS',
    location: 'Bangalore / Work From Home',
    salary_display: '₹3-6 LPA + Incentives',
    experience_display: '0-3 Years',
    category: 'Business',
    job_type: 'Full-time',
    skills: ['Career Guidance', 'Aptitude Assessment', 'Mentoring', 'Communication'],
    description:
      'Provide career guidance to students and professionals. Conduct aptitude assessments, map career paths, and recommend suitable programs.',
    requires_coding: false,
    mcq_count: 15,
    mcq_time_minutes: 20,
    coding_count: 1,
    coding_time_minutes: 30,
    fresher_fee_inr: 300,
    experienced_fee_inr: 700,
    applicants_count: 180,
    is_hot: false,
    is_active: true,
    sort_order: 18,
  },
  {
    id: 'fallback-sales-exec',
    slug: 'sales-executive',
    title: 'Sales Executive',
    company: 'AADHYRA INNOVATIONS',
    location: 'Bangalore / Hybrid',
    salary_display: '₹2.5-5 LPA + Incentives',
    experience_display: '0-2 Years',
    category: 'Business',
    job_type: 'Full-time',
    skills: ['Sales', 'Cold Calling', 'CRM', 'Target Achievement'],
    description:
      'Drive course enrollments through inside sales and field sales. Attractive incentive structure — top performers earn ₹8-15 LPA.',
    requires_coding: false,
    mcq_count: 15,
    mcq_time_minutes: 20,
    coding_count: 1,
    coding_time_minutes: 30,
    fresher_fee_inr: 300,
    experienced_fee_inr: 700,
    applicants_count: 350,
    is_hot: true,
    is_active: true,
    sort_order: 19,
  },
  {
    id: 'fallback-sales-mgr',
    slug: 'sales-manager',
    title: 'Sales Manager',
    company: 'AADHYRA INNOVATIONS',
    location: 'Bangalore',
    salary_display: '₹6-15 LPA + Incentives',
    experience_display: '3-7 Years',
    category: 'Business',
    job_type: 'Full-time',
    skills: ['Team Leadership', 'Sales Strategy', 'Revenue Management', 'P&L'],
    description:
      'Lead a team of sales executives, set targets, build processes, and drive revenue growth. Direct reporting to VP Sales.',
    requires_coding: false,
    mcq_count: 15,
    mcq_time_minutes: 20,
    coding_count: 1,
    coding_time_minutes: 30,
    fresher_fee_inr: 300,
    experienced_fee_inr: 700,
    applicants_count: 65,
    is_hot: false,
    is_active: true,
    sort_order: 20,
  },
  {
    id: 'fallback-sales-mktg-exec',
    slug: 'sales-marketing-executive',
    title: 'Sales & Marketing Executive',
    company: 'AADHYRA INNOVATIONS',
    location: 'Bangalore / Hybrid',
    salary_display: '₹3-6 LPA + Incentives',
    experience_display: '0-3 Years',
    category: 'Business',
    job_type: 'Full-time',
    skills: ['Sales', 'Digital Marketing', 'Lead Generation', 'Social Media'],
    description:
      'Dual role combining sales and marketing — generate leads through digital campaigns and convert them into enrollments.',
    requires_coding: false,
    mcq_count: 15,
    mcq_time_minutes: 20,
    coding_count: 1,
    coding_time_minutes: 30,
    fresher_fee_inr: 300,
    experienced_fee_inr: 700,
    applicants_count: 275,
    is_hot: true,
    is_active: true,
    sort_order: 21,
  },
];

export const CAREER_STATUS_LABELS: Record<string, string> = {
  registered: 'Registered — Ready for MCQ',
  mcq_in_progress: 'MCQ In Progress',
  mcq_passed: 'MCQ Passed — Ready for Coding',
  mcq_failed: 'MCQ Not Passed',
  coding_in_progress: 'Coding In Progress',
  coding_passed: 'Coding Passed — Ready for HR',
  coding_failed: 'Coding Not Passed',
  hr_pending: 'Ready for HR Scheduling',
  hr_scheduled: 'HR Slot Requested / Scheduled',
  hr_completed: 'HR Interview Completed',
  payment_pending: 'Evaluation Fee Pending',
  paid: 'Evaluation Fee Paid',
  shortlisted: 'Shortlisted',
  rejected: 'Not Selected',
  disqualified: 'Terminated (Proctoring)',
};

export const CAREER_RETAKE_COOLDOWN_DAYS = 30;
export const CAREER_RETAKE_COOLDOWN_MS = CAREER_RETAKE_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;

export interface CareerRoundAttemptSummary {
  round: 'mcq' | 'coding';
  status: string;
  passed: boolean | null;
  completed_at: string | null;
  started_at: string;
}

export function getRoundRetakeStatus(
  completedAt: string | null | undefined,
  nowMs: number = Date.now(),
): {
  canRetake: boolean;
  daysRemaining: number;
  unlockDate: Date | null;
} {
  if (!completedAt) {
    return { canRetake: false, daysRemaining: CAREER_RETAKE_COOLDOWN_DAYS, unlockDate: null };
  }
  const completedMs = new Date(completedAt).getTime();
  if (Number.isNaN(completedMs)) {
    return { canRetake: false, daysRemaining: CAREER_RETAKE_COOLDOWN_DAYS, unlockDate: null };
  }
  const unlockMs = completedMs + CAREER_RETAKE_COOLDOWN_MS;
  const diffMs = unlockMs - nowMs;
  if (diffMs <= 0) {
    return { canRetake: true, daysRemaining: 0, unlockDate: new Date(unlockMs) };
  }
  return {
    canRetake: false,
    daysRemaining: Math.max(1, Math.ceil(diffMs / (24 * 60 * 60 * 1000))),
    unlockDate: new Date(unlockMs),
  };
}

export function toDateTimeLocalInput(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
