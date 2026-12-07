import type {
  CandidateRecord,
  ClientRecord,
  HrTaskSubmission,
  InternshipProject,
  InternshipRecord,
  InterviewerRecord,
  Task3Option,
  Task3Selection,
} from "@/types/internship";

export const HR_WORKSPACE_UPDATED_EVENT = "aadhyra:hr-workspace-updated";

export interface ChatbotLink {
  label: string;
  to: string;
}

export interface ChatbotReply {
  content: string;
  links?: ChatbotLink[];
}

export interface HrChatbotUnlockState {
  isLoggedIn: boolean;
  hasHrInternship: boolean;
  task1Completed: boolean;
  task2Unlocked: boolean;
  task2Completed: boolean;
  task3Unlocked: boolean;
  task3Completed: boolean;
  task3SelectedOption: Task3Option | null;
  task1ApprovedCount?: number;
  task2ApprovedCount?: number;
}

export interface HrUnlockComputationInput {
  isLoggedIn: boolean;
  internship: InternshipRecord | null;
  tasks: HrTaskSubmission[];
  candidates: CandidateRecord[];
  task3Selection: Task3Selection | null;
  projects: InternshipProject[];
  interviewers: InterviewerRecord[];
  clients: ClientRecord[];
}

/**
 * Single source of truth for sequential HR task unlock & completion checks
 * shared by HRInternDashboard and AIChatbot.
 */
export function computeHrUnlockState(input: HrUnlockComputationInput): HrChatbotUnlockState & {
  task1ApprovedOnboarded: number;
  task2ApprovedOnboarded: number;
  verifiedInterviewersCount: number;
  verifiedProjectsCount: number;
  onboardedClientsCount: number;
} {
  const { isLoggedIn, internship, tasks, candidates, task3Selection, projects, interviewers, clients } = input;
  const task1Candidates = candidates.filter((c) => c.task_number === 1);
  const task2Candidates = candidates.filter((c) => c.task_number === 2);

  const task1ApprovedOnboarded = task1Candidates.filter(
    (c) => c.verification_status === "onboarded" || c.verification_status === "verified" || c.onboarding_status === "onboarded",
  ).length;
  const task2ApprovedOnboarded = task2Candidates.filter(
    (c) => c.verification_status === "onboarded" || c.verification_status === "verified" || c.onboarding_status === "onboarded",
  ).length;

  const task1Record = tasks.find((t) => t.task_number === 1);
  const task2Record = tasks.find((t) => t.task_number === 2);
  const task3Record = tasks.find((t) => t.task_number === 3);

  const task1Completed = task1ApprovedOnboarded >= 2 || task1Record?.status === "approved";
  const task2Unlocked = Boolean(internship) && task1Completed;
  const task2Completed = task2ApprovedOnboarded >= 8 || task2Record?.status === "approved";
  const task3Unlocked = Boolean(internship) && task2Completed;

  const verifiedInterviewersCount = interviewers.filter((i) => i.verification_status === "verified").length;
  const verifiedProjectsCount = projects.filter((p) => p.verification_status === "verified").length;
  const onboardedClientsCount = clients.filter((c) => c.onboarding_status === "onboarded").length;

  const task3Completed =
    task3Record?.status === "approved" ||
    (task3Selection?.selected_option === "working_project" && verifiedProjectsCount >= 1) ||
    (task3Selection?.selected_option === "recruit_interviewers" && verifiedInterviewersCount >= 80) ||
    (task3Selection?.selected_option === "client_onboarding" && onboardedClientsCount >= 1);

  return {
    isLoggedIn,
    hasHrInternship: Boolean(internship),
    task1Completed,
    task2Unlocked,
    task2Completed,
    task3Unlocked,
    task3Completed,
    task3SelectedOption: task3Selection?.selected_option ?? null,
    task1ApprovedCount: task1ApprovedOnboarded,
    task2ApprovedCount: task2ApprovedOnboarded,
    task1ApprovedOnboarded,
    task2ApprovedOnboarded,
    verifiedInterviewersCount,
    verifiedProjectsCount,
    onboardedClientsCount,
  };
}

