import { describe, expect, it, vi } from "vitest";
import { untypedSupabase } from "../internshipDb";
import { SIX_STAGE_SOFTWARE_TASKS } from "../softwareTasksCatalog";
import {
  computeTotalRubricMarks,
  enrichSoftwareTaskWithCatalog,
  fetchHrAssignedProjectsForIntern,
  mergeWithSixStageCatalog,
  resolveSoftwareTaskStates,
  rubricEvaluationSchema,
  softwareTaskSubmissionSchema,
  submitHrAssignedProject,
} from "../softwareTasksDb";
import type {
  SoftwareTask,
  SoftwareTaskAssignment,
  SoftwareTaskEvaluation,
  SoftwareTaskNumber,
  SoftwareTaskSubmission,
} from "@/types/internship";

const makeTask = (num: SoftwareTaskNumber, difficulty: SoftwareTask["difficulty"]): SoftwareTask => ({
  id: `task-${num}`,
  task_number: num,
  slug: `task-${num}`,
  title: `TASK 0${num}`,
  difficulty,
  description: `Description ${num}`,
  problem_statement: `Problem ${num}`,
  objectives: ["Obj 1"],
  functional_requirements: ["Func 1"],
  technical_requirements: ["Tech 1"],
  technologies: ["Python", "TypeScript"],
  instructions: ["Step 1"],
  expected_deliverables: ["GitHub repo"],
  expected_output: "Verified output",
  submission_guidelines: ["Public repo"],
  default_duration_days: 5,
  is_active: true,
});

const TASKS: SoftwareTask[] = [
  makeTask(1, "Beginner"),
  makeTask(2, "Intermediate"),
  makeTask(3, "Intermediate"),
  makeTask(4, "Advanced"),
  makeTask(5, "Advanced"),
  makeTask(6, "Expert"),
];

const makeAssignment = (
  num: SoftwareTaskNumber,
  status: SoftwareTaskAssignment["status"],
): SoftwareTaskAssignment => ({
  id: `assign-${num}`,
  internship_id: "intern-1",
  user_id: "user-1",
  task_id: `task-${num}`,
  task_number: num,
  deadline: "2026-12-30T00:00:00.000Z",
  status,
  assigned_by: null,
  assigned_at: "2026-12-01T00:00:00.000Z",
  completed_at: status === "completed" ? "2026-12-10T00:00:00.000Z" : null,
});

