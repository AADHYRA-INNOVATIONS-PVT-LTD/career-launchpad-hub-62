import type { ChatbotLink, ChatbotReply } from "@/lib/hrChatbotGuide";
import { SOFTWARE_EVALUATION_RUBRIC, type SoftwareTaskNumber } from "@/types/internship";

export const SOFTWARE_WORKSPACE_UPDATED_EVENT = "aadhyra:software-workspace-updated";

export interface SoftwareChatbotUnlockState {
  isLoggedIn: boolean;
  hasSoftwareInternship: boolean;
  taskUnlockMap: Record<SoftwareTaskNumber, boolean>;
  taskCompletedMap: Record<SoftwareTaskNumber, boolean>;
  submittedMap: Record<SoftwareTaskNumber, boolean>;
}

export interface SoftwareQuickTopic {
  label: string;
  query: string;
}

export const DEFAULT_SOFTWARE_UNLOCK_STATE: SoftwareChatbotUnlockState = {
  isLoggedIn: false,
  hasSoftwareInternship: false,
  taskUnlockMap: { 1: false, 2: false, 3: false, 4: false, 5: false, 6: false },
  taskCompletedMap: { 1: false, 2: false, 3: false, 4: false, 5: false, 6: false },
  submittedMap: { 1: false, 2: false, 3: false, 4: false, 5: false, 6: false },
};

interface SoftwareTask5W1HGuide {
  number: SoftwareTaskNumber;
  title: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced" | "Expert";
  durationLabel: string;
  what: string;
  why: string;
  who: string;
  when: string;
  where: string;
  how: string;
  steps: string[];
  deliverables: string[];
  formFields: string[];
}