export interface HrQuickTopic {
  label: string;
  query: string;
}

export const DEFAULT_HR_UNLOCK_STATE: HrChatbotUnlockState = {
  isLoggedIn: false,
  hasHrInternship: false,
  task1Completed: false,
  task2Unlocked: false,
  task2Completed: false,
  task3Unlocked: false,
  task3Completed: false,
  task3SelectedOption: null,
};

interface Task5W1HGuide {
  title: string;
  durationLabel: string;
  what: string;
  why: string;
  who: string;
  when: string;
  where: string;
  how: string;
  steps: string[];
  formFields: string[];
  completionRule: string;
}

const TASK_1_GUIDE: Task5W1HGuide = {
  title: "TASK 1 — Paid Software Intern Recruitment",
  durationLabel: "5 Days (Days 1–5)",
  what:
    "Recruit at least **2 distinct paid Software Internship candidates** (`₹4,999` Software Internship / Full-Stack / AI-ML tracks) and submit their complete details & payment references.",
  why:
    "Builds practical technical sourcing, candidate screening, and enrollment coordination experience — and unlocks Task 2 once Admin verifies 2 candidates.",
  who:
    "Eligible students, freshers, or graduates from any academic background interested in AADHYRA's 6-month Software Engineering Internship (`₹4,999`). *(Duplicate emails or phone numbers already in the system are blocked automatically.)*",
  when:
    "**5 Days** from enrollment activation (`Duration: 5 Days`). Submit early so Admin can review and verify before the deadline.",
  where:
    "Inside **HR Intern Dashboard → Tasks Tab → Task 1 Form** (`/dashboard/hr-tasks`). Your **HR Reference ID** and **Referring HR Intern Name** are auto-filled.",
  how:
    "Find tech candidates → explain the Software Internship (`₹4,999`) → run preliminary screening → coordinate Razorpay enrollment → submit each candidate with their Payment Reference → track Admin approval until **2 candidates are Verified / Onboarded**.",
  steps: [
    "**Identify candidates:** Reach out on LinkedIn, college communities, WhatsApp groups, and campus networks for students seeking a 6-month Software Internship.",
    "**Share program details:** Explain the curriculum, live projects, ₹4,999 enrollment fee, and direct enrollment link (`/internships/enroll?program=software`).",
    "**Collect details accurately:** Get their Full Name, Email Address, 10-digit Phone Number, and preferred track (Software ₹4,999 / Full-Stack / AI-ML).",
    "**Pre-screen the candidate:** Confirm genuine interest, availability, and eligibility on a short screening call and note key points.",
    "**Coordinate enrollment & payment:** Guide them through Razorpay checkout and collect their **Payment Reference (Razorpay ID / order ref)**.",
    "**Submit in Task 1 Form:** Fill Candidate Name, Email, Phone, Internship Type, Application Date, Recruitment Status, Payment Reference, and Screening Notes, then click **Submit Paid Software Candidate**.",
    "**Track & request approval:** Once you have **2+ submissions**, click **Request Task 1 Review**. Task 1 completes once Admin marks **2 distinct candidates as Verified / Onboarded** (or approves Task 1).",
  ],
  formFields: [
    "Candidate Name *, Email Address *, 10-digit Phone Number *",
    "Internship Type * (Paid Software ₹4,999 / Full-Stack Track / AI/ML Track)",
    "HR Reference ID & Referring HR Intern Name (auto-filled)",
    "Application Date, Recruitment Status, Payment Reference (Razorpay ID), Screening Notes",
  ],
  completionRule:
    "At least **2 distinct paid Software interns** verified/onboarded by Admin (or Task 1 marked **Approved** in Admin Recruitment).",
};

