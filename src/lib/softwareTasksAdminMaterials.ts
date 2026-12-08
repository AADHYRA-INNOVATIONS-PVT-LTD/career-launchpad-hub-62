import type { SoftwareTaskAdminMaterial } from "@/types/internship";

/**
 * STRICTLY ADMIN-ONLY EVALUATOR MATERIALS.
 * Never import this file from any student/candidate component or public route.
 * Loaded only inside lazy-loaded AdminSoftwareTasksPage (behind <AdminRoute>).
 */
export const ADMIN_ONLY_SOFTWARE_TASK_MATERIALS: SoftwareTaskAdminMaterial[] = [
  {
    task_number: 1,
    stage_title: "TASK 01: LOGIC ARENA – PROGRAMMING CHALLENGES",
    model_answers: [
      {
        title: "Core Expected Approaches (Q1–Q7)",
        summary: "Verify candidates avoid quadratic scans on Q3–Q7 and use O(1) extra space on Q1.",
        details: [
          "Q1 Shift Validator: Maintain boolean `inside` + `prevTs` + `totalMinutes`. Reject `IN` when inside, `OUT` when not inside, `ts < prevTs`, or `inside === true` at EOF.",
          "Q2 Handle Normalizer: Single loop filtering alphanumeric -> lowercase, collapsing separator runs (`' '`, `'.'`, `'_'`, `'-'`) into one `'-'`, trimming edge hyphens, then checking length >= 3 and reserved word set.",
          "Q3 Sliding-Window Rate Limiter: Maintain FIFO deque/queue of accepted timestamps. Before each request `t`, pop front while `front <= t - W`. Allow iff `queue.length < K`.",
          "Q4 Topological Wave Scheduler: Deduplicate edges `(u, v)`, compute `inDegree[]`, run Kahn's BFS layer by layer counting waves; return `-1` if `visitedCount !== N`.",
          "Q5 Ledger Reconciliation: Track running 64-bit `prefixSum` and `Map<sum, count>` initialized with `{0: 1}`. Add `map.get(prefixSum - T) ?? 0` at every element.",
          "Q6 LRU + TTL Cache: Maintain HashMap (`key -> Node`) + doubly-linked list + min-heap `(expiresAt, key)` to purge expired keys cleanly before LRU eviction on capacity overflow.",
          "Q7 Cloud Job Dispatcher: Two min-heaps — `freeHeap` ordered by `(weight, id)` and `busyHeap` ordered by `(freeAt, weight, id)`. Advance clock to `max(j, busyHeap.top().freeAt)` whenever `freeHeap` is empty.",
        ],
      },
    ],
    reference_implementations: [
      {
        title: "Reference Python — Q3 Sliding Window, Q5 Prefix Sum & Q7 Dual Heap",
        language: "python",
        code: `from collections import deque, defaultdict
import heapq

def rate_limit_audit(w, k, timestamps):
    q = deque()
    blocked = []
    for idx, t in enumerate(timestamps):
        while q and q[0] <= t - w:
            q.popleft()
        if len(q) < k:
            q.append(t)
        else:
            blocked.append(idx)
    return blocked

def count_reconciled_subarrays(tx, target):
    freq = defaultdict(int)
    freq[0] = 1
    pref = 0
    ans = 0
    for v in tx:
        pref += v
        ans += freq[pref - target]
        freq[pref] += 1
    return ans

def dispatch_jobs(weights, durations):
    free = [(w, i) for i, w in enumerate(weights)]
    heapq.heapify(free)
    busy = []  # (free_at, weight, id)
    res = []
    for j, dur in enumerate(durations):
        while busy and busy[0][0] <= j:
            _, w, i = heapq.heappop(busy)
            heapq.heappush(free, (w, i))
        if not free:
            t_free, w, i = heapq.heappop(busy)
            res.append(i)
            heapq.heappush(busy, (t_free + dur, w, i))
        else:
            w, i = heapq.heappop(free)
            res.append(i)
            heapq.heappush(busy, (j + dur, w, i))
    return res`,
      },
    ],
    hidden_test_cases: [
      { target: "Q1", input: "0", expected_output: "0", edge_case_reason: "Zero badge scans on holiday must return 0, not -1." },
      { target: "Q1", input: "2\\nIN 600\\nOUT 590", expected_output: "-1", edge_case_reason: "Decreasing timestamp check." },
      { target: "Q2", input: "...R_O_O_T...", expected_output: "INVALID", edge_case_reason: "Separators stripped before reserved check?" },
      { target: "Q3", input: "4 10 1\\n10 20 30 40", expected_output: "NONE", edge_case_reason: "Boundary `t - W` exact expiry (20 - 10 = 10 no longer in [11..20])." },
      { target: "Q4", input: "3 2\\n0 1\\n0 1", expected_output: "2", edge_case_reason: "Duplicate edge must not inflate inDegree twice." },
      { target: "Q5", input: "4 0\\n0 0 0 0", expected_output: "10", edge_case_reason: "All-zero subarrays N*(N+1)/2." },
      { target: "Q6", input: "1 4\\nPUT 1 5 2 0\\nPUT 1 9 10 1\\nGET 1 3\\nGET 1 11", expected_output: "9\\n-1", edge_case_reason: "Updating existing key resets TTL to new expiry 1+10=11." },
    ],
    scoring_guidelines: [
      "Full 40/40 Problem Solving only if Q1–Q7 pass both sample & hidden edge cases.",
      "Deduct 10+ marks from Complexity if O(N^2) loops are used in Q3, Q5, or Q7.",
      "Do not pass candidates who built an unrelated web app instead of solving Q1–Q7.",
    ],
    interview_followup_questions: [
      "In Q6 (LRU + TTL), what happens if a key's TTL expires right before capacity eviction vs getting updated twice?",
      "In Q5, why does `freq[0] = 1` need to exist before reading element 0?",
      "In Q4, how would you return the actual list of tasks per wave rather than only the wave count?",
    ],
    plagiarism_red_flags: [
      "Identical obscure helper variable names (`__ans_99`, competitive-programming macro headers) matching another submission.",
      "Candidate cannot dry-run Q5 on `[1, -1, 1]` live during viva.",
      "Missing README Big-O explanations or pasting unedited LLM chat prose.",
    ],
  },
  {
    task_number: 2,
    stage_title: "TASK 02: BUG HUNTER – DEBUGGING CHALLENGE",
    model_answers: [
      {
        title: "Expected Diagnosis Across All 5 Bugs",
        summary: "Candidates must name exact causes — not vague guesses — and preserve contracts.",
        details: [
          "Bug 01 (Syntax Error): Unclosed template literal backtick on `summary` line and missing closing `}` before `;` in return object literal.",
          "Bug 02 (Runtime Error): Unchecked `sub['rubric']['total_marks']` raises `TypeError` when `rubric` is `None` or `KeyError` when missing; empty valid count causes `ZeroDivisionError`.",
          "Bug 03 (Logical Error): Single `=` assignment (`if (taskNumber = 1)`) instead of `===` forces `taskNumber` to 1 and returns `true` for ALL tasks! Plus `prev?.status !== 'locked'` unlocks even when `revision_requested` or missing.",
          "Bug 04 (Incorrect Output): Java integer division `completedDays / totalDays` truncates `15 / 30` to `0` before multiplying `maxStipend`; also `bonuses.sort(...)` mutates caller's list in place (`Arrays.asList` or shared caller state!).",
          "Bug 05 (Performance Issue): Nested linear `in normalized_seen` (list) and rebuilding `[x['email'].strip().lower() for x in unique_new]` inside loop runs in O(E*L + L^2). Converting both to Python `set()` yields O(E + L).",
        ],
      },
    ],
    reference_implementations: [
      {
        title: "Reference Fixes — Bugs 03, 04, and 05",
        language: "javascript",
        code: `// Bug 03 Fix (JS/TS)
export function canAccessTask(taskNumber, assignments) {
  if (taskNumber === 1) return true;
  const current = assignments.find((a) => a.taskNumber === taskNumber);
  if (current && current.status !== "locked") return true;
  const prev = assignments.find((a) => a.taskNumber === taskNumber - 1);
  return prev?.status === "completed";
}

// Bug 04 Fix (Java): use double cast ((double) completedDays / totalDays) and copy/stream max without sorting caller's list.
// Bug 05 Fix (Python): seen = {e.strip().lower() for e in existing_emails}; iterate leads checking 'if clean not in seen: seen.add(clean); unique_new.append(lead)'.`,
      },
    ],
    hidden_test_cases: [
      { target: "Bug 02", input: "[{'id': 1, 'rubric': None}, {'id': 2, 'rubric': {'total_marks': 80}}]", expected_output: "80.0 (divides by valid count 1, NOT len 2!)", edge_case_reason: "Check whether candidate divides by total length 2 (giving 40.0) vs valid graded count 1!" },
      { target: "Bug 03", input: "canAccessTask(2, [{taskNumber: 1, status: 'submitted'}])", expected_output: "false", edge_case_reason: "Ensures assignment bug and !== locked bug are both fixed." },
      { target: "Bug 04", input: "completedDays=15, totalDays=30, bonuses=[500, 1500] -> print original bonuses after call", expected_output: "11500.0 AND original list remains [500, 1500]", edge_case_reason: "Verifies caller list immutability." },
    ],
    scoring_guidelines: [
      "Notice hidden nuance on Bug 02: averaging over ONLY graded submissions (`validCount`) vs dividing by `len(submissions)` — note which they chose in feedback.",
      "Verify Bug 04 explicitly mentions Java integer division AND caller list mutation.",
      "Verify Bug 05 uses `set` lookup rather than `list` lookup.",
    ],
    interview_followup_questions: [
      "Why did ESLint/TypeScript normally catch `if (taskNumber = 1)` and what happens in plain JS?",
      "In Bug 04, why can `bonuses.sort()` throw `UnsupportedOperationException` or cause subtle bugs with `List.of(...)`?",
      "What is the time complexity of `x in list` vs `x in set` in Python?",
    ],
    plagiarism_red_flags: [
      "Report omits mentioning Bug 04 caller list mutation or Bug 03 `=` assignment bug.",
      "Explanations copy-paste generic error descriptions without naming `total_marks`, `completedDays / totalDays`, or `normalized_seen`.",
    ],
  },
  {
    task_number: 3,
    stage_title: "TASK 03: API & DATABASE INVESTIGATOR",
    model_answers: [
      {
        title: "REST Diagnostics & Reference SQL Queries",
        summary: "Evaluators check all 4 HTTP scenarios and 5 PostgreSQL queries against exact schema.",
        details: [
          "API-01 (GET): Leaks confidential `reviewer_internal_note` in response; must project public candidate columns only and enforce JWT `intern_id` RBAC (`403` cross-user, `404` unknown code).",
          "API-02 (POST): Negative `amount_inr` was sent straight to DB where unique `idempotency_key` caused unhandled `500` SQL constraint leak. Validate `amount_inr > 0` (`422`), then check `idempotency_key` (`409 Conflict` or idempotent replay).",
          "API-03 (PUT): Accepted historical date `2024-01-10` and ignored `expected_version`. Must return `400`/`422` for past deadlines and `409`/`412` on stale version.",
          "API-04 (DELETE): Hard-deleted approved submission #501 linked to payout #901. Must return `409 Conflict` when `status = 'approved'` or payouts exist.",
        ],
      },
    ],
    reference_implementations: [
      {
        title: "Reference PostgreSQL Queries (SQL-01 to SQL-05)",
        language: "sql",
        code: `-- SQL-01
SELECT i.intern_code, i.full_name, c.cohort_code,
  COUNT(ms.id) FILTER (WHERE ms.status = 'approved') AS approved_count,
  COALESCE(ROUND(AVG(ms.score_100) FILTER (WHERE ms.status = 'approved'), 2), 0) AS avg_score
FROM intern_records i
JOIN sw_cohorts c ON c.id = i.cohort_id
LEFT JOIN milestone_submissions ms ON ms.intern_id = i.id
GROUP BY i.id, i.intern_code, i.full_name, c.cohort_code
ORDER BY i.intern_code;

-- SQL-02
SELECT c.cohort_code,
  COUNT(ms.id) AS total_approved,
  ROUND(AVG(ms.score_100), 2) AS cohort_avg_score
FROM sw_cohorts c
JOIN intern_records i ON i.cohort_id = c.id
JOIN milestone_submissions ms ON ms.intern_id = i.id AND ms.status = 'approved'
GROUP BY c.id, c.cohort_code
HAVING COUNT(ms.id) >= 1 AND AVG(ms.score_100) >= 90;

-- SQL-03
SELECT i.intern_code,
  COUNT(ms.id) FILTER (WHERE ms.status = 'approved') AS approved_tasks,
  COALESCE(SUM(p.amount_inr), 0) AS released_inr
FROM intern_records i
LEFT JOIN milestone_submissions ms ON ms.intern_id = i.id
LEFT JOIN payout_ledger p ON p.intern_id = i.id AND p.payout_status = 'released'
GROUP BY i.id, i.intern_code
HAVING (COUNT(ms.id) FILTER (WHERE ms.status = 'approved' AND ms.score_100 >= 85) >= 2
   OR BOOL_OR(ms.status = 'approved' AND ms.task_no = 2))
  AND COALESCE(SUM(p.amount_inr), 0) < 10000;`,
      },
    ],
    hidden_test_cases: [
      { target: "SQL-03", input: "Watch for Cartesian fan-out if joining BOTH milestone_submissions AND payout_ledger directly without CTE aggregation!", expected_output: "Meera Nair: approved=2, released_inr=5000 (NOT 10000 from 2x join rows!)", edge_case_reason: "Classic multi-1:N join trap! Joining both tables multiplies `payout_ledger` 5000 x 2 submissions = 10000 incorrectly unless pre-aggregated in CTEs!" },
    ],
    scoring_guidelines: [
      "Bonus attention on SQL-03: check whether candidate avoided the 1:N join fan-out trap (joining both `milestone_submissions` and `payout_ledger` doubles `SUM(amount_inr)` from 5000 to 10000 for Meera Nair!).",
      "Check SQL-01 includes `Karan Verma` (`0` approved, `0` avg) via `LEFT JOIN`.",
    ],
    interview_followup_questions: [
      "Why does joining a parent table to two separate 1-to-many child tables distort `SUM()` and `COUNT()`, and how do CTEs solve it?",
      "What is the difference between `409 Conflict` and `422 Unprocessable Entity` in REST APIs?",
    ],
    plagiarism_red_flags: [
      "Queries reference wrong table names (`users`, `orders`) instead of `sw_cohorts`, `intern_records`, `payout_ledger`.",
      "Unexplained `SELECT *` without aggregation matching prompt.",
    ],
  },
  {
    task_number: 4,
    stage_title: "TASK 04: CODE DETECTIVE – SOFTWARE CODE REVIEW",
    model_answers: [
      {
        title: "Planted Defects Checklist (orderSettlementController.ts & authSessionHelper.ts)",
        summary: "Strong candidates should uncover at least 8 of these 10 planted issues across categories.",
        details: [
          "1. [CRITICAL Security] SQL Injection in `SELECT * FROM vendors WHERE id = '` + `req.params.vendorId` — must use parameterized `$1`.",
          "2. [CRITICAL Security] Fail-open JWT catch in `authSessionHelper.ts` returns `{ userId: 'guest', role: 'admin' }` on invalid token!",
          "3. [CRITICAL Security] Hardcoded `FALLBACK_KEY` in source if `JWT_SECRET` env var is missing.",
          "4. [HIGH Security] Missing RBAC/ownership check (`if (auth?.role !== 'admin') return 403`) + IDOR risk on `vendorId`.",
          "5. [HIGH Security] PII / financial secrets logged via `console.log(auth, d.bankAccountNumber, d.panNumber)`.",
          "6. [CRITICAL Logic] `d.orderIds.forEach(async ...)` does NOT wait for DB calls — `total` stays `0` when `INSERT INTO payouts` runs!",
          "7. [HIGH Logic] Silent `catch (e)` returns `res.status(200).json({ ok: true })` hiding failed DB payouts + NPE if `v` or `r.rows[0]` is undefined.",
          "8. [MEDIUM Duplication] Tax (`0.18`) and fee (`0.025 + 42`) calculation duplicated in both `processVendorPayout` and `previewVendorPayout` + magic numbers.",
          "9. [MEDIUM Performance] N+1 sequential query per `orderId` (`WHERE id = ANY($1)` or SQL `SUM` avoids round-trips).",
          "10. [LOW Readability] `req: any`, `res: any`, short cryptic names (`d`, `v`, `r`, `x`).",
        ],
      },
    ],
    reference_implementations: [
      {
        title: "Reference Net Payout Helper & Secure Auth Guard",
        language: "typescript",
        code: `const GST_RATE = 0.18;
const PLATFORM_FEE_RATE = 0.025;
const FIXED_SETTLEMENT_FEE_INR = 42;

export function calculateNetSettlement(grossAmount: number): number {
  const tax = grossAmount * GST_RATE;
  const fee = grossAmount * PLATFORM_FEE_RATE + FIXED_SETTLEMENT_FEE_INR;
  return Math.round((grossAmount - tax - fee) * 100) / 100;
}`,
      },
    ],
    hidden_test_cases: [
      { target: "Auth Catch Block", input: "Authorization: Bearer invalid.jwt.token", expected_output: "401 Unauthorized (must NOT elevate caller to role: 'admin'!)", edge_case_reason: "Checks whether reviewer spotted the fail-open `{ role: 'admin' }` trap inside `catch`." },
    ],
    scoring_guidelines: [
      "Require detection of fail-open `catch -> admin` in `authSessionHelper.ts` and `forEach(async)` bug for scores above 80/100.",
      "Reward parameterized SQL + single batch `ANY($1)` query optimization.",
    ],
    interview_followup_questions: [
      "What happens at runtime when `Array.prototype.forEach` receives an `async` callback, and how do `Promise.all` vs `for..of` behave differently?",
      "Why is a fail-open auth `catch` block often worse than a crash?",
    ],
    plagiarism_red_flags: [
      "Generic checklist praising clean code or failing to mention `orderSettlementController.ts` / `authSessionHelper.ts` specifics.",
    ],
  },
  {
    task_number: 5,
    stage_title: "TASK 05: BUILD IT – MINI SOFTWARE PROJECT",
    model_answers: [
      {
        title: "Evaluator Benchmark for 3–5 Day Mini Project",
        summary: "Look for a complete, tight, working vertical slice rather than bloated half-built screens.",
        details: [
          "Verify chosen domain matches one of the 5 approved domains (Employee / Expense / Inventory / Attendance / Task).",
          "Check real database persistence across hard refresh + input validation errors.",
          "Inspect `.env.example`, schema SQL, README screenshots, and 2–4 min demo video.",
        ],
      },
    ],
    reference_implementations: [
      {
        title: "Minimum Required Table Structure Pattern (e.g., Expense / Task)",
        language: "sql",
        code: `-- Evaluators verify candidate commits clean normalized SQL with user_id ownership + timestamps
CREATE TABLE IF NOT EXISTS public.mini_app_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);`,
      },
    ],
    hidden_test_cases: [
      { target: "Live App Smoke Test", input: "Submit empty form + duplicate code + reload browser after creating item", expected_output: "Validation toast/error shown cleanly; created item remains visible after hard reload.", edge_case_reason: "Catches fake client-side-only `useState` apps pretending to save to DB." },
    ],
    scoring_guidelines: [
      "Score heavily on persistence across page reloads and real validation (do not award >60 if data disappears on refresh).",
      "Deduct Documentation marks if demo video or screenshots are missing.",
    ],
    interview_followup_questions: [
      "Walk us through how a create/update request travels from your UI form validation through the API into PostgreSQL.",
      "How would you handle concurrent edits or pagination if records scaled to 100,000 rows?",
    ],
    plagiarism_red_flags: [
      "Single massive `Initial commit` pushing 200 files with template branding left inside `package.json` / README.",
      "Live deployment crashes or points to a broken localhost URL.",
    ],
  },
  {
    task_number: 6,
    stage_title: "TASK 06: INDUSTRY PROJECT – ADVANCED SOFTWARE DEVELOPMENT",
    model_answers: [
      {
        title: "Capstone Production Readiness Evaluation",
        summary: "Candidate must prove multi-role authorization, stateful workflow integrity, docs, tests, and live deployment.",
        details: [
          "Inspect both roles live (e.g., Admin/Recruiter vs Candidate/Learner) and test unauthorized cross-role API/route access.",
          "Verify Architecture diagram, ER schema, API specification, automated tests, and final walkthrough video.",
        ],
      },
    ],
    reference_implementations: [
      {
        title: "RBAC + RLS Verification Pattern",
        language: "sql",
        code: `-- Evaluators verify backend/DB enforces role isolation rather than UI-only hiding
CREATE POLICY "Role scoped access" ON public.domain_records
  FOR ALL USING (owner_id = auth.uid() OR public.is_admin());`,
      },
    ],
    hidden_test_cases: [
      { target: "Cross-Role Access Probe", input: "Sign in as non-admin demo user and attempt direct API call or URL visit to admin review route", expected_output: "Blocked cleanly in both UI route guard and backend/RLS layer (401/403).", edge_case_reason: "Differentiates true full-stack engineers from UI-only prototypes." },
    ],
    scoring_guidelines: [
      "Require live production deployment, multi-role isolation, and technical architecture docs for scores >= 85/100 (Stipend / FTE shortlist benchmark).",
    ],
    interview_followup_questions: [
      "Show us your ER diagram and explain why you indexed those specific foreign keys and columns.",
      "Where is authorization enforced if someone hits your backend API directly with curl bypassing React?",
      "Which part of your system would break first under 10x traffic and how would you scale it?",
    ],
    plagiarism_red_flags: [
      "Hardcoded admin credentials or mock JSON arrays replacing real database queries.",
      "Git commit history lacks iterative development across the 7–10 day window.",
    ],
  },
];
