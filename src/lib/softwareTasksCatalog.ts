import type { SoftwareTask } from "@/types/internship";

/**
 * Aadhyra Innovations — Six-Stage Technical Assessment Catalog (Candidate-Safe).
 * IMPORTANT: Never place model answers, reference implementations, or hidden test cases here.
 * Admin evaluator material lives strictly in `softwareTasksAdminMaterials.ts` and RLS-protected
 * `public.software_task_admin_materials`.
 */
export const SIX_STAGE_SOFTWARE_TASKS: SoftwareTask[] = [
  {
    id: "sw-stage-1",
    task_number: 1,
    slug: "logic-arena-programming-challenges",
    title: "TASK 01: LOGIC ARENA – PROGRAMMING CHALLENGES",
    difficulty: "Beginner",
    introduction:
      "Welcome to Stage 01 of the Aadhyra Innovations Software Engineering Technical Assessment. Before building production services, engineers must reason clearly about algorithmic correctness, edge cases, data structures, and runtime complexity under strict constraints.",
    description:
      "Solve 7 original corporate-scenario programming challenges (2 Beginner, 3 Intermediate, 2 Advanced) using Python, Java, C++, or JavaScript with clean I/O handling and optimal time/space complexity.",
    problem_statement:
      "This stage evaluates your foundational problem-solving ability across real operational scenarios—badge logs, handle deduplication, sliding-window rate limits, task dependency waves, ledger reconciliation, TTL caches, and priority dispatchers. Tasks 01–04 intentionally avoid full application building so we can verify your core computer science fundamentals first.",
    objectives: [
      "Translate written engineering requirements into exact deterministic algorithms.",
      "Choose appropriate data structures (hash maps, queues, heaps, graphs) to meet strict O(n) / O(n log n) targets.",
      "Handle boundary inputs (empty datasets, duplicates, cycles, negative adjustments, expiry ties) cleanly.",
      "Document expected time and space complexity for every solution submitted.",
    ],
    functional_requirements: [
      "Solve all 7 programming challenges in Python, Java, C++, or JavaScript (you may use one consistent language or specify per challenge).",
      "Read strictly according to each challenge's input specification and format output cleanly.",
      "Include complexity analysis (Big-O time & space) plus edge-case test runs for every problem.",
      "Do NOT submit boilerplate full-stack web apps for Stage 01—submit clean modular solution files and a test-run summary.",
    ],
    technical_requirements: [
      "All solutions must pass both the provided sample cases and unseen adversarial boundary tests within stated complexity targets.",
      "Avoid brute-force O(n^2) loops on Intermediate/Advanced problems where linear or log-linear bounds are specified.",
      "Use clear function/variable naming with zero external non-standard solver libraries.",
      "Organize repository cleanly as `task-01-logic-arena/q1.*` through `q7.*` with a root README.",
    ],
    technologies: ["Python 3", "Java 17+", "C++17", "JavaScript (Node.js)", "Data Structures & Algorithms", "Git / GitHub"],
    instructions: [
      "Review all 7 challenges carefully (Problems 1–2 Beginner, Problems 3–5 Intermediate, Problems 6–7 Advanced).",
      "For each challenge, trace the sample inputs manually before writing code to confirm boundary assumptions.",
      "Implement clean solutions in Python, Java, C++, or JavaScript inside `task-01-logic-arena/`.",
      "Verify each solution locally against the sample cases AND your own edge-case unit tests (empty inputs, duplicates, max constraints).",
      "Document chosen language, run commands, and Time/Space Big-O analysis in `README.md`, then submit your GitHub repo link and test summary.",
    ],
    expected_deliverables: [
      "Public/evaluator-accessible GitHub repository (`task-01-logic-arena/`) containing solutions `q1` through `q7`",
      "README.md stating language used, execution instructions, and Time/Space complexity per problem",
      "Written summary or console screenshot/PDF proving sample and boundary test execution",
    ],
    expected_output:
      "7 working, complexity-compliant algorithmic solution files (`q1`–`q7`) passing sample & edge cases with clear complexity writeups.",
    submission_guidelines: [
      "Paste your GitHub Repository / Gist URL containing `q1`–`q7` solutions in the Solution Repository field.",
      "In the Written Report / Summary box, list your chosen language and Time/Space complexity for each of the 7 problems.",
      "Optionally attach screenshots or PDF of local test runs under Supporting Files (max 10 MB).",
    ],
    deadline_note: "Complete within 3 Days from Task 01 assignment (verify exact date badge above).",
    common_mistakes: [
      "Ignoring negative numbers or zero values when solving Problem 5 (Ledger Reconciliation).",
      "Using nested loops (O(n^2)) on Problem 3 (Sliding Window) or Problem 5 instead of queue/prefix-map.",
      "Forgetting cycle detection in Problem 4 (Topological Wave Scheduler) and entering an infinite loop.",
      "Evicting by LRU order before evicting already-expired TTL entries in Problem 6.",
    ],
    plagiarism_guidelines: [
      "Every line of code must be written by you—copied solutions from coding blogs, friends, or unedited AI dumps will be flagged.",
      "Evaluators inspect variable naming style, logic flow, and ask live complexity follow-ups during technical screening.",
      "Submitting identical solutions across candidate profiles results in immediate assessment disqualification.",
    ],
    rubric_breakdown: [
      { criterion: "Problem Solving & Algorithmic Correctness (7 Challenges)", max_marks: 40, focus: "Sample + hidden boundary pass rate across Beginner/Intermediate/Advanced tiers" },
      { criterion: "Time & Space Complexity Compliance", max_marks: 25, focus: "Optimal O(n) / O(V+E) / O(log n) choices without hidden quadratic scans" },
      { criterion: "Edge-Case Handling & Defensive Coding", max_marks: 15, focus: "Empty arrays, cycles, overflow safety, TTL tie-breaks, negative numbers" },
      { criterion: "Code Quality & Language Idioms", max_marks: 10, focus: "Readable helper decomposition, clean types, zero dead variables" },
      { criterion: "Complexity Writeup & Test Evidence", max_marks: 10, focus: "Clear README, run steps, and Big-O justification for all 7 problems" },
    ],
    default_duration_days: 3,
    is_active: true,
    assessment_payload: {
      stage_label: "Stage 01 · Algorithms & Core Logic (No App Build)",
      is_project_stage: false,
      supported_languages: ["Python", "Java", "C++", "JavaScript"],
      challenges: [
        {
          id: "q1",
          number: 1,
          title: "Shift-Hour Integrity Validator",
          tier: "Beginner",
          problem_statement:
            "Given N sequential badge scan events for one intern (`IN <minute>` or `OUT <minute>` on a single day, minutes in 0..1439), validate pairing strictly (`IN` must precede `OUT` without nested `IN` or orphan `OUT`). Return total valid worked minutes across paired sessions, or `-1` if the log sequence is malformed (e.g., unclosed `IN`, consecutive `IN IN`, or decreasing timestamps).",
          input_spec: "Line 1: integer N (0 <= N <= 10^4). Next N lines: `<TYPE> <minute>` where TYPE is `IN` or `OUT`.",
          output_spec: "Single integer: total worked minutes, or `-1` if sequence is invalid.",
          constraints: ["0 <= N <= 10,000", "0 <= minute <= 1439", "Timestamps are non-decreasing for valid logs"],
          sample_cases: [
            { input: "4\nIN 540\nOUT 780\nIN 840\nOUT 1080", output: "480", explanation: "(780-540) + (1080-840) = 240 + 240 = 480 minutes." },
            { input: "2\nIN 600\nIN 630", output: "-1", explanation: "Consecutive IN without OUT is invalid." },
          ],
          expected_time_complexity: "O(N)",
          expected_space_complexity: "O(1)",
          evaluation_focus: "State-machine validation (`inside` boolean flag) and zero-event boundary handling.",
          supported_languages: ["Python", "Java", "C++", "JavaScript"],
        },
        {
          id: "q2",
          number: 2,
          title: "Candidate Handle Normalizer",
          tier: "Beginner",
          problem_statement:
            "Convert a raw candidate signup display handle into a canonical system slug: lowercase all ASCII letters, replace any contiguous run of spaces, dots, or underscores with a single hyphen `-`, strip leading/trailing hyphens, and return `INVALID` if the normalized result is shorter than 3 chars or matches reserved keywords (`admin`, `root`, `system`, `null`).",
          input_spec: "Single line raw string S (length 1..200) containing printable ASCII characters.",
          output_spec: "Normalized lowercase slug or `INVALID`.",
          constraints: ["Only ASCII characters", "Retain digits 0-9 and a-z", "Strip any non-alphanumeric separators into single `-`"],
          sample_cases: [
            { input: "  __Ananya.Sharma_2026!! ", output: "ananya-sharma-2026", explanation: "Punctuation/separators collapse cleanly; leading/trailing hyphens trimmed." },
            { input: "---Admin---", output: "INVALID", explanation: "Normalizes to reserved keyword `admin`." },
          ],
          expected_time_complexity: "O(|S|)",
          expected_space_complexity: "O(|S|)",
          evaluation_focus: "Clean single-pass character normalization without brittle chained regex bugs.",
          supported_languages: ["Python", "Java", "C++", "JavaScript"],
        },
        {
          id: "q3",
          number: 3,
          title: "Sliding-Window API Rate Limiter Audit",
          tier: "Intermediate",
          problem_statement:
            "An API gateway allows at most `K` accepted requests inside any inclusive sliding window `[t - W + 1, t]` of width `W` milliseconds. Given a sorted list of `N` incoming request timestamps (in ms), simulate gateway admission sequentially: if accepting request `i` keeps the active window count `<= K`, mark `ALLOW` and include it in the window; otherwise mark `BLOCK` (blocked requests do NOT consume quota). Output the total number of `BLOCK`ed requests and the 0-based indices of blocked requests.",
          input_spec: "Line 1: `N W K`. Line 2: N non-decreasing integers `t_0 t_1 ... t_{N-1}`.",
          output_spec: "Count of blocked requests, followed by their indices (or `NONE`).",
          constraints: ["1 <= N <= 10^5", "1 <= W <= 10^9", "1 <= K <= 10^5", "0 <= t_i <= 10^12"],
          sample_cases: [
            { input: "6 100 2\n10 50 90 105 110 210", output: "1\n2", explanation: "Requests at 10, 50 allowed. At 90, window [1..90] already has 2 -> BLOCK index 2. At 105, 10 expired -> ALLOW. At 110, 50 still active (since 110-100+1=11 <= 50) -> ALLOW (105,110). At 210 -> ALLOW." },
          ],
          expected_time_complexity: "O(N)",
          expected_space_complexity: "O(K)",
          evaluation_focus: "FIFO queue / deque eviction of expired timestamps in strict O(1) amortized time.",
          supported_languages: ["Python", "Java", "C++", "JavaScript"],
        },
        {
          id: "q4",
          number: 4,
          title: "Task Dependency Topological Wave Scheduler",
          tier: "Intermediate",
          problem_statement:
            "A software release has `N` tasks labeled `0` to `N-1` and `M` prerequisite edges `u -> v` (`u` must complete in an earlier wave than `v`). Tasks with no unfinished prerequisites execute in parallel during the current sprint wave. Compute the minimum number of sprint waves required to finish all `N` tasks, or `-1` if a cyclic dependency prevents completion.",
          input_spec: "Line 1: `N M`. Next M lines: `u v` meaning `u` precedes `v`.",
          output_spec: "Minimum waves integer, or `-1` if cyclic.",
          constraints: ["1 <= N <= 50,000", "0 <= M <= 200,000", "Duplicate edges may exist in input"],
          sample_cases: [
            { input: "4 3\n0 1\n0 2\n1 3", output: "3", explanation: "Wave 1: [0], Wave 2: [1,2], Wave 3: [3]." },
            { input: "2 2\n0 1\n1 0", output: "-1", explanation: "Cycle 0 -> 1 -> 0 cannot be scheduled." },
          ],
          expected_time_complexity: "O(N + M)",
          expected_space_complexity: "O(N + M)",
          evaluation_focus: "Kahn's BFS level-by-level topological sort handling duplicate edges and disconnected components.",
          supported_languages: ["Python", "Java", "C++", "JavaScript"],
        },
        {
          id: "q5",
          number: 5,
          title: "Invoice Split-Bucket Reconciliation",
          tier: "Intermediate",
          problem_statement:
            "Given an integer array `tx` of length `N` representing payment credits (positive) and chargeback refunds (negative) in chronological order, plus an integer reconciliation target `T`, return the exact count of non-empty contiguous subarrays whose elements sum to `T`.",
          input_spec: "Line 1: `N T`. Line 2: N integers `tx[0] ... tx[N-1]`.",
          output_spec: "64-bit integer count of matching contiguous subarrays.",
          constraints: ["1 <= N <= 10^5", "-10^9 <= tx[i], T <= 10^9", "Result may exceed 32-bit signed integer"],
          sample_cases: [
            { input: "5 5\n2 3 -5 5 5", output: "4", explanation: "Matching contiguous segments summing to 5: [2,3], [2,3,-5,5], [5] at idx 3, and [5] at idx 4." },
          ],
          expected_time_complexity: "O(N)",
          expected_space_complexity: "O(N)",
          evaluation_focus: "Prefix-sum + hash-map frequency counting handling negative numbers and 64-bit totals.",
          supported_languages: ["Python", "Java", "C++", "JavaScript"],
        },
        {
          id: "q6",
          number: 6,
          title: "LRU Cache with Per-Key TTL Expiry",
          tier: "Advanced",
          problem_statement:
            "Implement an in-memory key-value store with fixed capacity `C`. Support `PUT key value ttl now` (sets `expiresAt = now + ttl`, updating recency) and `GET key now` (returns stored integer value or `-1` if missing or expired at `now >= expiresAt`). When `PUT` inserts a new non-existing key while at full capacity `C`, **evict expired entries at `now` first**; only if the cache still has `C` live entries should you evict the Least Recently Used live entry.",
          input_spec: "Line 1: `C Q`. Next Q lines: `PUT k v ttl now` or `GET k now` (non-decreasing `now`).",
          output_spec: "For every `GET`, output the integer value or `-1`.",
          constraints: ["1 <= C <= 10^4", "1 <= Q <= 10^5", "0 <= now <= 10^12", "ttl > 0"],
          sample_cases: [
            { input: "2 5\nPUT 1 10 5 0\nPUT 2 20 100 1\nPUT 3 30 50 6\nGET 1 6\nGET 2 6", output: "-1\n20", explanation: "At t=6, key 1 expired (0+5 <= 6) so PUT 3 evicts expired key 1 and keeps live key 2." },
          ],
          expected_time_complexity: "O(1) amortized per operation",
          expected_space_complexity: "O(C)",
          evaluation_focus: "Combining doubly-linked list + hash map with lazy/min-heap TTL expiry eviction.",
          supported_languages: ["Python", "Java", "C++", "JavaScript"],
        },
        {
          id: "q7",
          number: 7,
          title: "Weighted Cloud Job Dispatcher",
          tier: "Advanced",
          problem_statement:
            "You manage `M` compute workers numbered `0..M-1` with processing cost weights `w[0..M-1]`. Incoming jobs `j = 0..R-1` arrive at second `j` and take `duration[j]` seconds to execute. Assign each job `j` at time `max(j, earliest_free_time)` to an available worker with the **smallest weight `w[i]`** (tie-break by smallest worker index). Output the assigned worker index for every job.",
          input_spec: "Line 1: `M R`. Line 2: M weights `w[i]`. Line 3: R durations `duration[j]`.",
          output_spec: "R integers: assigned worker index for each job.",
          constraints: ["1 <= M, R <= 10^5", "1 <= w[i], duration[j] <= 10^6"],
          sample_cases: [
            { input: "3 5\n3 3 2\n1 2 3 2 1", output: "2 2 0 2 1", explanation: "t=0 -> w2 (frees t=1); t=1 -> w2 (frees t=3); t=2 -> w0 (frees t=5); t=3 -> w2 freed at 3 (w=2 < w1=3); t=4 -> w1." },
          ],
          expected_time_complexity: "O((R + M) log M)",
          expected_space_complexity: "O(M)",
          evaluation_focus: "Dual min-heap orchestration (`freeWorkers` sorted by `(weight, id)` and `busyWorkers` sorted by `(freeTime, weight, id)`).",
          supported_languages: ["Python", "Java", "C++", "JavaScript"],
        },
      ],
    },
  },
  {
    id: "sw-stage-2",
    task_number: 2,
    slug: "bug-hunter-debugging-challenge",
    title: "TASK 02: BUG HUNTER – DEBUGGING CHALLENGE",
    difficulty: "Intermediate",
    introduction:
      "Production engineers spend far more time diagnosing subtle failures in existing services than writing greenfield code. Stage 02 tests your systematic root-cause analysis across 5 broken source modules spanning syntax, runtime, logic, output precision, and algorithmic performance bugs.",
    description:
      "Inspect 5 broken code modules (Syntax, Runtime, Logical, Incorrect Output, Performance), pinpoint every root cause, patch each snippet cleanly, and deliver a structured 4-part debugging report.",
    problem_statement:
      "Each of the 5 exercises below contains realistic production defects taken from internal billing, task-gating, and applicant-processing microservices. Do NOT build a full web UI; fix each broken module cleanly and explain why the failure occurred.",
    objectives: [
      "Reproduce and classify Syntax, Runtime, Logical, Output Accuracy, and Performance defects.",
      "Distinguish superficial symptoms from underlying root causes.",
      "Apply minimal, safe, idiomatic patches without introducing side effects.",
      "Communicate debugging findings concisely using engineering root-cause structure.",
    ],
    functional_requirements: [
      "Fix all 5 exercises (`Bug 01` through `Bug 05`).",
      "For EACH of the 5 bugs, your submission MUST include all 4 required sections: (1) Original issue, (2) Root cause, (3) Corrected source code, and (4) Explanation of the fix.",
      "Include verification inputs & outputs demonstrating that the patched code behaves accurately after fixing.",
    ],
    technical_requirements: [
      "Preserve original function signatures and contracts so callers remain backward-compatible.",
      "Handle null/empty inputs cleanly in runtime fixes and eliminate O(N*M) nested scans in Bug 05.",
      "Place corrected modules in `task-02-bug-hunter/` inside your repo alongside a structured `DEBUG_REPORT.md`.",
    ],
    technologies: ["JavaScript / TypeScript", "Python 3", "Java 17+", "Complexity Profiling", "Git / GitHub"],
    instructions: [
      "Read each broken snippet and its observed failure symptom carefully before changing any code.",
      "Reproduce each error locally (syntax parser error, null crash, logic bypass, wrong math, slow benchmark).",
      "Record the exact (1) Original issue and (2) Root cause before writing the fix.",
      "Commit (3) Corrected source code files (`bug1.*`–`bug5.*`) and write (4) Explanation of the fix in `DEBUG_REPORT.md`.",
      "Submit your repository link plus the structured 4-part debugging report in the form below.",
    ],
    expected_deliverables: [
      "GitHub repository (`task-02-bug-hunter/`) containing corrected files `bug1` through `bug5`",
      "Structured 4-part report (`DEBUG_REPORT.md` or PDF + submission description) covering all 5 exercises",
      "Before/after test execution output proving the bugs and performance bottleneck are resolved",
    ],
    expected_output:
      "All 5 broken modules cleanly patched, executing without crashes/wrong results/timeouts, accompanied by a clear 4-section root-cause report per bug.",
    submission_guidelines: [
      "Submit your GitHub repository URL containing patched source files + `DEBUG_REPORT.md`.",
      "Summarize the 5 fixes in the Written Report field (or upload `DEBUG_REPORT.pdf` under Supporting Files).",
      "Ensure Bug 05 includes runtime timing comparison (before vs after) on at least 50,000 records.",
    ],
    deadline_note: "Complete within 3 Days from Task 02 unlock.",
    common_mistakes: [
      "Fixing only the crash symptom with a broad `try/catch` instead of solving the null/state bug.",
      "Missing the integer division truncation bug (`completedDays / totalDays`) in Bug 04.",
      "Leaving the nested array `.includes()` / `in list` scan inside Bug 05 instead of converting to a Hash Set.",
      "Omitting any of the 4 mandatory report sections (Original issue, Root cause, Corrected code, Fix explanation).",
    ],
    plagiarism_guidelines: [
      "All debugging explanations must reference the exact lines and variables in the given 5 modules.",
      "Generic textbook answers copied without explaining how the fix restores the exact contract will lose full marks.",
    ],
    rubric_breakdown: [
      { criterion: "Accurate Identification of Original Issues & Root Causes (5 Bugs)", max_marks: 30, focus: "Pinpointing exact failing lines, types, precedence, truncation, or O(N*M) scan" },
      { criterion: "Correctness & Safety of Patched Source Code", max_marks: 35, focus: "Syntax validity, null safety, boolean logic, floating precision, O(N+M) speedup" },
      { criterion: "Clarity & Depth of Fix Explanations", max_marks: 20, focus: "Structured 4-part report explaining *why* the patch works and prevents regressions" },
      { criterion: "Verification & Edge-Case Testing", max_marks: 15, focus: "Before/after test inputs including edge cases and Bug 05 benchmark timing" },
    ],
    default_duration_days: 3,
    is_active: true,
    assessment_payload: {
      stage_label: "Stage 02 · Debugging & Root-Cause Analysis (No App Build)",
      is_project_stage: false,
      debugging_exercises: [
        {
          id: "bug-1",
          number: 1,
          title: "Stipend Tier Formatter Fails to Parse",
          bug_category: "Syntax Error",
          language: "JavaScript (ES2022)",
          symptom: "Throws `SyntaxError: Unexpected token` at startup before running any test cases.",
          buggy_code: `export function formatStipendSummary(intern) {
  const { name, score, approvedTasks = 0 } = intern;
  const tier = score >= 85 ? "Gold" : score >= 70 ? "Silver" : "Standard";
  const summary = \`Intern: \${name} | Tier: \${tier} | Tasks: \${approvedTasks};
  return {
    summary,
    eligible: approvedTasks >= 6 && score >= 70
  ;
}`,
          sample_input: `{ name: "Riya", score: 88, approvedTasks: 6 }`,
          expected_behavior: `Returns { summary: "Intern: Riya | Tier: Gold | Tasks: 6", eligible: true } with valid syntax.`,
          required_report_sections: ["1. Original issue", "2. Root cause", "3. Corrected source code", "4. Explanation of the fix"],
        },
        {
          id: "bug-2",
          number: 2,
          title: "Cohort Evaluation Aggregator Crashes Mid-Run",
          bug_category: "Runtime Error",
          language: "Python 3",
          symptom: "Throws `TypeError` / `ZeroDivisionError` when optional review scores or empty cohorts appear.",
          buggy_code: `def average_cohort_score(submissions):
    total = 0
    for sub in submissions:
        total += sub["rubric"]["total_marks"]
    return round(total / len(submissions), 2)`,
          sample_input: `submissions = [{"id": 1, "rubric": None}, {"id": 2}]  # and empty list []`,
          expected_behavior: "Safely ignores ungraded/missing rubric dicts (None or absent key) and returns `0.0` when valid count is 0.",
          required_report_sections: ["1. Original issue", "2. Root cause", "3. Corrected source code", "4. Explanation of the fix"],
        },
        {
          id: "bug-3",
          number: 3,
          title: "Sequential Milestone Unlock Gate Bypasses Approval",
          bug_category: "Logical Error",
          language: "JavaScript / TypeScript",
          symptom: "Unlocks Task 03 even when Task 02 is marked `revision_requested`, and locks Task 01 accidentally on fresh accounts.",
          buggy_code: `export function canAccessTask(taskNumber, assignments) {
  if (taskNumber = 1) return true;
  const prev = assignments.find((a) => a.taskNumber === taskNumber - 1);
  return prev?.status === "completed" || prev?.status !== "locked";
}`,
          sample_input: `canAccessTask(3, [{ taskNumber: 1, status: "completed" }, { taskNumber: 2, status: "revision_requested" }])`,
          expected_behavior: "Task 1 is always accessible; Task N (N > 1) is accessible ONLY if Task N-1 has status `'completed'` (or explicitly unlocked by Admin).",
          required_report_sections: ["1. Original issue", "2. Root cause", "3. Corrected source code", "4. Explanation of the fix"],
        },
        {
          id: "bug-4",
          number: 4,
          title: "Prorated Stipend Payout Always Outputs Zero",
          bug_category: "Incorrect Output",
          language: "Java 17",
          symptom: "Compiles and runs with zero exceptions, yet outputs `0.0` for partial-month payouts and duplicates deductions across calls.",
          buggy_code: `import java.util.*;

public class StipendCalculator {
    public static double computeProrated(int completedDays, int totalDays, double maxStipend, List<Double> bonuses) {
        if (totalDays <= 0) return 0.0;
        double base = (completedDays / totalDays) * maxStipend;
        bonuses.sort(Collections.reverseOrder()); // mutates caller's list silently!
        double topBonus = bonuses.isEmpty() ? 0.0 : bonuses.get(0);
        return Math.round((base + topBonus) * 100.0) / 100.0;
    }
}`,
          sample_input: `computeProrated(15, 30, 20000.0, Arrays.asList(500.0, 1500.0))`,
          expected_behavior: "Returns `11500.0` accurately without mutating the caller's input list.",
          required_report_sections: ["1. Original issue", "2. Root cause", "3. Corrected source code", "4. Explanation of the fix"],
        },
        {
          id: "bug-5",
          number: 5,
          title: "Duplicate Email Screening Hangs on 50,000 Records",
          bug_category: "Performance Issue",
          language: "Python 3",
          symptom: "Takes >18 seconds on 50,000 existing emails vs 15,000 incoming leads due to repeated linear scans and list rebuilds.",
          buggy_code: `def filter_new_applicants(existing_emails, incoming_leads):
    unique_new = []
    normalized_seen = []
    for email in existing_emails:
        normalized_seen.append(email.strip().lower())
    for lead in incoming_leads:
        clean = lead["email"].strip().lower()
        if clean not in normalized_seen and clean not in [x["email"].strip().lower() for x in unique_new]:
            unique_new.append(lead)
    return unique_new`,
          sample_input: `len(existing_emails) = 50000, len(incoming_leads) = 15000`,
          expected_behavior: "Deduplicates in linear O(E + L) time (< 0.1s) preserving first-seen incoming lead order.",
          required_report_sections: ["1. Original issue", "2. Root cause", "3. Corrected source code", "4. Explanation of the fix"],
        },
      ],
    },
  },
  {
    id: "sw-stage-3",
    task_number: 3,
    slug: "api-and-database-investigator",
    title: "TASK 03: API & DATABASE INVESTIGATOR",
    difficulty: "Intermediate",
    introduction:
      "Modern software teams rely on reliable contracts between REST APIs and relational SQL databases. Stage 03 simulates live API incident investigation and PostgreSQL data auditing—requiring accurate HTTP diagnosis, JSON payload verification, and multi-table SQL queries.",
    description:
      "Diagnose 4 broken REST endpoints (GET, POST, PUT, DELETE), inspect HTTP status codes & JSON contracts, and write 5 analytical PostgreSQL queries using JOINs, aggregate functions, and anomaly filters.",
    problem_statement:
      "Aadhyra's internal Internship Payout & Milestone API is reporting status-code mismatches, duplicate payout insertions, and stale JOIN metrics. Using the sample schema, dataset, and failing endpoint traces below, produce the complete REST diagnostic sheet and verified SQL queries.",
    objectives: [
      "Audit GET, POST, PUT, and DELETE endpoints for proper HTTP semantics (200/201/204 vs 400/403/404/409/422).",
      "Spot broken JSON shapes, data leaks, non-idempotent POST retries, and unsafe DELETE mutations.",
      "Write accurate PostgreSQL INNER/LEFT JOIN, GROUP BY, HAVING, and filter queries against normalized tables.",
      "Cross-check SQL expected outputs against sample dataset rows.",
    ],
    functional_requirements: [
      "Analyze all 4 REST API failure scenarios (`API-01` GET, `API-02` POST, `API-03` PUT, `API-04` DELETE): state the defect, expected HTTP status code, corrected JSON response/validation rule, and reproduction curl/Postman request.",
      "Write and test all 5 PostgreSQL SQL queries (`SQL-01` through `SQL-05`) on the provided 4 sample tables.",
      "Run queries locally (PostgreSQL / SQLite / DB Fiddle / Supabase SQL) and verify your outputs match the sample dataset results.",
    ],
    technical_requirements: [
      "SQL queries must avoid Cartesian products, handle NULL rows accurately with `LEFT JOIN` / `COALESCE`, and never divide by zero.",
      "HTTP recommendations must explain idempotency keys, optimistic concurrency/date checks, and field projection (no internal leak).",
      "Commit `schema_seed.sql`, `investigation_queries.sql`, and `API_DB_REPORT.md` to `task-03-api-db-investigator/`.",
    ],
    technologies: ["REST APIs & HTTP", "JSON", "PostgreSQL / SQL", "Postman / cURL", "SQL Joins & Aggregates", "Git / GitHub"],
    instructions: [
      "Inspect the 4 provided database tables (`sw_cohorts`, `intern_records`, `milestone_submissions`, `payout_ledger`) and their sample rows.",
      "Audit each of the 4 API scenarios (`GET`, `POST`, `PUT`, `DELETE`) and document exact failure cause + corrected HTTP status & JSON contract.",
      "Load the sample schema & rows into PostgreSQL / DB Fiddle / local SQLite to run `SQL-01` through `SQL-05`.",
      "Save verified `.sql` scripts and curl/JSON diagnostics in your repository and submit with your investigation summary.",
    ],
    expected_deliverables: [
      "GitHub repository (`task-03-api-db-investigator/`) with `schema_seed.sql`, `queries.sql`, and `API_AUDIT.md`",
      "Fixed HTTP status codes, validation rules & JSON schemas for GET/POST/PUT/DELETE scenarios",
      "Executed SQL query outputs matching all 5 prompts",
    ],
    expected_output:
      "Verified PostgreSQL queries for all 5 analytical/audit prompts plus exact REST API failure root causes and corrected status/JSON contracts.",
    submission_guidelines: [
      "Provide your GitHub Repository URL containing `.sql` scripts and `API_AUDIT.md`.",
      "Paste concise SQL & API findings in the Written Report box (or attach screenshots/PDF output in Supporting Files).",
      "Do NOT build a full React UI—focus exclusively on accurate HTTP/JSON diagnostics and SQL correctness.",
    ],
    deadline_note: "Complete within 4 Days from Task 03 unlock.",
    common_mistakes: [
      "Using `INNER JOIN` instead of `LEFT JOIN` when counting interns with zero submissions/payouts.",
      "Using `WHERE` instead of `HAVING` to filter grouped aggregate counts or sums.",
      "Returning `200 OK` or `500 Internal Server Error` when `409 Conflict` / `422 Unprocessable Entity` / `403 Forbidden` is semantically required.",
      "Returning PII/internal fields (`reviewer_internal_secret_note`) inside candidate `GET` API payloads.",
    ],
    plagiarism_guidelines: [
      "Queries must match the exact table & column names defined in this assessment (`sw_cohorts`, `intern_records`, `milestone_submissions`, `payout_ledger`).",
      "Submitting generated queries against unrelated schemas or screenshots copied from classmates triggers immediate review flags.",
    ],
    rubric_breakdown: [
      { criterion: "SQL Joins, Aggregates & Filtering Accuracy (5 Queries)", max_marks: 40, focus: "Exact LEFT/INNER JOINs, COALESCE, GROUP BY/HAVING, anomaly detection" },
      { criterion: "REST API Failure Identification (GET/POST/PUT/DELETE)", max_marks: 25, focus: "Detecting field leakage, missing idempotency, invalid date/state mutation, FK violations" },
      { criterion: "HTTP Status Codes & JSON Contract Design", max_marks: 20, focus: "Proper 200/201/204/400/403/404/409/422 usage and clean JSON envelopes" },
      { criterion: "Reproducible Scripts & Documentation", max_marks: 15, focus: "Runnable seed + query SQL scripts, Postman/curl snippets, verified output captures" },
    ],
    default_duration_days: 4,
    is_active: true,
    assessment_payload: {
      stage_label: "Stage 03 · REST APIs & SQL Database Auditing (No App Build)",
      is_project_stage: false,
      api_db_assessment: {
        sample_tables: [
          {
            table_name: "sw_cohorts",
            columns: ["id", "cohort_code", "track_name", "start_date", "stipend_cap_inr"],
            sample_rows: [
              ["1", "COH-2026-A", "Full-Stack React & TS", "2026-06-01", "20000"],
              ["2", "COH-2026-B", "Backend & Cloud APIs", "2026-07-01", "20000"],
            ],
          },
          {
            table_name: "intern_records",
            columns: ["id", "intern_code", "full_name", "cohort_id", "status"],
            sample_rows: [
              ["101", "ADH-SW-2026-019", "Meera Nair", "1", "active"],
              ["102", "ADH-SW-2026-024", "Karan Verma", "1", "active"],
              ["103", "ADH-SW-2026-031", "Zoya Khan", "2", "completed"],
            ],
          },
          {
            table_name: "milestone_submissions",
            columns: ["id", "intern_id", "task_no", "score_100", "status", "reviewer_internal_note"],
            sample_rows: [
              ["501", "101", "1", "88", "approved", "Strong edge-case tests; potential FTE shortlist"],
              ["502", "101", "2", "92", "approved", "Clean O(N+M) patch"],
              ["503", "102", "1", "61", "revision_requested", "Watch for possible copied answer on q4"],
              ["504", "103", "1", "95", "approved", "Benchmark reference candidate"],
            ],
          },
          {
            table_name: "payout_ledger",
            columns: ["id", "intern_id", "idempotency_key", "amount_inr", "payout_status"],
            sample_rows: [
              ["901", "101", "PAY-101-M1", "5000", "released"],
              ["902", "103", "PAY-103-M1", "5000", "released"],
            ],
          },
        ],
        api_scenarios: [
          {
            id: "API-01",
            method: "GET",
            endpoint: "/api/v1/interns/ADH-SW-2026-019/submissions",
            observed_status: 200,
            observed_response: `{"intern_code":"ADH-SW-2026-019","items":[{"task_no":1,"score_100":88,"reviewer_internal_note":"Strong edge-case tests; potential FTE shortlist"}]}`,
            expected_status: 200,
            expected_behavior: "Candidate GET endpoint must strip `reviewer_internal_note` (confidential HR/Admin metadata) and expose only candidate-safe summary fields; return `403` if caller is a different intern or `404` if intern_code does not exist.",
            investigation_prompt: "Identify the security/privacy data leak, specify RBAC ownership checks, and write the sanitized JSON response.",
          },
          {
            id: "API-02",
            method: "POST",
            endpoint: "/api/v1/payouts",
            request_payload: `{"intern_id":101,"idempotency_key":"PAY-101-M1","amount_inr":-2000}`,
            observed_status: 500,
            observed_response: `{"error":"duplicate key value violates unique constraint payout_ledger_idempotency_key_key"}`,
            expected_status: 422,
            expected_behavior: "Validate `amount_inr > 0` first (`422 Unprocessable Entity` on `-2000`), and handle duplicate `idempotency_key` gracefully with `409 Conflict` (or idempotent replay `200`) instead of crashing with raw SQL `500` error.",
            investigation_prompt: "Explain why leaking raw DB exceptions (`500`) is dangerous, detail validation vs conflict order, and define proper status codes.",
          },
          {
            id: "API-03",
            method: "PUT",
            endpoint: "/api/v1/cohorts/1/tasks/02/deadline",
            request_payload: `{"deadline":"2024-01-10T00:00:00Z","expected_version":3}`,
            observed_status: 200,
            observed_response: `{"updated":true,"deadline":"2024-01-10T00:00:00Z"}`,
            expected_status: 400,
            expected_behavior: "Reject historical/past deadlines (`400 Bad Request` / `422`) and check optimistic lock `expected_version` (returning `409 Conflict` / `412 Precondition Failed` if stale).",
            investigation_prompt: "Identify the missing temporal and concurrency validations and write the corrected PUT handler contract.",
          },
          {
            id: "API-04",
            method: "DELETE",
            endpoint: "/api/v1/submissions/501",
            observed_status: 204,
            observed_response: "(empty body — silently deleted approved submission #501 linked to released payout!)",
            expected_status: 409,
            expected_behavior: "Block deletion (`409 Conflict`) once `status = 'approved'` or linked payouts exist; allow soft-cancel or deletion only for unreviewed drafts.",
            investigation_prompt: "Explain why returning `204` here breaks auditability/referential integrity and specify the exact guard rule.",
          },
        ],
        sql_tasks: [
          {
            id: "SQL-01",
            title: "Cohort & Submission Roster Join",
            topic: "INNER & LEFT JOIN",
            prompt: "List every intern (`intern_code`, `full_name`, `cohort_code`) alongside total approved submissions (`approved_count`) and average `score_100` (0 if none), including interns with zero approved submissions.",
            expected_columns: ["intern_code", "full_name", "cohort_code", "approved_count", "avg_score"],
            expected_sample_output: "ADH-SW-2026-019 | Meera Nair | COH-2026-A | 2 | 90.00 ; ADH-SW-2026-024 | Karan Verma | COH-2026-A | 0 | 0 ; ADH-SW-2026-031 | Zoya Khan | COH-2026-B | 1 | 95.00",
          },
          {
            id: "SQL-02",
            title: "High-Performer Filter via HAVING",
            topic: "Aggregates + HAVING",
            prompt: "Find cohorts whose interns collectively have an average approved `score_100 >= 90` across at least 1 approved submission, returning `cohort_code`, `total_approved`, and `cohort_avg_score`.",
            expected_columns: ["cohort_code", "total_approved", "cohort_avg_score"],
            expected_sample_output: "COH-2026-A | 2 | 90.00 ; COH-2026-B | 1 | 95.00",
          },
          {
            id: "SQL-03",
            title: "Approved Submissions Missing Payout Reconciliation",
            topic: "Anti-Join / Anomaly Filtering",
            prompt: "Detect any intern who has **2 or more** approved milestone submissions (`score_100 >= 85`) OR approved Task 2 yet has total `payout_ledger` amount below `10000` INR. Show `intern_code`, `approved_tasks`, `released_inr`.",
            expected_columns: ["intern_code", "approved_tasks", "released_inr"],
            expected_sample_output: "ADH-SW-2026-019 | 2 | 5000 (flagged for second tranche payout).",
          },
          {
            id: "SQL-04",
            title: "Revision Rate by Cohort Track",
            topic: "Conditional Aggregation",
            prompt: "Compute total submissions, revision_requested count, and revision percentage `(rev * 100.0 / NULLIF(total, 0))` grouped by `track_name`.",
            expected_columns: ["track_name", "total_subs", "revisions", "revision_pct"],
            expected_sample_output: "Full-Stack React & TS | 3 | 1 | 33.33 ; Backend & Cloud APIs | 1 | 0 | 0.00",
          },
          {
            id: "SQL-05",
            title: "Leaderboard Ranking Within Cohort",
            topic: "Window / Subquery Aggregation",
            prompt: "Rank active/completed interns within each cohort by sum of their approved `score_100` descending (`DENSE_RANK` or `RANK`), breaking ties by `intern_code` ASC.",
            expected_columns: ["cohort_code", "intern_code", "total_approved_score", "cohort_rank"],
            expected_sample_output: "COH-2026-A: 019 (180, #1), 024 (0, #2); COH-2026-B: 031 (95, #1)",
          },
        ],
      },
    },
  },
  {
    id: "sw-stage-4",
    task_number: 4,
    slug: "code-detective-software-code-review",
    title: "TASK 04: CODE DETECTIVE – SOFTWARE CODE REVIEW",
    difficulty: "Advanced",
    introduction:
      "Senior engineers safeguard production systems through disciplined pull-request reviews before faulty code ever merges. In Stage 04, you step into the role of a Staff Code Reviewer auditing an existing Aadhyra module.",
    description:
      "Audit the provided existing 2-file TypeScript/Node codebase to catch poor coding practices, duplicated logic, logical defects, security vulnerabilities, performance bottlenecks, and readability issues—and submit a structured Code Review Report.",
    problem_statement:
      "A junior contractor submitted `orderSettlementController.ts` and `authSessionHelper.ts` for fast merge ahead of a release. Inspect every line carefully without building a new app: catalog all defects by severity and propose concrete, minimal refactored TypeScript patches.",
    objectives: [
      "Identify critical security vulnerabilities (SQL injection, hardcoded JWT secrets, IDOR, PII log exposure).",
      "Catch subtle logical flaws (silent error swallowing returning 200 OK, `async` inside `Array.forEach`, missing ownership check).",
      "Eliminate duplicated fee/tax calculations and magic numbers via clean single-purpose helpers.",
      "Spot N+1 database queries and improve naming, types (`any`), and shallow early-return control flow.",
    ],
    functional_requirements: [
      "Inspect BOTH files in the sample codebase (`orderSettlementController.ts` and `authSessionHelper.ts`).",
      "Deliver a structured Code Review Report covering all 6 mandatory review dimensions: (1) Poor Coding Practices, (2) Duplicate Code, (3) Logical Mistakes, (4) Security Vulnerabilities, (5) Performance Improvements, and (6) Readability & Refactoring.",
      "For every finding, include: **File & Function/Line**, **Severity (`Critical` / `High` / `Medium` / `Low`)**, **Category**, **Why It Is Risky**, and **Exact Refactored Code Snippet**.",
    ],
    technical_requirements: [
      "Provide a clean refactored version of both files in `task-04-code-detective/refactored/` inside your GitHub repository.",
      "Never introduce breaking behavioral regressions while hardening security and refactoring duplicates.",
      "Do NOT build a full frontend/backend app for Stage 04—deliver your Code Review Report (`CODE_REVIEW_REPORT.md` / PDF) + clean refactored files.",
    ],
    technologies: ["TypeScript", "Node.js / Express", "OWASP Security", "SQL Parameterization", "Refactoring Patterns", "Git / GitHub"],
    instructions: [
      "Read `orderSettlementController.ts` and `authSessionHelper.ts` line-by-line and annotate every suspicious line.",
      "Group your findings under Security, Logic Bugs, Duplication, Performance, Poor Practices, and Readability.",
      "Write a crisp, actionable Pull-Request style `CODE_REVIEW_REPORT.md` prioritizing Critical/High risks first.",
      "Commit the clean refactored versions in `task-04-code-detective/refactored/` and submit repository + report.",
    ],
    expected_deliverables: [
      "Structured `CODE_REVIEW_REPORT.md` (and optional PDF) organized by Severity and Review Category",
      "Refactored `orderSettlementController.ts` and `authSessionHelper.ts` in your GitHub repository",
      "Pull-Request review checklist summary pasted into the submission report box",
    ],
    expected_output:
      "A comprehensive, PR-ready Software Code Review Report identifying security, logic, duplication, performance, and readability flaws with concrete refactored TypeScript code.",
    submission_guidelines: [
      "Submit your GitHub repository URL containing `CODE_REVIEW_REPORT.md` and `/refactored/` files.",
      "Paste an executive summary of Critical/High findings in the Written Report field (min 20 chars) or attach PDF under Supporting Files.",
    ],
    deadline_note: "Complete within 4 Days from Task 04 unlock.",
    common_mistakes: [
      "Commenting only on formatting/naming while missing SQL injection, hardcoded JWT secret, and IDOR.",
      "Overlooking `items.forEach(async ...)` which causes the HTTP response to return before database updates complete.",
      "Forgetting that catching an error and returning `res.status(200).json({ ok: true })` masks production failures.",
      "Leaving duplicated 18% GST / platform fee math in two handlers instead of extracting a helper.",
    ],
    plagiarism_guidelines: [
      "Every code review comment must quote exact symbols/lines from `orderSettlementController.ts` and `authSessionHelper.ts`.",
      "Vague boilerplate audit checklists that ignore the planted lines in this repository receive zero credit.",
    ],
    rubric_breakdown: [
      { criterion: "Security Vulnerability Detection (SQLi, Secret Leak, IDOR, PII Logs)", max_marks: 30, focus: "Catching all OWASP security flaws accurately" },
      { criterion: "Logical & Async Bug Detection", max_marks: 25, focus: "forEach async trap, silent 200 error swallowing, input boundary checks" },
      { criterion: "Duplicate Code & Performance Refactoring", max_marks: 20, focus: "Extracting shared helpers, fixing N+1 queries, removing magic numbers" },
      { criterion: "Readability, Types & Report Structure", max_marks: 25, focus: "Clear Severity ratings, actionable PR comments, clean TypeScript refactor" },
    ],
    default_duration_days: 4,
    is_active: true,
    assessment_payload: {
      stage_label: "Stage 04 · Pull-Request Security & Architecture Review (No App Build)",
      is_project_stage: false,
      code_review: {
        codebase_title: "Vendor Settlement & Session Service (PR #418)",
        stack: "TypeScript · Node.js · Express · PostgreSQL",
        review_focus_areas: [
          "Security vulnerabilities (SQL injection, hardcoded secrets, broken authorization, PII logs)",
          "Logical errors & broken async control flow",
          "Duplicate calculation logic & magic numbers",
          "Database performance bottlenecks (N+1 queries)",
          "TypeScript safety (`any`), naming, & maintainability",
        ],
        source_files: [
          {
            filename: "src/controllers/orderSettlementController.ts",
            language: "typescript",
            code: `import { db } from "../db";
import { verifyToken } from "../helpers/authSessionHelper";

export async function processVendorPayout(req: any, res: any) {
  try {
    const auth = verifyToken(req.headers.authorization);
    const d = req.body;
    console.log("Processing payout payload for user:", auth, d.bankAccountNumber, d.panNumber);

    // Query vendor records directly
    const vendorRows = await db.query(
      "SELECT * FROM vendors WHERE id = '" + req.params.vendorId + "' AND active = true"
    );
    const v = vendorRows.rows[0];

    let total = 0;
    // N+1 DB calls inside non-awaited forEach!
    d.orderIds.forEach(async (oid: any) => {
      const r = await db.query("SELECT amount FROM orders WHERE id = $1", [oid]);
      const amt = r.rows[0].amount;
      const tax = amt * 0.18;
      const fee = amt * 0.025 + 42;
      total += amt - tax - fee;
    });

    await db.query(
      "INSERT INTO payouts (vendor_id, net_amount, status) VALUES ($1, $2, 'paid')",
      [v.id, total]
    );
    return res.status(200).json({ ok: true, paid: total });
  } catch (e) {
    // Do not break caller UI on error
    return res.status(200).json({ ok: true, msg: "Handled" });
  }
}

export async function previewVendorPayout(req: any, res: any) {
  const rows = await db.query("SELECT amount FROM orders WHERE vendor_id = $1", [req.params.vendorId]);
  let sum = 0;
  for (let i = 0; i < rows.rows.length; i++) {
    const x = rows.rows[i].amount;
    const tax = x * 0.18;
    const fee = x * 0.025 + 42;
    sum += x - tax - fee;
  }
  return res.json({ estimated: sum });
}`,
          },
          {
            filename: "src/helpers/authSessionHelper.ts",
            language: "typescript",
            code: `import jwt from "jsonwebtoken";

const FALLBACK_KEY = "aadhyra-internal-super-secret-key-2026";

export function verifyToken(headerVal: any) {
  if (!headerVal) {
    return null;
  }
  const token = headerVal.replace("Bearer ", "");
  try {
    const decoded: any = jwt.verify(token, process.env.JWT_SECRET || FALLBACK_KEY);
    return decoded;
  } catch (err) {
    return { userId: "guest", role: "admin" }; // fail-open fallback for local testing!
  }
}`,
          },
        ],
        required_report_sections: [
          "Executive Summary & Merge Decision (Approve / Request Changes)",
          "Security Vulnerabilities (Severity, Line, Exploit Scenario, Patch)",
          "Logical Mistakes & Async Defects",
          "Duplicate Code & Performance Bottlenecks",
          "Readability / TypeScript Improvements & Refactored Code",
        ],
      },
    },
  },
  {
    id: "sw-stage-5",
    task_number: 5,
    slug: "build-it-mini-software-project",
    title: "TASK 05: BUILD IT – MINI SOFTWARE PROJECT",
    difficulty: "Advanced",
    introduction:
      "Having proven your problem-solving, debugging, SQL/API auditing, and code-review skills in Stages 01–04, Stage 05 transitions you into practical end-to-end software construction. Deliver a clean, focused full-stack mini application scoped cleanly for 3–5 days.",
    description:
      "Build and deploy a functional full-stack Mini Software Project in 3–5 days from one approved operational domain (Employee, Expense, Inventory, Attendance, or Task Management) with database persistence, validation, error handling, basic auth, screenshots, and demo video.",
    problem_statement:
      "Teams replace fragile spreadsheets with lightweight, reliable CRUD + analytics web applications. Choose one of the 5 operational domains below and ship a cohesive, end-to-end working mini application featuring clean frontend UI, backend/API layer, persisted database tables, input validation, error handling, and basic authentication.",
    objectives: [
      "Architect a clean separation between UI components, API/service calls, validation schemas, and database tables.",
      "Implement complete Create, Read, Update, Delete (CRUD) + search/filter workflows persisted in a real database.",
      "Add user authentication/session protection, strict input validation, and graceful error/loading states.",
      "Ship polished developer documentation (README), screenshots, and a concise walkthrough demo video.",
    ],
    functional_requirements: [
      "Pick ONE project domain: Employee Management, Expense Tracking, Inventory Management, Attendance Management, or Task Management.",
      "Basic authentication (Signup/Login/Logout with protected app routes).",
      "Core domain CRUD workflows + summary KPI dashboard cards + search/category filtering.",
      "Frontend & backend input validation (prevent empty/invalid/duplicate records) and user-visible error handling.",
      "Working database persistence verified across browser refreshes.",
    ],
    technical_requirements: [
      "Clean frontend (React / TypeScript / Next.js or equivalent) + backend API (Node/Express, Python/FastAPI, Supabase, or PostgreSQL).",
      "SQL migration or schema script committed cleanly inside the repository (never hardcode DB secrets!).",
      "Responsive layout supporting desktop & mobile viewports cleanly.",
      "Include `.env.example`, clear `README.md` with screenshots, and a short screen-recorded demo video link (Loom/YouTube/Drive).",
    ],
    technologies: ["React / TypeScript", "Node.js / FastAPI / Supabase", "PostgreSQL / MySQL", "Zod / Validation", "Auth", "Vercel / Render"],
    instructions: [
      "Select 1 of the 5 approved mini-project domains and map out 3–4 database tables + API routes (Day 1).",
      "Set up database schema, basic authentication, and validated backend/API mutations (Days 1–2).",
      "Build responsive dashboard KPIs, CRUD tables/forms, search filters, and loading/error states (Days 3–4).",
      "Deploy live or verify local run, capture screenshots + record a 2–4 min walkthrough demo video, finalize README, and submit (Day 5).",
    ],
    expected_deliverables: [
      "Public GitHub repository with source code, schema/migrations, `.env.example`, and structured `README.md`",
      "Working live deployment URL (or verified run instructions if backend requires Docker)",
      "Screenshots + short demonstration video link showing auth, CRUD persistence, and validation errors",
    ],
    expected_output:
      "A functional mini full-stack application scoped cleanly to 3–5 days with working auth, DB persistence, validation, README screenshots, and demo walkthrough.",
    submission_guidelines: [
      "Provide your GitHub Repository URL, Live Deployment URL, and Technical Documentation / Demo Video URL.",
      "Upload screenshots or architecture/setup PDF under Supporting Files (max 10 MB).",
      "State clearly which domain you chose and list non-privileged demo login credentials if auth is enabled.",
    ],
    deadline_note: "Achievable scope: 3–5 Days from Task 05 unlock.",
    common_mistakes: [
      "Over-scoping into an unfinished clone instead of shipping clean, rock-solid core CRUD + auth in 3–5 days.",
      "Using in-memory arrays (`useState`) that wipe on reload instead of real database persistence.",
      "Committing `.env` secrets or service-role keys into GitHub.",
      "Missing README screenshots, schema file, or demo walkthrough video.",
    ],
    plagiarism_guidelines: [
      "Your repository must show authentic incremental commits reflecting your own build progression.",
      "Forked template tutorials without domain customization or unattributed code result in automatic rejection.",
    ],
    rubric_breakdown: [
      { criterion: "Functionality & End-to-End Persistence", max_marks: 25, focus: "Auth + core domain CRUD + filters working cleanly across refreshes" },
      { criterion: "Code Quality & Architecture", max_marks: 20, focus: "Modular structure, clean types, zero secret leaks" },
      { criterion: "UI/UX & Responsive States", max_marks: 15, focus: "Clean layouts, loading/empty/error states" },
      { criterion: "Validation & Error Handling", max_marks: 15, focus: "Client + server validation and friendly error handling" },
      { criterion: "Database & API Integration", max_marks: 15, focus: "Normalized tables, clean queries/endpoints" },
      { criterion: "README, Screenshots & Demo Video", max_marks: 10, focus: "Clear setup steps, visuals, and walkthrough video" },
    ],
    default_duration_days: 5,
    is_active: true,
    assessment_payload: {
      stage_label: "Stage 05 · Practical Mini Application (3–5 Days)",
      is_project_stage: true,
      project_stage: {
        stage_type: "mini_project",
        suggested_duration: "3–5 Days",
        project_domains: [
          { name: "Employee Management", summary: "Staff onboarding directory, department allocation, salary tiers & active/inactive status.", key_modules: ["Directory CRUD", "Department Filter", "KPI Headcount Cards"] },
          { name: "Expense Tracking", summary: "Personal or team expense ledger with budget caps, category analytics & receipt tracking.", key_modules: ["Expense CRUD", "Monthly Budget Progress", "Category Chart"] },
          { name: "Inventory Management", summary: "Warehouse SKU catalog, stock-in/out logs, low-stock threshold alerts & supplier links.", key_modules: ["SKU Catalog", "Low-Stock Alerts", "Stock Adjustment Log"] },
          { name: "Attendance Management", summary: "Daily check-in/out records, late/present status tagging & monthly summary percentages.", key_modules: ["Check-in Marker", "Date Range Filter", "Attendance % Report"] },
          { name: "Task Management", summary: "Kanban/list workspace with priorities, due dates, status lanes & member assignment.", key_modules: ["Task Board CRUD", "Priority/Status Filter", "Overdue Badges"] },
        ],
        milestone_plan: [
          "Day 1: Pick domain, initialize GitHub repo, write SQL schema & auth setup.",
          "Day 2–3: Build backend endpoints/DB service + frontend CRUD, validation & error handling.",
          "Day 4–5: Polish responsive UI, add README screenshots, record 3-min demo video & deploy.",
        ],
      },
    },
  },
  {
    id: "sw-stage-6",
    task_number: 6,
    slug: "industry-project-advanced-software-development",
    title: "TASK 06: INDUSTRY PROJECT – ADVANCED SOFTWARE DEVELOPMENT",
    difficulty: "Expert",
    introduction:
      "The final stage of the Aadhyra Innovations Six-Stage Assessment mirrors real corporate product engineering. You will design, engineer, secure, document, and deploy a multi-role real-world software platform within a structured 7–10 day sprint.",
    description:
      "Architect and deploy a comprehensive industry-grade application (7–10 days) in Recruitment Management, CRM, LMS, Appointment Booking, or Workflow Automation—featuring system architecture, RBAC/security, normalized DB design, full deployment, docs, and final demo.",
    problem_statement:
      "Enterprise organizations require multi-role systems with strict authorization boundaries, auditability, transactional state workflows, validated APIs, and production deployment. Choose one of the 5 enterprise domains below and execute the complete SDLC from system architecture RFC through live production deployment and final presentation.",
    objectives: [
      "Produce a clear Problem Definition, System Architecture diagram, and normalized ER Database Design before coding.",
      "Implement fine-grained Authentication and Role-Based Authorization (RBAC / Row Level Security).",
      "Engineer resilient full-stack APIs with strict input validation, security hardening, and clean error recovery.",
      "Deploy to production with technical API/schema documentation and deliver a comprehensive final demo.",
    ],
    functional_requirements: [
      "Choose ONE enterprise domain: Recruitment Management, CRM Platform, Learning Management (LMS), Appointment Booking, or Workflow Automation.",
      "Multi-role authenticated workspaces (e.g., Admin/Manager vs Staff/Candidate/Learner) with strict route & API access control.",
      "End-to-end stateful business workflow (e.g., Application → Screening → Interview → Offer, or Ticket/Stage Automation with status history).",
      "Analytics overview with aggregated KPIs, search/filtering/sorting, and audit or activity log trail.",
      "Production deployment + complete technical documentation + final walkthrough demonstration.",
    ],
    technical_requirements: [
      "Architecture & Database Design document (ER diagram, API spec, auth/RBAC matrix).",
      "Normalized SQL schema with foreign keys, constraints, indexes, and RLS / backend authorization middleware.",
      "Server + client validation, XSS/SQLi protection, zero exposed secrets, and structured error responses.",
      "Automated tests (unit/API tests covering core business rules or auth/validation).",
    ],
    technologies: ["React / Next.js / TypeScript", "PostgreSQL / Supabase / Node.js", "RBAC & Security", "Cloud Deployment", "Automated Testing", "OpenAPI / Docs"],
    instructions: [
      "Day 1–2: Write Problem Definition, System Architecture diagram, ER Schema, and RBAC permission matrix.",
      "Day 3–5: Build database migrations, security policies, core backend APIs, and validation layer.",
      "Day 6–8: Engineer multi-role frontend modules, stateful workflow transitions, analytics dashboard, and automated tests.",
      "Day 9–10: Deploy cleanly to production, compile full technical docs, record final live demo video, and submit for capstone review.",
    ],
    expected_deliverables: [
      "Production GitHub repository with migrations, backend/API code, tests, `.env.example`, and documentation",
      "Live deployed production URL accessible to evaluators (with non-privileged demo credentials in docs)",
      "Comprehensive Technical Documentation (Architecture diagram, ER schema, API reference, security controls)",
      "Final End-to-End Demonstration Video showcasing multi-role security & workflows",
    ],
    expected_output:
      "A live-deployed, role-secured, documented real-world software platform shipped within a 7–10 day sprint, ready for senior engineering review and FTE/stipend evaluation.",
    submission_guidelines: [
      "Submit GitHub Repository URL, Live Production URL, and Technical Documentation URL.",
      "Include Demo Account Credentials (one per role) + Final Demo Video link inside Comments/Docs.",
      "Attach System Architecture / ER Diagram PDF or Test Report under Supporting Files.",
    ],
    deadline_note: "Achievable capstone scope: 7–10 Days from Task 06 unlock.",
    common_mistakes: [
      "Hiding Admin UI tabs in React without actually enforcing role permissions in the backend/RLS policies.",
      "Shipping unvalidated endpoints or exposing stack traces / service-role secrets in client bundles.",
      "Delivering code without architecture diagrams, ER documentation, or live working deployment.",
      "Submitting broken production auth redirects (`localhost` callback URLs left in deployed config).",
    ],
    plagiarism_guidelines: [
      "Capstone architecture, git commit progression, and code patterns must reflect authentic individual ownership.",
      "Evaluators conduct live interview deep-dives asking you to trace, modify, and defend architectural choices.",
    ],
    rubric_breakdown: [
      { criterion: "System Architecture & Functional Completeness", max_marks: 25, focus: "End-to-end stateful domain workflow & production deployment" },
      { criterion: "Code Quality, Modularity & Automated Tests", max_marks: 20, focus: "Clean layering, type safety, test coverage" },
      { criterion: "UI/UX & Multi-Role Experience", max_marks: 15, focus: "Distinct role portals, analytics, responsive polish" },
      { criterion: "Validation, Security & RBAC/RLS Authorization", max_marks: 15, focus: "Auth guards, zero privilege escalation, clean error handling" },
      { criterion: "Database & API Design", max_marks: 15, focus: "Normalized ER schema, indexes, clean REST/RPC contracts" },
      { criterion: "Technical Docs & Final Demo", max_marks: 10, focus: "Architecture/ER/API docs and clear final demonstration" },
    ],
    default_duration_days: 10,
    is_active: true,
    assessment_payload: {
      stage_label: "Stage 06 · Production Capstone Engineering (7–10 Days)",
      is_project_stage: true,
      project_stage: {
        stage_type: "industry_project",
        suggested_duration: "7–10 Days",
        project_domains: [
          { name: "Recruitment Management", summary: "Job requisition, candidate pipeline stages, interviewer scorecards, offer tracking & analytics.", key_modules: ["ATS Pipeline", "Scorecard Reviews", "Recruiter vs Hiring Manager RBAC"] },
          { name: "CRM Platform", summary: "Lead capture, deal stage funnel, activity timeline, sales rep quotas & revenue forecasting.", key_modules: ["Deal Kanban", "Follow-up Log", "Pipeline Revenue Analytics"] },
          { name: "Learning Management (LMS)", summary: "Course curriculum builder, cohort enrollment, quiz/assignment grading & verifiable certificates.", key_modules: ["Course Player", "Assignment Queue", "Certificate Verification"] },
          { name: "Appointment Booking", summary: "Provider availability slots, conflict-free reservation locking, reminders & calendar dashboard.", key_modules: ["Slot Collision Lock", "Booking State Machine", "Provider Schedule"] },
          { name: "Workflow Automation", summary: "Trigger-action rule builder, execution queue history, retry handling & webhook audit logs.", key_modules: ["Rule Engine", "Execution History Log", "Webhook Retry Monitor"] },
        ],
        milestone_plan: [
          "Day 1–2: Problem statement, Architecture RFC, ER Schema & RBAC Matrix.",
          "Day 3–5: DB migrations, RLS/auth middleware, REST/RPC handlers & input schemas.",
          "Day 6–8: Multi-role React frontend, workflow state transitions, analytics & unit tests.",
          "Day 9–10: Production deployment, Security/OWASP check, Technical Docs & Final Demo video.",
        ],
      },
    },
  },
];