const SOFTWARE_TASK_GUIDES: Record<SoftwareTaskNumber, SoftwareTask5W1HGuide> = {
  1: {
    number: 1,
    title: "TASK 01: LOGIC ARENA – PROGRAMMING CHALLENGES",
    difficulty: "Beginner",
    durationLabel: "3 Days",
    what:
      "Solve 7 original programming challenges (2 Beginner, 3 Intermediate, 2 Advanced) across Python, Java, C++, or JavaScript with strict I/O formatting and optimal time/space complexity (not a web-app project).",
    why:
      "Verifies core DSA, complexity reasoning, and boundary handling before unlocking **TASK 02 (Bug Hunter)** toward **Stipend** qualification.",
    who: "Software Interns starting Stage 01 (`Beginner`).",
    when: "**3 Days** from assignment (see exact deadline on `/dashboard/software-tasks`).",
    where: "Open **Software Live Tasks → Task 01** (`/dashboard/software-tasks/1`) to view all 7 problems and submit.",
    how: "Pick Python/Java/C++/JS → solve `q1`–`q7` meeting stated O(N)/O(N log N) bounds → test boundary cases → document Time/Space complexity in `README.md` → submit GitHub URL.",
    steps: [
      "**Review all 7 challenges:** 2 Beginner (Shift Validator, Handle Normalizer), 3 Intermediate (Sliding-Window Limiter, Wave Scheduler, Ledger Reconciliation), 2 Advanced (LRU+TTL Cache, Weighted Dispatcher).",
      "**Implement cleanly:** Place files `q1`–`q7` inside `task-01-logic-arena/` in Python, Java, C++, or JavaScript.",
      "**Verify edge cases:** Test empty arrays, cycles, duplicate edges, negative adjustments, and simultaneous TTL expiries.",
      "**Document Big-O complexity:** Note language, execution commands, and Time/Space analysis in `README.md`.",
      "**Submit in Portal:** Open `/dashboard/software-tasks/1`, paste GitHub repo/gist URL and complexity notes, then click Submit.",
    ],
    deliverables: [
      "GitHub repo (`task-01-logic-arena/`) containing `q1`–`q7` solutions",
      "README.md with language setup and Time/Space Big-O complexity per challenge",
      "Sample and boundary test execution notes/screenshots",
    ],
    formFields: [
      "Solution GitHub Repo / Gist URL *",
      "Technical Doc / Complexity README URL",
      "Written Report / Complexity Summary * (min 20 chars)",
      "Supporting Test Output Screenshots / PDF (max 10 MB)",
    ],
  },
  2: {
    number: 2,
    title: "TASK 02: BUG HUNTER – DEBUGGING CHALLENGE",
    difficulty: "Intermediate",
    durationLabel: "3 Days",
    what:
      "Diagnose and patch 5 broken code modules spanning Syntax Error, Runtime Error, Logical Error, Incorrect Output, and Performance Issue—without building a web app.",
    why:
      "Tests real-world root-cause debugging discipline before unlocking **TASK 03**.",
    who: "Software Interns who completed Task 01 (`Intermediate`).",
    when: "**3 Days** from Task 02 unlock.",
    where: "Open **Software Live Tasks → Task 02** (`/dashboard/software-tasks/2`).",
    how: "Inspect each broken module → reproduce failure → document (1) Original issue, (2) Root cause, (3) Corrected code, (4) Fix explanation → submit repo & report.",
    steps: [
      "**Reproduce each defect locally:** Test Bugs 01–05 across JS/TS, Python, and Java.",
      "**Pinpoint root causes:** Distinguish syntax/null crashes, assignment/logic precedence flaws, integer truncation/mutation, and O(N*M) scans.",
      "**Patch cleanly:** Preserve original signatures and handle empty/null edge cases safely.",
      "**Write 4-part report:** For every bug list (1) Original issue, (2) Root cause, (3) Corrected code, (4) Explanation of the fix.",
      "**Submit in Portal:** Submit GitHub repo URL (`task-02-bug-hunter/`) + `DEBUG_REPORT.md` at `/dashboard/software-tasks/2`.",
    ],
    deliverables: [
      "Patched source files `bug1`–`bug5` in GitHub repository",
      "Structured 4-section debugging report (`DEBUG_REPORT.md`)",
      "Before/after test verification and 50,000-record timing check on Bug 05",
    ],
    formFields: [
      "Patched Code GitHub Repo URL *",
      "Debug Report Doc URL (`DEBUG_REPORT.md`)",
      "4-Part Bug Report Summary * + Optional PDF attachment",
    ],
  },
  3: {
    number: 3,
    title: "TASK 03: API & DATABASE INVESTIGATOR",
    difficulty: "Intermediate",
    durationLabel: "4 Days",
    what:
      "Investigate 4 failing REST API scenarios (GET, POST, PUT, DELETE) and write 5 analytical PostgreSQL queries (JOINs, GROUP BY/HAVING, aggregates, anomaly filtering) on the provided 4-table dataset.",
    why:
      "Validates HTTP status/JSON contract design and accurate multi-table SQL auditing before **TASK 04**.",
    who: "Software Interns who unlocked **TASK 03 (`Intermediate`)**.",
    when: "**4 Days** from Task 03 unlock.",
    where: "Open **Software Live Tasks → Task 03** (`/dashboard/software-tasks/3`).",
    how: "Seed sample SQL tables → trace GET/POST/PUT/DELETE status & leak flaws → execute SQL-01..05 → verify outputs → submit scripts & audit report.",
    steps: [
      "**Inspect the 4 sample tables:** `sw_cohorts`, `intern_records`, `milestone_submissions`, `payout_ledger`.",
      "**Audit API-01..04:** Identify sensitive field leaks, missing idempotency/validation (`422`/`409` vs `500`), stale dates, and unsafe deletes.",
      "**Execute SQL-01..05:** Use `LEFT JOIN`, `COALESCE`, `HAVING`, conditional aggregates, and CTEs to avoid 1:N join fan-out.",
      "**Verify against sample outputs:** Confirm numbers match exact expected rows cleanly.",
      "**Submit in Portal:** Commit `.sql` files + `API_AUDIT.md` and submit at `/dashboard/software-tasks/3`.",
    ],
    deliverables: [
      "`schema_seed.sql`, `queries.sql`, and `API_AUDIT.md` in GitHub repo",
      "Corrected HTTP status codes & sanitized JSON contracts for GET/POST/PUT/DELETE",
      "Verified output captures for SQL-01 through SQL-05",
    ],
    formFields: [
      "SQL & API Audit GitHub Repo URL *",
      "API Diagnostic Doc URL (`API_AUDIT.md`)",
      "Investigation Summary * + Supporting Query Output Files",
    ],
  },
  4: {
    number: 4,
    title: "TASK 04: CODE DETECTIVE – SOFTWARE CODE REVIEW",
    difficulty: "Advanced",
    durationLabel: "4 Days",
    what:
      "Review an existing 2-file TypeScript/Node service codebase (`orderSettlementController.ts` & `authSessionHelper.ts`) to uncover poor practices, duplicate code, logic flaws, security vulnerabilities, performance issues, and readability improvements.",
    why:
      "Evaluates Staff-level PR review judgment before unlocking **Stage 05 (Mini Project Build)**.",
    who: "Software Interns who unlocked **TASK 04 (`Advanced`)**.",
    when: "**4 Days** from Task 04 unlock.",
    where: "Open **Software Live Tasks → Task 04** (`/dashboard/software-tasks/4`).",
    how: "Audit every line of both sample files → classify Critical/High/Medium/Low issues → propose refactored TypeScript patches → submit `CODE_REVIEW_REPORT.md`.",
    steps: [
      "**Inspect security risks:** Look for SQL injection, fail-open JWT fallback, hardcoded secrets, IDOR, and PII logging.",
      "**Catch logic & async defects:** Trace `forEach(async ...)` execution order and silent error swallowing returning HTTP 200.",
      "**Eliminate duplication & N+1:** Extract shared settlement math helpers and batch SQL queries.",
      "**Improve TS readability:** Replace `any`, cryptic variable names, and deep nesting.",
      "**Submit PR Review Report:** Commit `CODE_REVIEW_REPORT.md` + `/refactored/` patches and submit at `/dashboard/software-tasks/4`.",
    ],
    deliverables: [
      "Structured `CODE_REVIEW_REPORT.md` sorted by Severity & Review Dimension",
      "Clean refactored TypeScript modules in `/refactored/`",
    ],
    formFields: [
      "Code Review GitHub Repo URL *",
      "Review Report Link (`CODE_REVIEW_REPORT.md`)",
      "Executive Findings Summary * + Optional PDF Report",
    ],
  },
  5: {
    number: 5,
    title: "TASK 05: BUILD IT – MINI SOFTWARE PROJECT",
    difficulty: "Advanced",
    durationLabel: "3–5 Days",
    what:
      "Build and deploy a focused, database-backed Mini Software Project in 3–5 days across one operational domain (Employee, Expense, Inventory, Attendance, or Task Management) with validation, error handling, basic auth, README screenshots, and demo video.",
    why:
      "Transitions from diagnostic engineering exercises (Stages 01–04) into end-to-end full-stack software delivery before **TASK 06 (Industry Project)**.",
    who: "Software Interns who unlocked **TASK 05 (`Advanced`)**.",
    when: "**3–5 Days** achievable sprint from Task 05 unlock.",
    where: "Open **Software Live Tasks → Task 05** (`/dashboard/software-tasks/5`).",
    how: "Pick 1 domain → create DB schema + basic auth → wire frontend CRUD + validation + error handling → add README screenshots & demo video → deploy & submit.",
    steps: [
      "**Choose 1 domain (Day 1):** Employee, Expense, Inventory, Attendance, or Task Management.",
      "**Build schema & auth (Day 1–2):** Set up persisted SQL tables, `.env.example`, and Signup/Login guards.",
      "**Implement validated CRUD UI (Day 3–4):** Build dashboard KPIs, create/edit/delete forms, filters, and graceful error/loading states.",
      "**Document & record demo (Day 5):** Deploy live, add README screenshots, record 2–4 min demo video, and submit at `/dashboard/software-tasks/5`.",
    ],
    deliverables: [
      "Public GitHub repo with source, SQL schema, `.env.example`, and `README.md` with screenshots",
      "Live deployed URL + short walkthrough demo video link",
    ],
    formFields: [
      "GitHub Repository URL *",
      "Live Deployment URL",
      "Technical README / Demo Video URL",
      "Domain & Implementation Summary * + Screenshots PDF",
    ],
  },
  6: {
    number: 6,
    title: "TASK 06: INDUSTRY PROJECT – ADVANCED SOFTWARE DEVELOPMENT",
    difficulty: "Expert",
    durationLabel: "7–10 Days",
    what:
      "Design, engineer, secure, test, document, and deploy a comprehensive real-world multi-role application in 7–10 days (Recruitment, CRM, LMS, Appointment Booking, or Workflow Automation).",
    why:
      "Final capstone benchmark for **Stipend** (up to ₹20,000) and **Full-Time Employment (FTE)** conversion evaluation!",
    who: "Software Interns who unlocked **TASK 06 (`Expert`)**.",
    when: "**7–10 Days** capstone sprint from Task 06 unlock.",
    where: "Open **Software Live Tasks → Task 06** (`/dashboard/software-tasks/6`).",
    how: "Write Architecture & ER design → enforce backend/RLS RBAC → ship multi-role stateful workflows + automated tests → deploy live with docs & final demo.",
    steps: [
      "**Problem Definition & Architecture (Day 1–2):** Document System Architecture diagram, normalized ER schema, and RBAC permission matrix.",
      "**Secure Backend & Validation (Day 3–5):** Build DB migrations, RLS/authorization middleware, and validated REST/RPC handlers.",
      "**Multi-Role Frontend & Tests (Day 6–8):** Build isolated role workspaces, analytics, audit logs, and automated unit/API tests.",
      "**Deploy & Final Demo (Day 9–10):** Ship to production, finalize Technical Docs, record final demo video, and submit at `/dashboard/software-tasks/6`.",
    ],
    deliverables: [
      "Production GitHub repo with migrations, backend handlers, automated tests & `.env.example`",
      "Live deployed production URL with non-privileged demo credentials per role",
      "Technical Documentation (Architecture, ER Schema, API Spec) & final demonstration video",
    ],
    formFields: [
      "GitHub Repository URL *",
      "Live Production Deployment URL *",
      "Technical Documentation & Demo Video URL *",
      "Capstone Architecture Summary * + Architecture/Test PDF",
    ],
  },
};