const TASK_2_GUIDE: Task5W1HGuide = {
  title: "TASK 2 — Paid HR Intern Recruitment",
  durationLabel: "5 Days (Days 6–10)",
  what:
    "Source, screen, and coordinate **8–10 paid HR Internship candidates** (`₹299` / 30-day cohort), getting at least **8 distinct paid HR interns** verified and onboarded by Admin.",
  why:
    "Proves bulk talent-pipeline execution, structured screening calls, cohort conversion, and onboarding coordination at scale.",
  who:
    "Students, freshers, or career-starters interested in HR, recruitment, talent acquisition, or people operations (`₹299` 30-day HR Internship). *(Duplicate emails/phones across the platform are automatically blocked.)*",
  when:
    "**5 Days** window (`Duration: 5 Days`, Days 6–10 after unlocking Task 2).",
  where:
    "Inside **HR Intern Dashboard → Tasks Tab → Task 2 Form** (`/dashboard/hr-tasks`).",
  how:
    "Outreach to 8–10+ aspiring HR interns → pitch the ₹299 30-day HR Internship → screen on calls → coordinate Razorpay enrollment → log each candidate with Payment Reference & Onboarding Status → click **Request Task 2 Approval** once 8+ are submitted.",
  steps: [
    "**Source 8–10+ HR candidates:** Reach out to MBA/BBA/graduate freshers and campus peers interested in practical HR & recruitment.",
    "**Explain the HR cohort:** Share the 30-day HR Internship structure, ₹299 fee, Offer Letter, ID Card, Certificate, and `/internships/enroll?program=hr` link.",
    "**Collect verified details:** Record Full Name, Email, 10-digit Phone, and Internship Category (*Paid HR Internship ₹299* or *Paid Talent Acquisition Cohort*).",
    "**Conduct screening calls:** Verify communication clarity, commitment for 30 days, and genuine interest; log Screening Notes.",
    "**Coordinate ₹299 payment:** Support them during Razorpay enrollment and capture the **Payment Reference (Razorpay ID / order ref)**.",
    "**Submit each candidate:** Enter Selection Status, Onboarding Status (`Pending Verification` / `Payment Submitted`), Payment Reference, and click **Submit Paid HR Candidate**.",
    "**Track until 8 verified:** After submitting **8+ candidates**, click **Request Task 2 Approval**. Task 2 completes once Admin verifies/onboards **8 distinct paid HR interns**.",
  ],
  formFields: [
    "Candidate Name *, Email *, 10-digit Phone *, Internship Category *",
    "HR Reference ID & HR Intern Name (auto-filled)",
    "Application Date, Payment Reference, Selection Status, Onboarding Status, Screening Notes",
  ],
  completionRule:
    "At least **8 distinct paid HR interns** approved & onboarded by Admin (or Task 2 marked **Approved**).",
};