describe("softwareTasksDb", () => {
  it("enforces sequential unlocking across Tasks 01 to 06 and tracks progress percentage", () => {
    const initialAssignments: SoftwareTaskAssignment[] = [
      makeAssignment(1, "assigned"),
      makeAssignment(2, "locked"),
      makeAssignment(3, "locked"),
      makeAssignment(4, "locked"),
      makeAssignment(5, "locked"),
      makeAssignment(6, "locked"),
    ];

    const initial = resolveSoftwareTaskStates(TASKS, initialAssignments, [], []);
    expect(initial.items.map((i) => i.isUnlocked)).toEqual([true, false, false, false, false, false]);
    expect(initial.summary).toEqual({
      totalCount: 6,
      completedCount: 0,
      pendingCount: 6,
      submittedCount: 0,
      evaluatedPublishedCount: 0,
      progressPercentage: 0,
    });

    const sub1: SoftwareTaskSubmission = {
      id: "sub-1",
      assignment_id: "assign-1",
      internship_id: "intern-1",
      user_id: "user-1",
      task_id: "task-1",
      task_number: 1,
      github_repo_url: "https://github.com/aadhyra/logic-arena",
      live_deployment_url: null,
      project_description: "Implemented Q1-Q7 with optimal Big-O complexity in Python.",
      technical_doc_url: null,
      additional_comments: null,
      supporting_files: [],
      status: "submitted",
      submitted_at: "2026-12-02T00:00:00.000Z",
      updated_at: "2026-12-02T00:00:00.000Z",
    };

    const afterSub1 = resolveSoftwareTaskStates(TASKS, initialAssignments, [sub1], []);
    expect(afterSub1.items[0].effectiveStatus).toBe("submitted");
    expect(afterSub1.items[1].isUnlocked).toBe(false);

    const eval1: SoftwareTaskEvaluation = {
      id: "eval-1",
      submission_id: "sub-1",
      assignment_id: "assign-1",
      internship_id: "intern-1",
      user_id: "user-1",
      task_number: 1,
      functionality_score: 23,
      code_quality_score: 18,
      ui_ux_score: 14,
      problem_solving_score: 15,
      db_api_score: 12,
      documentation_score: 9,
      total_marks: 91,
      decision: "approved",
      technical_feedback: "Optimal prefix-sum and dual-heap implementations.",
      is_published: true,
      published_at: "2026-12-03T00:00:00.000Z",
      evaluated_by: "admin-1",
      evaluated_at: "2026-12-03T00:00:00.000Z",
    };

    const approvedAssignments: SoftwareTaskAssignment[] = [
      makeAssignment(1, "completed"),
      makeAssignment(2, "assigned"),
      makeAssignment(3, "locked"),
      makeAssignment(4, "locked"),
      makeAssignment(5, "locked"),
      makeAssignment(6, "locked"),
    ];

    const afterEval1 = resolveSoftwareTaskStates(TASKS, approvedAssignments, [{ ...sub1, status: "approved" }], [eval1]);
    expect(afterEval1.items.map((i) => i.isUnlocked)).toEqual([true, true, false, false, false, false]);
    expect(afterEval1.summary.completedCount).toBe(1);
    expect(afterEval1.summary.progressPercentage).toBe(17);
  });

  it("defines the Six-Stage Assessment structure cleanly with project stages restricted to Tasks 05 and 06", () => {
    expect(SIX_STAGE_SOFTWARE_TASKS).toHaveLength(6);
    expect(SIX_STAGE_SOFTWARE_TASKS.slice(0, 4).every((t) => t.assessment_payload?.is_project_stage === false)).toBe(true);
    expect(SIX_STAGE_SOFTWARE_TASKS.slice(4, 6).every((t) => t.assessment_payload?.is_project_stage === true)).toBe(true);

    const t1Challenges = SIX_STAGE_SOFTWARE_TASKS[0].assessment_payload?.challenges || [];
    expect(t1Challenges).toHaveLength(7);
    expect(t1Challenges.filter((c) => c.tier === "Beginner")).toHaveLength(2);
    expect(t1Challenges.filter((c) => c.tier === "Intermediate")).toHaveLength(3);
    expect(t1Challenges.filter((c) => c.tier === "Advanced")).toHaveLength(2);

    const t2Bugs = SIX_STAGE_SOFTWARE_TASKS[1].assessment_payload?.debugging_exercises || [];
    expect(t2Bugs).toHaveLength(5);
    expect(t2Bugs.map((b) => b.bug_category)).toEqual([
      "Syntax Error",
      "Runtime Error",
      "Logical Error",
      "Incorrect Output",
      "Performance Issue",
    ]);

    const t3 = SIX_STAGE_SOFTWARE_TASKS[2].assessment_payload?.api_db_assessment;
    expect(t3?.api_scenarios.map((a) => a.method)).toEqual(["GET", "POST", "PUT", "DELETE"]);
    expect(t3?.sql_tasks).toHaveLength(5);

    const t4 = SIX_STAGE_SOFTWARE_TASKS[3].assessment_payload?.code_review;
    expect(t4?.source_files).toHaveLength(2);

    // Enriching a bare DB row fills in interactive stage payloads without leaking admin-only fields
    const enriched = enrichSoftwareTaskWithCatalog(makeTask(1, "Beginner"));
    expect(enriched.assessment_payload?.challenges).toHaveLength(7);
    expect((enriched as unknown as Record<string, unknown>).hidden_test_cases).toBeUndefined();

    // Legacy 4-task DB rows automatically upgrade and expand to all 6 Six-Stage tasks preserving UUIDs
    const legacyRows: SoftwareTask[] = [
      { ...makeTask(1, "Beginner"), id: "uuid-1", slug: "responsive-business-website", title: "TASK 01 – Responsive Business Website" },
      { ...makeTask(2, "Intermediate"), id: "uuid-2", slug: "employee-management-system", title: "TASK 02 – Employee Management System" },
    ];
    const upgraded = mergeWithSixStageCatalog(legacyRows);
    expect(upgraded).toHaveLength(6);
    expect(upgraded[0].id).toBe("uuid-1");
    expect(upgraded[0].title).toBe("TASK 01: LOGIC ARENA – PROGRAMMING CHALLENGES");
    expect(upgraded[4].title).toBe("TASK 05: BUILD IT – MINI SOFTWARE PROJECT");
    expect(upgraded[5].title).toBe("TASK 06: INDUSTRY PROJECT – ADVANCED SOFTWARE DEVELOPMENT");
  });

  it("validates candidate submission links and required description length", () => {
    const bad = softwareTaskSubmissionSchema.safeParse({
      github_repo_url: "not-a-url",
      live_deployment_url: "ftp://invalid-scheme",
      project_description: "Too short",
      technical_doc_url: "",
      additional_comments: "",
    });
    expect(bad.success).toBe(false);

    const good = softwareTaskSubmissionSchema.safeParse({
      github_repo_url: "https://github.com/aadhyra/logic-arena",
      live_deployment_url: "",
      project_description: "Implemented all 7 challenges in Python 3 with O(N) sliding window and dual-heap dispatch.",
      technical_doc_url: "https://github.com/aadhyra/logic-arena#readme",
      additional_comments: "Includes edge-case unit test runs.",
    });
    expect(good.success).toBe(true);
  });

  it("computes and validates the 6-criterion 100-mark evaluation rubric", () => {
    expect(
      computeTotalRubricMarks({
        functionality_score: 25,
        code_quality_score: 20,
        ui_ux_score: 15,
        problem_solving_score: 15,
        db_api_score: 15,
        documentation_score: 10,
      }),
    ).toBe(100);

    const outOfRange = rubricEvaluationSchema.safeParse({
      functionality_score: 30,
      code_quality_score: 20,
      ui_ux_score: 15,
      problem_solving_score: 15,
      db_api_score: 15,
      documentation_score: 10,
      decision: "approved",
      technical_feedback: "Great work overall.",
      is_published: true,
    });
    expect(outOfRange.success).toBe(false);
  });

  it("queries HR assigned projects by both software_intern_id and intern_code and guards empty identifiers", async () => {
    expect(await fetchHrAssignedProjectsForIntern("", null)).toEqual([]);

    const orderMock = vi.fn().mockResolvedValue({
      data: [
        {
          id: "hr-proj-1",
          intern_code: "ADH-SW-2026-0042",
          software_intern_id: "user-1",
          title: "CRM Webhook Worker",
          status: "assigned",
        },
      ],
      error: null,
    });
    const orMock = vi.fn().mockReturnValue({ order: orderMock });
    const selectMock = vi.fn().mockReturnValue({ or: orMock });
    const fromSpy = vi.spyOn(untypedSupabase, "from").mockReturnValue({
      select: selectMock,
    } as never);

    try {
      const result = await fetchHrAssignedProjectsForIntern("user-1", " ADH-SW-2026-0042 ");
      expect(fromSpy).toHaveBeenCalledWith("hr_assigned_projects");
      expect(orMock).toHaveBeenCalledWith(
        "software_intern_id.eq.user-1,intern_code.ilike.ADH-SW-2026-0042",
      );
      expect(orderMock).toHaveBeenCalledWith("deadline", { ascending: true });
      expect(result).toHaveLength(1);
    } finally {
      fromSpy.mockRestore();
    }
  });

  it("validates and submits an HR assigned project solution", async () => {
    await expect(
      submitHrAssignedProject({
        projectId: "hr-proj-1",
        userId: "user-1",
        githubUrl: "not-a-url",
        notes: "Too short",
      }),
    ).rejects.toThrow();

    const singleMock = vi.fn().mockResolvedValue({
      data: { id: "hr-proj-1", status: "submitted" },
      error: null,
    });
    const selectMock = vi.fn().mockReturnValue({ single: singleMock });
    const eqMock = vi.fn().mockReturnValue({ select: selectMock });
    const updateMock = vi.fn().mockReturnValue({ eq: eqMock });
    const fromSpy = vi.spyOn(untypedSupabase, "from").mockReturnValue({
      update: updateMock,
    } as never);

    try {
      const updated = await submitHrAssignedProject({
        projectId: "hr-proj-1",
        userId: "user-1",
        githubUrl: "https://github.com/aadhyra/hr-assigned-crm",
        liveUrl: "https://hr-crm.vercel.app",
        notes: "Implemented webhook receiver, retries, and unit tests ahead of deadline.",
      });
      expect(fromSpy).toHaveBeenCalledWith("hr_assigned_projects");
      expect(eqMock).toHaveBeenCalledWith("id", "hr-proj-1");
      expect(updated.status).toBe("submitted");
    } finally {
      fromSpy.mockRestore();
    }
  });
});