const RUBRIC_SUMMARY = SOFTWARE_EVALUATION_RUBRIC.map((r) => `• ${r.label}: **${r.maxMarks} marks**`).join("\n");

const formatSoftware5W1H = (guide: SoftwareTask5W1HGuide): string =>
  `💻 **${guide.title}** *(${guide.difficulty})*\n` +
  `⏱️ **Timeline:** ${guide.durationLabel}\n\n` +
  `**5W1H Guide:**\n` +
  `• **What:** ${guide.what}\n` +
  `• **Why:** ${guide.why}\n` +
  `• **Who:** ${guide.who}\n` +
  `• **When:** ${guide.when}\n` +
  `• **Where:** ${guide.where}\n` +
  `• **How:** ${guide.how}\n\n` +
  `📦 **Expected Deliverables:**\n` +
  guide.deliverables.map((d) => `• ${d}`).join("\n");

const formatSoftwareSteps = (guide: SoftwareTask5W1HGuide): string =>
  `🪜 **Step-by-Step Guide — ${guide.title}**\n` +
  `⏱️ **Difficulty:** ${guide.difficulty} · **Timeline:** ${guide.durationLabel}\n\n` +
  guide.steps.map((s, idx) => `${idx + 1}. ${s}`).join("\n") +
  `\n\n📋 **Submission Inputs:**\n` +
  guide.formFields.map((f) => `• ${f}`).join("\n") +
  `\n\n🏆 **Evaluation (100 Marks):**\n${RUBRIC_SUMMARY}\n` +
  `*(Model answers & hidden test cases remain strictly evaluator-only.)*`;