const TASK_3_OVERVIEW: Task5W1HGuide = {
  title: "TASK 3 — Capstone Specialization (Select Any One Option)",
  durationLabel: "10 Days (Days 11–20)",
  what:
    "Choose and **permanently lock ONE capstone specialization** out of 3 options, complete its deliverable in your portal, and pass Admin verification.",
  why:
    "Tests independent end-to-end specialization in real software delivery, large-scale interviewer sourcing, or B2B client acquisition.",
  who:
    "HR Interns who have completed Tasks 1 & 2 and unlocked Task 3.",
  when:
    "**10 Days** (`Duration: 10 Days`, Days 11–20). Choose carefully before clicking **Confirm & Lock Option** — changing an option later requires Admin unlock.",
  where:
    "Inside **HR Intern Dashboard → Tasks Tab → Task 3 Card** (`/dashboard/hr-tasks`).",
  how:
    "Pick **Option 1 (Working Project)**, **Option 2 (100 Interviewers / 80 Verified)**, or **Option 3 (Client Onboarding)** → click **Confirm & Lock Option** → submit via that option's form → pass Admin review.",
  steps: [
    "**Compare the 3 tracks carefully:** Pick the track matching your strength (tech building, professional networking, or B2B outreach).",
    "**Lock your choice:** Click **Confirm & Lock Option** on your chosen card (locked in DB — only Admin can unlock to switch).",
    "**Execute & collect proof:** Complete the exact deliverable requirements for your locked option.",
    "**Submit in the Task 3 form:** Enter all required details cleanly without duplicates.",
    "**Track Admin verification:** Monitor status badges and Admin feedback in your dashboard until approved/verified/onboarded.",
  ],
  formFields: [
    "Option 1: Project Name *, Tech Stack *, GitHub Repo URL *, Live/Video Demo URL *, Description *",
    "Option 2: Interviewer Name *, Email *, Phone *, Technical Expertise *, Experience (Years) *, Availability *, Company, Designation",
    "Option 3: Client/Company Name *, Contact Person *, Business Email *, Phone *, Required Services *, Meeting Details *",
  ],
  completionRule:
    "1 Verified Working Project (Option 1), **OR** 80+ Verified Interviewers out of 100 target (Option 2), **OR** 1 Onboarded B2B Client (Option 3), **OR** Task 3 marked **Approved**.",
};

const format5W1H = (guide: Task5W1HGuide): string =>
  `📘 **${guide.title}**\n` +
  `⏱️ **Duration:** ${guide.durationLabel}\n\n` +
  `**5W1H Guide:**\n` +
  `• **What:** ${guide.what}\n` +
  `• **Why:** ${guide.why}\n` +
  `• **Who:** ${guide.who}\n` +
  `• **When:** ${guide.when}\n` +
  `• **Where:** ${guide.where}\n` +
  `• **How:** ${guide.how}\n\n` +
  `✅ **Completion Condition:** ${guide.completionRule}`;

const formatSteps = (guide: Task5W1HGuide): string =>
  `🪜 **Step-by-Step Guide — ${guide.title}**\n` +
  `⏱️ **Duration:** ${guide.durationLabel}\n\n` +
  guide.steps.map((step, i) => `${i + 1}. ${step}`).join("\n") +
  `\n\n📋 **Required Form Inputs:**\n` +
  guide.formFields.map((f) => `• ${f}`).join("\n") +
  `\n\n✅ **To Unlock Next Step:** ${guide.completionRule}`;