const formatCombinedSoftwareGuide = (taskNum: SoftwareTaskNumber, query: string): string => {
  const guide = SOFTWARE_TASK_GUIDES[taskNum];
  const hasStepsKeyword = /\bsteps?\b|step[-\s]*by[-\s]*step|\bprocess\b|\bsubmit\b|\bform\b|\bfields?\b|\bchecklist\b/.test(
    query,
  );
  const has5w1hKeyword = /\b5w1h\b|\bwhat\b|\bwhy\b|\bwho\b|\bwhen\b|\bwhere\b/.test(query);

  if (hasStepsKeyword && !has5w1hKeyword) return formatSoftwareSteps(guide);
  if (has5w1hKeyword && !hasStepsKeyword) return formatSoftware5W1H(guide);
  return `${formatSoftware5W1H(guide)}\n\n${formatSoftwareSteps(guide)}`;
};

const lockedSoftwareTaskReply = (taskNum: 2 | 3 | 4 | 5 | 6): ChatbotReply => ({
  content:
    `🔒 **TASK 0${taskNum} is Locked & Confidential**\n\n` +
    `To keep the Six-Stage Technical Assessment fair, **TASK 0${taskNum} details cannot be revealed until TASK 0${taskNum - 1} is submitted and approved by Admin**.\n\n` +
    `**How to unleash TASK 0${taskNum}:** Complete and submit **TASK 0${taskNum - 1}**. Once Admin approves it, TASK 0${taskNum} unlocks automatically and I can guide you with its full 5W1H and step-by-step instructions!`,
  links: [{ label: "Open Software Live Tasks", to: "/dashboard/software-tasks" }],
});

export function getHighestUnlockedSoftwareTask(state: SoftwareChatbotUnlockState): SoftwareTaskNumber {
  if (state.taskUnlockMap[6]) return 6;
  if (state.taskUnlockMap[5]) return 5;
  if (state.taskUnlockMap[4]) return 4;
  if (state.taskUnlockMap[3]) return 3;
  if (state.taskUnlockMap[2]) return 2;
  return 1;
}

export function getUnlockedSoftwareQuickTopics(state: SoftwareChatbotUnlockState): SoftwareQuickTopic[] {
  if (!state.isLoggedIn || !state.hasSoftwareInternship) return [];

  const topics: SoftwareQuickTopic[] = [];
  ([1, 2, 3, 4, 5, 6] as const).forEach((num) => {
    if (state.taskUnlockMap[num]) {
      topics.push(
        { label: `SW Task 0${num}: 5W1H`, query: `Software Task ${num} 5W1H` },
        { label: `SW Task 0${num}: Steps`, query: `Software Task ${num} step by step` },
      );
    }
  });
  return topics;
}

export function getSoftwareWelcomeAddendum(state: SoftwareChatbotUnlockState): string {
  if (!state.isLoggedIn || !state.hasSoftwareInternship) return "";
  const unlocked = ([1, 2, 3, 4, 5, 6] as const)
    .filter((n) => state.taskUnlockMap[n])
    .map((n) => `Task 0${n}`)
    .join(", ");

  return `\n\n💻 **Software Assessment Guide Active (${unlocked} open):** Ask me for **5W1H** or **step-by-step** help on your unlocked assessment stages!`;
}

/**
 * Evaluates Software-Internship task queries with strict sequential unlock gating (Tasks 01–06).
 * Never exposes locked task details, model answers, or hidden test cases.
 */