const formatTask3OptionGuide = (option: Task3Option): string => {
  if (option === "working_project") {
    return (
      `💻 **TASK 3 — Option 1: Working Project Submission (10 Days)**\n\n` +
      `**5W1H Summary:**\n` +
      `• **What:** Deliver 1 working software project with full source code, tech stack, and live/video demonstration.\n` +
      `• **Why:** Proves real product delivery and technical coordination capability.\n` +
      `• **Who:** Individual build or verified engineering team project you coordinate & submit.\n` +
      `• **When:** Within the **10-day** Task 3 window (Days 11–20).\n` +
      `• **Where:** **HR Intern Dashboard → Tasks Tab → Task 3 (Working Project Form)**.\n` +
      `• **How:** Build/verify app → push source to GitHub → record working demo/host live → submit form.\n\n` +
      `🪜 **Step-by-Step:**\n` +
      `1. Confirm & lock **Option 1 – Working Project Submission**.\n` +
      `2. Verify the project runs end-to-end with zero broken flows.\n` +
      `3. Host a working **Live Demo URL** (or upload Loom/YouTube walkthrough).\n` +
      `4. Enter **Project Name**, **Technology Stack**, **GitHub Repository URL**, **Working Demonstration URL**, and **Project Description**.\n` +
      `5. Click **Submit Working Project for Verification** and track Admin status until **Verified**.`
    );
  }
  if (option === "recruit_interviewers") {
    return (
      `👥 **TASK 3 — Option 2: Interviewer Recruitment (10 Days)**\n\n` +
      `**5W1H Summary:**\n` +
      `• **What:** Recruit **100 technical interviewers** across IT/domain stacks; at least **80 distinct interviewers** must be verified by Admin.\n` +
      `• **Why:** Demonstrates high-volume technical panel sourcing & domain mapping.\n` +
      `• **Who:** Experienced working professionals (2+ yrs recommended) across Java, React, Python, Data Science, Cloud, HR, etc.\n` +
      `• **When:** Within the **10-day** Task 3 window (Days 11–20).\n` +
      `• **Where:** **HR Intern Dashboard → Tasks Tab → Task 3 (Add Interviewer Form)**.\n` +
      `• **How:** Outreach on LinkedIn/networks → verify domain, years of experience & availability → log each interviewer (duplicates blocked) → request approval at 80+.\n\n` +
      `🪜 **Step-by-Step:**\n` +
      `1. Confirm & lock **Option 2 – Interviewer Recruitment**.\n` +
      `2. Reach out to technical professionals via LinkedIn and referrals.\n` +
      `3. Collect **Full Name, Email, Phone, Technical Expertise/Domain, Experience (Years), Availability, Company & Designation**.\n` +
      `4. Click **Add Interviewer** for each candidate (duplicate email/phone entries are blocked automatically).\n` +
      `5. Once **80+ interviewers** are added, click **Request Final Task 3 Approval** and wait for **80 Verified**.`
    );
  }
  return (
    `🏢 **TASK 3 — Option 3: Client Onboarding (10 Days)**\n\n` +
    `**5W1H Summary:**\n` +
    `• **What:** Bring at least **1 new B2B client** to AADHYRA Innovations with full contact, required services & meeting details.\n` +
    `• **Why:** Builds real B2B business development, discovery-call, and client-closing capability.\n` +
    `• **Who:** Companies/startups looking for Campus Hiring, Software Development, Training, or AI Solutions.\n` +
    `• **When:** Within the **10-day** Task 3 window (Days 11–20).\n` +
    `• **Where:** **HR Intern Dashboard → Tasks Tab → Task 3 (Client Onboarding Form)**.\n` +
    `• **How:** Prospect businesses → pitch AADHYRA services → hold discovery call → submit client & meeting details → Admin verifies & onboards.\n\n` +
    `🪜 **Step-by-Step:**\n` +
    `1. Confirm & lock **Option 3 – Client Onboarding**.\n` +
    `2. Outreach to Founders, HR Heads, or Hiring Managers needing tech/hiring services.\n` +
    `3. Schedule and document a discovery meeting (date, mode, attendees, required service scope).\n` +
    `4. Fill **Client / Company Name, Contact Person, Business Email, Phone Number, Required Services, and Meeting Details**.\n` +
    `5. Click **Submit Client for Verification & Onboarding** and track until status becomes **Onboarded**.`
  );
};