export function getSoftwareTaskAssistantReply(
  rawQuery: string,
  state: SoftwareChatbotUnlockState,
): ChatbotReply | null {
  const q = rawQuery.toLowerCase().trim();

  // Never disclose Admin-only model answers or hidden test cases
  if (/\bmodel\s*answer|\bhidden\s*test|\breference\s*implementation|\bsolution\s*key|\banswer\s*key/.test(q)) {
    return {
      content:
        `🛡️ **Evaluator-Only Material Protected**\n\n` +
        `Model answers, reference implementations, and hidden test cases are strictly Admin-only and never shared with candidates.\n\n` +
        `Ask me for **5W1H** or **step-by-step guidance** on your currently unlocked stage instead!`,
      links: [{ label: "Open Software Live Tasks", to: "/dashboard/software-tasks" }],
    };
  }

  const mentionsT1 = /\b(?:software\s*)?(?:task|stage|milestone)\s*0?1\b/.test(q);
  const mentionsT2 = /\b(?:software\s*)?(?:task|stage|milestone)\s*0?2\b/.test(q);
  const mentionsT3 = /\b(?:software\s*)?(?:task|stage|milestone)\s*0?3\b/.test(q);
  const mentionsT4 = /\b(?:software\s*)?(?:task|stage|milestone)\s*0?4\b/.test(q);
  const mentionsT5 = /\b(?:software\s*)?(?:task|stage|milestone)\s*0?5\b/.test(q);
  const mentionsT6 = /\b(?:software\s*)?(?:task|stage|milestone)\s*0?6\b/.test(q);

  // Keyword fishing detection specifically tied to locked Stages 02–06
  const fishesTask2 = /\bbug\s*hunter|\bdebugging\s*challenge|\bdebug_report|\bfive\s*bugs/.test(q);
  const fishesTask3 = /\bapi\s*&?\s*database\s*investigator|\bsw_cohorts|\bpayout_ledger|\binvestigation_queries/.test(q);
  const fishesTask4 = /\bcode\s*detective|\borderSettlementController|\bauthSessionHelper|\bcode\s*review\s*report/.test(q);
  const fishesTask5 = /\bbuild\s*it|\bmini\s*software\s*project|\b3[\s–-]+5\s*days/.test(q);
  const fishesTask6 = /\bindustry\s*project|\badvanced\s*software\s*development|\b7[\s–-]+10\s*days/.test(q);

  const asksNextOrAll =
    /\bnext\s*task|\bupcoming\s*task|\bfuture\s*task|\ball\s*tasks|\btask\s*list|\bhow\s*many\s*tasks|\bsix[\s-]*stage/.test(q);
  const asksSoftwareGeneral =
    /\bsoftware\s*task|\bsw\s*task|\blogic\s*arena|\b5w1h\b|\bstep\s*by\s*step|\bmy\s*task|\bcurrent\s*task|\brubric|\bevaluation\s*marks|\b100\s*marks|\bgithub\s*repo|\bunleash/.test(
      q,
    );

  const explicitlySoftware =
    /\bsoftware\b|\bsw\b|\bgithub\b|\brubric\b|\b100\s*marks|\blogic\s*arena|\bbug\s*hunter|\bcode\s*detective|\bindustry\s*project/.test(
      q,
    ) ||
    mentionsT4 ||
    mentionsT5 ||
    mentionsT6 ||
    fishesTask2 ||
    fishesTask3 ||
    fishesTask4 ||
    fishesTask5 ||
    fishesTask6;

  if (!state.hasSoftwareInternship) {
    if (!explicitlySoftware) return null;
    return {
      content:
        `🔒 **Software Six-Stage Assessment is Confidential & Milestone-Locked**\n\n` +
        `Detailed task specs, 5W1H breakdowns, and step-by-step guides unlock inside **Software Live Tasks** once you enroll in the **Software Engineering Internship**.\n\n` +
        `• If you already enrolled, please **Log In** with your Software Intern account so I can guide your unlocked stages.`,
      links: [
        ...(state.isLoggedIn
          ? [{ label: "Open Software Dashboard", to: "/dashboard/software-tasks" }]
          : [{ label: "Login to Account", to: "/login" }]),
        { label: "Enroll Software Internship", to: "/internships/enroll?program=software" },
      ],
    };
  }

  const isTaskQuery =
    mentionsT1 ||
    mentionsT2 ||
    mentionsT3 ||
    mentionsT4 ||
    mentionsT5 ||
    mentionsT6 ||
    fishesTask2 ||
    fishesTask3 ||
    fishesTask4 ||
    fishesTask5 ||
    fishesTask6 ||
    asksNextOrAll ||
    asksSoftwareGeneral;

  if (!isTaskQuery) return null;

  if (
    /\brubric|\b100\s*marks|\bevaluation\s*criteria|\bscoring/.test(q) &&
    !mentionsT1 &&
    !mentionsT2 &&
    !mentionsT3 &&
    !mentionsT4 &&
    !mentionsT5 &&
    !mentionsT6
  ) {
    return {
      content:
        `🏆 **Software Assessment Evaluation Criteria (100 Marks Total)**\n\n` +
        `${RUBRIC_SUMMARY}\n\n` +
        `Marks and Admin technical feedback become visible on your task page once the evaluation is **Published**.`,
      links: [{ label: "Open Software Live Tasks", to: "/dashboard/software-tasks" }],
    };
  }

  // Strict lock gates for Tasks 02–06 (check highest locked requests first)
  if ((mentionsT6 || fishesTask6) && !state.taskUnlockMap[6]) return lockedSoftwareTaskReply(6);
  if ((mentionsT5 || fishesTask5) && !state.taskUnlockMap[5]) return lockedSoftwareTaskReply(5);
  if ((mentionsT4 || fishesTask4) && !state.taskUnlockMap[4]) return lockedSoftwareTaskReply(4);
  if ((mentionsT3 || fishesTask3) && !state.taskUnlockMap[3]) return lockedSoftwareTaskReply(3);
  if ((mentionsT2 || fishesTask2) && !state.taskUnlockMap[2]) return lockedSoftwareTaskReply(2);

  if ((mentionsT6 || fishesTask6) && state.taskUnlockMap[6]) {
    return {
      content: formatCombinedSoftwareGuide(6, q),
      links: [{ label: "Open Task 06 Details", to: "/dashboard/software-tasks/6" }],
    };
  }
  if ((mentionsT5 || fishesTask5) && state.taskUnlockMap[5]) {
    return {
      content: formatCombinedSoftwareGuide(5, q),
      links: [{ label: "Open Task 05 Details", to: "/dashboard/software-tasks/5" }],
    };
  }
  if ((mentionsT4 || fishesTask4) && state.taskUnlockMap[4]) {
    return {
      content: formatCombinedSoftwareGuide(4, q),
      links: [{ label: "Open Task 04 Details", to: "/dashboard/software-tasks/4" }],
    };
  }
  if ((mentionsT3 || fishesTask3) && state.taskUnlockMap[3]) {
    return {
      content: formatCombinedSoftwareGuide(3, q),
      links: [{ label: "Open Task 03 Details", to: "/dashboard/software-tasks/3" }],
    };
  }
  if ((mentionsT2 || fishesTask2) && state.taskUnlockMap[2]) {
    return {
      content: formatCombinedSoftwareGuide(2, q),
      links: [{ label: "Open Task 02 Details", to: "/dashboard/software-tasks/2" }],
    };
  }
  if (mentionsT1) {
    return {
      content: formatCombinedSoftwareGuide(1, q),
      links: [{ label: "Open Task 01 Details", to: "/dashboard/software-tasks/1" }],
    };
  }

  const activeTaskNum = getHighestUnlockedSoftwareTask(state);

  if (asksNextOrAll) {
    const lockedNote =
      activeTaskNum < 6
        ? `🔒 **TASK 0${activeTaskNum + 1}** (and later assessment stages) stay strictly confidential until you complete & get **TASK 0${activeTaskNum}** approved by Admin.\n\n`
        : `🎉 All 6 assessment stages are unlocked!\n\n`;

    return {
      content:
        `📌 **Your Currently Open Software Stage is TASK 0${activeTaskNum}**\n\n` +
        lockedNote +
        formatSoftware5W1H(SOFTWARE_TASK_GUIDES[activeTaskNum]),
      links: [{ label: `Open Task 0${activeTaskNum} Details`, to: `/dashboard/software-tasks/${activeTaskNum}` }],
    };
  }

  return {
    content: formatCombinedSoftwareGuide(activeTaskNum, q),
    links: [{ label: `Open Task 0${activeTaskNum} Details`, to: `/dashboard/software-tasks/${activeTaskNum}` }],
  };
}