const formatCombinedTaskGuide = (
  taskNum: 1 | 2 | 3,
  query: string,
  state: HrChatbotUnlockState,
): string => {
  const hasStepsKeyword = /\bsteps?\b|step[-\s]*by[-\s]*step|\bprocess\b|\bsubmit\b|\bform\b|\bfields?\b|\bchecklist\b/.test(
    query,
  );
  const has5w1hKeyword = /\b5w1h\b|\bwhat\b|\bwhy\b|\bwho\b|\bwhen\b|\bwhere\b/.test(query);
  const wantsStepsOnly = hasStepsKeyword && !has5w1hKeyword;
  const wants5w1hOnly = has5w1hKeyword && !hasStepsKeyword;

  if (taskNum === 1) {
    if (wantsStepsOnly) return formatSteps(TASK_1_GUIDE);
    if (wants5w1hOnly) return format5W1H(TASK_1_GUIDE);
    return `${format5W1H(TASK_1_GUIDE)}\n\n${formatSteps(TASK_1_GUIDE)}`;
  }

  if (taskNum === 2) {
    if (wantsStepsOnly) return formatSteps(TASK_2_GUIDE);
    if (wants5w1hOnly) return format5W1H(TASK_2_GUIDE);
    return `${format5W1H(TASK_2_GUIDE)}\n\n${formatSteps(TASK_2_GUIDE)}`;
  }

  // Task 3
  if (/option\s*1|working project|project submission|github/.test(query)) {
    return formatTask3OptionGuide("working_project");
  }
  if (/option\s*2|interviewer|80 verified|100 interviewer/.test(query)) {
    return formatTask3OptionGuide("recruit_interviewers");
  }
  if (/option\s*3|client onboarding|b2b client/.test(query)) {
    return formatTask3OptionGuide("client_onboarding");
  }
  if (state.task3SelectedOption) {
    return (
      `${format5W1H(TASK_3_OVERVIEW)}\n\n` +
      `🔒 **Your Locked Track:**\n` +
      `${formatTask3OptionGuide(state.task3SelectedOption)}`
    );
  }
  if (wantsStepsOnly) return formatSteps(TASK_3_OVERVIEW);
  if (wants5w1hOnly) return format5W1H(TASK_3_OVERVIEW);
  return `${format5W1H(TASK_3_OVERVIEW)}\n\n${formatSteps(TASK_3_OVERVIEW)}`;
};

const lockedTaskReply = (taskNumber: 2 | 3): ChatbotReply => {
  if (taskNumber === 2) {
    return {
      content:
        `🔒 **Task 2 is Locked & Confidential**\n\n` +
        `To keep the HR Internship progressive and fair, **Task 2 details cannot be revealed until you finish Task 1**.\n\n` +
        `**How to open Task 2:** Complete **Task 1** (submit and get **2 distinct paid Software interns** verified & onboarded by Admin). Once Task 1 is approved, ask me about Task 2 and I will give you its complete 5W1H and step-by-step guide!`,
      links: [{ label: "Open HR Tasks", to: "/dashboard/hr-tasks" }],
    };
  }
  return {
    content:
      `🔒 **Task 3 is Locked & Confidential**\n\n` +
      `Task 3 is a mystery milestone whose options and requirements stay hidden until **Task 2** is completed and verified by Admin.\n\n` +
      `Ask me anytime about your **currently open task(s)** for full 5W1H and step-by-step execution help!`,
    links: [{ label: "Open HR Tasks", to: "/dashboard/hr-tasks" }],
  };
};

export function getUnlockedHrQuickTopics(state: HrChatbotUnlockState): HrQuickTopic[] {
  if (!state.isLoggedIn || !state.hasHrInternship) return [];

  const topics: HrQuickTopic[] = [
    { label: "Task 1: 5W1H Guide", query: "Task 1 5W1H" },
    { label: "Task 1: Step-by-Step", query: "Task 1 step by step" },
  ];

  if (state.task2Unlocked) {
    topics.push(
      { label: "Task 2: 5W1H Guide", query: "Task 2 5W1H" },
      { label: "Task 2: Step-by-Step", query: "Task 2 step by step" },
    );
  }

  if (state.task3Unlocked) {
    topics.push(
      { label: "Task 3: 5W1H Guide", query: "Task 3 5W1H" },
      { label: "Task 3: Step-by-Step", query: "Task 3 step by step" },
    );
  }

  return topics;
}

export function getHrWelcomeAddendum(state: HrChatbotUnlockState): string {
  if (!state.isLoggedIn || !state.hasHrInternship) return "";
  const unlockedList = [
    "Task 1",
    ...(state.task2Unlocked ? ["Task 2"] : []),
    ...(state.task3Unlocked ? ["Task 3"] : []),
  ].join(", ");

  return `\n\n🧭 **HR Task Guide Active (${unlockedList} open):** Ask me for **5W1H** or **step-by-step** help on your unlocked HR tasks!`;
}

/**
 * Evaluates HR-internship-specific queries with strict unlock-gated disclosure.
 * Returns null if the message is not an HR-task/HR-guide query so general FAQ rules handle it.
 */
export function getHrTaskAssistantReply(
  rawQuery: string,
  state: HrChatbotUnlockState,
): ChatbotReply | null {
  const q = rawQuery.toLowerCase().trim();

  const mentionsTask1 = /\btask\s*1\b|\bmilestone\s*1\b/.test(q);
  const mentionsTask2 = /\btask\s*2\b|\bmilestone\s*2\b/.test(q);
  const mentionsTask3 = /\btask\s*3\b|\bmilestone\s*3\b|\bcapstone\b/.test(q);
  const mentionsTask4 = /\btask\s*4\b|\bmilestone\s*4\b/.test(q);

  // Content keywords belonging specifically to Task 2 / Task 3 (so someone fishing without saying "task 2"/"task 3" still hits the lock gate!)
  const fishesTask2Content =
    /\bpaid\s*hr\s*intern|\b8\s*(?:–|-|to)?\s*10\b|\b8\s*distinct|\b8\s*interns?\b|\bhr\s*intern\s*recruitment\b|\brecruit\s*hr\s*interns?\b/.test(
      q,
    );
  const fishesTask3Content =
    /\boption\s*[123]\b|\bworking\s*project|\bproject\s*submission|\binterviewer\s*recruit|\b100\s*interviewers?\b|\b80\s*verified\b|\bclient\s*onboarding|\bb2b\s*client\b|\bunlock\s*task\s*3\b|\bmystery\s*milestone\b|\bspecialization\b/.test(
      q,
    );

  const asksNextTask = /\bnext\s*task\b|\bupcoming\s*task\b|\bfuture\s*task\b|\ball\s*tasks\b|\btask\s*list\b|\bhow\s*many\s*tasks\b/.test(
    q,
  );
  const asksHrTaskGeneral =
    /\bhr\s*task|\b5w1h\b|\bcurrent\s*task\b|\bmy\s*task\b|\bhr\s*portal\b|\bhr\s*dashboard\b|\bstep\s*by\s*step\b|\bduplicate\s*candidate\b|\brequest\s*task\b|\bhr\s*reference\s*id\b/.test(
      q,
    );

  const isHrTaskQuery =
    mentionsTask1 ||
    mentionsTask2 ||
    mentionsTask3 ||
    mentionsTask4 ||
    fishesTask2Content ||
    fishesTask3Content ||
    asksNextTask ||
    asksHrTaskGeneral;

  if (!isHrTaskQuery) return null;

  // 1. If not logged in or not enrolled in the HR Internship, never disclose internal task details.
  if (!state.isLoggedIn || !state.hasHrInternship) {
    return {
      content:
        `🔒 **HR Internship Tasks are Confidential & Milestone-Locked**\n\n` +
        `Detailed task instructions, 5W1H breakdowns, and step-by-step guides are unlocked inside the **HR Intern Dashboard** only after enrolling in the **30-Day HR Internship (₹299)**.\n\n` +
        `• If you already enrolled, please **Log In** with your enrolled account so I can check your open task(s) and guide you.\n` +
        `• New applicants can enroll directly below.`,
      links: [
        ...(state.isLoggedIn
          ? [{ label: "Go to HR Dashboard", to: "/dashboard/hr-tasks" }]
          : [{ label: "Login to Account", to: "/login" }]),
        { label: "Enroll HR Internship", to: "/internships/enroll?program=hr" },
      ],
    };
  }

  // 2. Strict lock gates for Task 2, Task 3, Task 4
  if (mentionsTask4) {
    return {
      content:
        `🔒 **Task 4 is Not Unlocked**\n\n` +
        `Any subsequent milestone is confidential and will appear in your HR Intern Dashboard only once your active milestones are completed and released by Admin.`,
      links: [{ label: "Open HR Tasks", to: "/dashboard/hr-tasks" }],
    };
  }

  if ((mentionsTask3 || fishesTask3Content) && !state.task3Unlocked) {
    return lockedTaskReply(3);
  }

  if ((mentionsTask2 || fishesTask2Content) && !state.task2Unlocked) {
    return lockedTaskReply(2);
  }

  // 3. Explicit unlocked task queries
  if (mentionsTask3 && state.task3Unlocked) {
    return {
      content: formatCombinedTaskGuide(3, q, state),
      links: [{ label: "Open Task 3 in Portal", to: "/dashboard/hr-tasks" }],
    };
  }
  if (fishesTask3Content && state.task3Unlocked) {
    return {
      content: formatCombinedTaskGuide(3, q, state),
      links: [{ label: "Open Task 3 in Portal", to: "/dashboard/hr-tasks" }],
    };
  }

  if ((mentionsTask2 || fishesTask2Content) && state.task2Unlocked) {
    return {
      content: formatCombinedTaskGuide(2, q, state),
      links: [{ label: "Open Task 2 Form", to: "/dashboard/hr-tasks" }],
    };
  }

  if (mentionsTask1) {
    return {
      content: formatCombinedTaskGuide(1, q, state),
      links: [{ label: "Open Task 1 Form", to: "/dashboard/hr-tasks" }],
    };
  }

  // 4. General "next task / all tasks / current task / 5W1H / step by step" -> ONLY disclose currently active / unlocked task(s)!
  if (asksNextTask) {
    if (!state.task2Unlocked) {
      return {
        content:
          `📌 **Your Currently Open Task is Task 1**\n\n` +
          `🔒 Upcoming tasks (starting with **Task 2**) remain strictly confidential until you complete **Task 1** (${state.task1ApprovedCount ?? 0}/2 candidates approved & onboarded).\n\n` +
          `${format5W1H(TASK_1_GUIDE)}`,
        links: [{ label: "Continue Task 1", to: "/dashboard/hr-tasks" }],
      };
    }
    if (!state.task3Unlocked) {
      return {
        content:
          `📌 **Your Currently Open Task is Task 2** *(Task 1 completed)*\n\n` +
          `🔒 **Task 3** remains strictly confidential until you complete **Task 2** (${state.task2ApprovedCount ?? 0}/8 candidates approved & onboarded).\n\n` +
          `${format5W1H(TASK_2_GUIDE)}`,
        links: [{ label: "Continue Task 2", to: "/dashboard/hr-tasks" }],
      };
    }
    return {
      content:
        `📌 **Your Currently Open Task is Task 3** *(Tasks 1 & 2 completed)*\n\n` +
        `🔒 Any future milestone beyond Task 3 remains hidden unless released and unlocked.\n\n` +
        `${formatCombinedTaskGuide(3, q, state)}`,
      links: [{ label: "Continue Task 3", to: "/dashboard/hr-tasks" }],
    };
  }

  // Default general HR task question ("guide me", "5w1h", "step by step", "my task", "duplicate candidate", "hr reference id")
  if (!state.task2Unlocked) {
    return {
      content: formatCombinedTaskGuide(1, q, state),
      links: [{ label: "Open Task 1 Form", to: "/dashboard/hr-tasks" }],
    };
  }
  if (!state.task3Unlocked) {
    return {
      content: formatCombinedTaskGuide(2, q, state),
      links: [{ label: "Open Task 2 Form", to: "/dashboard/hr-tasks" }],
    };
  }
  return {
    content: formatCombinedTaskGuide(3, q, state),
    links: [{ label: "Open Task 3 in Portal", to: "/dashboard/hr-tasks" }],
  };
}
